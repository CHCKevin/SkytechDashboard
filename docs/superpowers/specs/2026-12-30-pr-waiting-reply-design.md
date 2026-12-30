# PR 審核：未回應審核請求標示（「等我回覆」）

日期：2026-12-30。狀態：使用者已核准。

## 目的與背景

在「PR 審核／任務審核」頁籤快速辨識哪些待處理 PR 在最近一次出現「請求了我來審核」之後，我尚未提交任何審核或留言回覆，避免漏看需要自己回應的項目。特別排除更新分支（例如 `Merge branch 'develop' into feature/...`）這類 git commit／分支合併動作，不將它們誤判為已回覆。

## 目標、非目標與反目標

- **目標**：
  - 讀取當頁 PR 摘要時，判斷開放中（待處理）的 PR 是否存在未撤回且最新一次直接請求我個人的審核邀請，且在該次請求之後我尚未回應。
  - 在列表該列的「我有參與」徽章正下方顯示「等我回覆」徽章。
  - 示例模式同步提供「等我回覆」案例，不連線真實 Gitea。
- **非目標**：
  - 不新增篩選器、排序規則、推播通知或寫入操作。
  - 不在「已合併／已關閉」歷史頁籤標示「等我回覆」。
  - 不將團隊邀請（team review request）納入「等我回覆」（僅針對直接請求我個人）。
- **反目標**：
  - 絕不把更新分支的 merge commit（如 `Merge branch 'develop' into ...`）、一般 push 或未提交的私人審核草稿（`PENDING`）算作「已回應」。
  - 不得破壞現有固定列高（桌面 88px、600px 以下窄螢幕 144px）或造成水平溢出。
  - 不得將 Gitea 留言本文、email、token 或完整上游物件回傳到前端。

## 限制與邊界

- 沿用既有 Gitea 1.20.1 唯讀架構、`/api/v1/user` 數值 ID 辨識（不寫死 `ted_chen`）、每頁最多 10 筆補查、30 秒快取與 in-flight 共用、最多 4 並行與 10 秒／35 秒／2500 請求預算。
- 前端元件不得使用 inline `style`、`style:` 或 `transition:`，遵守既有固定 CSP（`default-src 'self'`）。
- 同時相容像素風與辦公風（`office.css`）兩種主題。

## 方案比較與選定

- **方案 A（已選定）：沿用現有 `reviews` + 條件式補讀 `comments`／`reviewComments`**
  - 利用每筆 PR 已讀取的 `/pulls/{n}/reviews` 找出個人最新的未撤銷 `REQUEST_REVIEW` 時間；若其後我已提交非 `PENDING` 正式審核，直接判定已回應（0 額外請求）；否則補讀 `/issues/{n}/comments` 與必要之 `/pulls/{n}/reviews/{id}/comments` 比對 `created_at`。
  - 優點：不新增上游端點、無效 PR 零額外請求、完整涵蓋程式碼討論回覆，且三個端點本身皆不含 commit／更新分支紀錄，天然排除 merge 分支動作。
  - 取捨：仰賴 Gitea 1.20.1 在 `REQUEST_REVIEW` 回傳正確的 `submitted_at`（實作與驗證階段須確認重複請求時的欄位行為）。
- **方案 B（未選用）：額外讀取 `/issues/{n}/timeline` 時間軸 API**
  - 與網頁時間軸事件一對一，但需新增分頁端點讀取所有 commit／標籤等雜訊事件，長討論 PR 成本較高，且仍須另查程式碼討論回覆。

## 已定案規格

1. **判定規則（純函式 `summarizeReview`）**
   - 輸出新增布林欄位 `waitingForMyReply`（預設 `false`）。
   - 僅在 `detail.state !== 'closed' && !detail.merged` 時可能為 `true`；已合併／已關閉一律 `false`。
   - 自依 `(submitted_at, id)` 遞增排序的 `reviews` 中，找出指派給我個人（`!review.team?.id && sameUser(review.user, me)`）的最後一筆 `REQUEST_REVIEW`（`latestRequest`）：
     - 若 `latestRequest` 存在且 `!latestRequest.dismissed`，令 `requestTime = Date.parse(latestRequest.submitted_at)`。
     - 若 `latestRequest` 之後存在我提交的已發布審核（`state` 為 `APPROVED`、`REQUEST_CHANGES` 或 `COMMENT`，排除 `PENDING`；比較 `submitted_at > requestTime` 或同時間且 `id > latestRequest.id`），則 `waitingForMyReply = false`。
     - 若 `comments` 或 `reviewComments` 中存在 `sameUser(c.user, me)` 且 `Date.parse(c.created_at) > requestTime` 的留言，則 `waitingForMyReply = false`。
     - 否則 `waitingForMyReply = true`。
   - 若 `reviews` 中沒有我的 `REQUEST_REVIEW` 紀錄，但 `detail.requested_reviewers` 仍包含我，且我沒有任何已發布審核或留言，亦視為 `waitingForMyReply = true`（若有已撤回的最新 `REQUEST_REVIEW` 且不在 `requested_reviewers`，則為 `false`）。
   - 更新分支的 merge commit、一般 push 與 `PENDING` 草稿皆不出現在上述回應條件中，不會解除「等我回覆」。

2. **後端補查流程（`server/gitea.mjs`）**
   - 補讀一般留言的條件由 `!summary.involved` 擴展為 `!summary.involved || summary.waitingForMyReply`。
   - 補讀審核程式碼留言的條件同步擴展為 `!summary.involved || summary.waitingForMyReply`，並在 `summary.involved && !summary.waitingForMyReply` 時提前中止。
   - 驗證一般留言與程式碼留言的 `created_at` 為有效時間字串（格式異常回報 `gitea_format`），避免默默跳過判斷。
   - 回傳給前端的 item 摘要新增 `waitingForMyReply: boolean`，不外洩任何留言本文或額外上游欄位。

3. **前端顯示（`RecentEventsTab.svelte`）**
   - 將原右側 `.participation` 改為垂直排列的徽章容器（`.event-badges`），維持在原有右側預留區內（桌面 `top: 12px; right: 8px`，窄螢幕 `top: 8px; right: 8px`）。
   - 「我有參與」在上，「等我回覆」在下（當 `item.waitingForMyReply` 為 `true` 時顯示），維持固定列高 88px／144px。
   - 「等我回覆」採明確文字與醒目提醒底色／邊框（像素風與辦公風皆有清楚對比），不單靠顏色傳達狀態。

## 留給實作階段處理的細節

- 實作前／驗證時唯讀核對 Gitea 1.20.1 `REQUEST_REVIEW` 與留言 `created_at` 欄位（若可連線本機設定則驗證，否則以既有 1.20.1 schema 與單元測試驗證）。
- 「等我回覆」在像素風與辦公風下的具體色票微調與視覺檢查（確保與既有狀態徽章色系協調）。
- 完整補齊後端純函式、Gitea 來源補查、示例模式與前端元件單元測試，以及 `docs/recent-events.md` 更新。
