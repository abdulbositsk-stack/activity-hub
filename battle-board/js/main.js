import { t, setLang, getLang, NAMES } from "./i18n.js";
import * as S from "./store.js";
import { BANK, LEVELS, AGES, buildBankQuiz } from "./bank.js";
import { configure as configureAudio, TRACKS, sfx } from "./audio.js";
import { $, $$, esc, toast, modal, confirmBox, exampleHtml } from "./ui.js";
import { openSetup, resumeGame } from "./game.js";
import { viewAi } from "./ai.js";
import { openLive } from "./live.js";
import { startSync, onSync, syncState } from "./sync.js";
import { keywords, findMedia, mediaHtml } from "./media.js";
import { listShared, getShared, wantsShare, unshareQuiz } from "./shared.js";

export let settings = S.loadSettings();
export function updateSettings(patch) { Object.assign(settings, patch); S.saveSettings(settings); applySettings(); }

function applySettings() {
  setLang(settings.lang);
  configureAudio(settings);
  document.body.classList.toggle("reduce-motion", !!settings.reduceMotion);
  document.documentElement.classList.toggle("theme-bright", settings.theme === "bright");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", settings.theme === "bright" ? "#f3f5fc" : "#0a0f1f");
  const name = settings.platformName || NAMES.platform;
  $("#brandName").textContent = name; document.title = name;
  $("#brandOrg").textContent = settings.orgName || "";
  $("#brandMark").innerHTML = settings.logo ? `<img src="${esc(settings.logo)}" alt="">` : "SE";
  $$("#langSwitch button").forEach((b) => b.classList.toggle("on", b.dataset.lang === getLang()));
  drawSync();
}

/* ---------------- router ---------------- */
const app = $("#app");
let editorDirty = false;
const routes = { login: viewLogin, "": viewHome, library: viewLibrary, shared: viewShared, bank: viewBank, create: viewCreate, ai: () => viewAi(app, { editQuestion, openSetup, go }), edit: viewEditor, settings: viewSettings, reports: viewReports };

let authOk = null; // null = checking, true = signed-in teacher (or no login needed), false = guest
// Guests (not logged in) may play the ready Grammar Library quizzes; everything else needs a teacher login.
const GUEST_ROUTES = ["", "bank", "reports", "settings", "login"];
export const isGuest = () => authOk === false;
let loginReason = "";
async function route() {
  const [name, arg] = location.hash.replace(/^#\/?/, "").split("/");
  if (isGuest() && !GUEST_ROUTES.includes(name)) { loginReason = name; location.hash = "#/login"; return; }
  const fn = routes[name] || viewHome;
  renderNav(name);
  window.scrollTo(0, 0);
  fn(arg ? decodeURIComponent(arg) : undefined);
}
export const go = (path) => { location.hash = "#/" + path; };
window.addEventListener("hashchange", async (e) => {
  if (editorDirty && !location.hash.startsWith("#/edit")) {
    if (!(await confirmBox(t("unsaved"), { okText: t("done"), danger: true }))) { history.replaceState(null, "", e.oldURL.slice(e.oldURL.indexOf("#"))); return; }
    editorDirty = false;
  }
  route();
});

function renderNav(active) {
  let items = [["", "home"], ["library", "library"], ["shared", "sharedNav"], ["bank", "bank"], ["ai", "aiNav"], ["create", "create"], ["reports", "reports"], ["settings", "settings"]];
  if (isGuest()) items = items.filter(([p]) => GUEST_ROUTES.includes(p)).concat([["login", "guestLogin"]]);
  $("#nav").innerHTML = items.map(([p, k]) => `<a href="#/${p}" class="${(active || "") === p ? "active" : ""} ${p === "login" ? "nav-login" : ""}">${p === "login" ? "🔑 " : ""}${esc(t(k))}</a>`).join("");
}

$("#langSwitch").addEventListener("click", (e) => { const l = e.target.dataset.lang; if (l) { updateSettings({ lang: l }); route(); } });

/* ---------------- home ---------------- */
function viewHome() {
  const name = settings.platformName || NAMES.platform;
  const words = name.split(" "), last = words.pop();
  const saved = S.loadSession();
  app.innerHTML = `<div class="shell">
    <section class="hero">
      ${settings.orgName ? `<div class="org">${esc(settings.orgName)}</div>` : ""}
      <h1>${esc(words.join(" "))} <span>${esc(last)}</span></h1>
      <p class="tagline">${esc(t("tagline"))}</p>
      <p class="sub">${esc(t("heroSub"))}</p>
      ${saved ? `<div class="resume" style="max-width:640px;margin:20px auto 0;justify-content:center"><b>⚡ ${esc(t("resumeTitle"))}: ${esc(saved.quiz?.title || "")}</b>
        <button class="btn sm gold" id="resumeBtn">${esc(t("resume"))}</button><button class="btn sm ghost" id="discardBtn">${esc(t("discard"))}</button></div>` : ""}
      ${isGuest() ? `<div class="guest-note"><span>👋 ${esc(t("guestNote"))}</span><a class="btn sm primary" href="#/login">🔑 ${esc(t("guestLogin"))}</a></div>` : ""}
    </section>
    <h2 style="font-family:var(--display);margin:32px 0 0">${esc(t("chooseMode"))}</h2>
    <div class="modes">
      <div class="mode board"><div class="ico">🏆</div><h2>${esc(NAMES.board)}</h2><p>${esc(t("modeBoardDesc"))}</p>
        <div class="row">${isGuest() ? `<a class="btn gold" href="#/bank">${esc(t("openBank"))}</a>` : `<a class="btn gold" href="#/library">${esc(t("openLibrary"))}</a><a class="btn ghost" href="#/bank">${esc(t("openBank"))}</a>`}</div></div>
      <div class="mode live"><div class="ico">📱</div><h2>${esc(NAMES.live)}</h2><p>${esc(t("modeLiveDesc"))}</p>
        <div class="row"><button class="btn primary" id="liveBtn">▶ ${esc(t("livePick"))}</button><a class="btn ghost" href="#/ai">✨ ${esc(t("aiNav"))}</a></div></div>
    </div>
  </div>`;
  $("#resumeBtn")?.addEventListener("click", () => resumeGame(saved));
  $("#liveBtn").onclick = () => (isGuest() ? go("bank") : pickLiveQuiz());
  $("#discardBtn")?.addEventListener("click", () => { S.clearSession(); viewHome(); });
}

// Choose a quiz for Smart Quiz (only multiple choice / true-false questions are used).
function pickLiveQuiz() {
  const mine = S.listQuizzes().filter((q) => S.liveCount(q)).sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  modal((box, close) => {
    box.innerHTML = `<h2>📱 ${esc(NAMES.live)} · ${esc(t("pickQuiz"))}</h2><p class="muted" style="margin-top:-8px">${esc(t("liveOnlyChoice"))}</p>
      <div class="list">${mine.map((q) => `<button class="item" style="text-align:left" data-id="${esc(q.id)}"><div><h3>${esc(q.title)}</h3><div class="meta"><span>${S.liveCount(q)} ${esc(t("questions"))}</span>${q.level ? `<span class="tag">${esc(q.level)}</span>` : ""}</div></div><span class="btn sm primary">▶</span></button>`).join("") || `<div class="empty">${esc(t("liveNoQuizzes"))}</div>`}</div>
      <div class="row" style="margin-top:16px"><a class="btn ghost" href="#/ai">✨ ${esc(t("aiNav"))}</a><a class="btn ghost" href="#/bank">📘 ${esc(t("bank"))}</a></div>`;
    box.onclick = (e) => { const it = e.target.closest("[data-id]"); if (it) { close(); openLive(S.getQuiz(it.dataset.id)); } else if (e.target.closest("a")) close(); };
  });
}

/* ---------------- library ---------------- */
function quizMeta(q) {
  return [q.level && `<span class="tag">${esc(q.level)}</span>`, q.age && `<span class="tag">${esc(q.age)}</span>`,
    `<span>${S.countQuestions(q)} ${esc(t("questions"))}</span>`, `<span>${q.categories.length} ${esc(t("categories"))}</span>`].filter(Boolean).join("");
}
function viewLibrary() {
  app.innerHTML = `<div class="shell">
    <div class="page-head"><div><h1>${esc(t("library"))}</h1><p>${esc(t("libSub"))}</p></div>
      <div class="row"><a class="btn primary" href="#/create">+ ${esc(t("createQuiz"))}</a><button class="btn ghost" id="impBtn">${esc(t("importFile"))}</button></div></div>
    <div class="toolbar" style="grid-template-columns:1fr 200px"><input class="input" id="libSearch" placeholder="${esc(t("search"))}">
      <select class="input" id="libLevel"><option value="">${esc(t("allLevels"))}</option>${LEVELS.map((l) => `<option>${l}</option>`).join("")}</select></div>
    <div class="list" id="libList"></div></div>`;
  const draw = () => {
    const s = $("#libSearch").value.toLowerCase(), lv = $("#libLevel").value;
    const all = S.listQuizzes().filter((q) => (!lv || q.level === lv) && (!s || `${q.title} ${q.topic} ${q.level}`.toLowerCase().includes(s))).sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    $("#libList").innerHTML = all.length ? all.map((q) => `<div class="item" data-id="${esc(q.id)}"><div><h3>${esc(q.title)}</h3><div class="meta">${quizMeta(q)}<span>· ${esc(t("edited"))} ${new Date(q.updatedAt).toLocaleDateString()}</span></div></div>
      <div class="row"><button class="btn sm gold" data-act="play">🏆 ${esc(NAMES.board)}</button><button class="btn sm primary" data-act="live" ${S.liveCount(q) ? "" : "disabled"}>📱 ${esc(NAMES.live)}</button><button class="btn sm" data-act="edit">${esc(t("edit"))}</button>
      <button class="btn sm ghost ${wantsShare(q) ? "on-share" : ""}" data-act="share" title="${esc(wantsShare(q) ? t("unshareHint") : t("shareHint"))}">🌐 ${esc(wantsShare(q) ? t("sharedOn") : t("share"))}</button><button class="btn sm ghost" data-act="dup">${esc(t("duplicate"))}</button><button class="btn sm ghost" data-act="exp">${esc(t("export"))}</button><button class="btn sm ghost" data-act="del" title="${esc(t("delete"))}">🗑</button></div></div>`).join("")
      : `<div class="empty">${esc(t("noQuizzes"))}<div class="row" style="justify-content:center;margin-top:14px"><a class="btn primary" href="#/create">${esc(t("createQuiz"))}</a><a class="btn ghost" href="#/bank">${esc(t("openBank"))}</a></div></div>`;
  };
  $("#libSearch").oninput = draw; $("#libLevel").onchange = draw; draw();
  $("#impBtn").onclick = importFile;
  $("#libList").onclick = async (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const id = b.closest(".item").dataset.id, q = S.getQuiz(id); if (!q) return;
    const act = b.dataset.act;
    if (act === "play") openSetup(q);
    if (act === "live") openLive(q);
    if (act === "edit") go("edit/" + id);
    if (act === "share") {
      if (!["ok", "saving", "error"].includes(syncState().status)) return toast(t("sharedLogin"));
      const on = !wantsShare(q); q.shared = on; S.saveQuiz(q);
      if (!on) unshareQuiz(q.id).catch(() => {});
      toast(on ? t("sharedToast") : t("unsharedToast")); draw(); return;
    }
    if (act === "dup") { const c = S.clone(q); c.id = S.uid("quiz"); c.title += " (" + t("copy") + ")"; c.shared = false; if (c.source === "ai") c.source = "copy"; S.saveQuiz(c); draw(); }
    if (act === "exp") S.downloadJson(q, S.safeName(q.title) + ".json");
    if (act === "del" && (await confirmBox(t("confirmDelete"), { okText: t("delete"), danger: true }))) { S.deleteQuiz(id); draw(); }
  };
}

function importFile() {
  const inp = $("#fileInput");
  inp.onchange = () => {
    const f = inp.files[0]; inp.value = ""; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        let data = JSON.parse(r.result);
        const list = Array.isArray(data) ? data : data.quizzes || [data];
        list.forEach((x) => S.saveQuiz(S.normalizeQuiz(x)));
        toast(`${t("importOk")}: ${list.length}`); go("library"); route();
      } catch (err) { toast(t("importFail") + ": " + err.message); }
    };
    r.readAsText(f);
  };
  inp.click();
}

/* ---------------- Teachers' Library (shared) ---------------- */
async function viewShared() {
  app.innerHTML = `<div class="shell">
    <div class="page-head"><div><h1>🌐 ${esc(t("sharedNav"))}</h1><p>${esc(t("sharedSub"))}</p></div></div>
    <div class="toolbar"><input class="input" id="shSearch" placeholder="${esc(t("search"))}">
      <select class="input" id="shLevel"><option value="">${esc(t("allLevels"))}</option>${LEVELS.map((l) => `<option>${l}</option>`).join("")}</select>
      <select class="input" id="shWho"><option value="">${esc(t("shAll"))}</option><option value="mine">${esc(t("shMine"))}</option></select></div>
    <div class="list" id="shList"><div class="empty"><span class="spinner"></span></div></div></div>`;
  let data;
  try { data = await listShared(); } catch { data = null; }
  if (!data || !data.signedIn) { $("#shList").innerHTML = `<div class="empty">${esc(data ? t("sharedLogin") : t("sharedErr"))}${data ? `<div style="margin-top:12px"><a class="btn primary" href="#/login">${esc(t("syncLogin"))}</a></div>` : ""}</div>`; return; }
  const mineIds = new Set(S.listQuizzes().map((q) => q.id));
  const draw = () => {
    const s = $("#shSearch").value.toLowerCase(), lv = $("#shLevel").value, who = $("#shWho").value;
    const list = data.items.filter((x) => (!lv || x.level === lv) && (!who || x.owner === data.me) && (!s || `${x.title} ${x.topic} ${x.author}`.toLowerCase().includes(s)));
    $("#shList").innerHTML = list.length ? list.map((x) => `<div class="item" data-id="${esc(x.id)}"><div><h3>${esc(x.title)}</h3>
      <div class="meta">${x.level ? `<span class="tag">${esc(x.level)}</span>` : ""}${x.age ? `<span class="tag">${esc(t(x.age.toLowerCase()))}</span>` : ""}${x.source === "ai" ? `<span class="tag gold">✨ AI</span>` : ""}
      <span>${x.qcount} ${esc(t("questions"))}</span><span>· 👤 ${esc(x.author || "—")}</span><span>· ${new Date(x.updated_at).toLocaleDateString()}</span></div></div>
      <div class="row"><button class="btn sm gold" data-sh="play">🏆 ${esc(NAMES.board)}</button><button class="btn sm primary" data-sh="live">📱 ${esc(NAMES.live)}</button>
      <button class="btn sm" data-sh="copy">${mineIds.has(x.id) ? "✓ " + esc(t("shInMine")) : "⬇ " + esc(t("shCopy"))}</button>
      ${x.owner === data.me ? `<button class="btn sm ghost" data-sh="unshare" title="${esc(t("unshareHint"))}">✕ ${esc(t("unshare"))}</button>` : ""}</div></div>`).join("")
      : `<div class="empty">${esc(data.items.length ? "—" : t("sharedEmpty"))}${data.items.length ? "" : `<div style="margin-top:12px"><a class="btn primary" href="#/ai">✨ ${esc(t("aiNav"))}</a></div>`}</div>`;
  };
  ["shSearch", "shLevel", "shWho"].forEach((id) => ($("#" + id).oninput = draw)); draw();
  $("#shList").onclick = async (e) => {
    const b = e.target.closest("[data-sh]"); if (!b) return;
    const id = b.closest(".item").dataset.id, act = b.dataset.sh;
    b.disabled = true;
    if (act === "unshare") {
      if (!(await confirmBox(t("unshareConfirm"), { okText: t("unshare"), danger: true }))) { b.disabled = false; return; }
      try { await unshareQuiz(id); const q = S.getQuiz(id); if (q) { q.shared = false; S.saveQuiz(q); } data.items = data.items.filter((x) => x.id !== id); draw(); toast(t("unsharedToast")); } catch { toast(t("sharedErr")); b.disabled = false; }
      return;
    }
    const quiz = await getShared(id).catch(() => null); b.disabled = false;
    if (!quiz) return toast(t("sharedErr"));
    if (act === "play") openSetup(quiz);
    if (act === "live") openLive(quiz);
    if (act === "copy") {
      const own = data.items.find((x) => x.id === id)?.owner === data.me;
      const c = S.clone(quiz); delete c.author;
      if (!own) { c.id = S.uid("quiz"); c.source = "shared"; c.shared = false; c.sharedFrom = quiz.author || ""; }
      S.saveQuiz(c); mineIds.add(id); draw(); toast(t("saved"));
    }
  };
}

/* ---------------- grammar bank ---------------- */
function viewBank() {
  app.innerHTML = `<div class="shell">
    <div class="page-head"><div><h1>📘 ${esc(t("bank"))}</h1><p>${esc(t("bankSub"))}</p></div></div>
    <div class="toolbar"><input class="input" id="bSearch" placeholder="${esc(t("search"))}">
      <select class="input" id="bAge"><option value="">${esc(t("allAges"))}</option>${AGES.map((a) => `<option value="${a}">${esc(t(a.toLowerCase()))}</option>`).join("")}</select>
      <select class="input" id="bLevel"><option value="">${esc(t("allLevels"))}</option>${LEVELS.map((l) => `<option>${l}</option>`).join("")}</select></div>
    <div class="bank-grid" id="bList"></div></div>`;
  const draw = () => {
    const s = $("#bSearch").value.toLowerCase(), a = $("#bAge").value, l = $("#bLevel").value;
    const list = BANK.filter((b) => (!a || b.age === a) && (!l || b.level === l) && (!s || b.topic.toLowerCase().includes(s)));
    $("#bList").innerHTML = list.map((b) => `<button class="bank-card" data-id="${b.id}"><h3>${esc(b.topic)}</h3>
      <div class="meta"><span class="tag">${esc(t(b.age.toLowerCase()))}</span><span class="tag">${esc(b.level)}</span><span>25 ${esc(t("questions"))}</span></div></button>`).join("") || `<div class="empty">—</div>`;
  };
  ["bSearch", "bAge", "bLevel"].forEach((id) => ($("#" + id).oninput = draw)); draw();
  $("#bList").onclick = (e) => { const c = e.target.closest(".bank-card"); if (c) bankPreview(BANK.find((b) => b.id === c.dataset.id)); };
}

function bankPreview(entry) {
  const quiz = buildBankQuiz(entry);
  modal((box, close) => {
    box.innerHTML = `<h2>${esc(entry.topic)}</h2><div class="meta" style="margin:-8px 0 16px"><span class="tag">${esc(t(entry.age.toLowerCase()))}</span><span class="tag">${esc(entry.level)}</span></div>
      ${quiz.categories.map((c) => `<h3 style="margin:16px 0 6px">${esc(c.name)}</h3>${c.questions.map((q) => `<div class="qrow" style="cursor:default"><span class="pts">${q.points}</span><div class="qt"><div>${esc(q.prompt)} ${q.text ? `<i class="muted">${esc(q.text)}</i>` : ""}</div><div class="a">✓ ${esc(q.answer)}</div></div><span></span></div>`).join("")}`).join("")}
      <div class="row" style="justify-content:flex-end;margin-top:20px;position:sticky;bottom:-24px;background:var(--surface);padding:12px 0">
        ${isGuest() ? "" : `<button class="btn ghost" data-a="save">${esc(t("saveToMine"))}</button><button class="btn" data-a="edit">${esc(t("edit"))}</button>`}<button class="btn primary" data-a="live">📱 ${esc(NAMES.live)}</button><button class="btn gold" data-a="play">🏆 ${esc(NAMES.board)}</button></div>`;
    box.onclick = (e) => {
      const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
      close();
      if (a === "play") openSetup(quiz);
      if (a === "live") openLive(quiz);
      if (a === "save") { S.saveQuiz(quiz); toast(t("saved")); }
      if (a === "edit") { S.saveQuiz(quiz); go("edit/" + quiz.id); }
    };
  }, { wide: true });
}

/* ---------------- create ---------------- */
function viewCreate() {
  app.innerHTML = `<div class="shell"><div class="page-head"><div><h1>${esc(t("createQuiz"))}</h1><p>${esc(t("createSub"))}</p></div></div>
    <div class="choices">
      <button class="choice" data-c="ai"><div class="ico">✨</div><h3>${esc(t("createAi"))} <span class="tag gold">Gemini</span></h3><p>${esc(t("createAiDesc"))}</p></button>
      <button class="choice" data-c="bank"><div class="ico">📘</div><h3>${esc(t("createBank"))}</h3><p>${esc(t("createBankDesc"))}</p></button>
      <button class="choice" data-c="blank"><div class="ico">✍️</div><h3>${esc(t("createBlank"))}</h3><p>${esc(t("createBlankDesc"))}</p></button>
      <button class="choice" data-c="import"><div class="ico">📂</div><h3>${esc(t("createImport"))}</h3><p>${esc(t("createImportDesc"))}</p></button>
    </div></div>`;
  app.querySelector(".choices").onclick = (e) => {
    const c = e.target.closest("[data-c]")?.dataset.c;
    if (c === "blank") { const q = S.blankQuiz(t("untitled")); S.saveQuiz(q); go("edit/" + q.id); }
    if (c === "bank") go("bank");
    if (c === "import") importFile();
    if (c === "ai") go("ai");
  };
}

/* ---------------- editor ---------------- */
function viewEditor(id) {
  const stored = S.getQuiz(id);
  if (!stored) return go("library");
  const quiz = S.clone(stored);
  editorDirty = false;
  const dirty = () => { editorDirty = true; $("#saveBtn").classList.add("gold"); };
  const save = () => { S.saveQuiz(quiz); editorDirty = false; $("#saveBtn").classList.remove("gold"); toast(t("savedOk")); };

  app.innerHTML = `<div class="shell">
    <div class="row" style="margin-bottom:14px"><input class="ed-title" id="edTitle" value="${esc(quiz.title)}" style="flex:1;min-width:240px">
      <button class="btn" id="saveBtn">💾 ${esc(t("save"))}</button><button class="btn gold" id="playBtn">▶ ${esc(t("play"))}</button><button class="btn ghost" id="expBtn">${esc(t("export"))}</button></div>
    <div class="grid g4" style="margin-bottom:18px">
      <div class="field"><label>${esc(t("level"))}</label><select id="edLevel"><option value=""></option>${LEVELS.map((l) => `<option ${quiz.level === l ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="field"><label>${esc(t("ageGroup"))}</label><select id="edAge"><option value=""></option>${AGES.map((a) => `<option value="${a}" ${quiz.age === a ? "selected" : ""}>${esc(t(a.toLowerCase()))}</option>`).join("")}</select></div>
      <div class="field"><label>${esc(t("defaultTimer"))}</label><input id="edTimer" type="number" min="5" max="300" value="${quiz.timer}"></div>
      <div class="field"><label>&nbsp;</label><div class="row"><button class="btn ghost" id="addCat">+ ${esc(t("addCategory"))}</button></div></div>
    </div>
    <div id="cats"></div></div>`;

  $("#edTitle").oninput = (e) => { quiz.title = e.target.value; dirty(); };
  $("#edLevel").onchange = (e) => { quiz.level = e.target.value; dirty(); };
  $("#edAge").onchange = (e) => { quiz.age = e.target.value; dirty(); };
  $("#edTimer").onchange = (e) => { quiz.timer = Math.max(5, Math.min(300, +e.target.value || 30)); dirty(); };
  $("#saveBtn").onclick = save;
  $("#expBtn").onclick = () => S.downloadJson(quiz, S.safeName(quiz.title) + ".json");
  $("#playBtn").onclick = () => { if (!S.countQuestions(quiz)) return toast(t("needQuestion")); save(); openSetup(quiz); };
  $("#addCat").onclick = () => { quiz.categories.push({ name: t("newCategory"), questions: [] }); dirty(); draw(); };

  function draw() {
    $("#cats").innerHTML = quiz.categories.map((c, ci) => `<div class="cat" data-ci="${ci}">
      <div class="cat-head"><input value="${esc(c.name)}" data-catname>
        <button class="btn sm" data-a="addq">+ ${esc(t("addQuestion"))}</button>
        <button class="btn sm ghost icon" data-a="up" title="↑">↑</button><button class="btn sm ghost icon" data-a="down" title="↓">↓</button>
        <button class="btn sm ghost icon" data-a="delcat" title="${esc(t("deleteCategory"))}">🗑</button></div>
      ${c.questions.map((q, qi) => {
        const bad = ((q.type === "mc" || q.type === "tf") && !q.options.includes(q.answer)) || !q.prompt || !q.answer;
        return `<div class="qrow" data-qi="${qi}"><span class="pts">${q.points}</span><div class="qt"><div>${bad ? '<span class="warn">⚠ </span>' : ""}${esc(q.prompt || t("emptyQ"))} ${q.text ? `<i class="muted">${esc(q.text)}</i>` : ""}</div>
        <div class="a">${{ open: "✎", tf: "◐", mc: "☰", type: "⌨", order: "⇄" }[q.type] || "✎"} ${esc(q.answer)}</div></div><span class="muted">›</span></div>`;
      }).join("")}</div>`).join("");
  }
  draw();
  $("#cats").addEventListener("input", (e) => { if (e.target.matches("[data-catname]")) { quiz.categories[+e.target.closest(".cat").dataset.ci].name = e.target.value; dirty(); } });
  $("#cats").addEventListener("click", async (e) => {
    const catEl = e.target.closest(".cat"); if (!catEl) return;
    const ci = +catEl.dataset.ci, cat = quiz.categories[ci];
    const a = e.target.closest("[data-a]")?.dataset.a;
    if (a === "addq") { const nq = S.blankQuestion((cat.questions.length + 1) * 100); editQuestion(nq, (res) => { if (res) { cat.questions.push(res); dirty(); draw(); } }); return; }
    if (a === "up" || a === "down") { const ni = ci + (a === "up" ? -1 : 1); if (ni >= 0 && ni < quiz.categories.length) { [quiz.categories[ci], quiz.categories[ni]] = [quiz.categories[ni], quiz.categories[ci]]; dirty(); draw(); } return; }
    if (a === "delcat") {
      if (quiz.categories.length <= 1) return toast(t("minOneCat"));
      if (await confirmBox(t("confirmDeleteCat"), { okText: t("delete"), danger: true })) { quiz.categories.splice(ci, 1); dirty(); draw(); }
      return;
    }
    const row = e.target.closest(".qrow");
    if (row) { const qi = +row.dataset.qi; editQuestion(cat.questions[qi], (res) => { if (res === "delete") cat.questions.splice(qi, 1); else if (res) cat.questions[qi] = res; else return; dirty(); draw(); }); }
  });
}

// Question editor modal. cb(result | "delete" | null)
function editQuestion(src, cb) {
  const q = S.clone(src);
  if (q.type === "mc" && q.options.length < 2) q.options = ["", "", ""];
  modal((box, close) => {
    const draw = () => {
      const opts = q.type === "tf" ? ["True", "False"] : q.options;
      box.innerHTML = `<h2>${esc(src.prompt ? t("editQuestion") : t("newQuestion"))}</h2>
      <div class="grid g3">
        <div class="field"><label>${esc(t("qType"))}</label><select data-f="type">${`<option value="mc">${esc(t("typeMc"))}</option><option value="tf">${esc(t("typeTf"))}</option><option value="type">${esc(t("typeType"))}</option><option value="order">${esc(t("typeOrder"))}</option><option value="open">${esc(t("typeOpen"))}</option>`.replace(`value="${q.type}"`, `value="${q.type}" selected`)}</select></div>
        <div class="field"><label>${esc(t("points"))}</label><input type="number" step="50" min="0" data-f="points" value="${q.points}"></div>
        <div class="field"><label>${esc(t("timerOverride"))}</label><input type="number" min="5" max="300" data-f="timer" value="${q.timer || ""}" placeholder="${esc(t("useDefault"))}"></div>
      </div>
      <div class="field" style="margin-top:14px"><label>${esc(t("instruction"))}</label><input data-f="prompt" value="${esc(q.prompt)}" placeholder="${esc(t("instructionPh"))}"></div>
      <div class="field" style="margin-top:14px"><label>${esc(t("example"))}</label><input data-f="text" value="${esc(q.text)}" placeholder="${esc(t("examplePh"))}"></div>
      <div class="field" style="margin-top:14px"><label>🖼 ${esc(t("mediaLabel"))}</label><div id="mBlock" class="m-block">${mediaBlock()}</div>
        <div id="mSearch" class="m-search hidden"><div class="row"><input class="input" id="mQ" placeholder="${esc(t("mediaSearchPh"))}"><button class="btn sm" id="mGo">🔍</button></div><div class="m-grid" id="mGrid"></div></div></div>
      ${q.type === "open" || q.type === "type" || q.type === "order" ? `<div class="field" style="margin-top:14px"><label>${esc(q.type === "order" ? t("orderAnswer") : t("answer"))}</label><input data-f="answer" value="${esc(q.answer)}" placeholder="${esc(q.type === "order" ? t("orderPh") : "")}"></div>
        ${q.type === "type" ? `<div class="field" style="margin-top:14px"><label>${esc(t("acceptLabel"))}</label><textarea data-f="accept" style="min-height:60px" placeholder="${esc(t("acceptPh"))}">${esc((q.accept || []).join("\n"))}</textarea></div>` : ""}
        ${q.type === "order" ? `<p class="tiny muted" style="margin:6px 0 0">${esc(t("orderHint"))}</p>` : ""}`
        : `<div class="field" style="margin-top:14px"><label>${esc(t("options"))} <span class="muted tiny">· ${esc(t("correctHint"))}</span></label>
          ${opts.map((o, i) => `<div class="opt-row"><input type="radio" name="right" value="${i}" ${o && o === q.answer ? "checked" : ""}>
            <input class="input" data-opt="${i}" value="${esc(o)}" ${q.type === "tf" ? "readonly" : ""}>
            ${q.type === "mc" && opts.length > 2 ? `<button class="btn sm ghost icon" data-delopt="${i}">✕</button>` : "<span></span>"}</div>`).join("")}
          ${q.type === "mc" && opts.length < 6 ? `<div><button class="btn sm ghost" data-addopt>+ ${esc(t("addOption"))}</button></div>` : ""}</div>`}
      <div class="field" style="margin-top:14px"><label>${esc(t("explanation"))}</label><textarea data-f="explanation" style="min-height:70px" placeholder="${esc(t("explanationPh"))}">${esc(q.explanation)}</textarea></div>
      <div class="row" style="margin-top:20px">${src.prompt ? `<button class="btn ghost" data-del>🗑 ${esc(t("del"))}</button>` : ""}<span class="spacer"></span>
        <button class="btn ghost" data-cancel>${esc(t("cancel"))}</button><button class="btn primary" data-ok>${esc(t("done"))}</button></div>`;
      box.querySelector('[data-f="type"]').value = q.type;
    };
    const read = () => {
      $$("[data-f]", box).forEach((el) => { const f = el.dataset.f; if (f === "accept") q.accept = el.value.split("\n").map((x) => x.trim()).filter(Boolean); else if (f !== "type") q[f] = el.value; });
      q.points = Math.max(0, +q.points || 0); q.timer = +q.timer ? Math.max(5, Math.min(300, +q.timer)) : null;
      if (q.type === "mc" || q.type === "tf") {
        if (q.type === "mc") q.options = $$("[data-opt]", box).map((el) => el.value);
        const r = box.querySelector('input[name="right"]:checked');
        q.answer = r ? (q.type === "tf" ? ["True", "False"][+r.value] : q.options[+r.value]) : "";
      }
    };
    function mediaBlock() {
      if (q.media) return `${mediaHtml(q.media, "thumb")}<div class="row"><button class="btn sm ghost" data-m="find">🔍 ${esc(t("mediaFind"))}</button><button class="btn sm ghost" data-m="remove">✕ ${esc(t("mediaRemove"))}</button></div>`;
      return `<span class="muted tiny">${esc(q.noMedia ? t("mediaNone") : t("mediaAuto"))}</span><div class="row"><button class="btn sm ghost" data-m="find">🔍 ${esc(t("mediaFind"))}</button>${q.noMedia ? `<button class="btn sm ghost" data-m="auto">↺ ${esc(t("mediaAuto").split(" (")[0])}</button>` : `<button class="btn sm ghost" data-m="none">⊘ ${esc(t("mediaNone"))}</button>`}</div>`;
    }
    async function mediaSearch(text) {
      const grid = $("#mGrid", box); grid.innerHTML = `<span class="spinner"></span>`;
      const items = await findMedia(text, { limit: 12 });
      if (!items.length) { const { session } = await import("./cloud.js"); grid.innerHTML = `<span class="muted tiny">${esc((await session().catch(() => null)) ? t("mediaNoResults") : t("mediaNeedLogin"))}</span>`; return; }
      grid._items = items;
      grid.innerHTML = items.map((m, i) => `<button class="m-pick" data-pick="${i}" title="${esc(m.credit)}"><img src="${esc(m.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span>${m.kind === "gif" ? "GIF" : ""}</span></button>`).join("");
    }
    box.addEventListener("click", (e) => {
      const m = e.target.closest("[data-m]")?.dataset.m;
      if (m === "find") { read(); $("#mSearch", box).classList.remove("hidden"); const v = keywords(q); $("#mQ", box).value = v; mediaSearch(v); }
      if (m === "remove" || m === "none") { delete q.media; q.noMedia = true; $("#mBlock", box).innerHTML = mediaBlock(); }
      if (m === "auto") { delete q.noMedia; $("#mBlock", box).innerHTML = mediaBlock(); }
      if (e.target.closest("#mGo")) mediaSearch($("#mQ", box).value);
      const pk = e.target.closest("[data-pick]");
      if (pk) { const it = $("#mGrid", box)._items[+pk.dataset.pick]; q.media = { url: it.url, kind: it.kind, credit: it.credit }; delete q.noMedia; $("#mBlock", box).innerHTML = mediaBlock(); $("#mSearch", box).classList.add("hidden"); }
    });
    box.addEventListener("keydown", (e) => { if (e.target.id === "mQ" && e.key === "Enter") { e.preventDefault(); mediaSearch(e.target.value); } });
    draw();
    box.addEventListener("change", (e) => {
      if (e.target.dataset.f === "type") {
        read(); q.type = e.target.value;
        if (q.type === "tf") { q.options = ["True", "False"]; if (!["True", "False"].includes(q.answer)) q.answer = ""; }
        if (["open", "type", "order"].includes(q.type)) { if (["True", "False"].includes(q.answer) && q.options.length === 2) q.answer = ""; q.options = []; }
        if (q.type === "mc" && q.options.length < 2) q.options = q.answer ? [q.answer, "", ""] : ["", "", ""];
        draw();
      }
    });
    box.addEventListener("click", (e) => {
      if (e.target.closest("[data-addopt]")) { read(); q.options.push(""); draw(); }
      const d = e.target.closest("[data-delopt]"); if (d) { read(); q.options.splice(+d.dataset.delopt, 1); draw(); }
      if (e.target.closest("[data-cancel]")) { close(); cb(null); }
      if (e.target.closest("[data-del]")) { close(); cb("delete"); }
      if (e.target.closest("[data-ok]")) {
        read();
        if (q.type === "mc") q.options = q.options.map((o) => o.trim()).filter(Boolean);
        if ((q.type === "mc" || q.type === "tf") && (q.options.length < 2 || !q.options.includes(q.answer))) return toast(t("needOptions"));
        if (q.type === "order" && q.answer.trim().split(/\s+/).length < 3) return toast(t("orderNeed"));
        if (["open", "type", "order"].includes(q.type) && !q.answer.trim()) return toast(t("needAnswer"));
        q.prompt = q.prompt.trim(); q.text = q.text.trim(); q.answer = q.answer.trim(); q.explanation = q.explanation.trim();
        close(); cb(q);
      }
    });
  });
}

/* ---------------- settings ---------------- */
function viewSettings() {
  const s = settings;
  app.innerHTML = `<div class="shell"><div class="page-head"><div><h1>${esc(t("settings"))}</h1></div></div>
    <div class="grid g2">
      <div class="card"><h3 style="margin-top:0">${esc(t("sound"))}</h3>
        <label class="switch"><span><b>${esc(t("soundFx"))}</b></span><input type="checkbox" data-s="fx" ${s.fx ? "checked" : ""}></label>
        <div class="field" style="margin-top:14px"><label>${esc(t("fxVol"))}</label><input type="range" min="0" max="100" data-s="fxVolume" value="${Math.round(s.fxVolume * 100)}"></div>
        <div class="field" style="margin-top:14px"><label>${esc(t("musicVol"))}</label><input type="range" min="0" max="100" data-s="musicVolume" value="${Math.round(s.musicVolume * 100)}"></div>
        <div class="row" style="margin-top:14px">${["correct", "wrong", "open", "timeUp", "special", "winner"].map((k) => `<button class="btn sm ghost" data-test="${k}">🔊 ${k}</button>`).join("")}</div>
      </div>
      <div class="card"><h3 style="margin-top:0">${esc(t("branding"))}</h3>
        <div class="field"><label>${esc(t("platformName"))}</label><input data-s="platformName" value="${esc(s.platformName)}" placeholder="${esc(NAMES.platform)}"></div>
        <div class="field" style="margin-top:12px"><label>${esc(t("orgName"))}</label><input data-s="orgName" value="${esc(s.orgName)}" placeholder="Smart English"></div>
        <div class="field" style="margin-top:12px"><label>${esc(t("logo"))}</label><input type="file" accept="image/*" id="logoFile">${s.logo ? `<button class="btn sm ghost" id="rmLogo" style="align-self:flex-start">${esc(t("removeLogo"))}</button>` : ""}</div>
      </div>
      <div class="card"><h3 style="margin-top:0">🎨 ${esc(t("look"))}</h3>
        <div class="theme-pick">${[["dark", "🌙", t("themeDark")], ["bright", "☀️", t("themeBright")]].map(([k, i, l]) => `<button class="theme-opt ${k} ${(s.theme || "dark") === k ? "on" : ""}" data-theme="${k}"><span class="sw"></span><b>${i} ${esc(l)}</b></button>`).join("")}</div>
        <p class="tiny muted" style="margin-bottom:0">${esc(t("themeHint"))}</p>
      </div>
      <div class="card"><h3 style="margin-top:0">👤 ${esc(t("account"))}</h3><div id="acctBox" class="muted">…</div></div>
      <div class="card"><h3 style="margin-top:0">${esc(t("general"))}</h3>
        <label class="switch"><span><b>${esc(t("motion"))}</b><small>${esc(t("motionDesc"))}</small></span><input type="checkbox" data-s="reduceMotion" ${s.reduceMotion ? "checked" : ""}></label>
        <label class="switch" style="margin-top:10px"><span><b>${esc(t("confetti"))}</b></span><input type="checkbox" data-s="confetti" ${s.confetti ? "checked" : ""}></label>
        <label class="switch" style="margin-top:10px"><span><b>🖼 ${esc(t("battleMedia"))}</b></span><input type="checkbox" data-s="battleMedia" ${s.battleMedia !== false ? "checked" : ""}></label>
      </div>
      <div class="card"><h3 style="margin-top:0">${esc(t("data"))}</h3>
        <div class="row"><button class="btn" id="expAll">${esc(t("exportAll"))}</button><button class="btn ghost" id="impAll">${esc(t("importAll"))}</button></div>
      </div>
    </div></div>`;
  const sh = app.firstElementChild; sh.addEventListener("change", onSet); sh.addEventListener("input", onSet);
  function onSet(e) {
    const k = e.target.dataset.s; if (!k) return;
    let v = e.target.type === "checkbox" ? e.target.checked : e.target.type === "range" ? +e.target.value / 100 : e.target.value;
    updateSettings({ [k]: v });
  }
  $$("[data-test]").forEach((b) => (b.onclick = () => sfx(b.dataset.test)));
  $$("[data-theme]").forEach((b) => (b.onclick = () => { updateSettings({ theme: b.dataset.theme }); viewSettings(); }));
  (async () => {
    const box = $("#acctBox"); let email = "";
    try { email = (await (await import("./cloud.js")).session())?.user?.email || ""; } catch {}
    if (!box) return;
    box.innerHTML = email ? `<div>${esc(t("loggedInAs"))} <b style="color:var(--text)">${esc(email)}</b></div><div class="tiny" style="margin:6px 0 12px">☁ ${esc(t("syncOk"))}</div><button class="btn sm ghost" id="logoutBtn">${esc(t("logout"))}</button>` : `<div>${esc(t("syncOut"))}</div><a class="btn sm primary" href="#/login" style="margin-top:12px">🔑 ${esc(t("guestLogin"))}</a>`;
    $("#logoutBtn")?.addEventListener("click", async () => { if (!(await confirmBox(t("logoutConfirm"), { okText: t("logout") }))) return; await (await import("./cloud.js")).signOut(); location.hash = "#/login"; location.reload(); });
  })();
  $("#expAll").onclick = () => S.downloadJson({ quizzes: S.listQuizzes() }, "smart-english-quizzes.json");
  $("#impAll").onclick = importFile;
  $("#rmLogo")?.addEventListener("click", () => { updateSettings({ logo: "" }); viewSettings(); });
  $("#logoFile").onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    const img = new Image(), r = new FileReader();
    r.onload = () => { img.onload = () => { const c = document.createElement("canvas"), m = 160, k = Math.min(1, m / Math.max(img.width, img.height)); c.width = img.width * k; c.height = img.height * k; c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); updateSettings({ logo: c.toDataURL("image/png") }); viewSettings(); }; img.src = r.result; };
    r.readAsDataURL(f);
  };
}

/* ---------------- reports ---------------- */
function viewReports() {
  const h = S.loadHistory();
  app.innerHTML = `<div class="shell"><div class="page-head"><div><h1>📊 ${esc(t("reports"))}</h1><p>${esc(t("reportsSub"))}</p></div></div>
    <div class="list">${h.length ? h.map((g) => `<div class="item"><div><h3>${esc(g.title)}</h3><div class="meta"><span>${new Date(g.date).toLocaleString()}</span><span class="tag">${esc(NAMES.board)}</span></div>
      <div class="meta" style="margin-top:8px">${g.teams.map((tm, i) => `<span class="tag ${i === 0 ? "gold" : ""}">${esc(tm.avatar)} ${esc(tm.name)}: <b>${tm.score}</b> · ✓${tm.correct} ✗${tm.wrong}</span>`).join("")}</div>
      ${g.hardest?.length ? `<div class="tiny muted" style="margin-top:8px">⚠ ${g.hardest.map((x) => esc(x)).join(" · ")}</div>` : ""}</div><span></span></div>`).join("") : `<div class="empty">${esc(t("noReports"))}</div>`}</div></div>`;
}

/* ---------------- account sync ---------------- */
function drawSync({ status } = syncState()) {
  const b = $("#syncBadge"); if (!b) return;
  const map = { ok: ["☁", "syncOk", "ok"], saving: ["⟳", "syncSaving", "busy"], error: ["⚠", "syncError", "warn"], signedOut: ["💾", "syncOut", "warn"], notTeacher: ["💾", "syncNotTeacher", "warn"] };
  const m = map[status]; b.hidden = !m; if (!m) return;
  b.className = "sync-badge " + m[2]; b.title = t(m[1]);
  b.innerHTML = `<span>${m[0]}</span><small>${esc(status === "signedOut" ? t("syncLogin") : status === "ok" ? t("syncOk") : status === "saving" ? t("syncSaving") : "")}</small>`;
  b.href = status === "signedOut" ? "../" : "#/settings";
}
let firstMerge = true;
onSync((st) => {
  drawSync(st);
  // First download from the account finished: refresh pages that list quizzes.
  if (st.status === "ok" && firstMerge) { firstMerge = false; if (/^(#\/?)?(library|reports)?$/.test(location.hash)) route(); }
});

/* ---------------- login (once per device; same account as Activity Hub) ---------------- */
async function checkAuth() {
  let cloud;
  try { cloud = await import("./cloud.js"); } catch { authOk = true; return; }
  let c = null; try { c = cloud.requiresLogin && (await cloud.client()); } catch { c = null; }
  if (!c) { authOk = true; return; } // offline or preview: work on this computer only
  let s = null; try { s = await cloud.session(); } catch {}
  authOk = !!s && (await cloud.isTeacher().catch(() => false)); // false = guest mode
  authState = s ? (authOk ? "ok" : "notTeacher") : "signedOut";
  authEmail = s?.user?.email || "";
}
let authState = "", authEmail = "";
function viewLogin() {
  if (authOk) return go("");
  const reason = loginReason; loginReason = "";
  app.innerHTML = `<div class="shell"><div class="login-card">
    <div class="brand-mark big">${settings.logo ? `<img src="${esc(settings.logo)}" alt="">` : "SE"}</div>
    <h1>${esc(settings.platformName || NAMES.platform)}</h1>
    ${authState === "notTeacher" ? `<p class="warn-box">⚠ ${esc(t("loginNotTeacher").replace("{email}", authEmail))}</p><button class="btn ghost" id="lgOut">${esc(t("loginOther"))}</button>`
    : `${reason ? `<p class="warn-box">🔒 ${esc(t("loginNeeded"))}</p>` : ""}<p class="muted">${esc(t("loginSub"))}</p>
    <form id="lgForm" class="grid" style="gap:12px">
      <div class="field"><label>Email</label><input type="email" name="email" required autocomplete="email"></div>
      <div class="field"><label>${esc(t("password"))}</label><input type="password" name="password" required minlength="6" autocomplete="current-password"></div>
      <button class="btn gold lg" type="submit">${esc(t("loginBtn"))}</button>
      <div class="err" id="lgErr"></div>
    </form>
    <p class="tiny muted">${esc(t("loginFirst"))} <a href="../">Activity Hub</a></p>`}
    <div class="guest-or"></div>
    <a class="btn ghost" href="#/bank" style="width:100%;justify-content:center">▶ ${esc(t("guestPlay"))}</a>
  </div></div>`;
  $("#lgOut")?.addEventListener("click", async () => { await (await import("./cloud.js")).signOut(); authState = "signedOut"; viewLogin(); });
  const f = $("#lgForm"); if (!f) return;
  f.onsubmit = async (e) => {
    e.preventDefault(); const btn = f.querySelector("button"); btn.disabled = true; $("#lgErr").textContent = "";
    try {
      await (await import("./cloud.js")).signIn(f.email.value.trim().toLowerCase(), f.password.value);
      await checkAuth();
      if (authOk) { startSync(); go(""); renderNav(""); } else viewLogin();
    } catch (err) { $("#lgErr").textContent = /invalid/i.test(err.message) ? t("loginWrong") : t("loginFail"); }
    btn.disabled = false;
  };
}

/* ---------------- start ---------------- */
applySettings();
checkAuth().then(() => { route(); if (authOk) startSync(); });
export { route };
