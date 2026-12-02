<script>
  import { onDestroy } from 'svelte';
  import { DIRECTION_LABELS, portraitFor } from '../lib/portrait.js';
  import PixelArt from './PixelArt.svelte';

  let { userId, name } = $props();
  let angle = $state(0);
  let dragging = $state(false);
  let capture = null;
  const normalized = value => ((value % 360) + 360) % 360;
  const direction = $derived(Math.round(normalized(angle) / 45) % 8);
  const art = $derived(portraitFor(userId, direction));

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
    <PixelArt {art} class="member-portrait" />
  </div>
  <div class="portrait-controls" role="group" aria-label="角色旋轉控制">
    <button type="button" class="btn" aria-label="向左旋轉角色" onclick={() => turn(-1)}>◀</button>
    <button type="button" class="btn" aria-label="角色回到正面" onclick={front}>正面</button>
    <button type="button" class="btn" aria-label="向右旋轉角色" onclick={() => turn(1)}>▶</button>
  </div>
  <p class="hint portrait-facing"><span role="status" aria-label="角色朝向" aria-live="polite">{DIRECTION_LABELS[direction]}</span><span aria-hidden="true"> · </span>左右拖曳旋轉</p>
</div>
