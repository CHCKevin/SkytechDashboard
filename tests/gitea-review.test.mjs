import test from 'node:test';
import assert from 'node:assert/strict';
const { summarizeReview } = await import('../server/gitea-review.mjs').catch(() => ({}));
const me = { id: 7 };
const detail = { state: 'open', merged: false, user: { id: 1 }, requested_reviewers: [] };
const review = (id, state, extra = {}) => ({ id, state, user: { id: 2 }, submitted_at: `2026-12-01T00:00:${String(id).padStart(2, '0')}Z`, ...extra });
const summary = (reviews = [], extra = {}) => summarizeReview({ detail, reviews, me, comments: [], reviewComments: [], ...extra });
test('empty or private review activity is unreviewed and uninvolved', () => {
  assert.equal(typeof summarizeReview, 'function');
  assert.deepEqual(summary([review(1, 'PENDING', { user: me })]), { reviewStatus: 'unreviewed', involved: false, involvementReasons: [] });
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
