# 任務布告欄 工作交接

最後更新：2026-12-03（Asia/Taipei）
目前階段：
- 第一階段（My time tracking 任務布告欄）已完成實作與驗證，並已合併到 `develop`（PR #1，分支 `feature/quest-board` 已刪除）。
- 第二階段（公會大廳）已完成實作與驗證，已合併到 `develop`（PR #2）。
- 第三階段（像素畫面優化）：路線圖第 0–5 階段全部完成（研究、像素引擎、換上大廳、動畫與四個方向、裝飾），已合併到 `develop`（PR #3）。第 6 階段（AI 起稿）是選用，未做。
- 任務欄「匯出工時表」連結（直接產生 OpenProject Timesheet PDF）：已完成實作與驗證，位於 `feature/timesheet-export`，已開 PR #4 到 `develop`。設計 `docs/superpowers/specs/2026-11-19-timesheet-export-design.md`，計畫 `docs/superpowers/plans/2026-11-19-timesheet-export.md`。
- 任務欄「📋 待辦委託」（本機 TODO 便條，不連動 OpenProject）：已完成實作與驗證，位於 `feature/todo-board`，已開 PR #6 到 `develop`。需求與驗證紀錄見 `tasks/todo.md`。
- 第三頁籤「公會成員」與大廳共用名單，提供 2D 八方向紙娃娃、九大能力評估與個人註記。設計與計畫見 `docs/superpowers/specs/2026-12-02-guild-members-design.md`、`docs/superpowers/plans/2026-12-02-member-paper-doll.md`。

## 專案方向

- 原 3D 宇宙 Dashboard 已廢止並移除程式碼，只保留 OpenProject 存取部分。歷史設計與計畫仍在 `docs/superpowers/`。
- 新方向：自己優化操作 OpenProject 的像素風介面。第一階段是「冒險者工時公會」任務布告欄，用來快速記錄工時，不必每次重新選 work package。
- 第二階段是「公會大廳」頁籤：把挑選的成員（最多 16 位）放進像素場景，依當日工時顯示工作中／發呆／休息，點成員可唯讀檢視其當日工時。
- 主要分支為 `develop`；新功能分支從 `develop` 開出，合併回 `develop`。

## 接續時先讀

1. 本文件。
2. `docs/superpowers/specs/2026-11-16-quest-board-time-tracking-design.md`（第一階段設計，含實測過的 OpenProject API 細節）與 `docs/superpowers/specs/2026-11-17-guild-hall-design.md`（公會大廳設計）。
3. `tasks/todo.md`（進度與驗證紀錄）。
4. 像素畫面優化的研究與規格：`docs/pixel-art/01`–`06`。
5. 實作計畫：`docs/superpowers/plans/2026-11-16-quest-board-backend.md`、`docs/superpowers/plans/2026-11-16-quest-board-frontend.md`、`docs/superpowers/plans/2026-11-17-guild-hall.md`。

## 如何執行

| 用途 | 指令 |
|---|---|
| 安裝依賴 | `npm install` |
| 建置前端 | `npm run build`（產物在 `web/dist`，伺服器啟動時掃描；重新建置後要重啟伺服器） |
| 示例模式（不需 token） | `npm run demo` → http://127.0.0.1:4173/ |
| 即時模式（連公司 OpenProject） | `npm start`（讀 `config/local.json`） |
| 前端開發 | 一個終端機 `npm run demo`（或 `npm start`），另一個 `npm run dev:web` → http://127.0.0.1:5173/ |
| 大廳位子的 CSS | `npm run art:seats`（改了 `web/src/lib/seats.js` 的 SEAT_SPOTS 後執行，產生 `web/src/styles/seats.css`） |
| 像素資產目錄 | `npm run art:catalog` → 開 `art-out/index.html`；加 `-- --update-golden` 會更新黃金指紋 |
| 測試 | `npm test`（後端 node --test ＋ 前端 Vitest）；`npm run test:server`、`npm run test:web` 可分開跑 |

## 設定（`config/local.json`，已被 git 忽略）

| 欄位 | 說明 |
|---|---|
| `mode` | `live` 或 `demo` |
| `baseUrl` | OpenProject 位址（只取 origin） |
| `apiToken` | 個人 API token；只存在伺服器端，不會傳給瀏覽器或寫入 log |
| `gitea.baseUrl` | 選用 Gitea HTTP(S) origin，例如 `https://gitea.example`，不得含路徑、帳密、query 或 fragment |
| `gitea.apiToken` | 選用來源 token，僅限伺服器；兩個 Gitea 欄位須同時設定。示例模式忽略此設定 |
| `port` | 預設 4173 |
| `dailyTargetHours` | 每日目標時數，預設 8 |
| `leaveWorkPackageId` | 請假的 work package 編號，預設 200；大廳用它判定成員是否休息 |
| `dataDir` | 本機資料目錄，預設 `data`。常駐任務：即時模式 `quests.json`、示例模式 `demo-quests.json`；待辦委託：即時模式 `todos.json`、示例模式 `demo-todos.json`；大廳成員：即時模式 `hall.json`、示例模式 `demo-hall.json` |
| `staticDir` | 前端產物目錄，預設 `web/dist` |

禁止把 token 寫進文件、commit 或對話輸出。

## 任務審核

第四頁籤彙整 Gitea token 可見儲存庫的 PR，分成待處理與已合併／已關閉，每頁 10 筆。完整讀取後依 updated_at 全域遞減排序，相同時間依 ID 遞減；兩類與所有分頁共用 30 秒快照。「重新整理」保留分類並回第一頁，強制重讀快照。未設定 Gitea 時其他功能照常運作；示例模式兩類各有 24 筆固定假資料，不連線 Gitea。設定、安全邊界與讀取上限見 [任務審核設定](docs/recent-events.md)。

## 架構重點

- `server/openproject/client.mjs`：唯一使用 OpenProject token 發送請求的模組。讀取限 `/api/v3`；寫入只允許工時的 POST/PATCH/DELETE 與 `/time_entries/form`，不跟隨重新導向、不自動重試。寫入成功但回應無法解讀時回報 `write_unconfirmed`。
- `server/gitea.mjs`：使用獨立 Gitea token，固定同源唯讀 PR 搜尋、完整分頁與一致性驗證、全域排序及共同快照快取；錯誤訊息不包含上游本體或機密。
- `server/time-tracking.mjs`（真實）與 `server/demo.mjs`（記憶體）實作同一個來源介面。
- `server/http.mjs`：本機 JSON API。防護包括 Host 檢查、寫入需 `X-Quest-Board: 1`、Origin 白名單、拒絕 `Sec-Fetch-Site: cross-site`、只收 JSON 且上限 16KB，以及固定 CSP `default-src 'self'`。
- 公會大廳（只讀取 OpenProject）：
  - `server/hall.mjs`：成員名單儲存（最多 16 位，只記使用者編號與名稱）；`server/json-store.mjs` 是它和 quests 共用的 JSON 陣列檔讀寫。
  - `server/hall-status.mjs`：狀態判定純函式。當日有請假 work package 的工時 → 休息；沒有工時 → 發呆；其餘 → 工作中。
  - 來源新增 `searchUsers`、`getUser`、`listEntriesForUsers`，都是 GET。全員當日工時以一次查詢取回。
  - 前端：`App.svelte` 只管頁籤、日期與橫幅；`QuestTab.svelte` 是第一階段的全部內容；`HallTab.svelte` 負責讀取、每 5 分鐘自動更新與選取。座位分配在 `web/src/lib/seats.js`，造型在 `web/src/lib/sprite.js`（由使用者編號固定算出）。
- 像素引擎（`web/src/art/`，純 JavaScript，瀏覽器與 Node 共用）：`style.js` 調色盤與色階、`engine.js` 上色／木紋／外框／落影、`validate.js` 自動檢查、`assets/` 字元格樣板、`golden.json` 黃金指紋。開發工具在 `tools/art/`（索引色 PNG、目錄），輸出到被忽略的 `art-out/`。人物造型沿用 `lookFor` 的抽選，換畫法後每個人的造型類型不變（`looks-v1.json` 鎖住第二階段的結果）。
- 大廳場景：原生 220×160，`--px` 決定倍率（桌面 3 倍、窄螢幕 2 倍可捲動）。`lib/hall-art.js` 組出背景與各排前方的桌子；`HallScene.svelte` 依排輸出「角色按鈕 → 桌子」。座位 32 個（吧檯 6、工作桌 20、沙發 6），成員上限仍是 16。人物有正面、背面、左右側面：吧檯的人面向吧檯（背面），工作桌分桌後（正面）、桌頭（側面）、桌前（背面），沙發是正面，上方 L 型沙發的側座面向左。工作中與發呆各有兩幀動畫（CSS 切換，減少動態效果時停止）。桌面 3 倍、視窗 1179px 以下 2 倍。
- 待辦委託：`server/todos.mjs` 存本機 JSON（`{ id, title, note, dueDate, createdAt, closedAt }`，`closedAt` 為 null 代表進行中），路由 `GET/POST /api/todos`、`PATCH/DELETE /api/todos/:id`（`closed: true/false` 結案／重開），都回傳完整清單。前端 `TodoBoard.svelte` 在任務欄左欄最上方（常駐任務上方），自行讀取，不受頂端日期影響；期限剩不到 1 天紅色、5 天內黃色；排序在 `web/src/lib/todos.js`（進行中依期限、無期限排後；歷史依結案時間新到舊）。
- 匯出工時表：OpenProject 的 Timesheet PDF 匯出屬於網頁路由，只認瀏覽器登入（API token 打 `/cost_reports` 會被轉到 `/login`），所以本工具只產生連結，由使用者的瀏覽器開啟。`/api/config` 回傳 `openProjectUrl`（即時模式為 origin，示例模式為 null）；`web/src/lib/timesheet.js` 依頂端所選日期算出週一到週日，組出 `/cost_reports.pdf` 加上舊版篩選參數（使用者 = me、`spent_on <>d`、`unit=-1`）。點擊後在新分頁由 OpenProject 排入匯出工作、跳到 job 狀態頁並自動下載 PDF；網址上的篩選會在同一個請求套用，不會沿用 session（已實測）。公司 OpenProject 若升級並改用新路由，舊網址應該會被轉址，但要重新驗證。
- `web/`：Svelte 5 + Vite。`web/src/lib/api.js` 是唯一呼叫 `/api` 的模組。元件不得使用 inline style、`style:` 或 `transition:`（會違反 CSP）。
- 公會成員：`GuildMembersTab.svelte` 讀 `GET /api/members` 的大廳共用名單，不讀工時。`GET/PATCH /api/members/:id/profile` 以成員 ID 保存九項 `levels`（null 未評估，整數 0～6 為 L0～L6）與純文字 `note`（最多 4000 字）。`server/member-profiles.mjs` 存 `member-profiles.json`／`demo-member-profiles.json`，沿用 `dataDir` 與序列化寫檔；離開大廳保留資料，重新加入相同 ID 可恢復。
- 成員畫面：`lib/portrait.js` 的 `portraitFor(userId, direction=0)` 經 `art/assets/paper-doll.js` 依原造型產生 64×96 八方向角色；`MemberPortrait.svelte` 提供水平拖曳及左／右／正面按鈕，切換成員重設方向，旋轉不寫入個人資料。`lib/abilities.js` 保存參考 Excel 的九面向、七等級與 63 格原文，執行時不讀 Excel，也不匯入原表人名與評分。`AbilityRadar` 點擊開啟能力矩陣；`MemberNotes` 提供註記編輯，未儲存內容切換保護仍保留。
- 共用頂部列規則：所有頁籤（含未來新增）保留相同的標題、頁籤導覽、日期列與冒險者名稱佔位。公會成員與任務審核不顯示日期及日期切換按鈕，但使用 `visibility: hidden` 保留整列空間，並加 `inert`／`aria-hidden` 避免操作不可見控制項；不要條件刪除或用 `display: none` 造成移位。頁籤專屬操作放在內容區。持續規則記錄在 `web/src/AGENTS.md`。
- 精細角色修訂（2026-12-02）：使用者確認參考經典《仙境傳說》的約三頭身全身站姿。`portrait.js` 已改為獨立繪製站姿，收窄頭肩、延長雙腿、手臂下垂、柔和大眼與成組髮束，頭飾遮住髮頂；原大廳角色保持坐姿。`node tools/art/portrait-preview.mjs` 可產生涵蓋五種髮型／六種頭飾的十人對照樣本（`art-out/portrait-comparison.png`）；可選第一個參數傳入舊版 portrait module 產生上舊下新的對照。圖像已實際檢視；本次相關 30 項前端測試與正式建置通過。
- 執行 `node tools/art/portrait-preview.mjs --directions` 可產生十位成員 × 八方向的 `art-out/portrait-directions.png`。審核用比較頁已清除，3D 原型保留在 `docs/demos/model-renderer.js`，正式程式不載入。
- 八方向頭部修正：斜前臉採近側較大、遠側較窄的眼睛及專用臉頰／瀏海，側臉收短鼻尖、修順額頭／下巴並補上耳朵與鬢角，左側對稱處理。帽體繪製前先移除覆蓋範圍的髮型及頭皮輪廓，避免 cap／helmet／wizard／hood 穿髮；鐵盔開口補上額頭底色，避免透明缺口。512 項測試及建置通過，已檢視頭部對照並在實際示例頁面確認四個方向顯示正常。
- 肩臂銜接修正：袖山向內銜接肩部衣身，消除原本袖子頂部的分離凹口；高光沿肩線與袖面延伸，腋下只保留短皺摺，袖口使用布料暗色接到前臂，避免像外接關節。八方向前後對照已檢視，角色 9 項測試及建置通過。
- 字型：俐方體11號 Cubic 11（SIL OFL 1.1），設計格線 12px，字級只用 12px／24px。

## 已驗證（2026-11-16）

- 自動測試：後端 node --test 與前端 Vitest 全數通過。
- 示例模式、正式產物、真實 CSP 下的瀏覽器驗證：12 項全通過，沒有 CSP 違規或主控台錯誤。
- 連公司 OpenProject 的唯讀驗證：使用者、工時、搜尋、活動清單都和 OpenProject 一致；伺服器輸出不含 token。
- 經使用者同意的真實寫入：在 #202 新增、修改、刪除測試工時，沒有殘留，原有工時完好。
- OpenProject 拒絕寫入（422）時的訊息轉傳：2026-11-16 經使用者同意實測：以即時模式對 #202 送出 `POST /api/time-entries`（0.5 小時、`activityId: 999999`），本機回應 422 `{"code":"validation","message":"Activity is not set to one of the allowed values."}`，訊息為 OpenProject 原文；送出前先以 `/time_entries/form` 預檢確認會被拒絕，前後當日清單一致、無殘留，伺服器 log 不含 token。
- HEAD（bdef2c2）即時模式瀏覽器 UI 全程重驗（2026-11-16 下午，經使用者同意寫入）：唯讀、切換日期不殘留舊資料、釘上／撕下、在 #202 經 UI 新增 → 修改 → 刪除（連按送出只建立一筆）、422 原文訊息顯示在視窗內且輸入保留；無殘留、log 不含 token。細節見 `tasks/todo.md`。
- 仍未在真實環境驗證：`write_unconfirmed`、`timeout`、`upstream_error` 的畫面提示（需故障注入，只有自動測試）；釘上視窗連選兩項的競態（UI 上無法重現）。這次即時模式重驗未能重測窄螢幕版面（瀏覽器視窗無法縮小）。
- 公會大廳（2026-11-17）：示例模式全流程瀏覽器驗證、即時模式唯讀驗證皆通過；寫入請求只有本機成員名單，沒有對 OpenProject 的寫入。細節與未驗證項目見 `tasks/todo.md` 的第二階段。
- 匯出工時表連結（2026-11-19）：直接開啟 `/cost_reports.pdf?…` 會產生本週、只有自己的 Timesheet PDF，即使 session 存的是上週也一樣；示例模式不顯示連結。細節見 `tasks/todo.md`。

## 已知限制與注意事項

- 單人本機使用，沒有登入機制。
- 公會成員初版的元件測試與建置已通過。後續 2D 整合已以獨立示例服務（4201、暫存資料目錄）在 Chrome 驗證桌面／390px 版面、框外拖曳、真實觸控拖曳、切換回正面、能力與註記保存、未儲存切換保護；主控台無 runtime／CSP 錯誤，保留的 3D 展示也可離線切換角度。參考 Excel 仍是使用者未追蹤檔案，未加入提交。
- 沒有計時器、週曆、月曆、拖曳排序，這些留待後續階段。
- 重新 `npm run build` 會清空 `web/dist`；正在執行的伺服器仍指向舊檔名，頁面會載入失敗，必須重啟伺服器。
- 驗證時若 4173 已被使用者自己的伺服器佔用，不要停掉它：另寫一份設定檔改用其他埠號與資料目錄。
- 大廳場景的名牌只在滑鼠指向、鍵盤聚焦或選取時顯示（工作桌兩個座位只隔 16 格，常駐名牌會重疊）；觸控螢幕沒有指向，要點選才看得到名字。
- 大廳能看到哪些人的工時，取決於 token 在 OpenProject 的權限；看不到某人的工時時，該成員會顯示發呆，而不是「無法讀取」。
- 大廳第一次讀取失敗後，每次自動更新都會短暫顯示「讀取中…」；切換頁籤會重新掛載並重讀該頁籤的資料。
- 已實測的 OpenProject 行為：
  - `/api/v3/users` 列表回 403，所以成員只能用名稱搜尋（`/api/v3/principals` 的 `name` 篩選），不能瀏覽全部名單。
  - `principals` 的 `any_name_attribute` 篩選、工時的 `work_package` 篩選都回 500；工時依 work package 篩選要用 `entity_id`。
  - `subjectOrId` 搜尋也會比對名稱子字串，所以純數字搜尋會另外精確查詢該編號。
  - 對不存在的 work package，`/time_entries/form` 會回 500，所以寫入前會先用 GET 確認。
  - 活動類型依專案而不同，而且可以不指定。
- 這台 Windows 的臨時埠號可能落在 fetch 封鎖的埠號上，測試伺服器已用 `tests/support/ports.mjs` 避開。
- 用 `npm run demo` 在背景啟動時，停止 npm 外層行程不一定會結束 node 子行程；遇到 `EADDRINUSE` 時，先確認佔用 4173 的行程。

## 下一步候選

- 像素畫面優化：推送 `feature/pixel-art-research` 並開 PR 到 `develop`（需使用者指示）；之後的候選：真實窄視窗驗證、更多裝飾（壁爐、燈）、自訂造型。
- 大廳後續候選：自訂造型、拖曳換位子、走路或工作動畫、超過 16 人、週檢視。
- 任務欄後續候選：週曆／月曆檢視、計時器模式、常駐任務排序、多人內網部署。

## 2026-12-03 近期事件參與／審核摘要

已實作四種待處理審核文字與兩分類「我有參與」徽章及可存取原因。後端以 Gitea 數值帳號 ID 判定，僅補充當頁最多 10 筆，保留全域排序及 30 秒列表快照。共用來源層 max4 請求、10 秒單次／35 秒整體預算、2500 請求上限；審核透過 limit1 與包含私人草稿的 X-Total-Count 完整讀取，最多200頁，超限報錯。帳號原生 review_requested 支援團隊邀請驗證。PR issue search ID 與 detail PR ID 不同，改以固定來源路徑及 PR number 對應。

新測試覆蓋審核決定時間線、草稿／撤銷／過期、參與來源、隱藏草稿分頁、團隊 ghost actor、留言回覆、快取／in-flight、界限／逾時／失敗取消、分類變動、API 摘要不洩漏，以及 UI 四文字與歷史徽章。示例模式包含所有狀態。詳細規則見 docs/recent-events.md 與已核准 participation design。

## 2026-12-03 任務審核固定列高

依使用者指示將第四頁籤與載入／空白／錯誤文字改名為任務審核，API 路徑保留。所有資料列使用相同樣式，移除參與列額外邊線；我有參與徽章使用各列共同預留的位置。桌面列高88px、600px以下144px，長標題／人名最多兩行，副標單行省略並保留完整文字提示。頂部頁籤可換行以支援320px。驗證：30項相關前端測試、180項後端測試與建置通過；Chrome量測十列在一般及長文字案例中高度一致，320px／390px無水平溢出，無runtime／CSP錯誤。

## 2026-12-30 PR 審核「等我回覆」標示

在待處理 PR 補查摘要中新增 `waitingForMyReply` 布林值：僅針對直接請求目前登入者（`/api/v1/user` 數值 ID）的未撤銷個人 `REQUEST_REVIEW`，若其後尚未提交已發布審核或留下時間晚於請求的一般／程式碼討論留言，即在列表「我有參與」正下方顯示「等我回覆」徽章（維持 88px／144px 固定列高，兼容像素風與辦公風）。更新分支的 merge commit、一般 push、私人 `PENDING` 草稿皆不算已回覆；已合併／已關閉 PR 及團隊邀請不標示。設計與計畫見 `docs/superpowers/specs/2026-12-30-pr-waiting-reply-design.md`、`docs/superpowers/plans/2026-12-30-pr-waiting-reply.md`。
