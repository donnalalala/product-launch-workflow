# GitHub CLI 與 GitHub Pages 部署

現在專案已經完成：

- 專案需求確認
- 前端 GUI
- 功能與資料邏輯
- Local 測試

接下來請把目前專案保存到 GitHub，並部署到 GitHub Pages。

## 前提

我已經：

- 申請 GitHub 帳號
- 安裝 GitHub CLI
- 完成 `gh auth login`

請先執行：

`gh auth status`

確認 GitHub CLI 已成功登入。

如果尚未登入成功，請先停止後續操作並告訴我原因。

---

## Step 1｜檢查專案

請先檢查目前專案資料夾。

確認至少包含：

- `index.html`
- `style.css`
- `script.js`

並確認：

1. `index.html` 可以正常開啟
2. HTML / CSS / JavaScript 路徑正確
3. 沒有需要 Backend Server 才能執行的功能
4. 沒有 API Key、Token、密碼或其他敏感資訊
5. 適合部署到 GitHub Pages

如果發現問題，先說明並協助修正。

---

## Step 2｜建立 Git Repository

確認專案正常後，請：

1. 初始化 Git
2. 建立適合此專案的 `.gitignore`
3. 確認不需要的暫存檔不會加入 Git
4. 再次確認沒有敏感資訊
5. 將目前版本加入 Git
6. 建立第一個 Commit

Commit 訊息請使用清楚的工作描述，例如：

`Initial product launch workflow app`

不要只寫：

`update`

---

## Step 3｜建立 GitHub Repository

請使用 GitHub CLI 建立 Repository。

Repository 名稱：

`product-launch-workflow`

需求：

- 使用目前專案資料夾作為來源
- 設定 `origin`
- 使用 `main` 作為主要分支
- Push 目前版本到 GitHub

如果是 GitHub Free 帳號，請優先建立 **Public Repository**，方便後續直接使用 GitHub Pages。

完成後請確認：

- Repository 建立成功
- `origin` 設定正確
- `main` 已 Push
- GitHub 上可以看到 `index.html`

並告訴我 Repository URL。

---

## Step 4｜設定 GitHub Pages

現在請將這個純前端 Web App 部署到 GitHub Pages。

請先判斷最適合這個專案的 Pages 發布方式。

這是一個純：

- HTML
- CSS
- JavaScript

專案，沒有 Build Step。

如果可以，優先使用最簡單的 **Deploy from a branch**：

- Branch：`main`
- Folder：`/ (root)`

如果目前環境比較適合使用 GitHub Actions，也可以使用 GitHub Pages 官方支援的 Actions 部署方式。

請選擇較簡單、較穩定的方式。

---

## Step 5｜等待並確認部署

設定完成後：

1. 等待 GitHub Pages 完成部署
2. 確認 Deployment / Actions 沒有錯誤
3. 取得 GitHub Pages URL
4. 開啟網站確認首頁正常
5. 確認 CSS 與 JavaScript 正常載入

網站網址通常會類似：

`https://<username>.github.io/product-launch-workflow/`

實際網址請以 GitHub 回傳結果為準。

---

## Step 6｜測試正式網站

請在 GitHub Pages 正式網址測試：

### 流程功能

- 預設流程正確顯示
- 可以新增流程
- 可以修改流程名稱
- 可以刪除自訂流程

### 代辦事項

- 可以新增事項
- 可以修改事項
- 可以勾選完成
- 可以取消完成
- 可以刪除事項

### 資料保存

- localStorage 正常
- 重新整理頁面後資料仍存在

### Responsive

- Desktop 可以正常使用
- Mobile 版面沒有明顯跑版

如果發現問題：

1. 找出原因
2. 修改必要檔案
3. Commit
4. Push
5. 等待 GitHub Pages 重新部署
6. 再次測試

不要為了修小問題大幅重寫整個專案。

---

## Step 7｜最後回報

全部完成後，請只整理以下結果：

### Repository

- Repository URL：
- Branch：
- 最新 Commit：

### GitHub Pages

- GitHub Pages URL：
- Deployment：成功 / 失敗

### 測試

- 頁面載入：
- 新增流程：
- 新增事項：
- 完成 / 刪除：
- localStorage：
- Responsive：

### 如果還有問題

請列出：

1. 問題
2. 原因
3. 建議下一步

## 重要原則

**Local 做完不代表完成交付。**

這次實作要到：

**Local 測試完成 → GitHub 保存版本 → GitHub Pages 部署 → 拿到可分享 URL**

才算完成。
