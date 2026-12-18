import { listRecentEvents } from './api.js';

// One cache per mounted dashboard. Never persist private PR data to disk.
export function createReviewPages(now = Date.now) {
  const pages = new Map();
  const flights = new Map();
  const key = (category, page) => category + ':' + page;

  function peek(category, page) {
    const entry = pages.get(key(category, page));
    if (entry && now() - entry.time < 120000) return entry.data;
  }

  async function read(category, page, refresh = false) {
    const id = key(category, page);
    if (refresh) {
      pages.clear();
      flights.clear();
    }
    if (flights.has(id)) return flights.get(id);
    const entry = pages.get(id);
    if (entry && now() - entry.time < 30000) return entry.data;
    const time = now();
    const flight = listRecentEvents(category, page, { refresh });
    flights.set(id, flight);
    try {
      const data = await flight;
      if (data && flights.get(id) === flight) {
        const fetched = Date.parse(data.fetchedAt);
        for (const [other, cached] of pages) {
          if (other.startsWith(category + ':') &&
              (cached.data.total !== data.total || cached.data.fetchedAt !== data.fetchedAt)) pages.delete(other);
        }
        pages.delete(id);
        pages.set(id, { data, time: Number.isFinite(fetched) ? Math.min(time, fetched) : time });
        if (pages.size > 8) pages.delete(pages.keys().next().value);
      }
      return data;
    } catch (error) {
      if (flights.get(id) === flight) pages.delete(id);
      throw error;
    } finally {
      if (flights.get(id) === flight) flights.delete(id);
    }
  }
  return { peek, read, warm: (category, page) => read(category, page).catch(() => {}) };
}
