# 近期事件設定

即時模式可在被 gitignore 排除的 `config/local.json` 加入選用設定，保留既有 OpenProject 頂層欄位：

```json
{
  "gitea": {
    "baseUrl": "https://gitea.example",
    "apiToken": "YOUR_GITEA_TOKEN"
  }
}
```

baseUrl 必須是 HTTP(S) origin，不含路徑、帳密、query 或 fragment。Token 僅留在伺服器，不出現在 `/api/config`。未設定時其他功能仍可啟動，近期事件顯示可重試的設定錯誤。不要提交本機設定或真實 token。

「近期事件」提供待處理與已合併／已關閉兩類 PR，每頁 10 筆，以最後變動時間遞減排序，同時刻依 ID 遞減。完整讀取 token 可見儲存庫的 PR 後才排序及分頁；兩類共用 30 秒快照，重新整理會更新完整快照。上游分頁最多 200 頁、同時最多 4 個請求，單次請求最長 10 秒、整輪最長 35 秒。資料變動造成分頁不一致會重讀一次，仍失敗則顯示錯誤而非部分清單。

示例模式使用獨立固定假資料，不讀取 Gitea 設定或連線外部服務；兩類各有 24 筆，可驗證三頁的切換與三種狀態。
