// AI quiz generator (Google Gemini through the generate-quiz Edge Function).
import { NAMES, t } from "./i18n.js";
import * as S from "./store.js";
import { BANK, shuffle } from "./bank.js";
import { $, $$, esc, toast, exampleHtml } from "./ui.js";
import { sfx } from "./audio.js";

const CATS = ["Choose the Answer", "True or False", "Fill the Gap", "Word Order", "Fix the Mistake", "Use It"];
const EXTRA_TOPICS = ["Present Simple", "Past Continuous", "Future Perfect", "Phrasal verbs", "Prepositions of time", "Quantifiers", "Wish / If only", "Modal verbs of obligation", "Question forms", "Word order"];

// Remembered between visits to the page (this tab only).
const state = { form: { level: "A2", age: "Teens", topic: "", count: 10, types: ["mc", "tf", "type", "order"], explainLang: "en", notes: "", timer: 30 }, questions: [], title: "", busy: false };

export function viewAi(app, { editQuestion, openSetup, go }) {
  const f = state.form;
  const topics = [...new Set([...BANK.map((b) => b.topic), ...EXTRA_TOPICS])].sort();
  app.innerHTML = `<div class="shell">
    <div class="page-head"><div><h1>✨ ${esc(t("aiTitle"))}</h1><p>${esc(t("aiSub"))}</p></div></div>
    <div class="card" id="aiForm">
      <div class="grid g2">
        <div class="field"><label>${esc(t("level"))}</label><div class="seg" data-k="level">${["A1", "A2", "B1", "B2", "C1"].map((l) => `<button data-v="${l}" class="${f.level === l ? "on" : ""}">${l}</button>`).join("")}</div></div>
        <div class="field"><label>${esc(t("ageGroup"))}</label><div class="seg" data-k="age">${["Kids", "Teens", "Adults"].map((a) => `<button data-v="${a}" class="${f.age === a ? "on" : ""}">${esc(t(a.toLowerCase()))}</button>`).join("")}</div></div>
      </div>
      <div class="field" style="margin-top:16px"><label>${esc(t("topic"))}</label><input id="aiTopic" list="aiTopics" value="${esc(f.topic)}" placeholder="${esc(t("aiTopicPh"))}"><datalist id="aiTopics">${topics.map((x) => `<option value="${esc(x)}">`).join("")}</datalist></div>
      <div class="grid g3" style="margin-top:16px">
        <div class="field"><label>${esc(t("aiCount"))}</label><div class="seg" data-k="count">${[5, 10, 15, 20, 25].map((n) => `<button data-v="${n}" class="${f.count === n ? "on" : ""}">${n}</button>`).join("")}</div></div>
        <div class="field"><label>${esc(t("timer"))}</label><div class="seg" data-k="timer">${[15, 20, 30, 45, 60].map((n) => `<button data-v="${n}" class="${f.timer === n ? "on" : ""}">${n}s</button>`).join("")}</div></div>
        <div class="field"><label>${esc(t("aiExplainLang"))}</label><div class="seg" data-k="explainLang"><button data-v="en" class="${f.explainLang === "en" ? "on" : ""}">English</button><button data-v="uz" class="${f.explainLang === "uz" ? "on" : ""}">O‘zbekcha</button></div></div>
      </div>
      <div class="field" style="margin-top:16px"><label>${esc(t("aiTypes"))}</label><div class="row">
        ${[["mc", t("typeMc")], ["tf", t("typeTf")], ["type", t("typeType")], ["order", t("typeOrder")], ["open", t("typeOpen")]].map(([k, l]) => `<label class="chk"><input type="checkbox" data-type="${k}" ${f.types.includes(k) ? "checked" : ""}> ${esc(l)}</label>`).join("")}</div>
        <span class="tiny muted">${esc(t("aiLiveHint"))}</span></div>
      <div class="field" style="margin-top:16px"><label>${esc(t("aiNotes"))}</label><textarea id="aiNotes" style="min-height:64px" placeholder="${esc(t("aiNotesPh"))}">${esc(f.notes)}</textarea></div>
      <div class="row" style="margin-top:18px"><button class="btn gold lg" id="aiGo">✨ ${esc(t("aiGenerate"))}</button><span id="aiStatus" class="muted"></span></div>
    </div>
    <div id="aiResult"></div></div>`;

  $$(".seg", app).forEach((seg) => seg.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const k = seg.dataset.k; f[k] = ["count", "timer"].includes(k) ? +b.dataset.v : b.dataset.v;
    $$("button", seg).forEach((x) => x.classList.toggle("on", x === b));
  }));
  $("#aiTopic").oninput = (e) => (f.topic = e.target.value);
  $("#aiNotes").oninput = (e) => (f.notes = e.target.value);
  $$("[data-type]", app).forEach((c) => (c.onchange = () => { f.types = $$("[data-type]:checked", app).map((x) => x.dataset.type); }));
  $("#aiGo").onclick = async () => {
    if (!f.topic.trim()) { $("#aiTopic").focus(); return toast(t("aiNeedTopic")); }
    if (!f.types.length) return toast(t("aiNeedType"));
    const res = await run({ count: f.count });
    if (res) { state.questions = res.questions; state.title = res.title || f.topic; drawResult(); sfx("reveal"); $("#aiResult").scrollIntoView({ behavior: "smooth" }); }
  };

  async function run(extra) {
    if (state.busy) return null;
    state.busy = true; setBusy(true);
    let err = null, res = null;
    try {
      const { generateQuestions } = await import("./cloud.js");
      res = await generateQuestions({ level: f.level, age: f.age, topic: f.topic.trim(), types: f.types, explainLang: f.explainLang, notes: f.notes, ...extra });
    } catch (e) { err = e; }
    state.busy = false; setBusy(false);
    if (err) showError(err.message);
    return res;
  }
  function setBusy(on) {
    $$("#aiGo, [data-r]", app).forEach((b) => (b.disabled = on));
    $("#aiStatus").innerHTML = on ? `<span class="spinner"></span> ${esc(t("aiWorking"))}` : "";
  }
  function showError(code) {
    const msg = { not_signed_in: t("aiErrLogin"), not_teacher: t("aiErrTeacher"), no_key: t("aiErrKey"), rate_limit: t("aiErrRate"), no_backend: t("aiErrBackend") }[code] || t("aiErrGeneric");
    $("#aiStatus").innerHTML = `<span style="color:#fda4af">⚠ ${esc(msg)}</span>${code === "not_signed_in" ? ` <a href="../">${esc(t("aiLogin"))}</a>` : ""}`;
  }

  function qCard(q, i) {
    const opts = q.type === "open" || q.type === "type" || q.type === "order" ? `<div class="tiny" style="margin-top:6px">${q.type === "type" ? "⌨" : q.type === "order" ? "⇄" : "✓"} <b>${esc(q.answer)}</b>${q.accept?.length ? ` <span class="muted">(${q.accept.map(esc).join(", ")})</span>` : ""}</div>`
      : `<div class="mini-opts">${q.options.map((o) => `<span class="${o === q.answer ? "right" : ""}">${o === q.answer ? "✓ " : ""}${esc(o)}</span>`).join("")}</div>`;
    return `<div class="gen-q" data-i="${i}"><div class="meta"><span class="tag">${esc(q.category)}</span><span class="tag">${"★".repeat(q.difficulty)}</span><span class="spacer"></span>
      <button class="btn sm ghost" data-r="regen" title="${esc(t("aiRegen"))}">🔄</button><button class="btn sm ghost" data-r="edit">${esc(t("edit"))}</button><button class="btn sm ghost icon" data-r="del" title="${esc(t("delete"))}">🗑</button></div>
      <div style="font-weight:700;margin-top:8px">${i + 1}. ${esc(q.prompt)}</div>${q.text ? `<div class="mini-ex">${exampleHtml(q.text)}</div>` : ""}${opts}
      ${q.explanation ? `<div class="tiny muted" style="margin-top:6px">💡 ${esc(q.explanation)}</div>` : ""}</div>`;
  }

  function drawResult() {
    const qs = state.questions, host = $("#aiResult");
    if (!qs.length) { host.innerHTML = ""; return; }
    host.innerHTML = `<div class="page-head" style="margin-top:28px"><div><h1 style="font-size:26px">${qs.length} ${esc(t("questions"))}</h1><p>${esc(t("aiReview"))}</p></div>
      <div class="row"><button class="btn ghost" data-r="more">+ 5 ${esc(t("aiMore"))}</button></div></div>
      <div class="gen-list">${qs.map(qCard).join("")}</div>
      <div class="card row" style="margin-top:18px;position:sticky;bottom:12px">
        <input class="input" id="aiTitle" value="${esc(state.title)}" style="flex:1;min-width:220px" placeholder="${esc(t("untitled"))}">
        <button class="btn" data-r="save">💾 ${esc(t("aiSaveEdit"))}</button><button class="btn primary" data-r="live">📱 ${esc(NAMES.live)}</button><button class="btn gold" data-r="play">🏆 ${esc(NAMES.board)}</button></div>
      <p class="tiny muted" style="text-align:center">🌐 ${esc(t("aiAutoShare"))}</p>`;
    $("#aiTitle").oninput = (e) => (state.title = e.target.value);
  }

  $("#aiResult").addEventListener("click", async (e) => {
    const r = e.target.closest("[data-r]")?.dataset.r; if (!r) return;
    const card = e.target.closest(".gen-q"), i = card ? +card.dataset.i : -1;
    if (r === "del") { state.questions.splice(i, 1); drawResult(); }
    if (r === "edit") editQuestion({ ...state.questions[i], points: 100 }, (res) => { if (!res) return; if (res === "delete") state.questions.splice(i, 1); else state.questions[i] = { ...state.questions[i], ...res }; drawResult(); });
    if (r === "regen") {
      const old = state.questions[i];
      const res = await run({ count: 1, types: [old.type], avoid: state.questions.map((q) => q.prompt + " " + q.text) });
      if (res?.questions?.[0]) { state.questions[i] = { ...res.questions[0], category: old.type === "open" ? res.questions[0].category : old.category }; drawResult(); }
    }
    if (r === "more") {
      const res = await run({ count: 5, avoid: state.questions.map((q) => q.prompt + " " + q.text) });
      if (res) { state.questions.push(...res.questions); drawResult(); }
    }
    if (r === "save" || r === "play" || r === "live") {
      const quiz = buildQuiz();
      S.saveQuiz(quiz); toast(t("savedOk"));
      if (r === "save") go("edit/" + quiz.id); else if (r === "live") (await import("./live.js")).openLive(quiz); else openSetup(quiz);
    }
  });
  drawResult();
}

// Group questions into board categories, easiest first, 100/200/300… points.
function buildQuiz() {
  const f = state.form, now = new Date().toISOString();
  const groups = CATS.map((name) => ({ name, questions: state.questions.filter((q) => q.category === name).sort((a, b) => a.difficulty - b.difficulty) })).filter((g) => g.questions.length);
  return {
    id: S.uid("quiz"), title: state.title.trim() || f.topic, level: f.level, age: f.age, topic: f.topic, timer: f.timer, source: "ai", createdAt: now, updatedAt: now,
    categories: groups.map((g) => ({ name: g.name, questions: g.questions.map((q, i) => ({ id: S.uid("q"), type: q.type, prompt: q.prompt, text: q.text, options: q.type === "mc" ? shuffle(q.options) : q.options, answer: q.answer, accept: q.accept || [], explanation: q.explanation, points: (i + 1) * 100, timer: null })) })),
  };
}
