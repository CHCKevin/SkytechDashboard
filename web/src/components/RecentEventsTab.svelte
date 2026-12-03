<script>
  import { onMount, onDestroy } from 'svelte';
  import { listRecentEvents } from '../lib/api.js';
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
    result = null;
    try {
      const response = await listRecentEvents(category, page, { refresh });
      if (current !== generation) return;
      if (!adjusted && response.totalPages > 0 && page > response.totalPages) {
        page = response.totalPages;
        return load(false, true);
      }
      if (response.total === 0) page = 1;
      result = response;
    } catch (failure) {
      if (current === generation) error = failure.message;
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
  onMount(() => { load(); });
  onDestroy(() => { generation++; });
</script>

<section class="parchment recent-events" aria-label="近期事件">
  <div class="events-toolbar">
    <div role="tablist" aria-label="事件分類" class="events-tabs">
      <button role="tab" class="btn" aria-selected={category === 'pending'} onclick={() => select('pending')}>待處理</button>
      <button role="tab" class="btn" aria-selected={category === 'history'} onclick={() => select('history')}>已合併／已關閉</button>
    </div>
    <button class="btn" onclick={refresh} disabled={loading}>重新整理</button>
  </div>
  {#if loading}
    <p role="status">讀取近期事件中…</p>
  {:else if error}
    <p role="alert">{error}</p>
    <button class="btn" onclick={() => load()}>重試</button>
  {:else if result && result.total === 0}
    <p>目前沒有近期事件</p>
  {:else if result}
    <table>
      <thead><tr><th>標題</th><th>提交人員</th><th>狀態</th></tr></thead>
      <tbody>
        {#each result.items as item (item.id)}
          <tr class:involved={item.involved}>
            <td><a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a>{#if item.involved}<span class="participation" aria-label={`我有參與：${(item.involvementReasons || []).map(reason => reasons[reason]).filter(Boolean).join('、')}`}>我有參與</span>{/if}<small>{item.repository} #{item.number} · {new Date(item.updatedAt).toLocaleString()}</small></td>
            <td data-label="提交人員">{item.author}</td>
            <td data-label="狀態"><span class="event-status" class:merged={item.status === 'merged'} class:closed={item.status === 'closed'} class:approved={item.reviewStatus === 'approved'} class:changes={item.reviewStatus === 'changes_requested'}>{labels[item.status === 'pending' ? item.reviewStatus || item.status : item.status]}</span></td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
  <nav class="events-pagination" aria-label="近期事件分頁">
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
  td, th { padding: .8rem .5rem; border-bottom: 1px solid var(--brass); overflow-wrap: anywhere; }
  small { display: block; margin-top: .4rem; color: var(--wood-dark); }
  a { color: var(--wood-dark); font-weight: bold; }
  .event-status { display: inline-block; padding: .2rem .45rem; border: 2px solid var(--ink); background: var(--brass); }
  .participation { display: inline-block; margin: .35rem .5rem; padding: .1rem .35rem; border: 1px solid var(--wood-dark); font-size: var(--fs-1); }
  tr.involved td:first-child { box-shadow: inset 3px 0 var(--wood-dark); }
  .approved { background: var(--sage, #cdd8b4); }
  .changes { background: var(--rose, #dfc4bc); }
  .merged { background: var(--sage, #cdd8b4); }
  .closed { background: var(--rose, #dfc4bc); }
  .events-pagination { justify-content: center; margin-top: 1rem; }
  @media (max-width: 600px) {
    thead { display: none; }
    tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; border-bottom: 1px solid var(--brass); }
    td { border: 0; }
    td:first-child { grid-column: 1 / -1; }
    td[data-label]::before { content: attr(data-label) '：'; }
  }
</style>
