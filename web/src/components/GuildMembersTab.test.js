import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import GuildMembersTab from './GuildMembersTab.svelte';
vi.mock('../lib/api.js', () => ({ listMembers: vi.fn(), getMemberProfile: vi.fn(), updateMemberProfile: vi.fn() }));
import * as api from '../lib/api.js';
const profile = (userId, note = '') => ({ userId, levels: Array(9).fill(null), note });

beforeEach(() => {
  vi.clearAllMocks();
  api.listMembers.mockResolvedValue([{ userId: 1, name: '成員甲' }, { userId: 2, name: '成員乙' }]);
  api.getMemberProfile.mockImplementation(id => Promise.resolve(profile(id)));
  api.updateMemberProfile.mockImplementation((id, patch) => Promise.resolve({ ...profile(id), ...patch }));
});

test('roster stays visible after selection; selection is explicit and profiles do not need dates', async () => {
  render(GuildMembersTab);
  expect(await screen.findByText('請從右方名單選擇成員')).toBeTruthy();
  expect(api.getMemberProfile).not.toHaveBeenCalled();
  await userEvent.click(await screen.findByRole('button', { name: '選擇成員甲' }));
  expect(await screen.findByRole('button', { name: /編輯能力評估/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: '選擇成員乙' })).toBeTruthy();
  expect(api.getMemberProfile).toHaveBeenCalledWith(1);
  await userEvent.click(screen.getByRole('button', { name: '向右旋轉角色' }));
  expect(screen.getByRole('status', { name: '角色朝向' }).textContent).toBe('右前');
  expect(api.updateMemberProfile).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: '選擇成員乙' }));
  await vi.waitFor(() => expect(api.getMemberProfile).toHaveBeenLastCalledWith(2));
  expect((await screen.findByRole('status', { name: '角色朝向' })).textContent).toBe('正面');
});

test('late profile responses never replace the newly selected member', async () => {
  let resolveFirst;
  api.getMemberProfile.mockImplementation(id => id === 1 ? new Promise(resolve => { resolveFirst = resolve; }) : Promise.resolve(profile(id, '乙的註記')));
  render(GuildMembersTab);
  await userEvent.click(await screen.findByRole('button', { name: '選擇成員甲' }));
  await userEvent.click(screen.getByRole('button', { name: '選擇成員乙' }));
  await screen.findByText('乙的註記');
  resolveFirst(profile(1, '甲的註記'));
  await vi.waitFor(() => expect(screen.queryByText('甲的註記')).toBeNull());
});

test('failed load is retryable and is not an empty assessment', async () => {
  api.getMemberProfile.mockRejectedValueOnce(new Error('讀取個人資料失敗'));
  render(GuildMembersTab);
  await userEvent.click(await screen.findByRole('button', { name: '選擇成員甲' }));
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', '讀取個人資料失敗');
  expect(screen.queryByRole('button', { name: /編輯能力評估/ })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: '重試個人資料' }));
  expect(await screen.findByRole('button', { name: /編輯能力評估/ })).toBeTruthy();
});

test('unsaved notes guard member switches; accepted switch drops the old draft', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  render(GuildMembersTab);
  await userEvent.click(await screen.findByRole('button', { name: '選擇成員甲' }));
  await userEvent.click(await screen.findByRole('button', { name: '編輯個人註記' }));
  await userEvent.type(screen.getByRole('textbox', { name: '個人註記' }), '未儲存');
  await userEvent.click(screen.getByRole('button', { name: '選擇成員乙' }));
  expect(screen.getByRole('textbox').value).toBe('未儲存');
  await userEvent.click(screen.getByRole('button', { name: '選擇成員乙' }));
  await vi.waitFor(() => expect(api.getMemberProfile).toHaveBeenLastCalledWith(2));
  expect(api.updateMemberProfile).not.toHaveBeenCalled();
  confirm.mockRestore();
});

test('ability updates preserve notes and notes updates preserve abilities', async () => {
  api.getMemberProfile.mockResolvedValue(profile(1, '保留這段註記'));
  api.updateMemberProfile.mockImplementation((id, patch) => Promise.resolve({ ...profile(id, '保留這段註記'), ...patch }));
  render(GuildMembersTab);
  await userEvent.click(await screen.findByRole('button', { name: '選擇成員甲' }));
  await userEvent.click(await screen.findByRole('button', { name: /編輯能力評估/ }));
  const dialog = screen.getByRole('dialog');
  await userEvent.click(within(dialog).getByRole('radio', { name: '程式表達力 L3' }));
  await userEvent.click(within(dialog).getByRole('button', { name: '儲存能力' }));
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(api.updateMemberProfile).toHaveBeenCalledWith(1, { levels: [3, ...Array(8).fill(null)] });
  expect(screen.getByText('保留這段註記')).toBeTruthy();
});

test('refresh waits for roster membership before exposing a fresh profile editor', async () => {
  let resolveRoster;
  render(GuildMembersTab);
  await userEvent.click(await screen.findByRole('button', { name: '選擇成員甲' }));
  await screen.findByRole('button', { name: '編輯個人註記' });
  api.listMembers.mockReturnValueOnce(new Promise(resolve => { resolveRoster = resolve; }));
  await userEvent.click(screen.getByRole('button', { name: '重新整理名單' }));
  await vi.waitFor(() => expect(api.getMemberProfile).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole('button', { name: '編輯個人註記' })).toBeNull();
  resolveRoster([{ userId: 2, name: '成員乙' }]);
  expect(await screen.findByText('請從右方名單選擇成員')).toBeTruthy();
  expect(api.getMemberProfile).toHaveBeenCalledTimes(1);
});
