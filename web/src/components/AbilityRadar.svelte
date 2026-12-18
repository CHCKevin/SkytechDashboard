<script>
  import { useOffice } from '../lib/theme.js';
  const office = useOffice();
  import { ABILITIES } from '../lib/abilities.js';
  let { levels, onedit } = $props();
  const point = (index, radius) => {
    const angle = -Math.PI / 2 + index * Math.PI * 2 / 9;
    return { x: 200 + Math.cos(angle) * radius, y: 192 + Math.sin(angle) * radius };
  };
  const ring = radius => ABILITIES.map((_, index) => {
    const p = point(index, radius);
    return `${p.x},${p.y}`;
  }).join(' ');
  const complete = $derived(levels.every(value => value !== null));
  const count = $derived(levels.filter(value => value !== null).length);
  const polygon = $derived(levels.map((level, index) => {
    const p = point(index, (level ?? 0) * 19);
    return `${p.x},${p.y}`;
  }).join(' '));
</script>

<div class="ability-card">
  <div class="profile-section-head"><h3>{$office ? '技能評估' : '九大能力'}</h3><span>已評估 {count} / 9</span></div>
  <button type="button" class="radar-button" onclick={onedit} aria-label={$office ? '編輯技能評估，開啟技能說明表格' : '編輯能力評估，開啟能力說明表格'}>
    <svg viewBox="0 0 400 378" class="ability-radar" aria-hidden="true">
      {#each [1, 2, 3, 4, 5, 6] as level}
        <polygon points={ring(level * 19)} class="radar-grid" />
      {/each}
      {#each ABILITIES as ability, index}
        {@const edge = point(index, 114)}
        {@const label = point(index, 157)}
        <line x1="200" y1="192" x2={edge.x} y2={edge.y} class="radar-spoke" />
        <text x={label.x} y={label.y - 3} text-anchor="middle" class="radar-label">{ability.name.slice(0, 5)}
          {#if ability.name.length > 5}<tspan x={label.x} dy="15">{ability.name.slice(5)}</tspan>{/if}
        </text>
        <text x={label.x} y={label.y + (ability.name.length > 5 ? 29 : 14)} text-anchor="middle" class="radar-value">{levels[index] === null ? '未評估' : `L${levels[index]}`}</text>
      {/each}
      {#if complete}<polygon points={polygon} class="radar-area" />{/if}
      {#each levels as level, index}
        {#if level !== null}
          {@const p = point(index, level * 19)}
          <circle cx={p.x} cy={p.y} r="4" class="radar-point" />
        {/if}
      {/each}
    </svg>
    <span class="radar-edit-label">{$office ? '編輯技能' : '✎ 點擊編輯能力'} · L0–L6</span>
  </button>
  {#if count === 0}<p class="hint">尚未評估，點選圖表設定{$office ? '技能' : '能力'}</p>
  {:else if !complete}<p class="hint">完成九項評估後顯示完整{$office ? '技能' : '能力'}輪廓</p>{/if}
  <ul class="sr-only">
    {#each ABILITIES as ability, index}<li>{ability.name}：{levels[index] === null ? '尚未評估' : `等級 ${levels[index]}`}</li>{/each}
  </ul>
</div>
