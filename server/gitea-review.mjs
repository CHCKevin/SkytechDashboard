const published = review => review.state !== 'PENDING' && review.state !== 'REQUEST_REVIEW';
const sameUser = (user, me) => Number.isSafeInteger(user?.id) && user.id === me.id;
const reviewerKey = review => review.team?.id ? `team:${review.team.id}` : `user:${review.user?.id}`;

/** Return only the display summary; callers retain all private upstream data. */
export function summarizeReview({ detail, reviews, me, comments = [], reviewComments = [], requestedForMe = false }) {
  const reasons = [];
  if (sameUser(detail.user, me)) reasons.push('author');
  if ([...(detail.assignees || []), detail.assignee].some(user => sameUser(user, me))) reasons.push('assignee');
  const ordered = [...reviews].sort((a, b) => Date.parse(a.submitted_at) - Date.parse(b.submitted_at) || a.id - b.id);
  if (requestedForMe || (detail.requested_reviewers || []).some(user => sameUser(user, me)) ||
      ordered.some(review => review.state === 'REQUEST_REVIEW' && !review.team?.id && sameUser(review.user, me))) {
    reasons.push('review_requested');
  }
  if (ordered.some(review => published(review) && sameUser(review.user, me))) reasons.push('reviewed');
  if ([...comments, ...reviewComments].some(comment => sameUser(comment.user, me))) reasons.push('commented');

  let reviewStatus = null;
  if (detail.state !== 'closed' && !detail.merged) {
    const decisions = new Map();
    const requests = new Map();
    let activity = false;
    for (const review of ordered) {
      if (review.state === 'PENDING') continue;
      const key = reviewerKey(review);
      if (review.state === 'REQUEST_REVIEW') {
        // A new review round supersedes only this reviewer's previous decision.
        if (!review.dismissed) decisions.delete(key);
        requests.set(key, !review.dismissed);
        continue;
      }
      activity = true;
      requests.set(key, false);
      if (['APPROVED', 'REQUEST_CHANGES'].includes(review.state)) decisions.set(key, review);
    }
    const current = [...decisions.values()].filter(review => !review.dismissed);
    const invited = (detail.requested_reviewers || []).length > 0 || [...requests.values()].some(Boolean);
    if (current.some(review => review.state === 'REQUEST_CHANGES')) reviewStatus = 'changes_requested';
    else if (invited) reviewStatus = 'waiting_review';
    else if (current.some(review => review.state === 'APPROVED' && !review.stale)) reviewStatus = 'approved';
    else reviewStatus = activity ? 'waiting_review' : 'unreviewed';
  }
  return { reviewStatus, involved: reasons.length > 0, involvementReasons: reasons };
}
