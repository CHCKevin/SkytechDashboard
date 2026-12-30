import { pageSnapshot } from './gitea.mjs';

// Deliberately fixed and independent of live credentials or network access.
const items = Array.from({ length: 48 }, (_, index) => {
  const pending = index < 24;
  const involved = index % 3 === 0;
  const waitingForMyReply = pending && (index % 12 === 0 || index % 12 === 9);
  return {
    id: 48 - index,
    number: 48 - index,
    title: index === 0 ? '更新較早建立的報表' : `改善公會功能 ${48 - index}`,
    repository: 'demo/guild',
    author: index % 2 ? '示例冒險者' : '公會夥伴',
    status: pending ? 'pending' : index % 2 ? 'merged' : 'closed',
    reviewStatus: pending ? ['waiting_review', 'changes_requested', 'unreviewed', 'approved'][index % 4] : null,
    involved,
    involvementReasons: involved
      ? (waitingForMyReply ? ['review_requested'] : [['author'], ['reviewed'], ['commented']][Math.floor(index / 3) % 3])
      : [],
    waitingForMyReply,
    updatedAt: new Date(Date.UTC(2026, 11, 3, 12, 0) - index * 60000).toISOString(),
    url: `https://gitea.example/demo/guild/pulls/${48 - index}`,
  };
});

export function createDemoRecentEventsSource() {
  return {
    async list(options = {}) {
      return pageSnapshot(items, '2026-12-03T12:00:00.000Z', options);
    },
  };
}
