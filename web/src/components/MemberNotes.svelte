<script>
  let { note, onsubmit, onstatechange = () => {} } = $props();
  let editing = $state(false);
  let draft = $state('');
  let error = $state('');
  let pending = $state(false);
  const dirty = $derived(editing && draft !== note);
  $effect(() => { onstatechange({ dirty, pending }); });
  function edit() { draft = note; error = ''; editing = true; }
  async function save(event) {
    event.preventDefault();
    if (pending) return;
    if (!dirty) { editing = false; return; }
    pending = true;
    error = '';
    try { await onsubmit({ note: draft }); editing = false; }
    catch (failure) { error = failure.message; }
    finally { pending = false; }
  }
</script>

<section class="member-notes" aria-labelledby="member-notes-title">
  <div class="profile-section-head"><h3 id="member-notes-title">個人註記</h3><span>✎ 自由記錄</span></div>
  {#if editing}
    <form onsubmit={save}>
      <label class="sr-only" for="member-note-input">個人註記</label>
      <textarea id="member-note-input" class="member-note-input" rows="7" maxlength="4000" bind:value={draft} disabled={pending}></textarea>
      <p class="hint">{draft.length} / 4000</p>
      {#if error}<p class="hint error" role="alert">{error}</p>{/if}
      <div class="actions">
        <button type="button" class="btn" disabled={pending} onclick={() => { editing = false; }}>取消</button>
        <button type="submit" class="btn btn-primary" disabled={pending}>{pending ? '儲存中…' : '儲存註記'}</button>
      </div>
    </form>
  {:else}
    <button type="button" class="member-note-read" aria-label="編輯個人註記" onclick={edit}>{note || '點擊新增個人註記'}</button>
  {/if}
</section>
