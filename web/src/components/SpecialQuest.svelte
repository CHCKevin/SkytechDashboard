<script>
  import { useOffice } from '../lib/theme.js';
  const office = useOffice();
  import WorkPackageSearch from './WorkPackageSearch.svelte';

  let { onselect } = $props();
</script>

<div class="parchment special">
  <h3>{$office ? '臨時工作' : '🗡 特別任務'} <small>臨時、不常用的 work package</small></h3>
  <WorkPackageSearch label={$office ? '搜尋臨時工作' : '搜尋特別任務'} {onselect} />
</div>
