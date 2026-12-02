import { createJsonListFile } from './json-store.mjs';
import { parseMemberProfileInput, parsePathId } from './validate.mjs';

export class MemberProfileStoreError extends Error {
  constructor() {
    super('公會成員資料檔案格式錯誤，請檢查 data 目錄下的 member-profiles 檔案');
    this.name = 'MemberProfileStoreError';
    this.code = 'member_profiles_corrupt';
  }
}

const emptyProfile = userId => ({ userId, levels: Array(9).fill(null), note: '' });

// 與名單分開保存：離開大廳不刪除評估，重新加入相同 userId 可繼續使用。
export function createMemberProfileStore(path) {
  const file = createJsonListFile(path, { corrupt: () => new MemberProfileStoreError() });
  const { write, exclusive } = file;

  async function read() {
    const list = await file.read();
    const ids = new Set();
    for (const item of list) {
      try {
        if (!item || typeof item !== 'object' || Array.isArray(item)
          || Object.keys(item).length !== 3 || !Object.hasOwn(item, 'levels') || !Object.hasOwn(item, 'note')
          || !Number.isInteger(item.userId) || ids.has(item.userId)) throw new Error();
        parsePathId(String(item.userId), 'userId');
        parseMemberProfileInput({ levels: item.levels, note: item.note });
      } catch {
        throw new MemberProfileStoreError();
      }
      ids.add(item.userId);
    }
    return list;
  }

  return {
    get: userId => exclusive(async () => (await read()).find(item => item.userId === userId) ?? emptyProfile(userId)),
    update: (userId, patch) => exclusive(async () => {
      parsePathId(String(userId), 'userId');
      const fields = parseMemberProfileInput(patch);
      const list = await read();
      let item = list.find(profile => profile.userId === userId);
      if (!item) {
        item = emptyProfile(userId);
        list.push(item);
      }
      Object.assign(item, fields);
      await write(list);
      return item;
    }),
  };
}
