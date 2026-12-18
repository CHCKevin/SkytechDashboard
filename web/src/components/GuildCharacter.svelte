<script>
  import { useOffice } from '../lib/theme.js';
  const office = useOffice();
  import { workLook, appearance, wardrobe } from '../lib/appearance.js';
  import { paint } from '../lib/paint-member.js';

  let { userId, facing = 'front', status = 'resting', class: className, direction = null, bust = false } = $props();
  const format = $derived(direction !== null ? 'portrait' : bust ? 'bust' : 'seated');
  const width = $derived(format === 'portrait' ? 192 : format === 'bust' ? 32 : 48);
  const view = $derived(direction ?? { front: 0, right: 2, back: 4, left: 6 }[facing]);
  let canvas;
  $effect(() => {
    let active = true;
    paint(canvas, ($office ? workLook : appearance)(userId, $wardrobe), view, format, () => active, $office);
    return () => { active = false; };
  });
</script>

<canvas bind:this={canvas} class={className} aria-hidden="true" data-facing={facing}
  data-direction={view} data-status={status} width={width} height={width * 1.5}></canvas>

<style>
  canvas { image-rendering: pixelated; }
  @media (prefers-reduced-motion: no-preference) {
    canvas[data-status="working"] { animation: nod .6s step-end infinite; }
    canvas[data-status="idle"] { animation: nod 1.4s step-end infinite; }
    canvas:global(.delay-1) { animation-delay: -.25s; }
    canvas:global(.delay-2) { animation-delay: -.5s; }
  }
  @keyframes nod { 50% { translate: 0 2px; } }
</style>
