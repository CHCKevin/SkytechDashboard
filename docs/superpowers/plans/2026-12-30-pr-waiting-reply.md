# PR 審核「等我回覆」實作計畫

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在「PR 審核／任務審核」頁籤讀取待處理 PR 時，偵測最近一次直接請求我個人審核後尚未回應的項目（不含更新分支的 merge commit／push 與私人草稿），並於該列「我有參與」下方顯示「等我回覆」徽章。

**Architecture:** 沿用現有後端「當頁最多 10 筆補查」與純函式摘要架構：在 `server/gitea-review.mjs` 擴充 `summarizeReview` 產出 `waitingForMyReply`，在 `server/gitea.mjs` 對仍有待回覆個人請求的待處理 PR 條件式補讀一般留言與程式碼討論留言並驗證 `created_at`，於 `server/demo-recent-events.mjs` 補齊示例案例，最後在 `web/src/components/RecentEventsTab.svelte`（及 `office.css`）於既有右側預留區以垂直堆疊顯示「我有參與」與「等我回覆」。

**Tech Stack:** Node.js ESM (`node:test`), Svelte 5, Vitest + Testing Library, pixel/office CSS.

**Spec:** `docs/superpowers/specs/2026-12-30-pr-waiting-reply-design.md`

## Global Constraints

- 僅以 `/api/v1/user` 數值 ID 辨識「我」，不得寫死 `ted_chen` 或比對顯示名稱。
- 僅在待處理（`detail.state !== 'closed' && !detail.merged`）PR 標示 `waitingForMyReply: true`；已合併／已關閉一律 `false`。
- 僅針對直接請求我個人的審核請求（`!review.team?.id`），團隊邀請不觸發 `waitingForMyReply`。
- 不得把更新分支的 merge commit（例如 `Merge branch 'develop' into ...`）、push 或 `PENDING` 私人審核草稿算作已回應。
- 維持既有 30 秒快取、最多 4 並行、10 秒／35 秒／2500 請求預算；不得外洩留言本文、email、token 或完整上游物件。
- 前端維持固定列高（桌面 88px、600px 以下 144px）、無水平溢出、不使用 inline `style` / `style:` / `transition:`（固定 CSP `default-src 'self'`），且相容像素風與辦公風。
- 測試與驗證全程靜默執行（無頭／CLI），不彈出前景視窗遮蔽螢幕或干擾使用者滑鼠與鍵盤操作。

## Review Focus

1. **回覆後再次被請求審核**：我在 t1 受邀、t2 回覆（正式審核或留言）、t3 又被重新請求審核時，舊的 t2 回覆不得解除 t3 的請求，`waitingForMyReply` 須重新為 `true`。（涵蓋於 Task 1）
2. **留言缺少或含無效 `created_at`**：上游留言缺 `created_at` 或無法解析時間時，須回報 `gitea_format`，不可默默忽略導致誤判 `waitingForMyReply`。（涵蓋於 Task 2）
3. **撤銷邀請與歷史 PR**：最新個人 `REQUEST_REVIEW` 為 `dismissed: true`（且不在 `requested_reviewers`），或 PR 已關閉／已合併時，`waitingForMyReply` 必為 `false`，且已合併／已關閉且已確認 `involved` 的 PR 不得額外讀取留言。（涵蓋於 Task 1、Task 2）
4. **團隊邀請不觸發個人待回覆**：`team.id` 審核邀請即使 `requestedForMe: true`，僅標示 `involved: true`，`waitingForMyReply` 須為 `false`。（涵蓋於 Task 1）
5. **他人回覆與本人私人草稿不解除待回覆**：請求我後，只有其他成員提交審核／留言，或我僅留有 `PENDING` 草稿時，`waitingForMyReply` 仍須維持 `true`。（涵蓋於 Task 1）

---

### Task 1: 在 `summarizeReview` 實作 `waitingForMyReply` 判定邏輯

**Files:**
- Modify: `server/gitea-review.mjs:1-44`
- Test: `tests/gitea-review.test.mjs:1-54`

**Interfaces:**
- Consumes: Gitea normalized `detail`, `reviews` (with `submitted_at`, `id`, `state`, `user`, `team`, `dismissed`), `me` (`{ id }`), `comments` (with `user`, `created_at`), `reviewComments` (with `user`, `created_at`), `requestedForMe` (boolean).
- Produces: `summarizeReview(...)` returns `{ reviewStatus, involved, involvementReasons, waitingForMyReply }` where `waitingForMyReply` is a boolean.

- [x] **Step 1: Write failing tests in `tests/gitea-review.test.mjs`**

Update the first assertion (`empty or private review activity`) to expect `waitingForMyReply: false`, and add focused tests covering:
- Open PR with active personal `REQUEST_REVIEW` and no reply -> `waitingForMyReply: true`.
- Replied via published review (`APPROVED`, `REQUEST_CHANGES`, `COMMENT`) after request (later `submitted_at` or same timestamp with larger `id`) -> `waitingForMyReply: false`.
- Replied via general `comments` or `reviewComments` with `created_at > requestTime` -> `waitingForMyReply: false`; comment with `created_at <= requestTime` -> stays `true`.
- Re-requested after an earlier reply (`REQUEST_REVIEW` t1 → `APPROVED`/`comment` t2 → `REQUEST_REVIEW` t3) -> `waitingForMyReply: true`.
- Only `PENDING` draft by `me` after request, or replies by other users after request -> `waitingForMyReply: true`.
- Dismissed latest personal `REQUEST_REVIEW` (and `me` not in `requested_reviewers`), team `REQUEST_REVIEW` with `requestedForMe: true`, or closed/merged PR -> `waitingForMyReply: false`.
- Fallback when `detail.requested_reviewers` contains `me` with no `REQUEST_REVIEW` row: `true` if `me` has no published review/comment, `false` once `me` has replied.

- [x] **Step 2: Run test to verify it fails**

Run: `node --test tests/gitea-review.test.mjs`
Expected: FAIL (`waitingForMyReply` is `undefined`).

- [x] **Step 3: Implement `waitingForMyReply` in `server/gitea-review.mjs`**

Add `waitingForMyReply` computation inside `summarizeReview`:
- Default `waitingForMyReply = false`.
- Only evaluate when `detail.state !== 'closed' && !detail.merged`.
- Find all personal `REQUEST_REVIEW` entries in `ordered` (`review.state === 'REQUEST_REVIEW' && !review.team?.id && sameUser(review.user, me)`), taking the last one as `latestRequest`.
- Helper `hasCommentAfter(list, cutoff)`: checks `sameUser(c.user, me) && Number.isFinite(Date.parse(c.created_at)) && Date.parse(c.created_at) > cutoff`.
- If `latestRequest` exists:
  - Active when `!latestRequest.dismissed`.
  - If active, `requestTime = Date.parse(latestRequest.submitted_at)`.
  - Replied if `ordered` has any `published(r) && sameUser(r.user, me)` with `Date.parse(r.submitted_at) > requestTime || (Date.parse(r.submitted_at) === requestTime && r.id > latestRequest.id)`, OR `hasCommentAfter(comments, requestTime)` OR `hasCommentAfter(reviewComments, requestTime)`.
  - `waitingForMyReply = !replied`.
- Else if `(detail.requested_reviewers || []).some(user => sameUser(user, me))`:
  - Replied if `ordered` has any `published(r) && sameUser(r.user, me)` OR `[...comments, ...reviewComments].some(c => sameUser(c.user, me))`.
  - `waitingForMyReply = !replied`.
- Return `{ reviewStatus, involved: reasons.length > 0, involvementReasons: reasons, waitingForMyReply }`.

- [x] **Step 4: Run test to verify it passes**

Run: `node --test tests/gitea-review.test.mjs`
Expected: PASS (all tests in `tests/gitea-review.test.mjs` green).

---

### Task 2: 後端條件式補查、留言時間驗證與示例資料更新

**Files:**
- Modify: `server/gitea.mjs:170-218`
- Modify: `server/demo-recent-events.mjs:1-24`
- Test: `tests/gitea.test.mjs:40-339`
- Test: `tests/index.test.mjs:193-208`

**Interfaces:**
- Consumes: `summarizeReview(...)` returning `{ reviewStatus, involved, involvementReasons, waitingForMyReply }` from Task 1.
- Produces:
  - `createGiteaSource().list(...)` items include `waitingForMyReply: boolean`.
  - `createDemoRecentEventsSource().list(...)` items include `waitingForMyReply: boolean`.

- [x] **Step 1: Write failing tests in `tests/gitea.test.mjs` and `tests/index.test.mjs`**

In `tests/gitea.test.mjs`:
- Add `'waitingForMyReply'` to the item key contract assertion on line 55.
- Update existing minimal comment mock fixtures (`codeComments`, `comments`) to include valid `created_at` ISO timestamps matching Gitea 1.20.1.
- Add tests for:
  1. Open PR with active personal `REQUEST_REVIEW` fetches `/issues/{n}/comments` even though `involved` is already `true`; if a comment by `me` has `created_at > requestTime`, returns `waitingForMyReply: false` and skips `/reviews/{id}/comments`.
  2. Open PR with active personal `REQUEST_REVIEW` and only an older comment (or no comment) checks `/reviews/{id}/comments` for published reviews with `comments_count !== 0`; a code reply by `me` with `created_at > requestTime` sets `waitingForMyReply: false` and stops remaining review-comment fetches; otherwise returns `waitingForMyReply: true` and never leaks comment bodies.
  3. Open PR where `me` already submitted a formal review after `REQUEST_REVIEW`, OR closed/merged PR with `REQUEST_REVIEW`, returns `waitingForMyReply: false` and makes zero comment requests.
  4. Comment or review comment with missing or invalid `created_at` fails with `gitea_format`.

In `tests/index.test.mjs`:
- Extend `demo recent events exercise all review states...` to assert `pending` has both `waitingForMyReply === true` (which also has `involved === true`) and `waitingForMyReply === false`, and `history` has `waitingForMyReply === false` on every item.

- [x] **Step 2: Run tests to verify they fail**

Run: `node --test tests/gitea.test.mjs tests/index.test.mjs`
Expected: FAIL on key contract, conditional comment enrichment, `created_at` validation, and demo `waitingForMyReply` assertions.

- [x] **Step 3: Implement changes in `server/gitea.mjs` and `server/demo-recent-events.mjs`**

In `server/gitea.mjs`:
- In `validateComments(rows)`: additionally require `typeof row.created_at === 'string' && Number.isFinite(Date.parse(row.created_at))`, otherwise `fail('gitea_format')`.
- In `enrich(item, user, budget)`:
  - Change the general comments guard from `if (!summary.involved)` to `if (!summary.involved || summary.waitingForMyReply)`.
  - Change the review comments guard from `if (!summary.involved)` to `if (!summary.involved || summary.waitingForMyReply)`, and update the early-exit inside the loop from `if (summary.involved) break;` to `if (summary.involved && !summary.waitingForMyReply) break;`.

In `server/demo-recent-events.mjs`:
- Add `waitingForMyReply` boolean to each item: `true` for a subset of `pending` involved items (e.g., `index < 24 && index % 6 === 0` with `involvementReasons: ['review_requested']` so it's realistic), `false` for all other pending items and all history items.

- [x] **Step 4: Run backend test suite to verify it passes**

Run: `npm run test:server`
Expected: PASS (all server tests pass, 0 failures).

---

### Task 3: 前端「等我回覆」徽章顯示、樣式與文件更新

**Files:**
- Modify: `web/src/components/RecentEventsTab.svelte:85-147`
- Modify: `web/src/styles/office.css:50-65`
- Test: `web/src/components/RecentEventsTab.test.js:170-191`
- Modify: `docs/recent-events.md`
- Modify: `handoff.md`

**Interfaces:**
- Consumes: `item.involved`, `item.involvementReasons`, `item.waitingForMyReply` from `/api/recent-events`.
- Produces: Accessible vertical badge stack in `.event-main` showing 「我有參與」 on top and 「等我回覆」 directly below when `item.waitingForMyReply` is true.

- [x] **Step 1: Write failing tests in `web/src/components/RecentEventsTab.test.js`**

Add a test verifying:
- Pending row with `involved: true, involvementReasons: ['review_requested'], waitingForMyReply: true` renders both `我有參與` and `等我回覆`, with `等我回覆` appearing after `我有參與` inside the same badge stack in that row.
- Pending row with `involved: true, waitingForMyReply: false` renders `我有參與` and does NOT render `等我回覆`.
- History row with `involved: true, waitingForMyReply: false` renders `我有參與` and does NOT render `等我回覆`.

- [x] **Step 2: Run frontend test to verify it fails**

Run: `npx vitest run --config web/vite.config.js web/src/components/RecentEventsTab.test.js`
Expected: FAIL (`等我回覆` not rendered).

- [x] **Step 3: Implement badge stack and styling in `RecentEventsTab.svelte` and `office.css`, plus docs**

In `web/src/components/RecentEventsTab.svelte`:
- Replace single `{#if item.involved}` badge with:
  ```svelte
  {#if item.involved || item.waitingForMyReply}
    <div class="event-badges">
      {#if item.involved}
        <span class="participation" aria-label={`我有參與：${(item.involvementReasons || []).map(reason => reasons[reason]).filter(Boolean).join('、')}`}>我有參與</span>
      {/if}
      {#if item.waitingForMyReply}
        <span class="waiting-reply">等我回覆</span>
      {/if}
    </div>
  {/if}
  ```
- Style `.event-badges`: `position: absolute; top: 12px; right: 8px; display: flex; flex-direction: column; align-items: flex-end; gap: 4px;` (and under `@media (max-width: 600px)`: `.event-badges { top: 8px; }`).
- Style `.participation`: remove `position: absolute; top; right;`, keep `padding: 0 4px; border: 1px solid var(--wood-dark); font-size: var(--fs-1); line-height: 20px; white-space: nowrap;`.
- Style `.waiting-reply`: `padding: 0 4px; border: 1px solid var(--seal); background: var(--due-urgent, #f4c9b8); color: var(--ink); font-size: var(--fs-1); line-height: 20px; white-space: nowrap;`.
- In `web/src/styles/office.css`: add `.office .recent-events .participation { border-radius: 6px; }` and `.office .recent-events .waiting-reply { border-radius: 6px; background: #fdecee; border-color: var(--seal); color: #8d1f2a; font-weight: 600; }` so office theme matches its clean rounded aesthetic with strong contrast.
- Update `docs/recent-events.md` and `handoff.md` to document `waitingForMyReply` / 「等我回覆」 rules, exclusion of branch merge commits / pushes / private drafts, and API summary field.

- [x] **Step 4: Run full test suite and production build**

Run: `npm test && npm run build`
Expected: All backend and frontend tests PASS (0 failures), Vite production build succeeds with 0 warnings.
