import { summarizeReview } from './gitea-review.mjs';
import { createGiteaTransport } from './gitea-transport.mjs';

const ERRORS = {
  gitea_not_configured: [503, '尚未設定 Gitea，請先設定任務審核來源'],
  gitea_auth: [502, 'Gitea 驗證失敗，請檢查存取設定'],
  gitea_forbidden: [502, '沒有權限讀取 Gitea 任務審核'],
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
  requestTimeoutMs = 10000, operationTimeoutMs = 35000, maxPages = 200, maxRequests = 2500,
} = {}) {
  const transport = createGiteaTransport({ baseUrl, apiToken, fetchImpl, requestTimeoutMs, operationTimeoutMs, maxRequests, error: code => new GiteaError(code) });
  const snapshots = { pending: {}, history: {} };
  let userCache;
  let userFlight;
  let requestedCache;
  let requestedFlight;
  const summaries = new Map();
  const summaryFlights = new Map();
  const fresh = entry => entry && now() - entry.time < 30000;
  function pruneSummaries() {
    for (const [key, entry] of summaries) {
      if (!fresh(entry)) summaries.delete(key);
    }
    while (summaries.size > 1000) {
      summaries.delete(summaries.keys().next().value);
    }
  }

  async function array(path, query, budget) {
    const result = await transport.read(path, query, budget);
    if (!Array.isArray(result.data)) fail('gitea_format');
    return result;
  }
  function total(headers) {
    const value = headers.get('X-Total-Count');
    if (value === null || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) fail('gitea_format');
    return Number(value);
  }
  async function search(budget, query = {}) {
    async function round() {
      const read = async page => {
        const result = await array('/api/v1/repos/issues/search', { type: 'pulls', state: 'all', limit: '50', ...query, page: String(page) }, budget);
        if (result.data.length > 50) fail('gitea_format');
        return { count: total(result.headers), items: result.data.map(row => normalize(row, new URL(baseUrl).origin)) };
      };
      const first = await read(1);
      const cap = first.items.length;
      if (!first.count) {
        if (cap) fail('gitea_changed');
        return [];
      }
      if (!cap || cap > first.count) fail('gitea_changed');
      const pages = Math.ceil(first.count / cap);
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
        if (result.count !== first.count) fail('gitea_changed');
        return result.items;
      });
      if (items.length !== first.count || new Set(items.map(item => item.id)).size !== items.length) fail('gitea_changed');
      return items.sort((a,b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || b.id - a.id);
    }
    try {
      return await round();
    } catch (error) {
      if (error.code !== 'gitea_changed') throw error;
      return round();
    }
  }
  async function me(budget) {
    if (fresh(userCache)) return userCache.value;
    if (!userFlight) userFlight = transport.read('/api/v1/user', {}, budget).then(({data}) => {
      if (!positive(data?.id)) fail('gitea_format');
      userCache = { time: now(), value: { id: data.id } };
      return userCache.value;
    }).finally(() => { userFlight = null; });
    return userFlight;
  }
  async function requested(budget) {
    if (fresh(requestedCache)) return requestedCache.value;
    if (!requestedFlight) requestedFlight = search(budget, { review_requested: 'true' }).then(items => {
      requestedCache = { time: now(), value: new Set(items.map(item => item.id)) };
      return requestedCache.value;
    }).finally(() => { requestedFlight = null; });
    return requestedFlight;
  }
  function validateReviews(rows) {
    for (const review of rows) {
      if (!positive(review?.id) || (review.user != null && !Number.isSafeInteger(review.user.id)) ||
          (review.team != null && !positive(review.team.id)) ||
          !['PENDING','COMMENT','APPROVED','REQUEST_CHANGES','REQUEST_REVIEW'].includes(review.state) ||
          typeof review.submitted_at !== 'string' || !Number.isFinite(Date.parse(review.submitted_at)) ||
          (review.dismissed !== undefined && typeof review.dismissed !== 'boolean') ||
          (review.stale !== undefined && typeof review.stale !== 'boolean') ||
          (review.comments_count !== undefined && (!Number.isSafeInteger(review.comments_count) || review.comments_count < 0))) fail('gitea_format');
    }
  }
  async function reviews(path, budget) {
    const first = await array(path, {page:'1',limit:'50'}, budget);
    const count = total(first.headers);
    if (count > maxPages) fail('gitea_limit');
    if (first.data.length > 50 || first.data.length > count) fail('gitea_changed');
    // A short batch can mean hidden drafts or a server-side cap. Only a
    // complete batch is safe; otherwise read every slot at known capacity.
    const rows = first.data.length === count ? first.data : [];
    for (let page = 1; first.data.length !== count && page <= count; page++) {
      const result = await array(path, {page:String(page),limit:'1'}, budget);
      if (total(result.headers) !== count || result.data.length > 1) fail('gitea_changed');
      rows.push(...result.data);
    }
    if (new Set(rows.map(row => row.id)).size !== rows.length) fail('gitea_changed');
    validateReviews(rows);
    return rows;
  }
  function validateComments(rows) {
    if (rows.some(row => row === null || typeof row !== 'object' || Array.isArray(row) ||
        (row.user != null && !Number.isSafeInteger(row.user.id)) ||
        typeof row.created_at !== 'string' || !Number.isFinite(Date.parse(row.created_at)))) fail('gitea_format');
    return rows;
  }
  async function enrich(item, user, budget) {
    const key = [item.id,item.updatedAt,user.id].join(':');
    if (fresh(summaries.get(key))) return summaries.get(key).value;
    if (!summaryFlights.has(key)) {
      const flight = (async () => {
        const repo = item.repository.split('/').map(encodeURIComponent).join('/');
        const path = '/api/v1/repos/' + repo;
        const pull = path + '/pulls/' + item.number;
        const [{data:detail}, allReviews] = await Promise.all([
          transport.read(pull, {}, budget), reviews(pull + '/reviews', budget),
        ]);
        if (!positive(detail?.id) || detail.number !== item.number || !Number.isSafeInteger(detail.user?.id) || !['open','closed'].includes(detail.state) || typeof detail.merged !== 'boolean' ||
            !Array.isArray(detail.requested_reviewers || []) || !Array.isArray(detail.assignees || [])) fail('gitea_format');
        const status = detail.merged ? 'merged' : detail.state === 'closed' ? 'closed' : 'pending';
        if (status !== item.status) fail('gitea_changed');
        const input = { detail, reviews: allReviews, me: user, comments: [], reviewComments: [] };
        let summary = summarizeReview(input);
        if (!summary.involved && allReviews.some(review => review.team?.id && review.state === 'REQUEST_REVIEW')) {
          input.requestedForMe = (await requested(budget)).has(item.id);
          summary = summarizeReview(input);
        }
        if (!summary.involved || summary.waitingForMyReply) {
          const comments = await array(path + '/issues/' + item.number + '/comments', {}, budget);
          input.comments = validateComments(comments.data);
          const commentTotal = comments.headers.get('X-Total-Count');
          if (commentTotal !== null && total(comments.headers) !== comments.data.length) fail('gitea_format');
          summary = summarizeReview(input);
        }
        if (!summary.involved || summary.waitingForMyReply) {
          for (const review of allReviews.filter(review => review.state !== 'PENDING' && review.comments_count !== 0)) {
            const result = await array(pull + '/reviews/' + review.id + '/comments', {}, budget);
            input.reviewComments.push(...validateComments(result.data));
            summary = summarizeReview(input);
            if (summary.involved && !summary.waitingForMyReply) break;
          }
        }
        summaries.set(key, { time: now(), value: summary });
        pruneSummaries();
        return summary;
      })().finally(() => { summaryFlights.delete(key); });
      summaryFlights.set(key, flight);
    }
    return summaryFlights.get(key);
  }
  return {
    async list({ category = 'pending', page = 1, refresh = false } = {}) {
      if (!['pending','history'].includes(category) || !positive(page)) throw new TypeError('Invalid recent events selection');
      if (!baseUrl || !apiToken) fail('gitea_not_configured');
      pruneSummaries();
      const budget = transport.operation();
      try {
        const slot = snapshots[category];
        if (refresh) {
          requestedCache = null;
          snapshots.pending.value = snapshots.history.value = null;
        }
        if (!slot.flight && !fresh(slot.value)) {
          const state = category === 'pending' ? 'open' : 'closed';
          slot.flight = search(budget, { state }).then(items => {
            slot.value = { items, time: now(), fetchedAt: new Date(now()).toISOString() };
            return slot.value;
          }).finally(() => { slot.flight = null; });
        }
        const value = slot.flight ? await slot.flight : slot.value;
        const result = pageSnapshot(value.items, value.fetchedAt, { category, page });
        if (!result.items.length) return result;
        const user = await me(budget);
        if (refresh) {
          for (const item of result.items) {
            summaries.delete([item.id, item.updatedAt, user.id].join(':'));
          }
        }
        result.items = await Promise.all(result.items.map(async item => ({
          ...item, ...await enrich(item, user, budget),
        })));
        return result;
      } catch (error) {
        budget.cancel();
        throw error;
      }
    },
  };
}
