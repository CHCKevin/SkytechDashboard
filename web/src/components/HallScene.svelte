<script>
  import { useOffice } from '../lib/theme.js';
  const office = useOffice();
  import { officeStatus } from '../lib/theme.js';
  import officeRoom from '../art/office.png';
  import guildRoom from '../art/hall-c3.png';
  import { shortName } from '../lib/names.js';
  import { SEAT_GROUPS, SEAT_SPOTS, assignSeats } from '../lib/seats.js';
  import { STATUS_LABELS } from '../lib/sprite.js';
  import StatusIcon from './StatusIcon.svelte';
  import GuildCharacter from './GuildCharacter.svelte';

  // 大廳場景：吧檯 6 位、工作桌 20 位、沙發 6 位（L 型沙發 4 位、單人沙發 2 位）。成員坐哪裡由 assignSeats 依狀態偏好決定，
  // 角色面向哪裡由位子決定（例如吧檯面向吧檯，看到背面）。
  // 畫面由下往上疊：背景（地板、牆、吧檯、椅子、沙發）→ 每一排的角色 → 該排的桌子 → 下一排……
  // 動畫：工作中、發呆兩幀輪流（pixel.css 的 anim-*）；delay-* 讓大家不要同步晃動。
  let { members, selectedId = null, onselect } = $props();
  const hall = $derived($office ? officeRoom : guildRoom);
  const seats = $derived(assignSeats(members));

</script>

{#snippet seat(id)}
  {@const member = seats[id]}
  <div class="seat" data-seat={id}>
    {#if member}
      <button type="button" class="member" aria-pressed={member.userId === selectedId}
        aria-label={`${member.name}：${($office ? officeStatus : STATUS_LABELS)[member.status]}`} onclick={() => onselect(member.userId)}>
        <StatusIcon status={member.status} userId={member.userId} />
        <GuildCharacter userId={member.userId} status={member.status} facing={SEAT_SPOTS[id].facing}
          class={`sprite anim-${member.status} delay-${member.userId % 3}`} />
        <span class="member-name">{shortName(member.name)}</span>
      </button>
    {/if}
  </div>
{/snippet}

<section class="scene" aria-label={$office ? '團隊辦公室' : '公會大廳'}>
  <img src={hall} alt="" aria-hidden="true" class="scene-layer" />
  {#each SEAT_GROUPS as group (group.name)}
    {#each group.seats as id (id)}{@render seat(id)}{/each}
    {#if group.tables}
      <svg class="scene-layer scene-front" viewBox="0 0 660 480" aria-hidden="true">
        {#each $office ? [56, 229] : [62, 231] as x}
          {@const y = group.tables === 'upper' ? ($office ? 197 : 200) : ($office ? 330 : 332)}
          <svg {x} {y} width={$office ? 100 : 94} height={$office ? 60 : 52} viewBox={x + ' ' + y + ($office ? ' 100 60' : ' 94 52')} overflow="hidden">
            <image href={hall} width="660" height="480" />
          </svg>
        {/each}
      </svg>
    {/if}
  {/each}
</section>

<style>
  /* C3 桌緣比舊場景高，連同按鈕和狀態圖示一起對齊。 */
  .seat:is([data-seat="desk-1"], [data-seat="desk-2"], [data-seat="desk-3"], [data-seat="desk-4"]) {
    margin-top: calc(-3 * var(--px));
  }
  .seat:is([data-seat="desk-5"], [data-seat="desk-6"], [data-seat="desk-7"], [data-seat="desk-8"]) {
    margin-top: calc(-7 * var(--px));
  }
</style>
