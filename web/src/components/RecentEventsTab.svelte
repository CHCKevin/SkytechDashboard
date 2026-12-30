<script>
  import { useOffice } from '../lib/theme.js';
  const office = useOffice();
  import { onMount, onDestroy } from 'svelte';
  import { createReviewPages } from '../lib/reviewPages.js';
  let { pages = createReviewPages() } = $props();
  let prefetchTimer;
  let category = $state('pending');
  let page = $state(1);
  let result = $state(null);
  let loading = $state(true);
  let error = $state('');
  let generation = 0;
  const labels = { pending: '待處理', merged: '已合併', closed: '已關閉', waiting_review: '等待審核', changes_requested: '變更請求', unreviewed: '無人審核', approved: '已核准／待合併' };
  const reasons = { author: '建立者', assignee: '受指派', review_requested: '受邀審核', reviewed: '曾提交審核', commented: '曾留言' };

  async function load(refresh = false, adjusted = false) {
    const current = ++generation;
    loading = true;
    error = '';
    clearTimeout(prefetchTimer);
    result = adjusted ? null : pages.peek(category, page);
    try {
      const response = await pages.read(category, page, refresh);
      if (current !== generation) return;
      if (!adjusted && response.totalPages > 0 && page > response.totalPages) {
        page = response.totalPages;
        return load(false, true);
      }
      if (response.total === 0) page = 1;
      result = response;
      prefetchTimer = setTimeout(async () => {
        if (document.hidden) return;
        if (page < response.totalPages) await pages.warm(category, page + 1);
        if (current === generation && category === 'pending' && page === 1 && !document.hidden) {
          pages.warm('history', 1);
        }
      }, 350);
    } catch (failure) {
      if (current === generation) {
        result = null;
        error = failure.message;
      }
    } finally {
      if (current === generation) loading = false;
    }
  }
  function select(next) {
    if (category === next) return;
    category = next;
    page = 1;
    load();
  }
  function turn(next) { page = next; load(); }
  function refresh() { page = 1; load(true); }
  onMount(() => {
    load();
    const resume = () => {
      if (!document.hidden && !loading && !error) load();
    };
    document.addEventListener('visibilitychange', resume);
    return () => document.removeEventListener('visibilitychange', resume);
  });
  onDestroy(() => { generation++; clearTimeout(prefetchTimer); });
</script>

<section class="parchment recent-events" aria-label={$office ? 'PR 審核' : '任務審核'}>
  <div class="events-toolbar">
    <div role="tablist" aria-label="審核分類" class="events-tabs">
      <button role="tab" class="btn" aria-selected={category === 'pending'} onclick={() => select('pending')}>待處理</button>
      <button role="tab" class="btn" aria-selected={category === 'history'} onclick={() => select('history')}>已合併／已關閉</button>
    </div>
    <button class="btn" onclick={refresh} disabled={loading}>{loading && result ? '更新中…' : '重新整理'}</button>
  </div>
  {#if loading && !result}
    <p role="status">{$office ? '讀取 PR 審核中…' : '讀取任務審核中…'}</p>
  {:else if error}
    <p role="alert">{error}</p>
    <button class="btn" onclick={() => load()}>重試</button>
  {:else if result && result.total === 0}
    <p>{$office ? '目前沒有 PR 審核' : '目前沒有任務審核'}</p>
  {:else if result}
    <table>
      <thead><tr><th>標題</th><th>提交人員</th><th>狀態</th></tr></thead>
      <tbody>
        {#each result.items as item (item.id)}
          <tr>
            <td class="event-main">
              <div class="event-summary">
                <a class="event-title" href={item.url} title={item.title} target="_blank" rel="noopener noreferrer">{item.title}</a>
                <small title={`${item.repository} #${item.number} · ${new Date(item.updatedAt).toLocaleString()}`}>{item.repository} #{item.number} · {new Date(item.updatedAt).toLocaleString()}</small>
              </div>
              {#if item.involved || item.waitingForMyReply}
                <div class="event-badges">
                  {#if item.involved}
                    <span class="participation" aria-label={`我有參與：${(item.involvementReasons || []).map(reason => reasons[reason]).filter(Boolean).join('、')}`}>我有參與</span>
                  {/if}
                  {#if item.waitingForMyReply}
                    <span class="waiting-reply">等我回覆</span>
                  {/if}
                </div>
              {/if}
            </td>
            <td data-label="提交人員"><span class="event-author" title={item.author}>{item.author}</span></td>
            <td data-label="狀態"><span class="event-status" class:merged={item.status === 'merged'} class:closed={item.status === 'closed'} class:approved={item.reviewStatus === 'approved'} class:changes={item.reviewStatus === 'changes_requested'}>{labels[item.status === 'pending' ? item.reviewStatus || item.status : item.status]}</span></td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
  <nav class="events-pagination" aria-label={$office ? 'PR 審核分頁' : '任務審核分頁'}>
    <button class="btn" disabled={loading || !result || page <= 1} onclick={() => turn(page - 1)}>上一頁</button>
    {#if result && result.total > 0}<span>第 {page} / {result.totalPages} 頁 · 共 {result.total} 筆</span>{/if}
    <button class="btn" disabled={loading || !result || page >= result.totalPages} onclick={() => turn(page + 1)}>下一頁</button>
  </nav>
</section>

<style>
  .recent-events { margin-top: 1rem; padding: clamp(.75rem, 3vw, 1.5rem); color: var(--ink); min-width: 0; }
  .events-toolbar, .events-tabs, .events-pagination { display: flex; gap: .65rem; align-items: center; flex-wrap: wrap; }
  .events-toolbar { justify-content: space-between; margin-bottom: 1rem; }
  [aria-selected='true'] { background: var(--wood-dark); color: var(--parchment); }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th { text-align: left; }
  th:first-child { width: 65%; }
  td, th { padding: 12px 8px; border-bottom: 1px solid var(--brass); overflow-wrap: anywhere; }
  tbody tr { height: 88px; }
  td { height: 88px; vertical-align: middle; }
  .event-main { position: relative; padding-right: 88px; }
  .event-summary { display: grid; grid-template-rows: 36px 18px; gap: 6px; height: 60px; min-width: 0; }
  .event-title, .event-author { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; max-height: 36px; line-height: 18px; overflow: hidden; }
  small { display: block; color: var(--wood-dark); line-height: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  a { color: var(--wood-dark); font-weight: bold; }
  .event-status { display: inline-block; padding: 2px 6px; border: 2px solid var(--ink); background: var(--brass); line-height: 18px; }
  .event-badges { position: absolute; top: 12px; right: 8px; display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
  .participation { padding: 0 4px; border: 1px solid var(--wood-dark); font-size: var(--fs-1); line-height: 20px; white-space: nowrap; }
  .waiting-reply { padding: 0 4px; border: 1px solid var(--seal); background: var(--due-urgent, #f4c9b8); color: var(--ink); font-size: var(--fs-1); line-height: 20px; white-space: nowrap; }
  .approved { background: var(--sage, #cdd8b4); }
  .changes { background: var(--rose, #dfc4bc); }
  .merged { background: var(--sage, #cdd8b4); }
  .closed { background: var(--rose, #dfc4bc); }
  .events-pagination { justify-content: center; margin-top: 1rem; }
  @media (max-width: 600px) {
    thead { display: none; }
    tbody { display: block; }
    tbody tr { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-rows: 82px 60px; height: 144px; overflow: hidden; border-bottom: 1px solid var(--brass); }
    td { border: 0; height: auto; padding: 8px; min-width: 0; }
    td:first-child { grid-column: 1 / -1; }
    .event-main { padding-right: 88px; }
    .event-badges { top: 8px; }
    td[data-label] { display: flex; align-items: center; gap: 4px; }
    td[data-label]::before { content: attr(data-label) '：'; flex: none; }
    td[data-label='狀態'] { justify-content: flex-end; padding-inline: 4px; }
    td[data-label='狀態']::before { display: none; }
    .event-status { min-width: 0; }
  }
</style>
