# 產品上市流程代辦事項

給 Product / Marketing 團隊使用的產品上市流程檢核清單。把上市前後的工作拆成「流程階段 → 代辦事項」兩層，一頁掌握進度。

純前端實作，沒有後端，可直接部署到 GitHub Pages。

## 功能

**流程階段**

- 三個預設階段：前期作業、上市前、上市後
- 新增自訂階段（例：第二波 Campaign、年度 Review、EOL）
- 修改階段名稱（點 ✎ 或雙擊名稱）
- 刪除自訂階段（預設階段不提供刪除，只能改名）

**代辦事項**

- 勾選 / 取消完成，支援中文 + 英文對照兩行顯示
- 新增（可連續輸入多筆）、修改（點 ✎ 或雙擊文字）、刪除
- 刪除後 5 秒內可從 Toast 復原

**進度與資料**

- 各階段顯示 `3/5` 與進度條，Header 顯示總進度百分比
- 每次異動即寫入 `localStorage`，重新整理或關閉瀏覽器後資料仍存在
- 「重設為預設流程」（Header 右側 ⋯ 選單）：執行前確認，執行後自動備份並可復原

**版面**

- Desktop 多欄自動換行；平板 2 欄；手機單欄由上往下，階段可收合
- 觸控裝置的操作按鈕永久顯示（不依賴 hover）

## 技術

HTML + CSS + 原生 JavaScript，沒有任何框架、沒有 build step、沒有外部網路請求。

| 檔案 | 內容 |
| --- | --- |
| `index.html` | 版面骨架與 `<template>` 元件、原生 `<dialog>` |
| `style.css` | 設計 token（主色藍 `#2563eb`）、shadcn-alike 元件樣式、responsive |
| `script.js` | 儲存層、資料模型、渲染、所有操作邏輯 |

## 本機執行

直接用瀏覽器開啟 `index.html` 即可，或起一個 static server（`file://` 在部分瀏覽器會限制 `localStorage`）：

```bash
python -m http.server 5599
```

然後開啟 http://localhost:5599 。

## 資料結構

整份狀態存在單一 localStorage key `plm-checklist:v1`，以單一 key 保證寫入的原子性。

```js
{
  version: 2,
  updatedAt: "2026-08-17T09:12:00.000Z",
  workflows: [
    {
      id: "wf_9f3a2c",
      name: "前期作業",
      isDefault: true,          // 決定是否可刪除
      tasks: [
        { id: "tk_1b7e4d", title: "上一代產品銷售數據", en: "Previous Gen Sales Data", completed: true }
      ]
    }
  ]
}
```

完成數與百分比不存檔，每次渲染即時計算，避免資料不一致。所有寫入都經過單一入口 `commit()`。

## 已知限制

localStorage 綁定「單一瀏覽器 + 單一裝置」，因此：

- 資料不會在同事之間共享，也不會跨電腦同步
- 清除瀏覽資料或使用無痕視窗會看不到既有資料
- 沒有帳號、權限與歷史紀錄

多人共用、跨裝置同步、權限管理與稽核紀錄都需要真正的後端與資料庫，本專案不涵蓋。

## 後續可加

匯出 / 匯入 JSON（純前端即可做，可作為手動備份與換機搬移）、拖曳排序、事項負責人與到期日、多 tab 同步、深色模式。
