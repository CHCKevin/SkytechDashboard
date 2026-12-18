<script>
  import { useOffice } from '../lib/theme.js';
  const office = useOffice();
  let { status, userId } = $props();
</script>

<svg class="status-icon phase-{userId % 3}" data-status={status} viewBox="0 0 24 24"
  aria-hidden="true" shape-rendering="crispEdges">
  {#if $office}
    <rect x="1" y="1" width="22" height="22" rx="6" fill="white" stroke="#21405c" stroke-width="2"/>
    {#if status === 'working'}
      <path class="check" d="M5 12l5 5 9-10" fill="none" stroke="#007865" stroke-width="3"/>
    {:else if status === 'idle'}
      <path d="M6 5H18V19H6Z" fill="#fff2d0" stroke="#9a5300"/>
      <path class="bounce" d="M8 10H16M8 14H14" stroke="#9a5300" stroke-width="2"/>
    {:else}
      <path d="M5 7H19V18H5ZM5 10H19M9 5V9M15 5V9" stroke="#315ba3" fill="none" stroke-width="2"/>
      <rect class="sleep" x="10" y="13" width="4" height="3" fill="#315ba3"/>
    {/if}
  {:else}
  <path fill="#26162a" d="M4 0H20V2H22V4H24V18H22V20H20V22H14V23H13V24H11V23H10V22H4V20H2V18H0V4H2V2H4Z"/>
  <path fill="#ce8036" d="M4 1H20V3H22V5H23V17H21V19H19V21H5V19H3V17H1V5H3V3H4Z"/>
  <path fill="#ffe293" d="M4 1H20V3H4V5H3V17H1V5H3V3H4Z"/>
  <path fill="#28203c" d="M5 3H19V5H21V17H19V19H5V17H3V5H5Z"/>
  {#if status === 'working'}
    <g class="hammer">
      <path fill="#b86433" d="M11 9H14V18H11Z"/>
      <path fill="#ffca67" d="M11 10H12V17H11Z"/>
      <path fill="#8ba3c7" d="M6 6H17V7H18V10H16V11H6Z"/>
      <path fill="#edfaff" d="M6 6H16V7H8V10H6Z"/>
      <path fill="#ffc04c" d="M10 6H14V11H10Z"/>
      <path fill="#fff3af" d="M10 6H14V7H10Z"/>
    </g>
    <path class="spark" fill="#ffdf61" d="M5 13H6V15H8V16H6V18H5V16H4V15H5Z"/>
  {:else if status === 'idle'}
    {#each [5, 10, 15] as x}
      <g class="dot" transform="translate({x} 10)">
        <g class="bounce">
          <rect width="4" height="4" fill="#f2a13b"/>
          <path fill="#fff2a7" d="M0 0H4V2H2V3H0Z"/>
        </g>
      </g>
    {/each}
  {:else}
    <path fill="#83ccff" d="M5 9H13V11H12V12H11V13H10V14H9V15H13V17H5V15H6V14H7V13H8V12H9V11H5Z"/>
    <path class="sleep" fill="#e3faff" d="M14 6H19V8H18V9H17V10H19V12H14V10H15V9H16V8H14Z"/>
  {/if}
  {/if}
</svg>

<style>
  .phase-1 { --phase: -.32s; }
  .phase-2 { --phase: -.64s; }
  .spark { opacity: 0; }
  @media (prefers-reduced-motion: no-preference) {
    .check { stroke-dasharray: 22; animation: tick 2s ease-out infinite; }
    .hammer { transform-origin: 12px 17px; animation: strike 1.2s steps(3) infinite; }
    .spark { animation: flash 1.2s step-end infinite; }
    .bounce { animation: bob 1.5s steps(3) infinite; }
    .dot:nth-of-type(2) { --offset: .18s; }
    .dot:nth-of-type(3) { --offset: .36s; }
    .sleep { animation: drift 2.4s steps(4) infinite; }
    .status-icon :is(.hammer, .spark, .bounce, .sleep) {
      animation-delay: calc(var(--phase, 0s) + var(--offset, 0s));
    }
  }
  @keyframes tick { 0% { stroke-dashoffset: 22; } 35%, 100% { stroke-dashoffset: 0; } }
  @keyframes strike {
    0%, 75%, 100% { transform: rotate(0); }
    35% { transform: rotate(25deg); }
    50%, 58% { transform: rotate(-32deg); }
  }
  @keyframes flash { 50% { opacity: 1; } 65% { opacity: 0; } }
  @keyframes bob { 0%, 40%, 100% { transform: none; } 20% { transform: translateY(-3px); } }
  @keyframes drift {
    0%, 100% { transform: translateY(2px); opacity: .35; }
    50% { transform: translateY(-2px); opacity: 1; }
  }
</style>
