# Jax / 陳俊丞 — Portfolio

無需安裝依賴的靜態作品集，支援可拖動的動態畫廊、原比例作品排版、滾動動畫、中英切換、作品介紹、原生影片播放器及 GitHub 作品管理。

## 本地預覽

在此目錄執行 `node tools/preview-server.mjs`，直接打開 <http://127.0.0.1:8080>。
本次交付為本地預覽，尚未推送 GitHub、發布 Sites 或部署 Vercel。
管理頁為 <http://127.0.0.1:8080/admin.html>。直接開啟 `index.html` 也可瀏覽；
本地檔案模式使用 `data/works.js` 快照。

## 管理作品

1. 打開 `admin.html`，使用可存取 `resume` 倉庫且具有 Contents 讀寫權限的 GitHub token 連接。
2. 在作品旁按 **Edit**，編輯簡介、創作重點、工具或媒材；勾選 **Selected project** 設為首頁精選。
3. 上傳影片會自動選擇 Video 類型。建議使用 MP4（H.264 + AAC）或 WebM，每檔上限 25 MB；先在預覽播放器確認播放。
4. 按 **Save** 儲存，再按 **Publish**，才會把作品資料和素材寫入 GitHub；現有 Vercel Git 整合負責後續部署。
5. 可拖曳排序，或用 ↑ ↓ 按鈕調整。作品內的 **Copy project link** 可複製直達該作品的連結。

首頁先呈現個人標識、原創線框雕塑與真實作品組成的空間入口，隨捲動放大、散開，再進入作品展廳。Works 可直接跳過入口。
展廳採用垂直 DNA 螺旋：作品以高度、繞軸角度與景深排列，捲動時繞竪直軸旋轉並上下推進。前景作品保留原比例，點開後查看完整影像與簡介。
畫廊從 Selected project 作品自動產生。往下捲動時展廳固定在視窗內，作品隨捲動連續移動、轉向和退入景深；反向捲動可返回，最後一件作品後自然進入索引。
左右拖動、按鈕與方向鍵會同步到同一個捲動位置。點選側邊作品會先將它移到中央；點選中央作品或 View project 開啟詳情。「All works」可直接跳過展廳。
系統設定減少動態、視窗高度不足 540px，或動畫程式庫不可用時，使用不固定畫面的手動畫廊。影片預覽在作品詳情開啟、頁面隱藏或離開畫面時暫停。

作品的 `width` / `height` 保留原比例：圖片與影片載入後會重新識別，後台預覽也會自動讀取尺寸。
橫圖、方圖、直圖在作品索引中保留完整畫面，桌面為三欄、平板兩欄、手機一欄。
GSAP 3.13.0 與 ScrollTrigger 已放在本地 `js/vendor`，不依賴外部 CDN。
目前入口使用 `css/digital.css` 作為基礎樣式，`css/exhibition.css` 定義展廳，`css/scene.css` / `js/scene.js` 負責首頁空間入口，`js/exhibition.js` 控制作品畫廊。所有動態素材來自現有作品。

手動編輯 `data/works.json` 後，執行 `tools/build_works_js.py` 重新產生離線快照。
公開頁面的文字介紹只描述現有作品，不代填得獎、成效或團隊職責。

## 影片修復記錄

`video-01.mp4` 與 `vfx-01.mp4` 原本存在於 Git commit `06d3164`，在 `fe18579` 被移除。
本次從原始 Git blob 恢復影像與音訊，將 HEVC 轉為 H.264/AAC，並加入 fast-start metadata。
恢復後維持原檔案路徑，作品連結無需更改。

## 驗證

`node tools/smoke_works.mjs`：離線與線上資料讀取、上傳、編輯、發布模擬。
`node tools/smoke_i18n.mjs`：中英切換。
`node tools/check_portfolio.mjs`：需本地預覽和 Chrome CDP（預設 9333），
檢查響應式佈局、鍵盤操作、作品介紹、影片播放及跳轉。測試不會向 GitHub 發布。

本次章節過渡由 css/transitions.css 與 js/transitions.js 控制。首頁退場、深色 DNA 展廳進入／退出、作品索引、個人介紹和聯絡區分別安排動態。點擊頁內導覽使用可打斷的遮幕過渡；減少動態模式略過遮幕和位移。設計抽取、檢查和評審記錄見 TRANSITIONS-REVIEW.md。
