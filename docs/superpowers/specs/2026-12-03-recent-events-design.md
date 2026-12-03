# Gitea 近期事件設計

日期：2026-12-03。狀態：已取得來源範圍及本機設定授權；顯示與操作設計待使用者確認。

## 目標與範圍

在「公會成員」右邊新增「近期事件」頁籤，以目前本機 Gitea token 所屬帳號可讀取的全部儲存庫為範圍，彙整 PR（合併請求），不限定由自己建立、不限定個人擁有的儲存庫，也不讀取一般 issue。

包含待處理、已合併、已關閉的 PR；每頁固定 10 筆，依建立時間由新到舊。提交人員指 PR 建立者，不是最後推送者、審查者或合併操作者。

## 已完成的前置確認

- 使用者已指定 Gitea 位址並授權將 key 與 OpenProject key 一樣存入 `config/local.json`。
- 已在既有 JSON 中新增 `gitea: { baseUrl, apiToken }`，保留 OpenProject 的頂層設定。該檔案已被 gitignore 排除；任何文件、測試、前端輸出與提交都不得包含真實 token。
- 已以唯讀 API 確認實際服務版本為 Gitea 1.20.1，token 可驗證登入、列出帳號儲存庫、搜尋跨儲存庫 PR。
- 已確認搜尋結果包含 `title`、`user`、`state`、`repository` 與 `pull_request.merged`；第一、二頁各 10 筆且無重複，`X-Total-Count` 可取得總筆數。
- 此版本的搜尋端點未宣告更新時間排序參數。實際結果依建立時間由新到舊，設計沿用此排序，不宣稱依更新時間排序。

## 方案選擇

採用 Gitea 原生跨儲存庫搜尋 `/api/v1/repos/issues/search?type=pulls&state=all&page=N&limit=10`，以 token 的讀取權限界定範圍，直接使用上游的全域分頁與總數。

另一做法是逐一列出儲存庫，再抓各庫 PR 全部合併排序；這需要更多請求、快取與一致性處理，而且不能將各庫同頁的結果直接拼接當作全域分頁。實際服務已驗證原生搜尋可用，因此不採用這個較複雜的做法。

## 畫面與操作

- 頁籤順序：任務欄、公會大廳、公會成員、近期事件。
- 沿用共同 TopBar；本頁不依頂端日期運作，因此日期及切換按鈕隱藏，但以 visibility 保留佔位，並設 inert／aria-hidden，保持所有頁籤排版一致。
- 主內容為全寬羊皮紙列表，欄位為「標題」「提交人員」「狀態」。標題下方以次要文字顯示 `owner/repo #編號`，避免跨儲存庫的同名 PR 混淆。
- 標題可開啟原 Gitea PR，新分頁使用 noopener／noreferrer；本頁只顯示列表，不新增合併、關閉或其他寫入操作。
- 狀態顯示文字與色標：`pull_request.merged === true` 優先為「已合併」；否則 `state === closed` 為「已關閉」；`state === open` 為「待處理」。不把 closed 一律當成已合併。
- 提交人員優先顯示非空的 full_name，否則使用 login；畫面僅呈現文字，不額外下載頭像。
- 底部顯示目前頁碼、總頁數及總筆數，提供上一頁／下一頁。第一頁禁用上一頁，最後一頁禁用下一頁；零筆資料顯示清楚的空狀態，不顯示「第 1 / 0 頁」。
- 提供「重新整理」。重新進入本頁從第一頁開始；重新整理也回到第一頁，讓使用者看到最新 PR。
- 換頁時移除上一頁的列，避免將舊資料當成新頁；讀取中停用分頁操作。請求以序號隔離，舊回應不能覆蓋新頁或已離開的頁籤。
- 讀取失敗顯示可理解的訊息與重試，不將失敗顯示成零筆。若資料減少導致目前頁超出末頁，調整至新的最後一頁並重新讀取。
- 窄螢幕將每列重排為標題在上、提交人員與狀態在下，長標題與儲存庫名稱可換行，不造成整頁水平溢出。

## 設定與後端

`server/config.mjs` 支援選用的 `gitea` 物件：baseUrl 為無帳密／query／fragment 的 HTTP(S) origin，apiToken 為非空字串。缺少 Gitea 設定不應阻止既有 OpenProject 功能啟動；僅近期事件頁顯示尚未設定。

新增專用 `server/gitea.mjs`，只持有 Gitea key，使用 `Authorization: token ...` 及固定同源 API 路徑；不接受前端傳入任意 URL、不跟隨重新導向、不將上游錯誤本體原文或 token 寫入 log。限制請求逾時，回傳固定的未設定、驗證失敗、權限不足、逾時、網路錯誤及回應格式錯誤訊息。

新增唯讀端點 `GET /api/recent-events?page=N`：驗證 N 是正整數，頁面大小固定為 10。回傳規格：

```json
{
  "page": 1,
  "pageSize": 10,
  "total": 21,
  "totalPages": 3,
  "items": [
    {
      "id": 101,
      "number": 7,
      "title": "改善報表載入",
      "repository": "team/example",
      "author": "示例成員",
      "status": "merged",
      "url": "https://gitea.example/team/example/pulls/7"
    }
  ]
}
```

只回傳列表必要欄位；不傳送 token、email、PR 本文或完整上游物件。PR 連結須限制為設定的 Gitea origin，或依已驗證的儲存庫名稱與 PR 編號組成安全連結；不接受 javascript: 或外站來源。無法解析總數或必要欄位時回報格式錯誤，不默默丟棄資料造成頁數錯誤。

示例模式使用獨立的固定假資料（至少 21 筆，涵蓋三種狀態及三頁），不連線公司 Gitea；即時模式未設定 Gitea 時仍可操作其他頁籤。前端不直接呼叫公司 Gitea。

## 元件與檔案責任

- `RecentEventsTab.svelte`：頁碼、讀取／錯誤狀態、列表、分頁、重新整理及重試。
- `lib/api.js`：新增 listRecentEvents(page)，沿用既有本機 request helper。
- `server/gitea.mjs`：唯讀 API、資料正規化、分頁總數與安全連結。
- `server/config.mjs`、`server/index.mjs`、`server/http.mjs`：選用設定、來源組裝與本機路由。
- `TopBar.svelte`、`App.svelte`、共享 CSS：加入頁籤並維持頂部配置與原有草稿切換保護。

## 驗證

1. 後端：選用設定、無效網址／token、不洩漏機密；固定 limit=10、頁碼驗證、三種狀態、名稱 fallback、零筆／末頁、總數與必要欄位異常、錯誤映射、重新導向拒絕、安全 URL。
2. HTTP／啟動：即時模式與示例模式組裝、GET 端點、非法頁碼、未設定 Gitea 不阻止其他功能、既有同源保護與 CSP。
3. 前端：第四頁籤位置、共用頂部佔位、每頁 10 筆、上／下一頁邊界、資料減少時校正末頁、載入／空白／錯誤／重試、舊回應不覆蓋新頁、長文字及提交人員顯示、外連 rel、從成員頁切換時保留草稿確認。
4. 執行完整測試與正式建置；獨立示例服務驗證桌面／窄螢幕、分頁與錯誤互動，檢查主控台 runtime／CSP 錯誤。
5. 真實環境僅做經本次功能授權的唯讀驗證，確認前兩頁、總數與連結／狀態顯示；不變更 Gitea 的 PR 或儲存庫。

## 參考

- 已讀取實際 Gitea 的 `/swagger.v1.json`，以 1.20.1 schema 為實作依據。
- 官方 API：https://docs.gitea.com/api/operations/issue-search-issues/
- 官方分頁與授權說明：https://docs.gitea.com/1.20/development/api-usage/
