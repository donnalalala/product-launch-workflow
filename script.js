/* ==========================================================================
   產品上市流程代辦事項
   資料流：使用者操作 → commit(mutate) → 寫入 localStorage → 局部重繪
   ========================================================================== */

"use strict";

/* ------------------------------------------------------------- 常數設定 -- */

const SCHEMA_VERSION = 2;   // v2：事項新增英文對照欄位 en
const KEY = "plm-checklist:v1";
const BACKUP_KEY = KEY + ".backup";
const CORRUPT_KEY = KEY + ".corrupt";

const MAX_NAME = 40;
const MAX_TITLE = 120;
const MAX_EN = 80;
const UNDO_MS = 5000;

/* 預設流程：純資料常數，seed() 會深拷貝後產生 id */
const DEFAULT_WORKFLOWS = [
  {
    name: "前期作業",
    tasks: [
      { title: "上一代產品銷售數據", en: "Previous Gen Sales Data" },
      { title: "客服維修資料", en: "Service & Repair Records" },
      { title: "業務 TA 討論", en: "Sales TA Discussion" },
      { title: "預算規劃", en: "Budget Planning" },
      { title: "TA 輪廓分析", en: "TA Profile Analysis" },
    ],
  },
  {
    name: "上市前",
    tasks: [
      { title: "Function Brief", en: "" },
      { title: "SPM 規格確認", en: "SPM Spec Confirmation" },
      { title: "業務 SP 討論", en: "Sales SP Discussion" },
      { title: "預算確認", en: "Budget Confirmation" },
      { title: "Campaign 安排", en: "Campaign Planning" },
    ],
  },
  {
    name: "上市後",
    tasks: [
      { title: "成效統計", en: "Performance Report" },
      { title: "BU 客訴", en: "BU Complaints" },
      { title: "業務銷售結果確認", en: "Sales Result Review" },
      { title: "Vendor 審計", en: "Vendor Audit" },
      { title: "預算請款", en: "Budget Reimbursement" },
    ],
  },
];

/** 舊版資料沒有 en 欄位，用標題比對回填預設事項的英文 */
const EN_BY_TITLE = new Map(
  DEFAULT_WORKFLOWS.flatMap((wf) => wf.tasks.map((t) => [t.title, t.en]))
);

/* --------------------------------------------------------------- DOM 快取 -- */

const board = document.getElementById("board");
const summaryEl = document.getElementById("summary");
const globalBar = document.getElementById("global-bar");
const globalLabel = document.getElementById("global-label");
const globalProgress = document.getElementById("global-progress");
const toastsEl = document.getElementById("toasts");
const storageWarning = document.getElementById("storage-warning");

const tpl = {
  workflow: document.getElementById("tpl-workflow"),
  task: document.getElementById("tpl-task"),
  addTask: document.getElementById("tpl-add-task"),
  ghost: document.getElementById("tpl-ghost"),
  emptyBoard: document.getElementById("tpl-empty-board"),
};

/* ----------------------------------------------------------- 儲存層 (I/O) -- */
/* 未來若要接後端，只需要換掉 load / save / clear 這三個函式               */

let storageAvailable = true;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (err) {
    // 隱私模式或容量不足：不讓 app 掛掉，只提示本次變更不會保存
    if (storageAvailable) {
      storageAvailable = false;
      storageWarning.hidden = false;
    }
    console.warn("localStorage 寫入失敗", err);
  }
}

function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch (err) {
    storageAvailable = false;
    storageWarning.hidden = false;
    return seed();
  }

  if (raw === null) return seed(); // 真的第一次開啟

  try {
    const data = JSON.parse(raw);
    if (!isValidShape(data)) throw new Error("資料格式不符");
    return migrate(data);
  } catch (err) {
    console.warn("localStorage 資料無法讀取，已備份並載入預設流程", err);
    try {
      localStorage.setItem(CORRUPT_KEY, raw);
    } catch (_) { /* 備份失敗就算了，不能因此卡住 */ }
    setTimeout(() => toast("先前的資料無法讀取，已載入預設流程"), 0);
    return seed();
  }
}

function clearStorage() {
  try {
    localStorage.removeItem(KEY);
  } catch (_) { /* 忽略 */ }
}

/* ----------------------------------------------------------- 資料模型 -- */

let state = null;

/** 收合狀態只存在記憶體，屬於畫面狀態而非資料 */
const collapsed = new Set();

function uid(prefix) {
  const rand =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return prefix + "_" + rand;
}

function seed() {
  return {
    version: SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    workflows: DEFAULT_WORKFLOWS.map((wf) => ({
      id: uid("wf"),
      name: wf.name,
      isDefault: true,
      tasks: wf.tasks.map((t) => ({
        id: uid("tk"),
        title: t.title,
        en: t.en,
        completed: false,
      })),
    })),
  };
}

function isValidShape(data) {
  return (
    data &&
    typeof data === "object" &&
    Array.isArray(data.workflows) &&
    data.workflows.every(
      (wf) => wf && typeof wf.name === "string" && Array.isArray(wf.tasks)
    )
  );
}

/** 舊版資料升級 / 缺漏欄位補齊 */
function migrate(data) {
  data.version = SCHEMA_VERSION;
  data.workflows.forEach((wf) => {
    if (!wf.id) wf.id = uid("wf");
    wf.isDefault = Boolean(wf.isDefault);
    wf.tasks = wf.tasks
      .filter((t) => t && typeof t.title === "string")
      .map((t) => ({
        id: t.id || uid("tk"),
        title: t.title,
        en: typeof t.en === "string" ? t.en : (EN_BY_TITLE.get(t.title) || ""),
        completed: Boolean(t.completed),
      }));
  });
  return data;
}

/**
 * 唯一的寫入入口：改 state → 蓋時間 → 存檔。
 * 任何地方都不該直接呼叫 localStorage.setItem。
 */
function commit(mutate) {
  mutate(state);
  state.updatedAt = new Date().toISOString();
  save();
}

const findWorkflow = (id) => state.workflows.find((wf) => wf.id === id);

/* --------------------------------------------------------------- 渲染 -- */

function renderBoard() {
  board.replaceChildren();

  if (state.workflows.length === 0) {
    board.append(tpl.emptyBoard.content.cloneNode(true));
  } else {
    state.workflows.forEach((wf) => board.append(buildCard(wf)));
    board.append(tpl.ghost.content.cloneNode(true));
  }

  updateGlobalProgress();
}

function buildCard(wf) {
  const card = tpl.workflow.content.cloneNode(true).firstElementChild;
  card.dataset.id = wf.id;
  card.querySelector(".workflow__name").textContent = wf.name;

  // 預設流程不提供刪除：規則直接由 UI 表達，不必事後彈警告
  if (wf.isDefault) card.querySelector('[data-act="delete-workflow"]').remove();

  if (collapsed.has(wf.id)) {
    card.classList.add("workflow--collapsed");
    const btn = card.querySelector(".collapse-btn");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-label", "展開流程");
  }

  card.querySelector(".workflow__foot").append(tpl.addTask.content.cloneNode(true));
  fillTasks(card, wf);
  return card;
}

function buildTask(task) {
  const li = tpl.task.content.cloneNode(true).firstElementChild;
  li.dataset.id = task.id;
  li.classList.toggle("task--done", task.completed);
  li.querySelector(".checkbox").checked = task.completed;
  li.querySelector(".task__title").textContent = task.title;

  const en = li.querySelector(".task__en");
  en.textContent = task.en || "";
  en.hidden = !task.en;

  return li;
}

/** 中文 + 英文（可留空）兩格輸入，新增與修改共用 */
function buildFields(values) {
  const wrap = document.createElement("div");
  wrap.className = "fields";

  const title = document.createElement("input");
  title.className = "inline-input";
  title.maxLength = MAX_TITLE;
  title.placeholder = "代辦事項";
  title.setAttribute("aria-label", "代辦事項");
  title.autocomplete = "off";
  title.value = values.title || "";

  const en = document.createElement("input");
  en.className = "inline-input inline-input--en";
  en.maxLength = MAX_EN;
  en.placeholder = "英文對照（可留空）";
  en.setAttribute("aria-label", "英文對照，可留空");
  en.autocomplete = "off";
  en.value = values.en || "";

  wrap.append(title, en);
  return { wrap, title, en };
}

/** 只重畫事項清單與進度，保留 footer（新增中的輸入框不會被吃掉） */
function fillTasks(card, wf) {
  card.querySelector(".tasks").replaceChildren(...wf.tasks.map(buildTask));
  card.querySelector(".empty-tasks").hidden = wf.tasks.length > 0;
  updateCardProgress(card, wf);
}

function updateCardProgress(card, wf) {
  const done = wf.tasks.filter((t) => t.completed).length;
  const total = wf.tasks.length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  card.querySelector(".progress__bar").style.width = pct + "%";
  card.querySelector(".workflow__count").textContent = done + "/" + total;

  const bar = card.querySelector(".progress");
  bar.setAttribute("aria-valuenow", String(pct));
  bar.setAttribute("aria-label", wf.name + " 進度");
}

function updateGlobalProgress() {
  const all = state.workflows.flatMap((wf) => wf.tasks);
  const done = all.filter((t) => t.completed).length;
  const pct = all.length ? Math.round((done / all.length) * 100) : 0;

  globalBar.style.width = pct + "%";
  globalLabel.textContent = done + " / " + all.length + " · " + pct + "%";
  globalProgress.setAttribute("aria-valuenow", String(pct));
  summaryEl.textContent =
    state.workflows.length + " 個流程 · " + all.length + " 個代辦事項";
}

/** 重建單一張卡（inline 編輯結束、undo 之後使用） */
function replaceCard(id) {
  const old = board.querySelector('.workflow[data-id="' + id + '"]');
  const wf = findWorkflow(id);
  if (!old || !wf) {
    renderBoard();
    return;
  }
  old.replaceWith(buildCard(wf));
  updateGlobalProgress();
}

const cardOf = (id) => board.querySelector('.workflow[data-id="' + id + '"]');

/* --------------------------------------------------------- Dialog 元件 -- */

const dialog = document.getElementById("dialog");
const dialogForm = document.getElementById("dialog-form");
const dialogTitle = document.getElementById("dialog-title");
const dialogDesc = document.getElementById("dialog-desc");
const dialogField = document.getElementById("dialog-field");
const dialogInput = document.getElementById("dialog-input");
const dialogError = document.getElementById("dialog-error");
const dialogConfirm = document.getElementById("dialog-confirm");
const dialogCancel = document.getElementById("dialog-cancel");

let resolveDialog = null;

/**
 * @returns {Promise<string|boolean|null>} 有輸入框時回傳字串，否則 true；取消為 null
 */
function openDialog(opts) {
  dialogTitle.textContent = opts.title;
  dialogDesc.innerHTML = opts.descHtml || "";
  dialogConfirm.textContent = opts.confirmText || "確定";
  dialogConfirm.className = "btn " + (opts.danger ? "btn--danger" : "btn--primary");

  dialogField.hidden = !opts.withInput;
  dialogError.hidden = true;
  dialogInput.value = opts.value || "";
  dialogInput.placeholder = opts.placeholder || "";

  dialog.showModal();
  // 破壞性操作把焦點放在「取消」，避免手快連按 Enter 誤觸
  if (opts.withInput) dialogInput.select();
  else if (opts.danger) dialogCancel.focus();
  else dialogConfirm.focus();

  return new Promise((resolve) => {
    resolveDialog = resolve;
  });
}

function closeDialog(result) {
  const resolve = resolveDialog;
  resolveDialog = null;
  dialog.close();
  if (resolve) resolve(result);
}

dialogForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (dialogField.hidden) {
    closeDialog(true);
    return;
  }
  const value = dialogInput.value.trim();
  if (!value) {
    dialogError.hidden = false;
    dialogInput.focus();
    return;
  }
  closeDialog(value);
});

dialogInput.addEventListener("input", () => {
  dialogError.hidden = true;
});

dialogCancel.addEventListener("click", () => closeDialog(null));
// Esc 由 <dialog> 原生處理，這裡負責把 promise 收掉
dialog.addEventListener("cancel", (e) => {
  e.preventDefault();
  closeDialog(null);
});

/* ---------------------------------------------------------- Toast 元件 -- */

function toast(message, undoFn) {
  const el = document.createElement("div");
  el.className = "toast";

  const msg = document.createElement("span");
  msg.className = "toast__msg";
  msg.textContent = message;
  el.append(msg);

  let timer = null;
  const dismiss = () => {
    clearTimeout(timer);
    el.remove();
  };

  if (undoFn) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "toast__undo";
    btn.textContent = "復原";
    btn.addEventListener("click", () => {
      dismiss();
      undoFn();
    });
    el.append(btn);
  }

  toastsEl.append(el);
  timer = setTimeout(dismiss, UNDO_MS);
}

/* ------------------------------------------------------------ 流程操作 -- */

async function addWorkflow() {
  const name = await openDialog({
    title: "新增流程階段",
    descHtml: "這個階段會加在流程的最後面。",
    withInput: true,
    placeholder: "例：第二波 Campaign",
    confirmText: "新增",
  });
  if (!name) return;

  const wf = { id: uid("wf"), name: name.slice(0, MAX_NAME), isDefault: false, tasks: [] };
  commit((s) => s.workflows.push(wf));
  renderBoard();

  const card = cardOf(wf.id);
  if (card) card.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function startRename(card) {
  const wf = findWorkflow(card.dataset.id);
  const heading = card.querySelector(".workflow__name");
  if (!wf || !heading) return;

  const input = document.createElement("input");
  input.className = "inline-input inline-input--name";
  input.value = wf.name;
  input.maxLength = MAX_NAME;
  input.setAttribute("aria-label", "流程名稱");

  heading.replaceWith(input);
  input.focus();
  input.select();

  let finished = false;
  const finish = (accept) => {
    if (finished) return;
    finished = true;
    const value = input.value.trim();
    if (accept && value && value !== wf.name) commit(() => { wf.name = value; });
    replaceCard(wf.id);
  };

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); finish(true); }
    else if (e.key === "Escape") { e.preventDefault(); finish(false); }
  });
  input.addEventListener("blur", () => finish(true));
}

async function deleteWorkflow(card) {
  const wf = findWorkflow(card.dataset.id);
  if (!wf || wf.isDefault) return;

  const index = state.workflows.indexOf(wf);
  const total = wf.tasks.length;

  if (total > 0) {
    const done = wf.tasks.filter((t) => t.completed).length;
    const ok = await openDialog({
      title: "刪除流程「" + wf.name + "」？",
      descHtml:
        "此流程中的 <strong>" + total + " 個代辦事項</strong>（其中 " +
        done + " 個已完成）會一併刪除。",
      confirmText: "刪除流程",
      danger: true,
    });
    if (!ok) return;
  }

  commit((s) => s.workflows.splice(index, 1));
  renderBoard();

  toast("已刪除流程「" + wf.name + "」", () => {
    commit((s) => s.workflows.splice(Math.min(index, s.workflows.length), 0, wf));
    renderBoard();
  });
}

/* ------------------------------------------------------------ 事項操作 -- */

/** 勾選只做局部更新，不重建 DOM —— 這樣雙擊修改才不會被重繪打斷 */
function toggleTask(checkbox) {
  const li = checkbox.closest(".task");
  const card = checkbox.closest(".workflow");
  const wf = findWorkflow(card.dataset.id);
  const task = wf && wf.tasks.find((t) => t.id === li.dataset.id);
  if (!task) return;

  commit(() => { task.completed = checkbox.checked; });
  li.classList.toggle("task--done", task.completed);
  updateCardProgress(card, wf);
  updateGlobalProgress();
}

function startAddTask(card) {
  const wf = findWorkflow(card.dataset.id);
  const foot = card.querySelector(".workflow__foot");
  if (!wf || !foot) return;

  const form = document.createElement("form");
  form.className = "composer";

  const fields = buildFields({});

  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "btn btn--primary btn--sm";
  submit.textContent = "新增";

  form.append(fields.wrap, submit);
  foot.replaceChildren(form);
  fields.title.focus();

  const closeComposer = () => {
    foot.replaceChildren(tpl.addTask.content.cloneNode(true));
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = fields.title.value.trim();
    if (!title) { closeComposer(); return; }
    const en = fields.en.value.trim();

    commit(() => wf.tasks.push({ id: uid("tk"), title, en, completed: false }));
    fillTasks(card, wf);        // 只重畫清單，輸入框留在原地
    updateGlobalProgress();
    fields.title.value = "";
    fields.en.value = "";
    fields.title.focus();       // 可以連續輸入多筆
  });

  form.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); closeComposer(); }
  });
  // 兩格之間切換不算離開，focus 完全移出且都空白才收起
  form.addEventListener("focusout", (e) => {
    if (form.contains(e.relatedTarget)) return;
    if (!fields.title.value.trim() && !fields.en.value.trim()) closeComposer();
  });
}

function startEditTask(li) {
  const card = li.closest(".workflow");
  const wf = findWorkflow(card.dataset.id);
  const task = wf && wf.tasks.find((t) => t.id === li.dataset.id);
  if (!task) return;

  const fields = buildFields(task);
  fields.wrap.classList.add("fields--editing");

  li.replaceChildren(fields.wrap);
  fields.title.focus();
  fields.title.select();

  let finished = false;
  const finish = (accept) => {
    if (finished) return;
    finished = true;
    const title = fields.title.value.trim();
    const en = fields.en.value.trim();
    // 標題空字串視為取消，不允許沒有內容的事項
    if (accept && title) {
      commit(() => { task.title = title; task.en = en; });
    }
    replaceCard(wf.id);
  };

  fields.wrap.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); finish(true); }
    else if (e.key === "Escape") { e.preventDefault(); finish(false); }
  });
  fields.wrap.addEventListener("focusout", (e) => {
    if (!fields.wrap.contains(e.relatedTarget)) finish(true);
  });
}

function deleteTask(li) {
  const card = li.closest(".workflow");
  const wfId = card.dataset.id;
  const wf = findWorkflow(wfId);
  if (!wf) return;

  const index = wf.tasks.findIndex((t) => t.id === li.dataset.id);
  if (index < 0) return;
  const task = wf.tasks[index];

  commit(() => wf.tasks.splice(index, 1));
  fillTasks(card, wf);
  updateGlobalProgress();

  toast("已刪除「" + task.title + "」", () => {
    // 這段時間內流程本身可能已被刪除，要重新確認
    const target = findWorkflow(wfId);
    if (!target) return;
    commit(() => target.tasks.splice(Math.min(index, target.tasks.length), 0, task));
    replaceCard(wfId);
  });
}

/* -------------------------------------------------------------- 重設 -- */

async function resetAll() {
  const workflowCount = state.workflows.length;
  const tasks = state.workflows.flatMap((wf) => wf.tasks);
  const doneCount = tasks.filter((t) => t.completed).length;

  const ok = await openDialog({
    title: "重設為預設流程？",
    descHtml:
      "目前的 <strong>" + workflowCount + " 個流程、" + tasks.length +
      " 個代辦事項</strong>（其中 " + doneCount + " 個已完成）將全部刪除，" +
      "並還原為 3 個預設流程。",
    confirmText: "重設",
    danger: true,
  });
  if (!ok) return;

  const snapshot = JSON.stringify(state);
  try {
    localStorage.setItem(BACKUP_KEY, snapshot);
  } catch (_) { /* 備份失敗不影響重設 */ }

  clearStorage();
  state = seed();
  collapsed.clear();
  save();
  renderBoard();

  toast("已重設為預設流程", () => {
    state = migrate(JSON.parse(snapshot));
    save();
    renderBoard();
  });
}

/* --------------------------------------------------------- 事件綁定 -- */

board.addEventListener("click", (e) => {
  const trigger = e.target.closest("[data-act]");
  if (!trigger) return;

  const card = trigger.closest(".workflow");

  switch (trigger.dataset.act) {
    case "add-workflow":
      addWorkflow();
      break;
    case "reset":
      resetAll();
      break;
    case "rename":
      startRename(card);
      break;
    case "delete-workflow":
      deleteWorkflow(card);
      break;
    case "add-task":
      startAddTask(card);
      break;
    case "edit-task":
      startEditTask(trigger.closest(".task"));
      break;
    case "delete-task":
      deleteTask(trigger.closest(".task"));
      break;
    case "collapse": {
      const id = card.dataset.id;
      const isCollapsed = collapsed.has(id);
      if (isCollapsed) collapsed.delete(id);
      else collapsed.add(id);
      card.classList.toggle("workflow--collapsed", !isCollapsed);
      trigger.setAttribute("aria-expanded", String(isCollapsed));
      trigger.setAttribute("aria-label", isCollapsed ? "收合流程" : "展開流程");
      break;
    }
  }
});

board.addEventListener("change", (e) => {
  if (e.target.classList.contains("checkbox")) toggleTask(e.target);
});

board.addEventListener("dblclick", (e) => {
  if (e.target.closest(".task__title")) {
    startEditTask(e.target.closest(".task"));
  } else if (e.target.closest(".workflow__name")) {
    startRename(e.target.closest(".workflow"));
  }
});

document.getElementById("add-workflow").addEventListener("click", addWorkflow);

/* ⋯ 選單 */
const menuBtn = document.getElementById("menu-btn");
const menuPanel = document.getElementById("menu-panel");

function setMenu(open) {
  menuPanel.hidden = !open;
  menuBtn.setAttribute("aria-expanded", String(open));
}

menuBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  setMenu(menuPanel.hidden);
});

document.getElementById("reset-all").addEventListener("click", () => {
  setMenu(false);
  resetAll();
});

document.addEventListener("click", (e) => {
  if (!menuPanel.hidden && !e.target.closest(".menu")) setMenu(false);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !menuPanel.hidden) {
    setMenu(false);
    menuBtn.focus();
  }
});

/* ------------------------------------------------------------- 啟動 -- */

state = load();
save();          // 第一次進入時把預設資料寫進 localStorage
renderBoard();
