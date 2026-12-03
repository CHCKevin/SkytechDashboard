const ERRORS = {
  gitea_not_configured: [503, '尚未設定 Gitea，請先設定近期事件來源'],
  gitea_auth: [502, 'Gitea 驗證失敗，請檢查存取設定'],
  gitea_forbidden: [502, '沒有權限讀取 Gitea 近期事件'],
  gitea_timeout: [504, 'Gitea 回應逾時，請稍後重試'],
  gitea_network: [502, '無法讀取 Gitea，請稍後重試'],
  gitea_changed: [503, 'Gitea 資料正在變動，請重試'],
  gitea_format: [502, 'Gitea 回應格式不正確，請稍後重試'],
  gitea_limit: [502, 'Gitea 資料超過讀取上限，請聯絡管理員'],
};

export class GiteaError extends Error {
  constructor(code) {
    super(ERRORS[code][1]);
    this.name = 'GiteaError';
    this.code = code;
    this.status = ERRORS[code][0];
  }
}

const fail = code => { throw new GiteaError(code); };
const positive = value => Number.isSafeInteger(value) && value > 0;
const text = value => typeof value === 'string' && value.trim();

export function pageSnapshot(items, fetchedAt, { category = 'pending', page = 1 } = {}) {
  if (!['pending', 'history'].includes(category) || !positive(page)) {
    throw new TypeError('Invalid recent events selection');
  }
  const selected = items.filter(item => category === 'pending'
    ? item.status === 'pending' : item.status !== 'pending');
  return {
    category, page, pageSize: 10, total: selected.length,
    totalPages: Math.ceil(selected.length / 10), fetchedAt,
    items: selected.slice((page - 1) * 10, page * 10),
  };
}

function normalize(row, origin) {
  const repository = row?.repository?.full_name;
  const segments = typeof repository === 'string' ? repository.split('/') : [];
  if (!positive(row?.id) || !positive(row.number) || !text(row.title) || !text(row.user?.login) ||
      segments.length !== 2 || segments.some(segment => !text(segment) || segment === '.' ||
        segment === '..' || /[\\\u0000-\u001f]/.test(segment)) ||
      !['open', 'closed'].includes(row.state) || typeof row.pull_request?.merged !== 'boolean' ||
      typeof row.updated_at !== 'string' || !Number.isFinite(Date.parse(row.updated_at))) {
    fail('gitea_format');
  }
  return {
    id: row.id, number: row.number, title: row.title, repository,
    author: text(row.user.full_name) ? row.user.full_name.trim() : row.user.login,
    status: row.pull_request.merged ? 'merged' : row.state === 'closed' ? 'closed' : 'pending',
    updatedAt: row.updated_at,
    url: `${origin}/${segments.map(encodeURIComponent).join('/')}/pulls/${row.number}`,
  };
}

export function createGiteaSource({
  baseUrl, apiToken, fetchImpl = fetch, now = Date.now,
  requestTimeoutMs = 10000, operationTimeoutMs = 35000, maxPages = 200,
} = {}) {
  let snapshot = null;
  let inflight = null;

  async function fetchSnapshot() {
    if (!baseUrl || !apiToken) fail('gitea_not_configured');
    const operation = new AbortController();
    const timer = setTimeout(() => operation.abort(), Math.min(operationTimeoutMs, 35000));

    async function read(page) {
      if (operation.signal.aborted) fail('gitea_timeout');
      const controller = new AbortController();
      const abort = () => controller.abort();
      operation.signal.addEventListener('abort', abort, { once: true });
      let rejectTimeout;
      // Race the entire fetch/body operation: injected transports may ignore abort.
      const timeout = new Promise((_, reject) => {
        rejectTimeout = () => {
          controller.abort();
          reject(new GiteaError('gitea_timeout'));
        };
      });
      const requestTimer = setTimeout(rejectTimeout, Math.min(requestTimeoutMs, 10000));
      operation.signal.addEventListener('abort', rejectTimeout, { once: true });
      try {
        return await Promise.race([timeout, (async () => {
          const url = new URL('/api/v1/repos/issues/search', baseUrl);
          url.search = new URLSearchParams({ type: 'pulls', state: 'all', page: String(page), limit: '50' });
          const response = await fetchImpl(url.href, {
            headers: { Accept: 'application/json', Authorization: `token ${apiToken}` },
            redirect: 'manual', signal: controller.signal,
          });
          if (response.status === 401) fail('gitea_auth');
          if (response.status === 403) fail('gitea_forbidden');
          if (response.status >= 300 && response.status < 400) fail('gitea_format');
          if (!response.ok) fail('gitea_network');
          const rawTotal = response.headers.get('X-Total-Count');
          if (rawTotal === null || !/^\d+$/.test(rawTotal) || !Number.isSafeInteger(Number(rawTotal))) {
            fail('gitea_format');
          }
          let rows;
          try { rows = await response.json(); } catch { fail('gitea_format'); }
          if (!Array.isArray(rows) || rows.length > 50) fail('gitea_format');
          return { total: Number(rawTotal), items: rows.map(row => normalize(row, new URL(baseUrl).origin)) };
        })()]);
      } catch (error) {
        if (error instanceof GiteaError) throw error;
        fail(controller.signal.aborted ? 'gitea_timeout' : 'gitea_network');
      } finally {
        clearTimeout(requestTimer);
        operation.signal.removeEventListener('abort', abort);
        operation.signal.removeEventListener('abort', rejectTimeout);
      }
    }

    async function round() {
      const first = await read(1);
      const cap = first.items.length;
      if (first.total === 0) {
        if (cap) fail('gitea_changed');
        return [];
      }
      if (!cap || cap > first.total) fail('gitea_changed');
      const pages = Math.ceil(first.total / cap);
      if (pages > maxPages) fail('gitea_limit');
      const results = [first];
      let next = 2;
      await Promise.all(Array.from({ length: Math.min(4, pages - 1) }, async () => {
        while (next <= pages) {
          const page = next++;
          results[page - 1] = await read(page);
        }
      }));
      const items = results.flatMap(result => {
        if (result.total !== first.total) fail('gitea_changed');
        return result.items;
      });
      if (items.length !== first.total || new Set(items.map(item => item.id)).size !== items.length) {
        fail('gitea_changed');
      }
      return items.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || b.id - a.id);
    }

    try {
      let items;
      try { items = await round(); } catch (error) {
        if (error.code !== 'gitea_changed') throw error;
        items = await round();
      }
      return { items, fetchedAt: new Date(now()).toISOString(), time: now() };
    } finally {
      clearTimeout(timer);
      operation.abort();
    }
  }

  return {
    async list({ category = 'pending', page = 1, refresh = false } = {}) {
      if (!['pending', 'history'].includes(category) || !positive(page)) {
        throw new TypeError('Invalid recent events selection');
      }
      if (!inflight && (refresh || !snapshot || now() - snapshot.time >= 30000)) {
        // Invalidate before refresh so a failed fetch cannot present stale data as fresh.
        snapshot = null;
        inflight = fetchSnapshot().then(value => (snapshot = value)).finally(() => { inflight = null; });
      }
      const value = inflight ? await inflight : snapshot;
      return pageSnapshot(value.items, value.fetchedAt, { category, page });
    },
  };
}
