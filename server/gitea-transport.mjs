/** Shared source-level permits cover fetch and body reads. */
export function createGiteaTransport({ baseUrl, apiToken, fetchImpl, requestTimeoutMs, operationTimeoutMs, maxRequests = 2500, error }) {
  let active = 0;
  const queue = [];
  const fail = code => { throw error(code); };
  function acquire(signal) {
    if (signal.aborted) return Promise.reject(error('gitea_timeout'));
    if (active < 4) { active++; return Promise.resolve(); }
    return new Promise((resolve, reject) => {
      const waiter = { resolve: () => { signal.removeEventListener('abort', abort); resolve(); } };
      const abort = () => {
        const index = queue.indexOf(waiter);
        if (index >= 0) queue.splice(index, 1);
        reject(error('gitea_timeout'));
      };
      signal.addEventListener('abort', abort, { once: true });
      queue.push(waiter);
    });
  }
  function release() {
    const waiter = queue.shift();
    if (waiter) waiter.resolve(); // Transfer the existing reserved permit.
    else active--;
  }
  function operation() {
    const controller = new AbortController();
    return { deadline: Date.now() + Math.min(operationTimeoutMs, 35000), requests: 0, signal: controller.signal, cancel: () => controller.abort() };
  }
  async function read(path, query, budget) {
    const remaining = budget.deadline - Date.now();
    if (remaining <= 0 || budget.signal.aborted) fail('gitea_timeout');
    if (++budget.requests > maxRequests) fail('gitea_limit');
    const controller = new AbortController();
    let timer;
    let rejectTimeout;
    const timeout = new Promise((_, reject) => {
      rejectTimeout = () => { controller.abort(); reject(error('gitea_timeout')); };
      timer = setTimeout(rejectTimeout, Math.min(remaining, requestTimeoutMs, 10000));
    });
    budget.signal.addEventListener('abort', rejectTimeout, { once: true });
    const task = (async () => {
      await acquire(controller.signal);
      try {
        if (controller.signal.aborted) fail('gitea_timeout');
        const origin = new URL(baseUrl).origin;
        if (!path.startsWith('/api/v1/') || path.includes('\\') || /[\u0000-\u001f]/.test(path)) fail('gitea_format');
        const url = new URL(path, origin);
        if (url.origin !== origin || !url.pathname.startsWith('/api/v1/')) fail('gitea_format');
        url.search = new URLSearchParams(query || {});
        const response = await fetchImpl(url.href, { headers: { Accept: 'application/json', Authorization: `token ${apiToken}` }, redirect: 'manual', signal: controller.signal });
        if (response.status === 401) fail('gitea_auth');
        if (response.status === 403) fail('gitea_forbidden');
        if (response.status >= 300 && response.status < 400) fail('gitea_format');
        if (!response.ok) fail('gitea_network');
        let data;
        try { data = await response.json(); } catch { fail('gitea_format'); }
        return { data, headers: response.headers };
      } finally { release(); }
    })();
    try { return await Promise.race([task, timeout]); }
    catch (failure) {
      if (failure?.name === 'GiteaError') throw failure;
      fail(controller.signal.aborted ? 'gitea_timeout' : 'gitea_network');
    } finally {
      clearTimeout(timer);
      budget.signal.removeEventListener('abort', rejectTimeout);
    }
  }
  return { operation, read };
}
