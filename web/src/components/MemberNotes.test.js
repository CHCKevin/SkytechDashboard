import { expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import MemberNotes from './MemberNotes.svelte';

test('notes edit keeps newlines, cancel drops draft and failed saves retain text', async () => {
  const onsubmit = vi.fn().mockRejectedValue(new Error('無法儲存註記'));
  render(MemberNotes, { note: '第一行\n第二行', onsubmit });
  await userEvent.click(screen.getByRole('button', { name: '編輯個人註記' }));
  const input = screen.getByRole('textbox', { name: '個人註記' });
  expect(input.value).toBe('第一行\n第二行');
  expect(input.maxLength).toBe(4000);
  await userEvent.type(input, '\n新內容');
  await userEvent.click(screen.getByRole('button', { name: '儲存註記' }));
  expect(onsubmit).toHaveBeenCalledWith({ note: '第一行\n第二行\n新內容' });
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', '無法儲存註記');
  expect(input.value).toContain('新內容');
  await userEvent.click(screen.getByRole('button', { name: '取消' }));
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getByRole('button', { name: '編輯個人註記' }).textContent).not.toContain('新內容');
});
