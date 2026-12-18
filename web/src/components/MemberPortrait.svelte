<script>
  import { useOffice } from '../lib/theme.js';
  const office = useOffice();
  import { styleName } from '../lib/costume.js';
  import { onDestroy } from 'svelte';
  import { DIRECTION_LABELS } from '../lib/portrait.js';
  import Character from './GuildCharacter.svelte';
  import { workLook, appearance, count, defaults, workDefaults, officeParts, officeOptions, saveWorkLook, parts, saveAppearance, wardrobe } from '../lib/appearance.js';

  let { userId, name } = $props();
  let angle = $state(0);
  let dragging = $state(false);
  let capture = null;
  const normalized = value => ((value % 360) + 360) % 360;
  const direction = $derived(Math.round(normalized(angle) / 45) % 8);
  const look = $derived(($office ? workLook : appearance)(userId, $wardrobe));
  let saved = $state(true);
  function apply(next) { saved = $office ? saveWorkLook(userId, next, $wardrobe) : saveAppearance(userId, next); }

  // When reused for another member, start from the front. Rotation is UI state only.
  $effect(() => { userId; angle = 0; stop(); });

  function start(event) {
    if (event.isPrimary === false || event.button > 0) return;
    capture = { element: event.currentTarget, id: event.pointerId, x: event.clientX, angle };
    capture.element.setPointerCapture?.(capture.id);
    dragging = true;
  }
  function move(event) {
    if (!capture || event.pointerId !== capture.id) return;
    angle = normalized(capture.angle + (event.clientX - capture.x) * 1.4);
  }
  function stop(event) {
    if (!capture || (event && event.pointerId !== capture.id)) return;
    const previous = capture;
    capture = null;
    dragging = false;
    if (previous.element.hasPointerCapture?.(previous.id)) previous.element.releasePointerCapture(previous.id);
  }
  function turn(delta) { stop(); angle = normalized((direction + delta) * 45); }
  function front() { stop(); angle = 0; }
  onDestroy(() => stop());
</script>

<div class="portrait-viewer">
  <div class="portrait-frame portrait-viewport" class:portrait-dragging={dragging} role="group" aria-label={`拖曳旋轉${name}的角色`}
    onpointerdown={start} onpointermove={move} onpointerup={stop} onpointercancel={stop} onlostpointercapture={stop}>
    <Character {userId} {direction} class="member-portrait" />
  </div>
  <div class="portrait-controls" role="group" aria-label="角色旋轉控制">
    <button type="button" class="btn" aria-label="向左旋轉角色" onclick={() => turn(-1)}>◀</button>
    <button type="button" class="btn" aria-label="角色回到正面" onclick={front}>正面</button>
    <button type="button" class="btn" aria-label="向右旋轉角色" onclick={() => turn(1)}>▶</button>
  </div>
  <p class="hint portrait-facing"><span role="status" aria-label="角色朝向" aria-live="polite">{DIRECTION_LABELS[direction]}</span><span aria-hidden="true"> · </span>左右拖曳旋轉</p>
  <details>
    <summary>調整外觀</summary>
    <p class="hint">{saved ? '變更自動儲存在此瀏覽器' : '無法儲存，僅本次有效'}</p>
    {#if $office}<p class="hint">髮型與配件獨立儲存，膚色和瞳色與公會共用。</p>{/if}
    {#each ['款式', '配色'] as group}
    <fieldset>
    <legend>{group}</legend>
    {#each Object.entries($office ? officeParts : parts).filter(([k]) => (k === 'hat' || k === 'cap' || k.endsWith('Style')) === (group === '款式')) as [key, label]}
      {@const options = $office ? officeOptions[key] : null}
      <label>{label}
        <select value={look[key]} onchange={event => apply({ ...look, [key]: Number(event.currentTarget.value) })}>
          {#each Array(options?.length ?? count(key)) as _, i}
            <option value={i}>{options ? options[i] : key === 'hat' ? (i ? '造型 ' + i : '不戴頭飾') : key.endsWith('Style') ? styleName(key.slice(0,-5), i) : '色號 ' + (i + 1)}</option>
          {/each}
        </select>
      </label>
    {/each}
    </fieldset>
    {/each}
    <button class="btn" type="button" onclick={() => apply($office ? workDefaults(userId) : defaults(userId))}>還原預設外觀</button>
  </details>
</div>

<style>
  summary { cursor: pointer; margin: 8px; }
  fieldset { min-width: 0; margin: 8px 0; padding: 6px; border: 1px solid var(--wood); }
  label { display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px; }
  select { max-width: 65%; font: inherit; font-size: 14px; background: var(--paper); color: var(--ink); border: 2px solid var(--wood); }
</style>
