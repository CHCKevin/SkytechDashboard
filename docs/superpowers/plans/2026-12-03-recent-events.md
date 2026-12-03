# Recent Events Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Add account-wide Gitea PR events with pending/history tabs, ten rows per page, globally ordered by last update.

**Architecture:** A server-only Gitea source fetches and validates a complete snapshot, normalizes and sorts it, then filters and pages it. A Svelte tab consumes a local read-only endpoint. Optional live configuration and independent demo fixtures preserve existing OpenProject behavior.

**Tech Stack:** Node ESM, built-in node:test, Svelte 5, Vitest, existing CSS.

## Task 1: Implement and integrate the recent-events feature

Files: create `server/gitea.mjs`, `server/demo-recent-events.mjs`, `tests/gitea.test.mjs`, `web/src/components/RecentEventsTab.svelte`, `web/src/components/RecentEventsTab.test.js`, `docs/recent-events.md`; modify `server/config.mjs`, `server/index.mjs`, `server/http.mjs`, their existing tests, `web/src/lib/api.js`, its tests, `web/src/App.svelte`, `web/src/App.test.js`, `web/src/components/TopBar.svelte`, `web/src/AGENTS.md`, and `handoff.md`. Keep new styling scoped to the new component and reuse shared parchment styles.

- [x] Add failing server tests using `createGiteaSource({baseUrl, apiToken, fetchImpl, now})` and `source.list({category:'pending',page:1,refresh:false})`. Feed multiple capped upstream pages with older-created/newer-updated PRs; assert global ordering, ID tie order, exact totals, ten-row pages, state labels, author fallback, and safe generated PR links. Assert cache sharing/expiry/force, bounded requests and concurrency, duplicate/inconsistent totals retry once, upstream failures, malformed data and sanitized errors.
- [x] Run `node --test tests/gitea.test.mjs` and observe failure from absent implementation. Implement the source using fixed `/api/v1/repos/issues/search?type=pulls&state=all&page=N&limit=50`, manual redirects, bounded timeouts and page count, and shared 30-second in-flight snapshot. Normalize immediately to `{id,number,title,repository,author,status,updatedAt,url}`. Reject incomplete results; retry only consistency errors once. Keep total operation below frontend's 45-second timeout.
- [x] Add failing config/HTTP/startup tests. Optional nested `gitea:{baseUrl,apiToken}` is live-only and server-only; demo ignores live credentials. Endpoint `GET /api/recent-events?category=pending&page=1` supports only pending/history, positive safe integer pages, optional `refresh=1`. Invalid or duplicate/unknown query parameters return 400. Source errors map to fixed messages/statuses. Default absent source returns unconfigured without preventing other routes.
- [x] Run `node --test tests/config.test.mjs tests/http.test.mjs tests/index.test.mjs`, then implement configuration and wiring. Demo source supplies at least 21 rows in each category, all three statuses, and globally updated ordering without network access. Check `GET /api/config` never reveals Gitea settings.
- [x] Add failing frontend tests for fourth-tab position, retained date-nav occupancy/inert, member draft protection, category reset, pagination, shrink-to-last-page, refresh retaining category/page-one, empty/error/retry, stale responses and unmount. API test expects `/api/recent-events?category=history&page=2&refresh=1`.
- [x] Run `npm run test:web -- --run web/src/App.test.js web/src/components/RecentEventsTab.test.js web/src/lib/api.test.js` to observe missing feature failures. Implement `listRecentEvents(category,page,{refresh=false}={})`, the Svelte component and App/TopBar integration. Use an incrementing request sequence and destroy invalidation. Render title links, repo/number, local updated time, author and status. Keep pagination disabled while loading, allow category switches, hide old rows. Style existing parchment surface, responsive rows with wrapping, and no document overflow.
- [x] Run targeted tests until passing. Update handoff.md and docs/recent-events.md with optional nested configuration placeholders and documented tabs/sort/cache/refresh; include no real token. Mark design approved.
- [x] Obtain spec review then quality review; fix all material findings and rerun affected checks.

## Task 2: Verify and finish

- [x] Run `npm test` and `npm run build`; require all tests and build to pass.
- [x] Start an isolated demo service and use bundled Playwright with system Chrome to inspect desktop and narrow layouts, both categories, page two and refresh, console/CSP errors, and header occupancy. Save QA artifacts only under ignored/untracked `outputs/`.
- [x] Perform authorized read-only live source verification using local config internally: both categories' first two pages, totals, updated ordering and link origin; print counts only, never tokens or private titles.
- [x] Run `git diff --check`, inspect changes and secret exclusion, update this checklist, commit only feature files. Report behavior and verification; do not publish a PR unless requested for this feature.


## Verification record

- Full suite: 164 server tests and 376 frontend tests passed (540 total).
- Production build passed. Spec and quality reviews approved, including the later-page-to-zero regression fix.
- Isolated Chrome demo QA: both categories show ten rows; pagination, reset and refresh work; header stays 46px tall; hidden dates remain inert; 390px layout and injected long strings have no horizontal overflow; zero runtime/console errors.
- Live read-only verification: pending 58 / history 1440; first two pages of both categories ordered by updated time. Token exclusion scan passed; local configuration stays ignored.
- Feature remains on feature/recent-events; no PR publication included in this task.

