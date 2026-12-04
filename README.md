# 日日｜運動與營養管理

以繁體中文打造的個人健康儀表板，集中記錄運動、飲食、熱量和營養目標，並檢視每天與每週的累積情況。

## 開啟方式

本專案是 HTML、CSS、JavaScript 網頁應用，使用 Firebase Authentication 的 Google 登入和 Firebase Realtime Database 保存資料，並可透過 GitHub Pages 部署。Firebase 專案設定完成後，請以 HTTP(S) 開啟網站；不要直接以 `file://` 開啟，因為 Firebase SDK 使用 ES modules。

## Firebase 與 GitHub Pages 設定

1. 在 Firebase 專案啟用 Google 登入，建立 Realtime Database，並將 Firebase Web App 設定填入 `firebase-config.js`。
2. 在 Firebase Authentication 的授權網域加入 `localhost` 和 GitHub Pages 網域。
3. 登入 Firebase CLI 後，部署 `database.rules.json`：`firebase deploy --only database --project <PROJECT_ID>`。
4. 在 GitHub 專案設定中將 Pages 來源設為 **GitHub Actions**。推送到 `main` 後，`.github/workflows/deploy-pages.yml` 會部署應用。
5. 本機預覽可執行 `python -m http.server 8000`，再開啟 `http://localhost:8000`。

每個 Google 帳號以 Firebase UID 保存到不同的 `/users/{uid}/state` 路徑；新帳號沒有既有資料，會以空白紀錄開始。Realtime Database 規則只允許登入者讀寫自己的 UID 路徑。偏好設定則按 UID 分開保存在目前裝置。

## 首版功能

- 左側導覽保留今日總覽、運動紀錄與目標設定；運動紀錄頁整合累積圖表、本週小目標和今日運動
- 每日熱量攝取、運動消耗與淨熱量空間
- 攝取熱量超過每日目標時切換紅色色調；數字欄位可直接輸入，不使用上下微調
- 蛋白質、碳水化合物和脂肪的目標進度
- 運動項目與時間紀錄，依 MET 強度和體重估算消耗熱量
- 可編輯或刪除今日運動與飲食紀錄；儲存修改後同步重算熱量、營養進度和運動累積
- 搜尋常見食物，按克數換算營養；也可手動輸入餐點資料
- 運動累積圖表可切換每週、最近四個月和自開始以來，依區間顯示分鐘數與活動次數
- 編輯每日熱量、營養素和每週運動目標
- 輸入年齡、身高、體重、活動量和體重方向，自動估算每日熱量與三大營養素建議；可先預覽再套用，也能微調
- 個人空間齒輪可開啟偏好設定；可切換黃、綠、藍、橙四種介面色調，以及繁體中文、英文和日文，偏好儲存在目前瀏覽器
- 每日重新開啟或回到頁面時會依日期清除前一天的熱量、營養進度、飲食與今日運動紀錄；每週一重設本週小目標，運動累積圖表保留歷史紀錄

新安裝時運動、飲食、熱量與累積進度皆從零開始，不載入示範紀錄。營養建議依 Mifflin–St Jeor 基礎代謝公式與活動係數估算；食品資料為介面原型使用的常見食物估值，運動消耗採用 MET 公式估算。

`firebase-config.js` 已連接 `workout-reminder-39bfa` 專案。首次使用前，仍須在 Firebase Console 啟用 Google 登入、設定授權網域，並部署 Realtime Database 規則。
