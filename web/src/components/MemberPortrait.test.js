import { expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import MemberPortrait from './MemberPortrait.svelte';

const viewport = () => screen.getByRole('group', { name: /拖曳旋轉.*角色/ });
const turnRight = () => screen.getByRole('button', { name: '向右旋轉角色' });
const turnLeft = () => screen.getByRole('button', { name: '向左旋轉角色' });
const facing = () => screen.getByRole('status', { name: '角色朝向' }).textContent;

test('left/right controls wrap eight directions and front reset restores the same artwork', async () => {
  const { container } = render(MemberPortrait, { userId: 7, name: '小華' });
  const front = container.querySelector('canvas').dataset.direction;
  expect(facing()).toBe('正面');
  await userEvent.click(turnLeft());
  expect(facing()).toBe('左前');
  expect(container.querySelector('canvas').dataset.direction).not.toBe(front);
  await userEvent.click(turnRight());
  expect(facing()).toBe('正面');
  for (let index = 0; index < 4; index++) await userEvent.click(turnRight());
  expect(facing()).toBe('背面');
  await userEvent.click(screen.getByRole('button', { name: '角色回到正面' }));
  expect(facing()).toBe('正面');
  expect(container.querySelector('canvas').dataset.direction).toBe(front);
});

test('horizontal drag captures pointer and continues outside the stage, then stops on release', async () => {
  render(MemberPortrait, { userId: 7, name: '小華' });
  const stage = viewport();
  const capture = vi.fn();
  const release = vi.fn();
  stage.setPointerCapture = capture;
  stage.hasPointerCapture = () => true;
  stage.releasePointerCapture = release;
  await fireEvent.pointerDown(stage, { clientX: 100, clientY: 100, pointerId: 9, button: 0, isPrimary: true });
  await fireEvent.pointerMove(stage, { clientX: 190, clientY: 100, pointerId: 9 });
  expect(capture).toHaveBeenCalledWith(9);
  expect(facing()).not.toBe('正面');
  await fireEvent.pointerUp(stage, { pointerId: 9 });
  expect(release).toHaveBeenCalledWith(9);
  const stopped = facing();
  await fireEvent.pointerMove(stage, { clientX: 350, clientY: 100, pointerId: 9 });
  expect(facing()).toBe(stopped);
});

test('vertical movement, secondary pointers and cancelled drags cannot rotate unexpectedly', async () => {
  render(MemberPortrait, { userId: 7, name: '小華' });
  const stage = viewport();
  stage.setPointerCapture = vi.fn();
  await fireEvent.pointerDown(stage, { clientX: 100, clientY: 100, pointerId: 1, button: 0, isPrimary: true });
  await fireEvent.pointerMove(stage, { clientX: 100, clientY: 250, pointerId: 1 });
  expect(facing()).toBe('正面');
  await fireEvent.pointerMove(stage, { clientX: 300, pointerId: 2 });
  expect(facing()).toBe('正面');
  await fireEvent.pointerCancel(stage, { pointerId: 1 });
  await fireEvent.pointerMove(stage, { clientX: 300, pointerId: 1 });
  expect(facing()).toBe('正面');
  await fireEvent.pointerDown(stage, { clientX: 100, pointerId: 2, button: 2, isPrimary: true });
  await fireEvent.pointerMove(stage, { clientX: 300, pointerId: 2 });
  expect(facing()).toBe('正面');
});

test('changing the member resets rotation and the controls work with a keyboard', async () => {
  const view = render(MemberPortrait, { userId: 7, name: '小華' });
  turnRight().focus();
  await userEvent.keyboard('{Enter}');
  expect(facing()).toBe('右前');
  await view.rerender({ userId: 12, name: '小美' });
  expect(facing()).toBe('正面');
  expect(viewport().getAttribute('aria-label')).toContain('小美');
});
