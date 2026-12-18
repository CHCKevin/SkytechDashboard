<script>
  import { useOffice } from '../lib/theme.js';
  const office = useOffice();
  import { onMount, onDestroy } from 'svelte';
  import * as api from '../lib/api.js';
  import MemberPortrait from './MemberPortrait.svelte';
  import GuildCharacter from './GuildCharacter.svelte';
  import AbilityRadar from './AbilityRadar.svelte';
  import AbilityDialog from './AbilityDialog.svelte';
  import MemberNotes from './MemberNotes.svelte';

  let members = $state([]);
  let loading = $state(true);
  let rosterError = $state('');
  let selectedId = $state(null);
  let profile = $state(null);
  let profileLoading = $state(false);
  let profileError = $state('');
  let abilityOpen = $state(false);
  let abilityDirty = $state(false);
  let noteDirty = $state(false);
  let abilityPending = $state(false);
  let notePending = $state(false);
  let profileRequest = 0;
  let rosterRequest = 0;
  let destroyed = false;
  const selected = $derived(members.find(member => member.userId === selectedId));
  const dirty = $derived(noteDirty || abilityDirty);
  const busy = $derived(notePending || abilityPending);

  // App calls this before changing tabs; the roster uses the same guard.
  export function canLeave() {
    if (busy) return false;
    return !dirty || window.confirm('有尚未儲存的個人資料，確定捨棄變更？');
  }

  async function loadMembers() {
    const mine = ++rosterRequest;
    loading = true;
    rosterError = '';
    try {
      const result = await api.listMembers();
      if (mine !== rosterRequest) return;
      members = result;
      if (selectedId !== null && !result.some(member => member.userId === selectedId)) {
        ++profileRequest;
        selectedId = null;
        profile = null;
        profileError = '';
      }
    } catch (failure) {
      if (mine === rosterRequest) rosterError = failure.message;
    } finally {
      if (mine === rosterRequest) loading = false;
    }
  }

  async function loadProfile(userId) {
    const mine = ++profileRequest;
    profile = null;
    profileError = '';
    profileLoading = true;
    try {
      const result = await api.getMemberProfile(userId);
      if (mine === profileRequest) profile = result;
    } catch (failure) {
      if (mine === profileRequest) profileError = failure.message;
    } finally {
      if (mine === profileRequest) profileLoading = false;
    }
  }

  function select(userId) {
    if (selectedId === userId || !canLeave()) return;
    selectedId = userId;
    noteDirty = abilityDirty = false;
    notePending = abilityPending = false;
    abilityOpen = false;
    loadProfile(userId);
  }

  async function refresh() {
    if (!canLeave()) return;
    noteDirty = abilityDirty = false;
    abilityOpen = false;
    // Do not expose a newly editable profile before its roster membership is known.
    ++profileRequest;
    profile = null;
    profileLoading = selectedId !== null;
    await loadMembers();
    if (!destroyed && selectedId !== null) await loadProfile(selectedId);
  }

  async function save(patch) {
    const userId = selectedId;
    const request = profileRequest;
    const result = await api.updateMemberProfile(userId, patch);
    if (selectedId === userId && request === profileRequest) profile = result;
  }

  function closeAbilities() { abilityOpen = false; abilityDirty = abilityPending = false; }
  async function saveAbilities(patch) { await save(patch); closeAbilities(); }

  onMount(() => {
    loadMembers();
    const beforeUnload = event => {
      if (dirty || busy) { event.preventDefault(); event.returnValue = ''; }
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  });
  onDestroy(() => { destroyed = true; ++profileRequest; ++rosterRequest; });
</script>

<main class="members-layout">
  <section class="member-status" aria-labelledby="member-status-title">
    <h2 id="member-status-title" class="board-title">{$office ? '團隊成員 · 個人資料' : '🛡 公會成員 · 狀態'}</h2>
    <div class="parchment member-profile">
      {#if !selected}
        <div class="member-profile-empty"><span aria-hidden="true">{$office ? '◎' : '♜'}</span><p>請從右方名單選擇成員</p><p class="hint">{$office ? '查看個人形象、技能評估與個人註記' : '查看角色、九大能力與個人註記'}</p></div>
      {:else if profileLoading}
        <p class="empty" role="status">讀取 {selected.name} 的個人資料中…</p>
      {:else if profileError}
        <p class="error" role="alert">{profileError}</p>
        <button type="button" class="btn" onclick={() => loadProfile(selectedId)}>重試個人資料</button>
      {:else if profile}
        {#key selectedId}
          <div class="member-profile-top">
            <section class="portrait-card" aria-label={`${selected.name}的角色肖像`}>
              <p class="profile-eyebrow">{$office ? 'TEAM MEMBER' : 'GUILD MEMBER'} / 成員資料</p>
              <MemberPortrait userId={selectedId} name={selected.name} />
              <h3 class="profile-name">{selected.name}</h3>
              <p class="hint">{$office ? '成員 #' : '冒險者 #'}{selectedId}</p>
            </section>
            <AbilityRadar levels={profile.levels} onedit={() => { if (!busy) abilityOpen = true; }} />
          </div>
          <MemberNotes note={profile.note} onsubmit={save} onstatechange={state => { noteDirty = state.dirty; notePending = state.pending; }} />
        {/key}
      {/if}
    </div>
  </section>

  <section class="members-roster" aria-labelledby="members-roster-title">
    <h2 id="members-roster-title" class="board-title">{$office ? '成員名單' : '🍺 成員名單'} <span>{members.length} / 16</span></h2>
    <div class="parchment">
      <p class="hint roster-shared">{$office ? '與團隊辦公室共用名單' : '與公會大廳共用名單'}</p>
      {#if loading}<p class="empty" role="status">讀取成員中…</p>{/if}
      {#if rosterError}<p class="error" role="alert">{rosterError}</p>{/if}
      {#if !loading && !rosterError && !members.length}<p class="empty">{$office ? '尚無成員，請到團隊辦公室新增' : '尚無成員，請到公會大廳招募'}</p>{/if}
      <ul class="roster">
        {#each members as member (member.userId)}
          <li><button type="button" class="roster-row member-select" aria-label={`選擇${member.name}`} aria-pressed={selectedId === member.userId} disabled={busy || loading} onclick={() => select(member.userId)}>
            <GuildCharacter userId={member.userId} bust class="sprite-small" />
            <span class="roster-name">{member.name}<small>{$office ? '成員 #' : '冒險者 #'}{member.userId}</small></span>
            <span aria-hidden="true">{selectedId === member.userId ? '◆' : '›'}</span>
          </button></li>
        {/each}
      </ul>
      <div class="actions"><button type="button" class="btn" disabled={loading || busy} onclick={refresh}>{rosterError ? '重試成員名單' : '重新整理名單'}</button></div>
      <p class="hint">{$office ? '新增與移除成員請至團隊辦公室' : '新增與移除成員請至公會大廳'}</p>
    </div>
  </section>
</main>

{#if abilityOpen && profile && selected}
  <AbilityDialog initial={profile.levels} name={selected.name} onsubmit={saveAbilities} oncancel={closeAbilities} onstatechange={state => { abilityDirty = state.dirty; abilityPending = state.pending; }} />
{/if}
