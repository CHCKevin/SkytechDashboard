import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';
import { listenFetchable } from './support/ports.mjs';

const entry = fileURLToPath(new URL('../server/index.mjs', import.meta.url));

function start(args) {
  return new Promise(resolve => {
    execFile(process.execPath, [entry, ...args], { timeout: 5000 }, (error, stdout, stderr) => {
      resolve({ code: error ? error.code : 0, stdout, stderr });
    });
  });
}

// 測試以 fetch 連線，因此要避開 fetch 封鎖的埠號。
async function freePort() {
  const probe = createServer();
  const port = await listenFetchable(probe);
  await new Promise(resolve => probe.close(resolve));
  return port;
}

// 以暫存目錄當 staticDir 與 dataDir 啟動服務，執行 check 後關閉；回傳輸出供機密檢查。
async function runServer(config, check) {
  const dir = await mkdtemp(join(tmpdir(), 'quest-index-'));
  const port = await freePort();
  let child;
  let output = '';
  try {
    const staticDir = join(dir, 'dist');
    await mkdir(staticDir);
    await writeFile(join(staticDir, 'index.html'), '<!doctype html><title>quest</title>');
    const path = join(dir, 'local.json');
    await writeFile(path, JSON.stringify({ staticDir, dataDir: join(dir, 'data'), ...config, port }));
    child = spawn(process.execPath, [entry, '--config', path]);
    child.stderr.on('data', chunk => { output += chunk; });
    const exited = new Promise(resolve => child.once('exit', resolve));
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('server did not start')), 5000);
      child.stdout.on('data', chunk => {
        output += chunk;
        if (output.includes(`http://127.0.0.1:${port}/`)) { clearTimeout(timer); resolve(); }
      });
      exited.then(code => { clearTimeout(timer); reject(new Error(`server exited early: ${code}\n${output}`)); });
    });
    await check(`http://127.0.0.1:${port}`, dir);
    return output;
  } finally {
    if (child && child.exitCode === null && child.signalCode === null) {
      const exited = new Promise(resolve => child.once('exit', resolve));
      child.kill();
      await exited;
    }
    await rm(dir, { recursive: true, force: true });
  }
}

test('missing config fails with a clear message', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'quest-index-'));
  try {
    const result = await start(['--config', join(dir, 'missing.json')]);
    assert.equal(result.code, 1);
    assert.match(result.stderr, /Config file is missing or unreadable/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test('missing frontend build fails with a build hint', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'quest-index-'));
  try {
    const path = join(dir, 'local.json');
    await writeFile(path, JSON.stringify({ mode: 'demo', staticDir: join(dir, 'nope') }));
    const result = await start(['--config', path]);
    assert.equal(result.code, 1);
    assert.match(result.stderr, /npm run build/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test('demo mode serves the page, API, and stores quests in dataDir', async () => {
  await runServer({ mode: 'demo' }, async (base, dir) => {
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    await page.text();
    assert.deepEqual(await (await fetch(`${base}/api/health`)).json(), { status: 'ok', mode: 'demo' });
    const pinned = await fetch(`${base}/api/quests`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Quest-Board': '1', Origin: base },
      body: JSON.stringify({ workPackageId: 1234, activityId: 3 }),
    });
    assert.equal(pinned.status, 200);
    await pinned.text();
    const saved = JSON.parse(await readFile(join(dir, 'data', 'demo-quests.json'), 'utf8'));
    assert.equal(saved[0].workPackageId, 1234);
    const todo = await fetch(`${base}/api/todos`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Quest-Board': '1', Origin: base },
      body: JSON.stringify({ title: '寫週報' }),
    });
    assert.equal(todo.status, 201);
    await todo.text();
    const todos = JSON.parse(await readFile(join(dir, 'data', 'demo-todos.json'), 'utf8'));
    assert.equal(todos[0].title, '寫週報');
  });
});
test('demo mode starts with default hall members and stores changes in dataDir', async () => {
  await runServer({ mode: 'demo' }, async (base, dir) => {
    const now = new Date();
    const pad = value => String(value).padStart(2, '0');
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const hall = await (await fetch(`${base}/api/hall?date=${today}`)).json();
    assert.equal(hall.members.length, 5);
    assert.deepEqual([...new Set(hall.members.map(member => member.status))].sort(), ['idle', 'resting', 'working']);
    const added = await fetch(`${base}/api/hall/members`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Quest-Board': '1', Origin: base },
      body: JSON.stringify({ userId: 15 }),
    });
    assert.equal(added.status, 200);
    await added.text();
    const saved = JSON.parse(await readFile(join(dir, 'data', 'demo-hall.json'), 'utf8'));
    assert.deepEqual(saved.map(member => member.userId), [1, 11, 12, 13, 14, 15]);
  });
});
test('live mode reports source errors as JSON and never prints the token', async () => {
  const closed = await freePort();
  const output = await runServer({ mode: 'live', baseUrl: `http://127.0.0.1:${closed}/`, apiToken: 'FAKE_TOKEN_123' }, async base => {
    assert.deepEqual(await (await fetch(`${base}/api/health`)).json(), { status: 'ok', mode: 'live' });
    assert.deepEqual(await (await fetch(`${base}/api/config`)).json(), { dailyTargetHours: 8, openProjectUrl: `http://127.0.0.1:${closed}` });
    const response = await fetch(`${base}/api/me`);
    const body = await response.text();
    assert.equal(response.status, 502);
    assert.equal(JSON.parse(body).error.code, 'network');
    assert.ok(!body.includes('FAKE_TOKEN_123'));
  });
  assert.ok(!output.includes('FAKE_TOKEN_123'));
});

test('demo startup stores profiles separately from live profiles and serves shared member IDs', async () => {
  await runServer({ mode: 'demo' }, async (base, dir) => {
    const members = await (await fetch(`${base}/api/members`)).json();
    assert.equal(members.length, 5);
    const userId = members[0].userId;
    const response = await fetch(`${base}/api/members/${userId}/profile`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Quest-Board': '1', Origin: base },
      body: JSON.stringify({ note: '示例個人註記', levels: Array(9).fill(0) }),
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).note, '示例個人註記');
    const saved = JSON.parse(await readFile(join(dir, 'data', 'demo-member-profiles.json'), 'utf8'));
    assert.deepEqual(saved, [{ userId, levels: Array(9).fill(0), note: '示例個人註記' }]);
    await assert.rejects(readFile(join(dir, 'data', 'member-profiles.json')), { code: 'ENOENT' });
  });
});

test('live member profiles use the live file without reading OpenProject', async () => {
  const closed = await freePort();
  await runServer({ mode: 'live', baseUrl: `http://127.0.0.1:${closed}/`, apiToken: 'FAKE_TOKEN_123' }, async (base, dir) => {
    const dataDir = join(dir, 'data');
    await mkdir(dataDir, { recursive: true });
    await writeFile(join(dataDir, 'hall.json'), JSON.stringify([{ userId: 11, name: 'Live member' }]));
    assert.deepEqual(await (await fetch(`${base}/api/members`)).json(), [{ userId: 11, name: 'Live member' }]);
    const response = await fetch(`${base}/api/members/11/profile`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Quest-Board': '1', Origin: base },
      body: JSON.stringify({ note: 'Live note' }),
    });
    assert.equal(response.status, 200);
    await response.text();
    assert.deepEqual(JSON.parse(await readFile(join(dataDir, 'member-profiles.json'), 'utf8')), [
      { userId: 11, levels: Array(9).fill(null), note: 'Live note' },
    ]);
    await assert.rejects(readFile(join(dataDir, 'demo-member-profiles.json')), { code: 'ENOENT' });
  });
});

test('demo assembles independent three-page recent events and ignores Gitea credentials',async()=>{
 await runServer({mode:'demo',gitea:{baseUrl:'invalid',apiToken:'DEMO_ONLY_SENTINEL'}},async base=>{
  for(const category of ['pending','history']){
   const result=await (await fetch(`${base}/api/recent-events?category=${category}&page=3`)).json();
   assert.equal(result.page,3);assert.ok(result.total>=21);assert.ok(result.items.length>0);
  }
  const config=await (await fetch(`${base}/api/config`)).json();
  assert.equal(Object.hasOwn(config,'gitea'),false);
 });
});
test('live starts without Gitea configuration and reports only recent events unavailable',async()=>{
 await runServer({mode:'live',baseUrl:'https://op.example',apiToken:'FAKE_OP_TOKEN'},async base=>{
  assert.equal((await fetch(`${base}/api/health`)).status,200);
  const response=await fetch(`${base}/api/recent-events`);assert.equal(response.status,503);
  assert.equal((await response.json()).error.code,'gitea_not_configured');
 });
});

test('demo recent events exercise all review states and participation in both categories', async () => {
  const {createDemoRecentEventsSource} = await import('../server/demo-recent-events.mjs');
  const source = createDemoRecentEventsSource();
  const pending = await source.list();
  assert.deepEqual([...new Set(pending.items.map(item=>item.reviewStatus))].sort(),['approved','changes_requested','unreviewed','waiting_review']);
  assert.ok(pending.items.some(item=>item.waitingForMyReply && item.involved));
  assert.ok(pending.items.some(item=>!item.waitingForMyReply));
  for (const category of ['pending','history']) {
    const result = await source.list({category});
    assert.ok(result.items.some(item=>item.involved));
    assert.ok(result.items.some(item=>!item.involved));
    if (category==='history') {
      assert.ok(result.items.every(item=>item.reviewStatus===null));
      assert.ok(result.items.every(item=>item.waitingForMyReply===false));
    }
  }
});
