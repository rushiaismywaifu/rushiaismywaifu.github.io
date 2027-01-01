# 紅葉帖 · X 推文媒體檢視器

> 紅葉帖 — X／Twitter 推文媒體檢視器（FxEmbed API）
> 貼上推文連結或推文 ID，檢視推文中的圖片、影片與 GIF，並下載原始畫質檔案。

純靜態頁面，沒有建置步驟；`index.html` 只留標記，樣式與行為分工在 `styles/`、`js/` 之下。

## 檔案結構

```text
fx-embed/
├── index.html          # 標記：頭部、查詢列、推文卡骨架、燈箱、Toast
├── styles/             # 依載入順序命名，請勿調動（後段會覆寫前段）
│   ├── base.css        #   設計基調（CSS 變數／重置）、標題、查詢列、最近查詢、狀態提示、骨架屏
│   ├── viewer.css      #   推文卡、卷軸、直書資訊條、本文、媒體幀、敏感遮罩、外部媒體
│   └── overlay.css     #   燈箱、Toast、說明與頁尾、動畫、響應式、減少動態
└── js/                 # ES module，由 app.js 匯入後才執行（模組腳本自帶 defer）
    ├── config.js       #   支援網域、API 端點、常數與共用 state
    ├── dom.js          #   $、元素參照表 els、localStorage 封裝 store、toast、剪貼簿、通知列
    ├── format.js       #   數字／時長／日期／漢字序號格式化、#標籤與 @提及 linkify（純函式）
    ├── media-url.js    #   圖片尺寸參數、video.fxtwitter.com 代理、GIF 轉換、HEVC 偵測（純函式）
    ├── api.js          #   推文網址解析、VxTwitter → FxTwitter 結構正規化（純函式）
    ├── render.js       #   推文卡渲染（作者、日期數據、本文、標籤、印章、敏感遮罩）
    ├── media.js        #   媒體幀渲染（圖片／影片／GIF 版面與直書頁數）
    ├── lightbox.js     #   燈箱開關與上一張／下一張
    ├── download.js     #   單檔／批次下載（先抓 blob，被 CORS 擋下才開新分頁）
    ├── recent.js       #   最近查詢紀錄（localStorage）與快速標籤
    ├── lookup.js       #   查詢主流程：FxTwitter 優先、VxTwitter 備援、錯誤訊息
    ├── leaves.js       #   紅葉飄落 Canvas 動畫
    └── app.js          #   進入點：事件繫結、啟動動畫、?id=／?url= 初始化
```

## 維護要點

* **資料來源**：主來源是 `api.fxtwitter.com`。FxTwitter 對敏感／年齡限制推文會回 `404 NOT_FOUND`
  （X 的 guest token 限制），此時 `lookup.js` 改查 `api.vxtwitter.com`，再由 `api.js` 的
  `normalizeVxTweet()` 正規化成 FxTwitter 的資料形狀，因此渲染端完全不用分支。
* **新增欄位**：一律以 FxTwitter 的資料結構為準；VxTwitter 的差異只在 `api.js` 處理，
  不要讓 `render.js`／`media.js` 出現來源判斷。
* **媒體播放**：影片走 `video.fxtwitter.com` 代理（見 `media-url.js` 註解），下載連結保留
  `video.twimg.com` 原檔，兩者刻意不同，改動前請先看那段說明。
* **腳本載入**：`index.html` 只需要一個 `<script type="module" src="./js/app.js">`；
  其餘模組由 import 圖帶入。新增模組時記得在 `app.js`（或對應的消费端）加入 import。
* **測試**：`python3 -m unittest discover -s tests`（見 `tests/test_fx_embed_fallback.py`），
  離線執行、不呼叫外部 API。
