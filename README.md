# 芋風行銷總部 V3

## Windows 啟動

雙擊 `START_WINDOWS.bat`。需要 Python 3.8 以上及支援 WebGL 的 Chrome／Edge。批次檔只綁定本機 `127.0.0.1`，會在 8000–8010 選用可用的連接埠並開啟瀏覽器。關閉命令視窗即可停止服務。也可執行 `python start_server.py`。

13 款 tevy CC0 GLB 已放入 `assets/`。瀏覽器優先載入本機副本，缺檔時才嘗試清單中的固定版本下載位址。可執行 `CACHE_MODELS.bat` 補齊素材。three.js 0.160.0 與 KTX2 解碼器仍從 jsDelivr 載入，因此首次啟動需要網路。模型名稱、版本、LOD 與來源收錄於 `asset_manifest.json`。

## 導覽操作

- **全景**｜拖曳旋轉，右鍵拖曳平移，滾輪縮放。
- **室內行走**｜WASD 或方向鍵移動，拖曳滑鼠轉向，Shift 加速。
- **定點導覽**｜選取目的地或點選小地圖。抵達後鏡頭會緩慢轉向房內或交流島。
- **自動導覽**｜巡覽九間房與中央交流島。按「停止」、Esc 或手動移動可中斷。
- **日夜切換**｜調整室內光源、環境反射及窗外背景。

## 專案結構

- `office_layout.json` 保存 24 × 16 × 3 m 的場景座標、牆體、出入口、碰撞尺寸與導覽停靠點。
- `src/main.js` 組裝場景、管理模型快取與克隆、處理螢幕材質、行走和導覽。
- `src/details.js` 製作弧形接待櫃台、交流島框體與地被、街機、收納櫃、小便斗及室內燈具。
- `textures/screens.json` 可指定部門螢幕 PNG，例如 `{"design":"design.png","data":"data.png"}`。將檔案放在 `textures/`，預設畫面及大廳的企業識別牌由 Canvas 生成。
- `reference/final_floorplan.png` 為已確認的格局與美術基準。`reference/` 另存原有 three.js 與 Blender 範本。平面圖屬概念設計。

## 驗證

- `node --check src/main.js` 和 `node --check src/details.js` 檢查語法。
- `node tools/check_navigation.mjs` 檢查起點、九間房、中央交流島與三個廁間的可達性。
- 啟動伺服器後，在同一連接埠開啟 `/tools/check_browser.html`。驗證頁會實際渲染 WebGL、檢查 13 款本機模型與 32 個工作桌螢幕材質，並逐站跑完碰撞、小地圖、日夜切換及完整導覽。保持頁籤開啟，等候「完成」。

