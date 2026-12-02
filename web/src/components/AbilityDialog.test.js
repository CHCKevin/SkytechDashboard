import { expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import AbilityDialog from './AbilityDialog.svelte';

test('matrix allows one level per dimension and sends only levels', async () => {
  const onsubmit = vi.fn(async () => {});
  render(AbilityDialog, { initial: Array(9).fill(null), name: '測試成員', onsubmit, oncancel: vi.fn() });
  expect(screen.getAllByRole('radio')).toHaveLength(63);
  await userEvent.click(screen.getByRole('radio', { name: '程式表達力 L2' }));
  await userEvent.click(screen.getByRole('radio', { name: '程式表達力 L4' }));
  expect(screen.getByRole('radio', { name: '程式表達力 L2' }).checked).toBe(false);
  await userEvent.click(screen.getByRole('button', { name: '儲存能力' }));
  expect(onsubmit).toHaveBeenCalledWith({ levels: [4, ...Array(8).fill(null)] });
});

test('clear restores unassessed; failed saves keep the draft and error', async () => {
  const onsubmit = vi.fn().mockRejectedValue(new Error('儲存失敗'));
  render(AbilityDialog, { initial: Array(9).fill(0), name: '測試成員', onsubmit, oncancel: vi.fn() });
  await userEvent.click(screen.getByRole('button', { name: '清除程式表達力' }));
  await userEvent.click(screen.getByRole('button', { name: '儲存能力' }));
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', '儲存失敗');
  expect(onsubmit.mock.calls[0][0].levels[0]).toBeNull();
  expect(screen.getByRole('radio', { name: '架構設計力 L0' }).checked).toBe(true);
});

test('cancel and Escape do not submit and pending writes cannot cancel', async () => {
  const oncancel = vi.fn();
  const onsubmit = vi.fn(() => new Promise(() => {}));
  render(AbilityDialog, { initial: Array(9).fill(null), name: '測試成員', onsubmit, oncancel });
  await fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
  expect(oncancel).toHaveBeenCalledOnce();
  await userEvent.click(screen.getByRole('radio', { name: '程式表達力 L0' }));
  await userEvent.click(screen.getByRole('button', { name: '儲存能力' }));
  await fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
  expect(oncancel).toHaveBeenCalledOnce();
});

test('dialog closes before returning focus to its opener', async () => {
  const opener = document.createElement('button');
  opener.textContent = '開啟能力';
  document.body.append(opener);
  opener.focus();
  const { unmount } = render(AbilityDialog, { initial: Array(9).fill(null), name: '測試成員', onsubmit: vi.fn(), oncancel: vi.fn() });
  const dialog = screen.getByRole('dialog');
  // An open native modal makes background controls inert. Emulate that constraint
  // because jsdom does not enforce it when a program calls HTMLElement.focus().
  const focus = vi.spyOn(opener, 'focus').mockImplementation(() => { expect(dialog.open).toBe(false); });
  try { await unmount(); expect(focus).toHaveBeenCalledOnce(); }
  finally { focus.mockRestore(); opener.remove(); }
});
