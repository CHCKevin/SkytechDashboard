# Guild Members Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development for bounded implementation and review, and test-driven-development for behavioral changes. Work on the existing `feature/guild-members` branch. Do not push or create a PR as part of this implementation.

**Goal:** Add the approved RPG member profile page with a shared roster, detailed portrait, nine-axis ability editing and persistent personal notes.

**Architecture:** Reuse the hall roster, JSON list store, HTTP protections and PixelArt renderer. Store profile patches separately from the roster; use a static ability definition extracted from the reference workbook. Keep page orchestration, radar, matrix dialog, notes and portrait modules separate.

**Tech Stack:** Node.js ESM, Svelte 5, SVG pixel art, node:test, Vitest and Testing Library.

## Task 1: Profile persistence and HTTP API

- [x] Write `tests/member-profiles.test.mjs` for empty profiles, persisted reload, independent member IDs, concurrent partial updates and corrupt data preservation. Add HTTP tests in `tests/http.test.mjs` and real startup wiring in `tests/index.test.mjs`.
- [x] Run `node --test tests/member-profiles.test.mjs tests/http.test.mjs tests/index.test.mjs`; confirm failures reflect missing behavior.
- [x] Create `server/member-profiles.mjs` using `createJsonListFile`. Profiles are `{userId, levels: Array(9).fill(null), note: ''}`. Reject invalid records, duplicates and unknown fields in saved data; serialize read-modify-write.
- [x] Add `parseMemberProfileInput` to `server/validate.mjs`: only levels/note, nonempty patch, nine null or integer 0..6 values, string note <=4000.
- [x] Wire `GET /api/members`, `GET/PATCH /api/members/:id/profile` in `server/http.mjs`. Verify roster membership for profile reads/writes, return 404 if removed, map corrupt files to explicit 500 errors. Use existing write protections.
- [x] Wire mode-specific profile paths in `server/index.mjs`; rerun targeted tests.

## Task 2: Static ability definitions and detailed portrait

- [x] Extract nine rows and seven levels from `docs/ref/軟體人員評估表.xlsx` sheet3 XML into `web/src/lib/abilities.js`. Preserve all 63 descriptions, full table names, short radar names and level titles. No workbook names or scores become initial app data.
- [x] Add ability tests for nine axes, seven levels and complete descriptions; add portrait tests for stable 48x72 output, palette validity, identity preservation and real subpixel detail.
- [x] Run `npx vitest run --config web/vite.config.js web/src/lib/abilities.test.js web/src/lib/portrait.test.js`; observe missing functionality fail.
- [x] Implement `web/src/lib/portrait.js` based on the existing `lookFor`, palette and character render. Refine hair, skin/face, clothing and accessories at 48x72 rather than merely scaling. Return the existing `{width,height,rects}` shape for PixelArt.
- [x] Rerun targeted tests and visually inspect a set of hair/headgear variants.

## Task 3: Profile UI and editing

- [x] Add `AbilityRadar.test.js`, `AbilityDialog.test.js`, `MemberNotes.test.js`, `GuildMembersTab.test.js`, plus integration assertions in `web/src/App.test.js`; run targeted Vitest and confirm failures before production edits.
- [x] Add `listMembers/getMemberProfile/updateMemberProfile` to `web/src/lib/api.js` using the existing request helper.
- [x] Implement `AbilityRadar.svelte`: fixed 0..6 axes, explicit null labels, points for partial assessments and filled polygon only for complete assessments. Entire chart is a keyboard-operable edit button.
- [x] Implement `AbilityDialog.svelte`: native modal dialog with focus restoration; 9x7 radio matrix with descriptions, row clear controls, sticky headers, horizontal scrolling, local draft, save/cancel and retained failures.
- [x] Implement `MemberNotes.svelte`: read view preserving newlines, editable textarea <=4000, save/cancel, retain errors, report dirty/saving state to page.
- [x] Implement `GuildMembersTab.svelte`: persistent right roster, initial selection prompt, standalone roster/profile load errors and retry, request sequence protection, independent field saves, removed-member errors, dirty switch guards and beforeunload protection.
- [x] Modify `App.svelte` and `TopBar.svelte`: third tab, parent-controlled navigation guard. Per the final user clarification, hide date controls on members using visibility while preserving their layout space; disable hidden controls with inert/aria-hidden. Add scoped page/layout styles to `web/src/styles/pixel.css` with mobile roster first and no inline styles.
- [x] Rerun component and app tests. Exercise save/cancel, null versus zero, late responses, rejected writes and draft navigation.

## Task 4: Integration review, visual QA and handoff

- [x] Run `npm test` and `npm run build`, inspect complete results.
- [ ] Browser QA pending: a separate demo started successfully on 4199 with a temporary dataDir, but neither a connected browser nor the built-in browser was available. Desktop/mobile layout, native focus and CSP console remain unverified. Portrait sample collage was visually inspected; component and startup/persistence tests passed. The temporary demo process was stopped.
- [x] Request spec compliance review, resolve findings, then request code quality review and resolve findings. Rerun affected checks after changes.
- [x] Update `handoff.md` and `tasks/todo.md` with API/storage, portrait behavior and actual verification. Mark completed plan items.
- [x] Finish on `feature/guild-members` and report implementation and tests; do not merge, publish or push without a new request.
