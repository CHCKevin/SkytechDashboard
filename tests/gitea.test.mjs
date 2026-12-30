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
const source = (options = {}) => {
  if (options.fullTransport) return createGiteaSource({baseUrl:'https://gitea.example',apiToken:'secret',...options});
  const rows = new Map();
  const original = options.fetchImpl;
  return createGiteaSource({baseUrl:'https://gitea.example',apiToken:'secret',...options, fetchImpl: async (url, init) => {
    const path = new URL(url).pathname;
    if (path === '/api/v1/user') return response({id:7});
    if (path.endsWith('/reviews')) return response([]);
    if (/\/pulls\/\d+$/.test(path)) {
      const row = rows.get(Number(path.split('/').at(-1)));
      return response({...row, user:{id:7}, merged:row.pull_request.merged, requested_reviewers:[]});
    }
    const result = await original(url,init);
    try { for (const row of await result.clone().json()) rows.set(row.id,row); } catch {}
    return result;
  }});
};

function paginated(rows, cap, calls = []) {
  return async (url, options) => {
    calls.push([url, options]);
    const page = Number(new URL(url).searchParams.get('page'));
    const state = new URL(url).searchParams.get('state');
    const selected = rows.filter(row => row.state === state);
    return response(selected.slice((page - 1) * cap, page * cap), selected.length);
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
  assert.deepEqual(calls.map(([url]) => new URL(url).searchParams.get('state')),
    ['open', 'open', 'open', 'closed', 'closed']);
  assert.equal(calls[0][1].redirect, 'manual');
  assert.equal(calls[0][1].headers.Authorization, 'token secret');
  assert.equal(pending.items[0].author, 'Alice');
  assert.equal(pending.items[0].url, 'https://gitea.example/team/repo/pulls/24');
  assert.deepEqual(Object.keys(pending.items[0]).sort(),
    ['id', 'number', 'title', 'repository', 'author', 'status', 'updatedAt', 'url', 'reviewStatus', 'involved', 'involvementReasons', 'waitingForMyReply'].sort());
});

test('category snapshots expire at thirty seconds and refresh invalidates both', async () => {
  let time = 0;
  let calls = 0;
  const s = source({ now: () => time, fetchImpl: async () => response([row(++calls)]) });
  await s.list({});
  await s.list({ category: 'history' });
  time = 29999;
  await s.list({});
  assert.equal(calls, 2);
  time = 30000;
  await s.list({});
  assert.equal(calls, 3);
  await s.list({ category: 'history' });
  await s.list({ refresh: true });
  await s.list({ category: 'history' });
  assert.equal(calls, 6);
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

test('same-category readers share a flight and both categories share four permits', async () => {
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
  assert.equal(calls, 18);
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

test('enriches only selected rows, caches summaries, refreshes and strips upstream private fields', async () => {
  const calls = [];
  const rows = Array.from({length: 12}, (_, index) => row(index + 1));
  const s = source({ fullTransport: true, fetchImpl: async url => {
    const path = new URL(url).pathname;
    calls.push(path);
    if (path === '/api/v1/user') return response({id: 7, email: 'private@example.com'});
    if (path.endsWith('/search')) return response(rows);
    if (path.endsWith('/reviews')) return response([]);
    if (path.endsWith('/comments')) return response([]);
    const number = Number(path.split('/').at(-1));
    return response({ ...rows.find(item => item.number === number), merged: false, user: {id: 7}, requested_reviewers: [] });
  }});
  const result = await s.list();
  assert.equal(result.items.length, 10);
  assert.equal(result.items[0].involved, true);
  assert.equal(result.items[0].reviewStatus, 'unreviewed');
  assert.equal(calls.filter(path => /\/pulls\/\d+$/.test(path)).length, 10);
  assert.ok(!JSON.stringify(result).includes('private@example.com'));
  const count = calls.length;
  await s.list();
  assert.equal(calls.length, count);
  await s.list({refresh: true});
  assert.ok(calls.length > count);
});

function enrichmentTransport({ reviewRows = [], comments = [], codeComments = [], detailExtra = {}, delay = 0 } = {}) {
  const calls = [];
  const fetchImpl = async url => {
    const parsed = new URL(url);
    calls.push(parsed);
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    if (parsed.pathname === '/api/v1/user') return response({id:7});
    if (parsed.pathname.endsWith('/search')) return response([row(1)]);
    if (parsed.pathname.endsWith('/reviews')) {
      const page = Number(parsed.searchParams.get('page'));
      const limit = Number(parsed.searchParams.get('limit'));
      return response(reviewRows.slice((page - 1) * limit, page * limit).filter(Boolean), reviewRows.length);
    }
    if (/\/reviews\/\d+\/comments$/.test(parsed.pathname)) return response(codeComments);
    if (parsed.pathname.endsWith('/comments')) return response(comments);
    return response({...row(1), user:{id:1}, merged:false, requested_reviewers:[], ...detailExtra});
  };
  return {calls, fetchImpl};
}
const apiReview = (id, state, extra = {}) => ({id,state,user:{id:2},submitted_at:'2026-12-01T00:00:00Z',...extra});

test('a complete review batch needs only one request', async () => {
  const fixture = enrichmentTransport({reviewRows:[apiReview(1,'REQUEST_CHANGES'),apiReview(2,'REQUEST_REVIEW')]});
  const result = await source({fullTransport:true,...fixture}).list();
  assert.equal(result.items[0].reviewStatus,'waiting_review');
  assert.equal(fixture.calls.filter(url=>url.pathname.endsWith('/reviews')).length,1);
});

test('review count crosses hidden pending pages and code comment replies establish participation', async () => {
  const fixture = enrichmentTransport({reviewRows:[null,apiReview(2,'APPROVED')], codeComments:[{user:{id:7},created_at:'2026-12-01T00:01:00Z',body:'PRIVATE'}]});
  const result = await source({fullTransport:true,...fixture}).list();
  assert.equal(result.items[0].reviewStatus,'approved');
  assert.deepEqual(result.items[0].involvementReasons,['commented']);
  assert.equal(fixture.calls.filter(url=>url.pathname.endsWith('/reviews')).length,3);
  assert.ok(!JSON.stringify(result).includes('PRIVATE'));
});

test('team invitation uses the native account query and accepts ghost team actors', async () => {
  const fixture = enrichmentTransport({reviewRows:[apiReview(1,'REQUEST_REVIEW',{user:{id:0},team:{id:3}})]});
  const result = await source({fullTransport:true,...fixture}).list();
  assert.equal(result.items[0].involved,true);
  assert.equal(result.items[0].waitingForMyReply,false);
  assert.ok(fixture.calls.some(url=>url.searchParams.get('review_requested')==='true'));
});

test('general comments avoid extra review comment reads and use numeric identity', async () => {
  const fixture = enrichmentTransport({reviewRows:[apiReview(1,'COMMENT')], comments:[{user:{id:7},created_at:'2026-12-01T00:01:00Z'}]});
  const result = await source({fullTransport:true,...fixture}).list();
  assert.deepEqual(result.items[0].involvementReasons,['commented']);
  assert.ok(!fixture.calls.some(url=>/\/reviews\/\d+\/comments$/.test(url.pathname)));
});

test('changed category and malformed enrichment fail without caching false summaries', async () => {
  for (const [detailExtra,code] of [[{state:'closed'},'gitea_changed'],[{requested_reviewers:'bad'},'gitea_format'],[{assignees:'bad'},'gitea_format']]) {
    const fixture = enrichmentTransport({detailExtra});
    const s = source({fullTransport:true,...fixture});
    await assert.rejects(s.list(),error=>error.code===code);
    await assert.rejects(s.list(),error=>error.code===code);
    assert.equal(fixture.calls.filter(url=>/\/pulls\/1$/.test(url.pathname)).length,2);
  }
});

test('review page and request bounds explicitly fail and enrichment body uses the list deadline', async () => {
  const fixture = enrichmentTransport({reviewRows:[apiReview(1,'COMMENT'),apiReview(2,'COMMENT')]});
  await assert.rejects(source({fullTransport:true,...fixture,maxPages:1}).list(),error=>error.code==='gitea_limit');
  await assert.rejects(source({fullTransport:true,...fixture,maxRequests:2}).list(),error=>error.code==='gitea_limit');
  const slow = enrichmentTransport({delay:8});
  await assert.rejects(source({fullTransport:true,...slow,operationTimeoutMs:20}).list(),error=>error.code==='gitea_timeout');
});

test('concurrent selected-page readers share all enrichment work', async () => {
  const fixture = enrichmentTransport({comments:[{user:{id:7},created_at:'2026-12-01T00:01:00Z'}],delay:2});
  const s = source({fullTransport:true,...fixture});
  await Promise.all([s.list(),s.list()]);
  assert.equal(fixture.calls.filter(url=>/\/pulls\/1$/.test(url.pathname)).length,1);
  assert.equal(fixture.calls.filter(url=>url.pathname==='/api/v1/user').length,1);
});

test('failed enrichment cancels sibling reads and a later request recovers', async () => {
  let fail = true;
  let aborted = 0;
  const s = source({fullTransport:true,fetchImpl:async (url,options)=>{
    const path = new URL(url).pathname;
    if (path==='/api/v1/user') return response({id:7});
    if (path.endsWith('/search')) return response([row(1)]);
    if (path.endsWith('/reviews')) {
      if (!fail) return response([]);
      return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>{aborted++;reject(Error('aborted'));},{once:true}));
    }
    if (fail) return response([],0,403);
    return response({...row(1),user:{id:7},merged:false,requested_reviewers:[]});
  }});
  await assert.rejects(s.list(),error=>error.code==='gitea_forbidden');
  assert.equal(aborted,1);
  fail=false;
  assert.equal((await s.list()).items[0].involved,true);
});

test('Gitea issue search IDs differ from pull IDs and nullable collections are valid', async () => {
  const fixture = enrichmentTransport({detailExtra:{id:999,number:1,requested_reviewers:null,assignees:null}});
  assert.equal((await source({fullTransport:true,...fixture}).list()).items[0].reviewStatus,'unreviewed');
});

test('deleted actors remain nonparticipants while valid summaries stay readable', async () => {
  const fixture = enrichmentTransport({reviewRows:[apiReview(1,'COMMENT',{user:{id:-1},comments_count:0})],comments:[{user:{id:-1},created_at:'2026-12-01T00:01:00Z'}],detailExtra:{user:{id:-1}}});
  assert.equal((await source({fullTransport:true,...fixture}).list()).items[0].involved,false);
});

test('null or invalid-timestamp comment entries fail with a sanitized Gitea format error', async () => {
  for (const comments of [[null], [{user:{id:7}}], [{user:{id:7},created_at:'not-a-date'}]]) {
    const fixture = enrichmentTransport({comments});
    await assert.rejects(source({fullTransport:true,...fixture}).list(),error=>error.code==='gitea_format');
  }
});

test('waitingForMyReply reads comments for open personal review requests and short-circuits on reply', async () => {
  const req = apiReview(1,'REQUEST_REVIEW',{user:{id:7},submitted_at:'2026-12-01T10:00:00Z'});
  const otherReview = apiReview(2,'COMMENT',{user:{id:2},submitted_at:'2026-12-01T09:00:00Z',comments_count:1});
  const repliedGeneral = enrichmentTransport({
    reviewRows:[otherReview,req],
    comments:[{user:{id:7},created_at:'2026-12-01T10:05:00Z',body:'SECRET_REPLY'}],
  });
  const generalResult = await source({fullTransport:true,...repliedGeneral}).list();
  assert.equal(generalResult.items[0].involved,true);
  assert.equal(generalResult.items[0].waitingForMyReply,false);
  assert.ok(!JSON.stringify(generalResult).includes('SECRET_REPLY'));
  assert.ok(repliedGeneral.calls.some(url=>url.pathname.endsWith('/issues/1/comments')));
  assert.ok(!repliedGeneral.calls.some(url=>/\/reviews\/\d+\/comments$/.test(url.pathname)));

  const review3 = apiReview(3,'COMMENT',{user:{id:3},submitted_at:'2026-12-01T09:30:00Z',comments_count:1});
  const repliedCode = enrichmentTransport({
    reviewRows:[otherReview,review3,req],
    comments:[{user:{id:7},created_at:'2026-12-01T09:50:00Z'}],
    codeComments:[{user:{id:7},created_at:'2026-12-01T10:06:00Z',body:'SECRET_CODE'}],
  });
  const codeResult = await source({fullTransport:true,...repliedCode}).list();
  assert.equal(codeResult.items[0].waitingForMyReply,false);
  assert.ok(!JSON.stringify(codeResult).includes('SECRET_CODE'));
  assert.equal(repliedCode.calls.filter(url=>/\/reviews\/\d+\/comments$/.test(url.pathname)).length,1);

  const unanswered = enrichmentTransport({
    reviewRows:[otherReview,req],
    comments:[{user:{id:7},created_at:'2026-12-01T09:50:00Z'}],
    codeComments:[{user:{id:2},created_at:'2026-12-01T10:06:00Z'}],
  });
  const unansweredResult = await source({fullTransport:true,...unanswered}).list();
  assert.equal(unansweredResult.items[0].waitingForMyReply,true);
});

test('formal review reply or closed PR skips extra comment fetches for waitingForMyReply', async () => {
  const req = apiReview(1,'REQUEST_REVIEW',{user:{id:7},submitted_at:'2026-12-01T10:00:00Z'});
  const approved = apiReview(2,'APPROVED',{user:{id:7},submitted_at:'2026-12-01T10:05:00Z'});
  const replied = enrichmentTransport({reviewRows:[req,approved]});
  const openResult = await source({fullTransport:true,...replied}).list();
  assert.equal(openResult.items[0].waitingForMyReply,false);
  assert.ok(!replied.calls.some(url=>url.pathname.endsWith('/comments')));

  const calls = [];
  const closedSource = createGiteaSource({baseUrl:'https://gitea.example',apiToken:'secret',fetchImpl:async url=>{
    const parsed = new URL(url);
    calls.push(parsed.pathname);
    if (parsed.pathname==='/api/v1/user') return response({id:7});
    if (parsed.pathname.endsWith('/search')) return response([row(1,{state:'closed',pull_request:{merged:true}})]);
    if (parsed.pathname.endsWith('/reviews')) return response([req]);
    return response({...row(1,{state:'closed'}),user:{id:1},merged:true,requested_reviewers:[]});
  }});
  const history = await closedSource.list({category:'history'});
  assert.equal(history.items[0].involved,true);
  assert.equal(history.items[0].waitingForMyReply,false);
  assert.ok(!calls.some(path=>path.endsWith('/comments')));
});
