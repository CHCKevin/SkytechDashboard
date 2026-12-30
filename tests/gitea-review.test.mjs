import test from 'node:test';
import assert from 'node:assert/strict';
const { summarizeReview } = await import('../server/gitea-review.mjs').catch(() => ({}));
const me = { id: 7 };
const detail = { state: 'open', merged: false, user: { id: 1 }, requested_reviewers: [] };
const review = (id, state, extra = {}) => ({ id, state, user: { id: 2 }, submitted_at: `2026-12-01T00:00:${String(id).padStart(2, '0')}Z`, ...extra });
const summary = (reviews = [], extra = {}) => summarizeReview({ detail, reviews, me, comments: [], reviewComments: [], ...extra });
test('empty or private review activity is unreviewed and uninvolved', () => {
  assert.equal(typeof summarizeReview, 'function');
  assert.deepEqual(summary([review(1, 'PENDING', { user: me })]), { reviewStatus: 'unreviewed', involved: false, involvementReasons: [], waitingForMyReply: false });
});
test('latest formal decision wins; comments do not clear decisions; dismissals cannot revive older decisions', () => {
  assert.equal(summary([review(1, 'REQUEST_CHANGES'), review(2, 'COMMENT')]).reviewStatus, 'changes_requested');
  assert.equal(summary([review(1, 'REQUEST_CHANGES'), review(2, 'APPROVED')]).reviewStatus, 'approved');
  assert.equal(summary([review(1, 'APPROVED'), review(2, 'REQUEST_CHANGES', { dismissed: true })]).reviewStatus, 'waiting_review');
  assert.equal(summary([review(1, 'APPROVED', { stale: true })]).reviewStatus, 'waiting_review');
  assert.equal(summary([review(1, 'REQUEST_CHANGES', { stale: true })]).reviewStatus, 'changes_requested');
});
test('changes precede invitations, which precede approvals; completed historical requests expire', () => {
  const invited = { ...detail, requested_reviewers: [{ id: 3 }] };
  assert.equal(summary([review(1, 'APPROVED')], { detail: invited }).reviewStatus, 'waiting_review');
  assert.equal(summary([review(1, 'REQUEST_CHANGES')], { detail: invited }).reviewStatus, 'changes_requested');
  assert.equal(summary([review(1, 'REQUEST_REVIEW'), review(2, 'APPROVED')]).reviewStatus, 'approved');
  assert.equal(summary([review(1, 'REQUEST_REVIEW', { team: { id: 4 } })]).reviewStatus, 'waiting_review');
});
test('re-requesting a review replaces only that reviewer’s prior decision', () => {
  const prior = review(1, 'REQUEST_CHANGES', { stale: true });
  const again = review(2, 'REQUEST_REVIEW');
  const requested = { detail: { ...detail, requested_reviewers: [again.user] } };
  assert.equal(summary([again, prior], requested).reviewStatus, 'waiting_review');
  assert.equal(summary([prior, again]).reviewStatus, 'waiting_review');
  assert.equal(summary([prior, again, review(3, 'REQUEST_CHANGES', { user: me })], requested).reviewStatus, 'changes_requested');
  assert.equal(summary([prior, again, review(3, 'REQUEST_CHANGES')]).reviewStatus, 'changes_requested');
  assert.equal(summary([prior, again, review(3, 'APPROVED')]).reviewStatus, 'approved');
  assert.equal(summary([prior, { ...again, dismissed: true }]).reviewStatus, 'changes_requested');
});
test('numeric identity recognizes every participation source and keeps historical reviews', () => {
  for (const [extra, reason] of [
    [{ detail: { ...detail, user: me } }, 'author'],
    [{ detail: { ...detail, assignees: [me] } }, 'assignee'],
    [{ detail: { ...detail, requested_reviewers: [me] } }, 'review_requested'],
    [{ requestedForMe: true }, 'review_requested'],
    [{ reviews: [review(1, 'APPROVED', { user: me, dismissed: true, stale: true })] }, 'reviewed'],
    [{ comments: [{ user: me }] }, 'commented'],
    [{ reviewComments: [{ user: me }] }, 'commented'],
  ]) {
    const result = summary(extra.reviews || [], extra);
    assert.equal(result.involved, true, reason);
    assert.ok(result.involvementReasons.includes(reason));
  }
  assert.equal(summary([], { detail: { ...detail, user: { id: 9, login: 'same' } }, me: { id: 7, login: 'same' } }).involved, false);
  assert.equal(summary([review(1, 'REQUEST_REVIEW')]).involved, false);
  assert.equal(summary([], { detail: { ...detail, state: 'closed', merged: true } }).reviewStatus, null);
});

test('waitingForMyReply flags unanswered personal review requests and clears on later review or comment', () => {
  const req = review(1, 'REQUEST_REVIEW', { user: me, submitted_at: '2026-12-01T10:00:00Z' });
  assert.equal(summary([req]).waitingForMyReply, true);
  for (const state of ['APPROVED', 'REQUEST_CHANGES', 'COMMENT']) {
    assert.equal(summary([req, review(2, state, { user: me, submitted_at: '2026-12-01T10:05:00Z' })]).waitingForMyReply, false, state);
  }
  // Same second but higher review id counts as after the request.
  assert.equal(summary([req, review(2, 'COMMENT', { user: me, submitted_at: '2026-12-01T10:00:00Z' })]).waitingForMyReply, false);
  // General comment or code review comment strictly after request clears waitingForMyReply; older or same-second does not.
  assert.equal(summary([req], { comments: [{ user: me, created_at: '2026-12-01T10:00:01Z' }] }).waitingForMyReply, false);
  assert.equal(summary([req], { reviewComments: [{ user: me, created_at: '2026-12-01T10:00:01Z' }] }).waitingForMyReply, false);
  assert.equal(summary([req], { comments: [{ user: me, created_at: '2026-12-01T10:00:00Z' }] }).waitingForMyReply, true);
  assert.equal(summary([req], { reviewComments: [{ user: me, created_at: '2026-12-01T09:59:59Z' }] }).waitingForMyReply, true);
});

test('waitingForMyReply reactivates on re-request and ignores drafts, other users, dismissals, teams and closed PRs', () => {
  const firstReq = review(1, 'REQUEST_REVIEW', { user: me, submitted_at: '2026-12-01T10:00:00Z' });
  const myReply = review(2, 'APPROVED', { user: me, submitted_at: '2026-12-01T10:05:00Z' });
  const secondReq = review(3, 'REQUEST_REVIEW', { user: me, submitted_at: '2026-12-01T10:10:00Z' });
  assert.equal(summary([firstReq, myReply, secondReq], {
    comments: [{ user: me, created_at: '2026-12-01T10:06:00Z' }],
  }).waitingForMyReply, true);
  // Private draft by me or replies by others do not clear waitingForMyReply.
  assert.equal(summary([firstReq, review(2, 'PENDING', { user: me, submitted_at: '2026-12-01T10:05:00Z' })]).waitingForMyReply, true);
  assert.equal(summary([firstReq, review(2, 'APPROVED', { user: { id: 9 }, submitted_at: '2026-12-01T10:05:00Z' })], {
    comments: [{ user: { id: 9 }, created_at: '2026-12-01T10:05:00Z' }],
    reviewComments: [{ user: { id: 9 }, created_at: '2026-12-01T10:05:00Z' }],
  }).waitingForMyReply, true);
  // Dismissed request, team request, and closed/merged PRs are never waitingForMyReply.
  assert.equal(summary([review(1, 'REQUEST_REVIEW', { user: me, dismissed: true })]).waitingForMyReply, false);
  assert.equal(summary([review(1, 'REQUEST_REVIEW', { user: { id: 0 }, team: { id: 4 } })], { requestedForMe: true }).waitingForMyReply, false);
  assert.equal(summary([firstReq], { detail: { ...detail, state: 'closed', merged: false } }).waitingForMyReply, false);
  assert.equal(summary([firstReq], { detail: { ...detail, state: 'closed', merged: true } }).waitingForMyReply, false);
});

test('waitingForMyReply falls back to detail.requested_reviewers when no personal REQUEST_REVIEW row exists', () => {
  const invited = { ...detail, requested_reviewers: [me] };
  assert.equal(summary([], { detail: invited }).waitingForMyReply, true);
  assert.equal(summary([review(1, 'COMMENT', { user: me })], { detail: invited }).waitingForMyReply, false);
  assert.equal(summary([], { detail: invited, comments: [{ user: me, created_at: '2026-12-01T10:05:00Z' }] }).waitingForMyReply, false);
  // A dismissed personal REQUEST_REVIEW does not fall back if still not in requested_reviewers,
  // but if requested_reviewers still lists me after a dismissed row, wait for reply unless a newer reply exists.
  const dismissed = review(1, 'REQUEST_REVIEW', { user: me, dismissed: true, submitted_at: '2026-12-01T10:00:00Z' });
  assert.equal(summary([dismissed], { detail: { ...detail, requested_reviewers: [] } }).waitingForMyReply, false);
});
