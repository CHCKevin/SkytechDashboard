<script>
  import { onMount } from 'svelte';
  import { ABILITIES, LEVELS } from '../lib/abilities.js';
  let { initial, name, onsubmit, oncancel, onstatechange = () => {} } = $props();
  // Each opening creates a new component and takes an independent draft.
  // svelte-ignore state_referenced_locally
  let draft = $state([...initial]);
  let pending = $state(false);
  let error = $state('');
  let dialog;
  let heading;
  const dirty = $derived(draft.some((level, index) => level !== initial[index]));
  $effect(() => { onstatechange({ dirty, pending }); });

  onMount(() => {
    const opener = document.activeElement;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    heading.focus();
    return () => {
      // Close the native modal first: its background is inert until it closes.
      if (dialog.open) {
        if (typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
      }
      if (opener?.isConnected) opener.focus();
    };
  });

  function cancel(event) {
    event?.preventDefault();
    if (!pending) oncancel();
  }

  async function save(event) {
    event.preventDefault();
    if (pending) return;
    if (!dirty) { oncancel(); return; }
    pending = true;
    error = '';
    try { await onsubmit({ levels: [...draft] }); }
    catch (failure) { error = failure.message; }
    finally { pending = false; }
  }
</script>

<dialog bind:this={dialog} class="ability-dialog parchment" aria-labelledby="ability-dialog-title" oncancel={cancel}>
  <form onsubmit={save}>
    <div class="ability-dialog-head">
      <div>
        <h2 id="ability-dialog-title" bind:this={heading} tabindex="-1">{name} · 能力評估</h2>
        <p class="hint">每個面向選擇一個等級；清除可恢復未評估。評估角度以實作為準。</p>
      </div>
      <button type="button" class="btn" disabled={pending} onclick={cancel}>取消</button>
    </div>
    <!-- A keyboard focus stop lets users scroll this wide reference matrix. -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="ability-table-scroll" tabindex="0" role="region" aria-label="九大能力等級說明，可左右捲動">
      <table class="ability-table">
        <caption class="sr-only">九大能力面向與 L0 至 L6 的完整說明</caption>
        <thead><tr><th scope="col">能力面向</th>{#each LEVELS as title}<th scope="col">{title}</th>{/each}</tr></thead>
        <tbody>
          {#each ABILITIES as ability, index}
            <tr>
              <th scope="row"><span>{index + 1}. {ability.tableName}</span><button type="button" class="link ability-clear" aria-label={`清除${ability.name}`} disabled={pending || draft[index] === null} onclick={() => (draft[index] = null)}>清除</button></th>
              {#each ability.descriptions as description, level}
                <td class:ability-selected={draft[index] === level}>
                  <label class="ability-choice">
                    <span class="ability-choice-mark"><input type="radio" name={`ability-${index}`} value={level} checked={draft[index] === level} aria-label={`${ability.name} L${level}`} disabled={pending} onchange={() => (draft[index] = level)} /> L{level}{draft[index] === level ? ' ✓' : ''}</span>
                    <span>{description}</span>
                  </label>
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <div class="ability-dialog-footer">
      {#if error}<p class="hint error" role="alert">{error}</p>{/if}
      <span class="hint">{draft.filter(value => value !== null).length} / 9 項已評估</span>
      <button type="submit" class="btn btn-primary" disabled={pending}>{pending ? '儲存中…' : '儲存能力'}</button>
    </div>
  </form>
</dialog>
