import test from 'node:test';
import assert from 'node:assert/strict';
import { createGiteaSource } from '../server/gitea.mjs';

const row = (id, extra = {}) => ({
  id, number: id, title: `PR ${id}`, updated_at: '2026-12-01T10:00:00Z',
  state: 'open', user: { login: 'alice', full_name: ' Alice ' },
  repository: { full_name: 'team/repo' }, pull_request: { merged: false }, ...extra,
});
const response = (items, total = items.length, status = 200) => new Response(JSON.stringify(items), {
  status, headers: { 'X-Total-Count': String(total) },
});
const source = options => createGiteaSource({
  baseUrl: 'https://gitea.example', apiToken: 'secret', ...options,
});

function paginated(rows, cap, calls = []) {
  return async (url, options) => {
    calls.push([url, options]);
    const page = Number(new URL(url).searchParams.get('page'));
    return response(rows.slice((page - 1) * cap, page * cap), rows.length);
  };
}

test('reads all capped pages, globally sorts stable ID ties and then categorizes', async () => {
  const rows = Array.from({ length: 25 }, (_, index) => row(index + 1, {
    state: index % 3 ? 'open' : 'closed', pull_request: { merged: index % 6 === 0 },
  }));
  const calls = [];
  const s = source({ fetchImpl: paginated(rows, 7, calls) });
  const pending = await s.list({});
  assert.deepEqual(pending.items.map(item => item.id), [24, 23, 21, 20, 18, 17, 15, 14, 12, 11]);
  const history = await s.list({ category: 'history' });
  assert.equal(history.total, 9);
  assert.equal(history.items[0].status, 'merged');
  assert.equal(history.items[1].status, 'closed');
  assert.equal(calls.length, 4);
  assert.equal(calls[0][1].redirect, 'manual');
  assert.equal(calls[0][1].headers.Authorization, 'token secret');
  assert.equal(pending.items[0].author, 'Alice');
  assert.equal(pending.items[0].url, 'https://gitea.example/team/repo/pulls/24');
  assert.deepEqual(Object.keys(pending.items[0]).sort(),
    ['id', 'number', 'title', 'repository', 'author', 'status', 'updatedAt', 'url'].sort());
});

test('shared snapshot expires at thirty seconds and refresh bypasses a fresh snapshot', async () => {
  let time = 0;
  let calls = 0;
  const s = source({ now: () => time, fetchImpl: async () => response([row(++calls)]) });
  await s.list({});
  await s.list({ category: 'history' });
  time = 29999;
  await s.list({});
  assert.equal(calls, 1);
  time = 30000;
  await s.list({});
  assert.equal(calls, 2);
  await s.list({ refresh: true });
  assert.equal(calls, 3);
});

test('duplicate IDs retry the complete snapshot once and reject inconsistent data', async () => {
  let calls = 0;
  const s = source({ fetchImpl: async () => {
    calls++;
    return response([row(1), row(1)], 2);
  } });
  await assert.rejects(s.list({}), error => error.code === 'gitea_changed');
  assert.equal(calls, 2);
});

test('malformed essential fields fail instead of silently dropping rows', async () => {
  for (const extra of [
    { updated_at: 'invalid' }, { id: 0 }, { user: {} },
    { repository: { full_name: '../repo' } }, { pull_request: null },
  ]) {
    const s = source({ fetchImpl: async () => response([row(1, extra)]) });
    await assert.rejects(s.list({}), error => error.code === 'gitea_format');
  }
});

test('typed errors sanitize not configured, redirects, authentication, permission and transport failures', async () => {
  await assert.rejects(source({ baseUrl: undefined, apiToken: undefined }).list({}),
    error => error.code === 'gitea_not_configured');
  for (const [status, code] of [
    [302, 'gitea_format'], [401, 'gitea_auth'], [403, 'gitea_forbidden'], [500, 'gitea_network'],
  ]) {
    await assert.rejects(source({ fetchImpl: async () => response([], 0, status) }).list({}),
      error => error.code === code && !error.message.includes('secret'));
  }
  await assert.rejects(source({ fetchImpl: async () => { throw Error('secret'); } }).list({}),
    error => error.code === 'gitea_network' && !error.message.includes('secret'));
  await assert.rejects(source({ requestTimeoutMs: 10, fetchImpl: () => new Promise(() => {}) }).list({}),
    error => error.code === 'gitea_timeout');
});

test('bounds page count, validates total headers and never caches a failed refresh', async () => {
  let fail = false;
  const s = source({ maxPages: 2, fetchImpl: async () => fail ? response([], 0, 401) : response([row(1)]) });
  await s.list({});
  fail = true;
  await assert.rejects(s.list({ refresh: true }));
  await assert.rejects(s.list({}));
  await assert.rejects(source({ maxPages: 2, fetchImpl: async () => response([row(1)], 10) }).list({}),
    error => error.code === 'gitea_limit');
  await assert.rejects(source({ fetchImpl: async () => new Response('[]') }).list({}),
    error => error.code === 'gitea_format');
});

test('updated time wins across capped pages, with category page two and author fallback', async () => {
  const rows = Array.from({ length: 24 }, (_, index) => row(index + 1, {
    updated_at: new Date(Date.UTC(2026, 11, 1, 0, index === 0 ? 59 : index)).toISOString(),
    created_at: new Date(Date.UTC(2026, 10, index + 1)).toISOString(),
    user: { login: 'fallback', full_name: '  ' },
  }));
  const s = source({ fetchImpl: paginated(rows, 5) });
  const first = await s.list({});
  assert.equal(first.items[0].id, 1);
  assert.equal(first.items[0].author, 'fallback');
  const second = await s.list({ page: 2 });
  assert.deepEqual(second.items.map(item => item.id), [15, 14, 13, 12, 11, 10, 9, 8, 7, 6]);
  const last = await s.list({ page: 3 });
  assert.equal(last.items.length, 4);
});

test('refresh and category readers share one inflight operation with at most four requests', async () => {
  let active = 0;
  let peak = 0;
  let calls = 0;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const s = source({ fetchImpl: async url => {
    calls++;
    active++;
    peak = Math.max(peak, active);
    const page = Number(new URL(url).searchParams.get('page'));
    if (page > 1) await gate;
    active--;
    return response([row(page)], 9);
  } });
  const first = s.list({});
  await new Promise(resolve => setTimeout(resolve, 5));
  const refresh = s.list({ refresh: true });
  const history = s.list({ category: 'history' });
  assert.equal(peak, 4);
  release();
  await Promise.all([first, refresh, history]);
  assert.equal(calls, 9);
  assert.equal(peak, 4);
});

test('total changes retry the entire snapshot once and can recover', async () => {
  let round = 0;
  const pages = [];
  const s = source({ fetchImpl: async url => {
    const page = Number(new URL(url).searchParams.get('page'));
    pages.push(page);
    if (page === 1) round++;
    return response([row(page)], round === 1 && page === 2 ? 3 : 2);
  } });
  const result = await s.list({});
  assert.equal(result.total, 2);
  assert.deepEqual(pages, [1, 2, 1, 2]);
});

test('zero rows form a valid snapshot and unsafe upstream links are ignored', async () => {
  assert.equal((await source({ fetchImpl: async () => response([]) }).list({})).totalPages, 0);
  const result = await source({ fetchImpl: async () => response([
    row(1, { html_url: 'javascript:alert(1)', repository: { full_name: 'team/a b' } }),
  ]) }).list({});
  assert.equal(result.items[0].url, 'https://gitea.example/team/a%20b/pulls/1');
});

test('operation deadline includes body reads even when fetch ignores abort', async () => {
  const s = source({ operationTimeoutMs: 15, requestTimeoutMs: 1000, fetchImpl: async () => ({
    ok: true, status: 200, headers: new Headers({ 'X-Total-Count': '1' }),
    json: () => new Promise(() => {}),
  }) });
  const started = Date.now();
  await assert.rejects(s.list({}), error => error.code === 'gitea_timeout');
  assert.ok(Date.now() - started < 500);
});
