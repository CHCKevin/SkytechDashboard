import { expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import AbilityRadar from './AbilityRadar.svelte';

test('unassessed abilities differ from assessed zero and incomplete charts have no filled polygon', async () => {
  const onedit = vi.fn();
  const { container } = render(AbilityRadar, { levels: [0, ...Array(8).fill(null)], onedit });
  expect(screen.getByText('程式表達力').textContent).toBeTruthy();
  expect(screen.getByText('L0')).toBeTruthy();
  expect(screen.getAllByText('未評估')).toHaveLength(8);
  expect(container.querySelector('.radar-area')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: /編輯能力評估/ }));
  expect(onedit).toHaveBeenCalledOnce();
});

test('complete assessments draw nine values against a fixed L6 outer ring', () => {
  const { container } = render(AbilityRadar, { levels: Array(9).fill(3), onedit: vi.fn() });
  expect(container.querySelector('.radar-area').getAttribute('points').split(' ')).toHaveLength(9);
  expect(screen.getByText(/L0–L6/)).toBeTruthy();
});
