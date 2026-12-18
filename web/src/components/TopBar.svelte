<script>
  import { useOffice } from '../lib/theme.js';
  const office = useOffice();
  import { addDays, formatDay, todayLocal } from '../lib/dates.js';

  let { date, me, tab, onchange, ontab, switching, ontoggle, onreviewintent } = $props();
  const TABS = $derived($office ? [['quests', '工時填報'], ['hall', '團隊辦公室'], ['members', '團隊成員'], ['events', 'PR 審核']] : [['quests', '任務欄'], ['hall', '公會大廳'], ['members', '公會成員'], ['events', '任務審核']]);
</script>

<header class="topbar">
  <h1 class="guild">{$office ? '團隊工時看板' : '⚔ 冒險者工時公會'}</h1>
  <div class="tabs" role="tablist" aria-label="頁籤">
    {#each TABS as [id, label] (id)}
      <button class="tab" role="tab" aria-selected={tab === id} onclick={() => ontab(id)}
        onpointerenter={id === 'events' ? onreviewintent : undefined}
        onfocus={id === 'events' ? onreviewintent : undefined}>{label}</button>
    {/each}
  </div>
  <!-- 隱藏內容但保留佔位，避免切換到不依日期運作的頁籤時頂部移位。 -->
  <nav class="date-nav" class:date-nav-hidden={(tab === 'members' || tab === 'events')} inert={(tab === 'members' || tab === 'events')} aria-hidden={(tab === 'members' || tab === 'events')} aria-label="切換日期">
    <button class="btn" aria-label="前一天" onclick={() => onchange(addDays(date, -1))}>◀</button>
    <span>{formatDay(date)}</span>
    <button class="btn" aria-label="後一天" onclick={() => onchange(addDays(date, 1))}>▶</button>
    <button class="btn" disabled={date === todayLocal()} onclick={() => onchange(todayLocal())}>今天</button>
  </nav>
  <div class="account">
    <span>{$office ? '使用者' : '冒險者'}：{me?.name ?? '…'}</span>
    <button type="button" class="btn theme-switch" aria-busy={switching} aria-disabled={switching}
      onclick={ontoggle}>{$office ? '切換至公會' : '切換至辦公室'}</button>
  </div>
</header>
