const KEY = "smart_todo_v2";

const $ = (id) => document.getElementById(id);

// 入力
const elText = $("text");
const elAdd = $("addBtn");
const elCat = $("category");
const elPri = $("priority");
const elTags = $("tags");
const elDue = $("due");

// 表示
const elTabs = $("tabs");
const elTagbar = $("tagbar");
const elSort = $("sort");
const elList = $("list");
const elViewList = $("viewList");
const elViewGrid = $("viewGrid");

// モーダル
const modalBackdrop = $("modalBackdrop");
const modal = $("modal");
const closeModalBtn = $("closeModal");
const cancelModalBtn = $("cancelModal");
const saveModalBtn = $("saveModal");
const deleteInModalBtn = $("deleteInModal");

const editText = $("editText");
const editCategory = $("editCategory");
const editPriority = $("editPriority");
const editDue = $("editDue");
const editTags = $("editTags");

const CATEGORIES = ["すべて", "仕事", "プライベート", "買い物", "健康", "学習"];
const PRIORITY_WEIGHT = { "高": 3, "中": 2, "低": 1 };

let state = load();
let activeCategory = "すべて";
let activeTag = "";      // 1つ選択式
let viewMode = "list";   // list | grid
let sortMode = elSort ? elSort.value : "smart";

let editingId = null;

function uid() {
  return Math.random().toString(16).slice(2) + Date.now().toString(16);
}

function parseTags(raw) {
  return raw
    .split(",")
    .map(s => s.trim())
    .filter(Boolean)
    .map(s => s.replace(/\s+/g, " "));
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    const data = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(data)) return [];
    // 互換：不足キーを補完
    return data.map(t => ({
      id: String(t.id ?? uid()),
      text: String(t.text ?? ""),
      category: String(t.category ?? "仕事"),
      priority: (t.priority === "高" || t.priority === "中" || t.priority === "低") ? t.priority : "中",
      tags: Array.isArray(t.tags) ? t.tags.map(String) : [],
      due: t.due ? String(t.due) : null,
      done: Boolean(t.done),
      createdAt: Number(t.createdAt ?? Date.now())
    })).filter(t => t.text.trim().length > 0);
  } catch {
    return [];
  }
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
}

function setView(mode) {
  viewMode = mode;
  elViewList.classList.toggle("isActive", mode === "list");
  elViewGrid.classList.toggle("isActive", mode === "grid");
  elList.classList.toggle("grid", mode === "grid");
}

function buildTabs() {
  elTabs.innerHTML = "";
  for (const cat of CATEGORIES) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tab" + (activeCategory === cat ? " isActive" : "");
    b.textContent = cat;
    b.addEventListener("click", () => {
      activeCategory = cat;
      buildTabs();
      render();
    });
    elTabs.appendChild(b);
  }
}

function buildTagbar() {
  // 画面に出すタグ一覧を集計
  const counts = new Map();
  for (const t of state) {
    for (const tag of t.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  const tags = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ja"))
    .map(([tag]) => tag);

  elTagbar.innerHTML = "";

  // すべて
  const all = document.createElement("button");
  all.type = "button";
  all.className = "chip" + (activeTag ? "" : " isActive");
  all.textContent = "タグ: すべて";
  all.addEventListener("click", () => {
    activeTag = "";
    render();
  });
  elTagbar.appendChild(all);

  for (const tag of tags) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (activeTag === tag ? " isActive" : "");
    b.textContent = `#${tag} (${counts.get(tag)})`;
    b.addEventListener("click", () => {
      activeTag = (activeTag === tag) ? "" : tag;
      render();
    });
    elTagbar.appendChild(b);
  }
}

function addTodo() {
  const text = elText.value.trim();
  if (!text) return;

  const todo = {
    id: uid(),
    text,
    category: elCat.value,
    priority: elPri.value,
    tags: parseTags(elTags.value),
    due: elDue.value ? elDue.value : null, // YYYY-MM-DD or null
    done: false,
    createdAt: Date.now()
  };

  state.unshift(todo);
  save();

  elText.value = "";
  render();
}

function toggleDone(id) {
  const t = state.find(x => x.id === id);
  if (!t) return;
  t.done = !t.done;
  save();
  render();
}

function removeTodo(id) {
  state = state.filter(x => x.id !== id);
  save();
  // 編集中に削除したら閉じる
  if (editingId === id) closeModal();
  render();
}

function openModal(id) {
  const t = state.find(x => x.id === id);
  if (!t) return;

  editingId = id;

  editText.value = t.text;
  editCategory.value = t.category;
  editPriority.value = t.priority;
  editDue.value = t.due ?? "";
  editTags.value = (t.tags ?? []).join(",");

  modalBackdrop.hidden = false;
  modal.hidden = false;

  // Escで閉じる
  window.addEventListener("keydown", onEscClose);
}

function onEscClose(e) {
  if (e.key === "Escape") closeModal();
}

function closeModal() {
  editingId = null;
  modalBackdrop.hidden = true;
  modal.hidden = true;
  window.removeEventListener("keydown", onEscClose);
}

function saveModal() {
  if (!editingId) return;
  const t = state.find(x => x.id === editingId);
  if (!t) return;

  const nextText = editText.value.trim();
  if (!nextText) return;

  t.text = nextText;
  t.category = editCategory.value;
  t.priority = editPriority.value;
  t.due = editDue.value ? editDue.value : null;
  t.tags = parseTags(editTags.value);

  save();
  closeModal();
  render();
}

function filtered() {
  let items = state;

  if (activeCategory !== "すべて") {
    items = items.filter(t => t.category === activeCategory);
  }
  if (activeTag) {
    items = items.filter(t => (t.tags ?? []).includes(activeTag));
  }
  return items;
}

function compareSmart(a, b) {
  // 未完了が上
  if (a.done !== b.done) return a.done ? 1 : -1;

  // 期限（なしは最後）
  const ad = a.due ?? "9999-12-31";
  const bd = b.due ?? "9999-12-31";
  const dueCmp = ad.localeCompare(bd);
  if (dueCmp !== 0) return dueCmp;

  // 優先度（高→低）
  const ap = PRIORITY_WEIGHT[a.priority] ?? 2;
  const bp = PRIORITY_WEIGHT[b.priority] ?? 2;
  if (ap !== bp) return bp - ap;

  // 新しい順
  return b.createdAt - a.createdAt;
}

function sortItems(items) {
  const arr = [...items];
  switch (sortMode) {
    case "due_asc":
      return arr.sort((a, b) => {
        // 未完了上
        if (a.done !== b.done) return a.done ? 1 : -1;
        const ad = a.due ?? "9999-12-31";
        const bd = b.due ?? "9999-12-31";
        return ad.localeCompare(bd) || (b.createdAt - a.createdAt);
      });
    case "priority_desc":
      return arr.sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        const ap = PRIORITY_WEIGHT[a.priority] ?? 2;
        const bp = PRIORITY_WEIGHT[b.priority] ?? 2;
        return (bp - ap) || ((a.due ?? "9999-12-31").localeCompare(b.due ?? "9999-12-31")) || (b.createdAt - a.createdAt);
      });
    case "created_desc":
      return arr.sort((a, b) => (a.done !== b.done ? (a.done ? 1 : -1) : (b.createdAt - a.createdAt)));
    case "title_asc":
      return arr.sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        return a.text.localeCompare(b.text, "ja") || (b.createdAt - a.createdAt);
      });
    case "smart":
    default:
      return arr.sort(compareSmart);
  }
}

function render() {
  buildTagbar();

  const items = sortItems(filtered());

  elList.innerHTML = "";
  for (const t of items) {
    const row = document.createElement("div");
    row.className = "item";

    const cb = document.createElement("input");
    cb.className = "check";
    cb.type = "checkbox";
    cb.checked = t.done;
    cb.addEventListener("change", () => toggleDone(t.id));

    const content = document.createElement("div");
    content.className = "content";

    const titleRow = document.createElement("div");
    titleRow.className = "titleRow";

    const title = document.createElement("div");
    title.className = "title" + (t.done ? " done" : "");
    title.textContent = t.text;

    const actions = document.createElement("div");
    actions.className = "actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "smallBtn";
    editBtn.textContent = "編集";
    editBtn.addEventListener("click", () => openModal(t.id));

    const del = document.createElement("button");
    del.type = "button";
    del.className = "smallBtn";
    del.textContent = "削除";
    del.addEventListener("click", () => removeTodo(t.id));

    actions.append(editBtn, del);
    titleRow.append(title, actions);

    const badges = document.createElement("div");
    badges.className = "badges";

    const bCat = document.createElement("span");
    bCat.className = "badge";
    bCat.textContent = t.category;

    const bPri = document.createElement("span");
    bPri.className = `badge pri-${t.priority}`;
    bPri.textContent = `優先度: ${t.priority}`;

    badges.append(bCat, bPri);

    if (t.due) {
      const bDue = document.createElement("span");
      bDue.className = "badge";
      bDue.textContent = `期限: ${t.due}`;
      badges.appendChild(bDue);
    }

    content.append(titleRow, badges);

    if (t.tags && t.tags.length) {
      const tags = document.createElement("div");
      tags.className = "tags";
      for (const tag of t.tags) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "tag";
        chip.textContent = `#${tag}`;
        chip.addEventListener("click", () => {
          activeTag = (activeTag === tag) ? "" : tag;
          render();
        });
        tags.appendChild(chip);
      }
      content.appendChild(tags);
    }

    row.append(cb, content);
    elList.appendChild(row);
  }
}

// --- events ---
elAdd.addEventListener("click", addTodo);
elText.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addTodo();
});

elViewList.addEventListener("click", () => setView("list"));
elViewGrid.addEventListener("click", () => setView("grid"));

if (elSort) {
  elSort.addEventListener("change", () => {
    sortMode = elSort.value;
    render();
  });
}

// modal
modalBackdrop.addEventListener("click", closeModal);
closeModalBtn.addEventListener("click", closeModal);
cancelModalBtn.addEventListener("click", closeModal);
saveModalBtn.addEventListener("click", saveModal);
deleteInModalBtn.addEventListener("click", () => {
  if (!editingId) return;
  removeTodo(editingId);
});

// init
buildTabs();
setView("list");
render();