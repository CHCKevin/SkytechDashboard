# Event Participation and Review Status Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Highlight my PR participation and summarize open PRs using four review states.

**Architecture:** Retain the existing complete, sorted PR snapshot. Enrich only the selected ten rows with authenticated user, PR, review and necessary discussion data using a bounded server transport. Return safe summary fields to the existing Svelte list.

**Tech Stack:** Node ESM, node:test, Svelte 5, Vitest, existing pixel CSS.

## Task 1: Implement participation and review summaries end to end

Files: create `server/gitea-review.mjs` (pure summary rules), `server/gitea-transport.mjs` (shared bounded fixed-origin GET transport), `tests/gitea-review.test.mjs`, `tests/gitea.test.mjs` (enrichment fixtures integrated here); modify `server/gitea.mjs`, `server/demo-recent-events.mjs`, `tests/gitea.test.mjs`, `tests/index.test.mjs`, `web/src/components/RecentEventsTab.svelte`, its tests, `docs/recent-events.md`, `handoff.md`, and the approved participation spec status.

- [x] Write failing tests for a pure `summarizeReview({detail,reviews,me,comments,reviewComments,requestedForMe})` helper returning `{reviewStatus,involved,involvementReasons}`. Cover author, assignee, direct/team invitation, review/comment/code-reply participation, numeric identity, ignored private drafts, dismissed/stale historical participation and no participation. Include review timeline fixtures using `{id,user:{id},state,submitted_at,dismissed,stale}`; assert latest decisions, comment not clearing a decision, dismissed newest not reviving older decisions, stale approval, persistent stale changes, invitation priorities and all four outcomes.
- [x] Run `node --test tests/gitea-review.test.mjs` and observe missing-summary failures. Implement the pure helper, keeping `status` pending/merged/closed unchanged. Pending `reviewStatus` is changes_requested > waiting_review if an outstanding invitation > approved if a current approval > waiting_review if only prior submitted activity > unreviewed. Historical rows have null reviewStatus. Treat current requested_reviewers and latest REQUEST_REVIEW team records as invitations.
- [x] Add failing transport/enrichment tests around `createGiteaSource({baseUrl,apiToken,fetchImpl,now,requestTimeoutMs,operationTimeoutMs,maxPages})`. Fixtures route by URL and exercise `/api/v1/user`, selected PR detail, paginated reviews, issue comments and necessary review comments. Assert only selected rows are enriched, no private body/email exposure, state changes fail explicitly, total-sorted pagination stays intact, four concurrent GETs maximum globally, whole-response 35s budget including bodies, sanitized errors, manual redirects and fixed-origin paths.
- [x] Observe targeted RED with `node --test tests/gitea.test.mjs`. Extract reusable transport from current source without changing the existing full-list safeguards. Use one source-level semaphore of four, per-request timeout10s and list-call budget35s; cap page counts and enrichment request counts and fail on bounds. Keep refresh/in-flight consistent across global and per-PR caches. Cache identity and summaries for30s with PR ID/update/user key; force refresh invalidates selected enrichment. Never cache failures. Use read-only account review-request query or verified team membership for team invitation involvement.
- [x] Verify actual1.20 pagination metadata before assuming completeness. Reviews may hide other users' PENDING drafts after paging: follow reliable Link/total page metadata rather than short-page termination. General comments and review comments use actual unpaged endpoint behavior. Never truncate a returned discussion silently. Stop participation exploration after any confirmed reason, but always finish required open-PR review-state reads.
- [x] Run backend targeted checks until GREEN. Update existing source fixtures for identity/enrichment rather than adding a production bypass. Add demo fields covering all four open states and both categories' involved/uninvolved cases, and startup assertions for these fields.
- [x] Add frontend failing tests with pending fixtures for waiting_review, changes_requested, unreviewed and approved, historical merged/closed, involved badge with accessible reason and uninvolved absence. Assert existing title/author/status layout, safe links, error/retry, pagination/races/empty shrink stay intact.
- [x] Run `npm run test:web -- --run web/src/components/RecentEventsTab.test.js web/src/App.test.js` and observe failures, then render the new summary labels and accessible badge with a subtle pixel-style row accent. Preserve long-word wrapping, common header occupancy and ten-row paging; add status colors using existing CSS variables.
- [x] Run targeted checks until GREEN. Update docs on participation scope, current decisions, 30s caches/refresh, read-only behavior, request bounds and failure handling; mark spec approved. Obtain spec review then quality review and resolve all material findings.

## Task 2: Validate and commit

- [x] Run full `npm test` and `npm run build`; require zero failures.
- [x] Use isolated demo Chrome QA at desktop and390px for four labels, participation badges/reasons, historical labels, ten rows, category/page/refresh behavior, retained header dimensions, long text, and zero runtime/CSP errors. Keep screenshots in untracked `outputs/`.
- [x] Read-only live check via local config, printing only aggregate statuses/involvement/timing: both categories' first page and repeat page for caching; confirm numeric summaries, sort and safe response fields. Verify review pagination metadata and no false no-review outcomes.
- [x] Run secret exclusion and `git diff --check`; record verification, commit only scoped source/test/doc files on existing `feature/recent-events`. Keep local keys ignored; do not stage reference spreadsheets or outputs; no PR publication is part of this task.


## Verification record

- Baseline: 164 server and 376 frontend tests passed.
- Final: 180 server and 377 frontend tests passed (557 total); production build passed. Final server rerun includes malformed-comment RED/GREEN regression; frontend/build remained unchanged by that server-only fix.
- Spec and quality reviews approved, with no outstanding findings.
- Isolated Chrome QA: all four pending labels; involvement badges and accessible reasons on both categories; historical statuses preserved; ten rows; page/category/refresh behavior; header46px unchanged; dates hidden/inert;390px and injected long strings no overflow; no runtime/CSP console errors.
- Live read-only: first20 rows per category globally ordered; pending57 with12 involved, history1441 with10 involved in sampled20; whole verification~6.3seconds. No private titles, discussion bodies, or secrets printed.
- Secret exclusion scan passed. Local configuration remains ignored; screenshots and reference files remain untracked. Work retained on feature/recent-events; no PR publication requested for this increment.

