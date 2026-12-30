import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import RecentEventsTab from './RecentEventsTab.svelte';
import { createReviewPages } from '../lib/reviewPages.js';
vi.mock('../lib/api.js', () => ({ listRecentEvents: vi.fn() }));
import { listRecentEvents } from '../lib/api.js';

const data = (category = 'pending', page = 1, total = 21) => ({
  category, page, pageSize: 10, total, totalPages: Math.ceil(total / 10),
  items: total ? [{
    id: 1, number: 7, title: `${category} event ${page}`, repository: 'team/repo', author: 'Alice',
    status: category === 'pending' ? 'pending' : 'merged', updatedAt: '2026-12-01T10:00:00Z',
    url: 'https://gitea.example/team/repo/pulls/7',
  }] : [],
});

beforeEach(() => {
  vi.clearAllMocks();
  listRecentEvents.mockImplementation((category, page) => Promise.resolve(data(category, page)));
});

test('preload and navigation share one request and returning renders cached rows', async () => {
  const pages = createReviewPages();
  let finish;
  listRecentEvents.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const preload = pages.warm('pending', 1);
  const first = render(RecentEventsTab, { pages });
  finish(data());
  await preload;
  await screen.findByText('pending event 1');
  first.unmount();
  render(RecentEventsTab, { pages });
  expect(screen.getByText('pending event 1')).toBeTruthy();
  expect(listRecentEvents).toHaveBeenCalledTimes(1);
});

test('expired page stays readable while fetching, then updates in place', async () => {
  let time = 0;
  const pages = createReviewPages(() => time);
  await pages.warm('pending', 1);
  time = 30001;
  let finish;
  listRecentEvents.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  render(RecentEventsTab, { pages });
  expect(screen.getByText('pending event 1')).toBeTruthy();
  expect(screen.getByText('更新中…')).toBeTruthy();
  const updated = data();
  updated.items[0].title = 'updated PR';
  finish(updated);
  await screen.findByText('updated PR');
  time += 120001;
  expect(pages.peek('pending', 1)).toBeUndefined();
});

test('refresh invalidates pending prefetch and a failed preload can be retried', async () => {
  const pages = createReviewPages();
  let finish;
  listRecentEvents.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const preload = pages.warm('pending', 1);
  await pages.read('pending', 1, true);
  finish(data('pending', 1, 0));
  await preload;
  expect(pages.peek('pending', 1).total).toBe(21);
  listRecentEvents.mockRejectedValueOnce(Error('offline'));
  await pages.warm('history', 1);
  expect((await pages.read('history', 1)).category).toBe('history');
});

test('lists author/status/safe link, pages and resets category and refresh to first page', async () => {
  render(RecentEventsTab);
  const link = await screen.findByRole('link', { name: 'pending event 1' });
  expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  expect(link.getAttribute('target')).toBe('_blank');
  expect(screen.getByText('Alice')).toBeTruthy();
  expect(screen.getByText(/team\/repo #7/)).toBeTruthy();
  expect(screen.getByRole('button', { name: '上一頁' }).disabled).toBe(true);
  await userEvent.click(screen.getByRole('button', { name: '下一頁' }));
  await screen.findByText('pending event 2');
  await userEvent.click(screen.getByRole('tab', { name: '已合併／已關閉' }));
  await screen.findByText('history event 1');
  await userEvent.click(screen.getByRole('button', { name: '下一頁' }));
  await screen.findByText('history event 2');
  await userEvent.click(screen.getByRole('button', { name: '重新整理' }));
  await vi.waitFor(() => expect(listRecentEvents).toHaveBeenLastCalledWith('history', 1, { refresh: true }));
});

test('late category responses cannot overwrite a newer selection', async () => {
  let resolve;
  listRecentEvents.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  render(RecentEventsTab);
  await userEvent.click(screen.getByRole('tab', { name: '已合併／已關閉' }));
  await screen.findByText('history event 1');
  resolve(data());
  await vi.waitFor(() => expect(screen.queryByText('pending event 1')).toBeNull());
});

test('errors retry and empty results have no invalid page counter', async () => {
  listRecentEvents.mockRejectedValueOnce(Error('來源失敗')).mockResolvedValueOnce(data('pending', 1, 0));
  render(RecentEventsTab);
  await screen.findByRole('alert');
  await userEvent.click(screen.getByRole('button', { name: '重試' }));
  await screen.findByText('目前沒有任務審核');
  expect(screen.queryByText(/第 1 \/ 0 頁/)).toBeNull();
});

test('shrunk data refetches the last page once', async () => {
  render(RecentEventsTab);
  await screen.findByText('pending event 1');
  await userEvent.click(screen.getByRole('button', { name: '下一頁' }));
  await screen.findByText('pending event 2');
  listRecentEvents.mockImplementation((category, page) => Promise.resolve(data(category, page, 11)));
  await userEvent.click(screen.getByRole('button', { name: '下一頁' }));
  await vi.waitFor(() => expect(listRecentEvents).toHaveBeenLastCalledWith('pending', 2, { refresh: false }));
});

test('loading hides stale rows, disables pagination and allows a newer category selection', async () => {
  let resolvePage;
  render(RecentEventsTab);
  await screen.findByText('pending event 1');
  listRecentEvents.mockImplementationOnce(() => new Promise(done => { resolvePage = done; }));
  await userEvent.click(screen.getByRole('button', { name: '下一頁' }));
  expect(screen.queryByText('pending event 1')).toBeNull();
  expect(screen.getByRole('button', { name: '下一頁' }).disabled).toBe(true);
  expect(screen.getByRole('button', { name: '上一頁' }).disabled).toBe(true);
  await userEvent.click(screen.getByRole('tab', { name: '已合併／已關閉' }));
  await screen.findByText('history event 1');
  resolvePage(data('pending', 2));
  await vi.waitFor(() => expect(screen.queryByText('pending event 2')).toBeNull());
});

test('leaving invalidates late responses and reentering starts with pending page one', async () => {
  let resolve;
  listRecentEvents.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  const first = render(RecentEventsTab);
  first.unmount();
  render(RecentEventsTab);
  await screen.findByText('pending event 1');
  resolve(data('history', 3));
  await vi.waitFor(() => expect(screen.queryByText('history event 3')).toBeNull());
  expect(listRecentEvents).toHaveBeenLastCalledWith('pending', 1, { refresh: false });
});

test('last page disables next and renders all ten received rows with local update time', async () => {
  const result = data('pending', 1, 10);
  result.items = Array.from({ length: 10 }, (_, index) => ({
    ...result.items[0], id: index + 1, title: `事件 ${index + 1}`,
  }));
  listRecentEvents.mockResolvedValue(result);
  render(RecentEventsTab);
  await screen.findByText('事件 10');
  expect(screen.getAllByRole('link')).toHaveLength(10);
  expect(screen.getByRole('button', { name: '下一頁' }).disabled).toBe(true);
  const localTime = new Date(result.items[0].updatedAt).toLocaleString();
  const subtitles = document.querySelectorAll('.recent-events small');
  expect(subtitles).toHaveLength(10);
  for (const subtitle of subtitles) expect(subtitle.textContent).toContain(localTime);
});

test('shrinking to zero on a later page resets page one and disables both controls', async () => {
  render(RecentEventsTab);
  await screen.findByText('pending event 1');
  await userEvent.click(screen.getByRole('button', { name: '下一頁' }));
  await screen.findByText('pending event 2');
  listRecentEvents.mockResolvedValue(data('pending', 3, 0));
  await userEvent.click(screen.getByRole('button', { name: '下一頁' }));
  await screen.findByText('目前沒有任務審核');
  expect(screen.getByRole('button', { name: '上一頁' }).disabled).toBe(true);
  expect(screen.getByRole('button', { name: '下一頁' }).disabled).toBe(true);
});

test('pending review summaries and accessible participation reasons render without changing history states', async () => {
  const result = data('pending', 1, 4);
  result.items = ['waiting_review', 'changes_requested', 'unreviewed', 'approved'].map((reviewStatus, index) => ({
    ...result.items[0], id: index + 1, title: `review ${index}`, reviewStatus,
    involved: index === 0, involvementReasons: index === 0 ? ['review_requested'] : [],
  }));
  listRecentEvents.mockResolvedValueOnce(result);
  render(RecentEventsTab);
  await screen.findByText('已核准／待合併');
  for (const label of ['等待審核', '變更請求', '無人審核']) expect(screen.getByText(label)).toBeTruthy();
  expect(screen.getByLabelText('我有參與：受邀審核')).toBeTruthy();
  expect(screen.getAllByText('我有參與')).toHaveLength(1);
  const history = data('history');
  history.items[0] = { ...history.items[0], involved: true, involvementReasons: ['commented'], reviewStatus: null };
  listRecentEvents.mockResolvedValueOnce(history);
  await userEvent.click(screen.getByRole('tab', { name: '已合併／已關閉' }));
  await screen.findByText('已合併');
  expect(screen.getByLabelText('我有參與：曾留言')).toBeTruthy();
  expect(screen.queryByText('無人審核')).toBeNull();
});

test('renders 等我回覆 directly below 我有參與 only when waitingForMyReply is true', async () => {
  const result = data('pending', 1, 2);
  result.items = [
    { ...result.items[0], id: 1, title: 'needs reply', reviewStatus: 'waiting_review', involved: true, involvementReasons: ['review_requested'], waitingForMyReply: true },
    { ...result.items[0], id: 2, title: 'already replied', reviewStatus: 'approved', involved: true, involvementReasons: ['review_requested', 'reviewed'], waitingForMyReply: false },
  ];
  listRecentEvents.mockResolvedValueOnce(result);
  render(RecentEventsTab);
  await screen.findByText('needs reply');
  const waitingBadges = screen.getAllByText('等我回覆');
  expect(waitingBadges).toHaveLength(1);
  const firstRow = screen.getByText('needs reply').closest('tr');
  const badges = firstRow.querySelectorAll('.event-badges > span');
  expect([...badges].map(node => node.textContent)).toEqual(['我有參與', '等我回覆']);
  const secondRow = screen.getByText('already replied').closest('tr');
  expect(secondRow.textContent).toContain('我有參與');
  expect(secondRow.textContent).not.toContain('等我回覆');

  const history = data('history');
  history.items[0] = { ...history.items[0], involved: true, involvementReasons: ['review_requested'], reviewStatus: null, waitingForMyReply: false };
  listRecentEvents.mockResolvedValueOnce(history);
  await userEvent.click(screen.getByRole('tab', { name: '已合併／已關閉' }));
  await screen.findByText('已合併');
  expect(screen.queryByText('等我回覆')).toBeNull();
});
