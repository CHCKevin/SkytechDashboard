const published = review => review.state !== 'PENDING' && review.state !== 'REQUEST_REVIEW';
const sameUser = (user, me) => Number.isSafeInteger(user?.id) && user.id === me.id;
const reviewerKey = review => review.team?.id ? `team:${review.team.id}` : `user:${review.user?.id}`;
const commentAfter = (list, me, cutoff) => list.some(comment => {
  if (!sameUser(comment.user, me)) return false;
  const created = Date.parse(comment.created_at);
  return Number.isFinite(created) && created > cutoff;
});

/** Return only the display summary; callers retain all private upstream data. */
export function summarizeReview({ detail, reviews, me, comments = [], reviewComments = [], requestedForMe = false }) {
  const reasons = [];
  if (sameUser(detail.user, me)) reasons.push('author');
  if ([...(detail.assignees || []), detail.assignee].some(user => sameUser(user, me))) reasons.push('assignee');
  const ordered = [...reviews].sort((a, b) => Date.parse(a.submitted_at) - Date.parse(b.submitted_at) || a.id - b.id);
  const directlyRequested = (detail.requested_reviewers || []).some(user => sameUser(user, me));
  const myRequests = ordered.filter(review => review.state === 'REQUEST_REVIEW' && !review.team?.id && sameUser(review.user, me));
  if (requestedForMe || directlyRequested || myRequests.length > 0) {
    reasons.push('review_requested');
  }
  const myPublishedReviews = ordered.filter(review => published(review) && sameUser(review.user, me));
  if (myPublishedReviews.length > 0) reasons.push('reviewed');
  const allComments = [...comments, ...reviewComments];
  const hasMyComment = allComments.some(comment => sameUser(comment.user, me));
  if (hasMyComment) reasons.push('commented');

  let reviewStatus = null;
  let waitingForMyReply = false;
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

    const latestRequest = myRequests.at(-1);
    if (latestRequest) {
      if (!latestRequest.dismissed || directlyRequested) {
        const requestTime = Date.parse(latestRequest.submitted_at);
        const repliedByReview = myPublishedReviews.some(review => {
          const submitted = Date.parse(review.submitted_at);
          return submitted > requestTime || (submitted === requestTime && review.id > latestRequest.id);
        });
        waitingForMyReply = !repliedByReview && !commentAfter(allComments, me, requestTime);
      }
    } else if (directlyRequested) {
      waitingForMyReply = myPublishedReviews.length === 0 && !hasMyComment;
    }
  }
  return { reviewStatus, involved: reasons.length > 0, involvementReasons: reasons, waitingForMyReply };
}
