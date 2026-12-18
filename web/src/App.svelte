<script>
  import { createTheme } from './lib/theme.js';
  const { office, switchTo, restore } = createTheme();
  let switching = $state(false);
  async function changeTheme(action) {
    if (switching) return;
    switching = true;
    try { await action(); }
    catch { banner = '辦公室素材載入失敗，請再試一次'; }
    finally { switching = false; }
  }
  import { onMount } from 'svelte';
  import * as api from './lib/api.js';
  import { todayLocal } from './lib/dates.js';
  import RecentEventsTab from './components/RecentEventsTab.svelte';
  import { createReviewPages } from './lib/reviewPages.js';
  const reviewPages = createReviewPages();
  function warmReviews() {
    if (me && tab !== 'events' && !document.hidden) reviewPages.warm('pending', 1);
  }
  import HallTab from './components/HallTab.svelte';
  import QuestTab from './components/QuestTab.svelte';
  import TopBar from './components/TopBar.svelte';
  import GuildMembersTab from './components/GuildMembersTab.svelte';

  // 任務欄與大廳共用日期；個人資料不隨日期改變。
  let date = $state(todayLocal());
  let tab = $state('quests');
  let me = $state(null);
  let banner = $state('');
  let membersPage = $state();

  // 橫幅屬於產生它的頁籤，換頁籤時不帶過去。
  function switchTab(next) {
    if (next === tab) return;
    if (tab === 'members' && membersPage && !membersPage.canLeave()) return;
    if (next !== tab) banner = '';
    tab = next;
  }

  onMount(async () => {
    try {
      me = await api.getMe();
      warmReviews();
      await restore(me.id)?.catch(() => { banner = '辦公室素材載入失敗，請再試一次'; });
    } catch (error) {
      banner = error.message;
    }
  });
</script>

<svelte:head><title>{$office ? '團隊工時看板' : '冒險者工時公會'}</title></svelte:head>
<svelte:document onvisibilitychange={warmReviews} />

<div class="app" class:office={$office}>
  <TopBar {switching} ontoggle={() => changeTheme(() => switchTo(!$office))} {date} {me} {tab} onchange={day => (date = day)} ontab={switchTab} onreviewintent={warmReviews} />
  {#if banner}
    <p class="banner" role="alert">{banner} <button class="link" onclick={() => (banner = '')}>關閉</button></p>
  {/if}
  {#if tab === 'hall'}
    <HallTab {date} onbanner={message => (banner = message)} />
  {:else if tab === 'events'}
    <RecentEventsTab pages={reviewPages} />
  {:else if tab === 'members'}
    <GuildMembersTab bind:this={membersPage} />
  {:else}
    <QuestTab {date} ondatechange={day => (date = day)} onbanner={message => (banner = message)} />
  {/if}
</div>
