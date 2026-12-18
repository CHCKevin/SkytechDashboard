<script>
  import { useOffice } from '../lib/theme.js';
  const office = useOffice();
  import { listActivities } from '../lib/api.js';
  import WorkPackageSearch from './WorkPackageSearch.svelte';

  let { onsubmit, oncancel, searchDelay = 300 } = $props();
  let workPackage = $state(null);
  let activities = $state(null);
  let activityId = $state(null);
  let error = $state('');
  let pending = $state(false);

  async function choose(selected) {
    workPackage = selected;
    activities = null;
    activityId = null;
    error = '';
    try {
      const loaded = await listActivities(selected.id);
      // 只採用最後一次選擇的結果，較慢的舊回應不能蓋掉新選擇的活動清單。
      if (workPackage === selected) activities = loaded;
    } catch (loadError) {
      if (workPackage !== selected) return;
      activities = [];
      error = `活動類型讀取失敗：${loadError.message}`;
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (!workPackage || activities === null || pending) return;
    pending = true;
    error = '';
    try {
      await onsubmit({ workPackageId: workPackage.id, activityId });
    } catch (submitError) {
      error = submitError.message;
    } finally {
      pending = false;
    }
  }
</script>

<div class="overlay">
  <div class="dialog parchment" role="dialog" aria-modal="true" aria-labelledby="pin-title">
    <form onsubmit={submit}>
      <h2 id="pin-title">{$office ? '新增常用工作' : '📌 釘上常駐任務'}</h2>
      <WorkPackageSearch label={$office ? '搜尋常用工作' : '搜尋要釘上的 work package'} delay={searchDelay} onselect={choose} />
      {#if workPackage}
        <p>#{workPackage.id} {workPackage.subject}</p>
        {#if activities === null}
          <p class="hint">讀取活動類型…</p>
        {:else}
          <div class="field">
            <span id="pin-activity-label">預設活動</span>
            <select aria-labelledby="pin-activity-label" bind:value={activityId}>
              <option value={null}>不指定</option>
              {#each activities as activity (activity.id)}
                <option value={activity.id}>{activity.name}</option>
              {/each}
            </select>
          </div>
        {/if}
      {/if}
      {#if error}<p class="hint error" role="alert">{error}</p>{/if}
      <div class="actions">
        <button type="button" class="btn" disabled={pending} onclick={oncancel}>取消</button>
        <button type="submit" class="btn btn-primary" disabled={!workPackage || activities === null || pending}>{$office ? '新增常用工作' : '釘上布告欄'}</button>
      </div>
    </form>
  </div>
</div>
