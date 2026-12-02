import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createMemberProfileStore, MemberProfileStoreError } from '../server/member-profiles.mjs';

async function withFile(run) {
  const dir = await mkdtemp(join(tmpdir(), 'member-profiles-'));
  try { await run(join(dir, 'profiles.json'), dir); }
  finally { await rm(dir, { recursive: true, force: true }); }
}

test('missing profiles return independent defaults with null distinct from L0', async () => {
  await withFile(async path => {
    const store = createMemberProfileStore(path);
    const profile = await store.get(11);
    assert.deepEqual(profile, { userId: 11, levels: Array(9).fill(null), note: '' });
    profile.levels[0] = 6;
    assert.equal((await store.get(12)).levels[0], null);
    assert.equal((await store.get(11)).levels[0], null);
  });
});

test('partial updates persist across store reloads and isolate member identities', async () => {
  await withFile(async path => {
    const store = createMemberProfileStore(path);
    const levels = [0, 1, 2, 3, 4, 5, 6, null, 0];
    await store.update(11, { levels });
    await store.update(12, { note: '另一位' });
    assert.deepEqual(await store.update(11, { note: '第一行\n第二行' }), { userId: 11, levels, note: '第一行\n第二行' });
    assert.deepEqual(await createMemberProfileStore(path).get(11), { userId: 11, levels, note: '第一行\n第二行' });
    assert.deepEqual(await store.get(12), { userId: 12, levels: Array(9).fill(null), note: '另一位' });
    await store.update(11, { note: '' });
    assert.equal((await store.get(11)).note, '');
  });
});

test('concurrent partial updates preserve both fields and leave no temporary files', async () => {
  await withFile(async (path, dir) => {
    const store = createMemberProfileStore(path);
    await Promise.all([
      store.update(11, { levels: Array(9).fill(6) }),
      store.update(11, { note: '並行註記' }),
      store.update(12, { note: '其他成員' }),
    ]);
    assert.deepEqual(await store.get(11), { userId: 11, levels: Array(9).fill(6), note: '並行註記' });
    assert.deepEqual(await readdir(dir), ['profiles.json']);
  });
});

test('corrupt and malformed saved profiles are reported without being overwritten', async () => {
  await withFile(async path => {
    const store = createMemberProfileStore(path);
    const valid = { userId: 11, levels: Array(9).fill(null), note: '' };
    const records = [
      '{broken', '{}', JSON.stringify([null]),
      JSON.stringify([{ ...valid, userId: 0 }]),
      JSON.stringify([{ ...valid, levels: Array(8).fill(null) }]),
      JSON.stringify([{ ...valid, levels: Array(9).fill(7) }]),
      JSON.stringify([{ ...valid, levels: Array(9).fill(1.5) }]),
      JSON.stringify([{ ...valid, note: 'a'.repeat(4001) }]),
      JSON.stringify([{ ...valid, unexpected: true }]),
      JSON.stringify([valid, valid]),
    ];
    for (const content of records) {
      await writeFile(path, content);
      await assert.rejects(store.get(11), MemberProfileStoreError);
      await assert.rejects(store.update(11, { note: '不能覆蓋' }), MemberProfileStoreError);
      assert.equal(await readFile(path, 'utf8'), content);
    }
  });
});
