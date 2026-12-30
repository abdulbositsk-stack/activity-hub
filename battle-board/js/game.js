// Battle Board: team board game for the projector.
import { t, NAMES } from "./i18n.js";
import * as S from "./store.js";
import { shuffle } from "./bank.js";
import { sfx, playFanfare, stopFanfare, startMusic, stopMusic, toggleMusic, isMusicOn, duck, TRACKS, previewTrack, stopPreview } from "./audio.js";
import { $, $$, esc, modal, confirmBox, exampleHtml, toast, logoHtml } from "./ui.js";
import { orderWords, scramble } from "./live-common.js";
import { autoMedia, mediaHtml } from "./media.js";
import * as BZ from "./buzzer.js";
import { settings, updateSettings } from "./main.js";
import { spin, wheelTool } from "./wheel.js";
import * as R from "./rewards.js";
import { ceremony } from "./ceremony.js";

const AVATARS = ["🦁", "🐯", "🦅", "🐺", "🐉", "🦊", "🐼", "🚀", "⚡", "🔥", "⭐", "🌟"];
const TEAM_NAMES = ["Lions", "Tigers", "Eagles", "Wolves", "Dragons", "Foxes"];
const MYSTERY_POINTS = [200, 300, 400, 500, 600, 800, 1000];
const WHEEL_POINTS = [100, 200, 300, 400, 500, 600, 800, 1000];
const BONUS_POINTS = [100, 200, 300];
const SPECIAL_TYPES = ["double", "mystery", "wheel", "bonus", "steal"];
const SPECIAL_ICON = { double: "×2", mystery: "?", wheel: "🎡", bonus: "🎁", steal: "🦹" };
const specialLabel = (sp) => t({ double: "doublePoints", mystery: "mystery", wheel: "spWheel", bonus: "spBonus", steal: "spSteal" }[sp]);

let g = null;              // current game
let undoStack = [];
let timer = { left: 30, total: 30, running: false, id: null };
const root = () => $("#game");

/* ================= setup ================= */
export function openSetup(quiz) {
  if (!S.countQuestions(quiz)) return toast(t("needQuestion"));
  let music = settings.music in TRACKS || settings.music === "off" ? settings.music : "arenaRush";
  const prizes = R.loadPrizes(settings.prizes);
  let rows = Math.max(3, Math.min(5, Math.max(...quiz.categories.map((c) => c.questions.length))));
  modal((box, close) => {
    const teamRows = (n) => Array.from({ length: n }, (_, i) => `<div class="team-input"><select data-av="${i}">${AVATARS.map((a, j) => `<option ${j === i ? "selected" : ""}>${a}</option>`).join("")}</select><input data-tn="${i}" value="${esc(TEAM_NAMES[i])}" maxlength="24"></div>`).join("");
    box.innerHTML = `<h2>🏆 ${esc(NAMES.board)} · ${esc(quiz.title)}</h2>
      <div class="grid g3">
        <div class="field"><label>${esc(t("teamCount"))}</label><select id="stCount">${[2, 3, 4, 5, 6].map((n) => `<option ${n === settings.teamCount ? "selected" : ""}>${n}</option>`).join("")}</select><small class="hint">${esc(t("hTeams"))}</small></div>
        <div class="field"><label>${esc(t("timer"))}</label><input id="stTimer" type="number" min="5" max="300" value="${quiz.timer || settings.timer}"><small class="hint">${esc(t("hTimer"))}</small></div>
        <div class="field"><label>${esc(t("specials"))}</label><select id="stSpecial">${[0, 1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}" ${n === settings.specials ? "selected" : ""}>${n || esc(t("specialsOff"))}</option>`).join("")}</select><small class="hint">${esc(t("hSpecial"))}</small></div>
        <div class="field"><label>${esc(t("scoring"))}</label><select id="stMinus"><option value="1">${esc(t("minusOn"))}</option><option value="0" ${settings.minus ? "" : "selected"}>${esc(t("minusOff"))}</option></select><small class="hint">${esc(t("hScoring"))}</small></div>
        <div class="field"><label>${esc(t("steal"))}</label><select id="stSteal"><option value="1">${esc(t("on"))}</option><option value="0" ${settings.steal ? "" : "selected"}>${esc(t("stealOff"))}</option></select><small class="hint">${esc(t("hSteal"))}</small></div>
        <div class="field"><label>📱 ${esc(t("bzMode"))}</label><select id="stBuzz"><option value="0">${esc(t("bzTeacher"))}</option><option value="1" ${settings.buzzers ? "selected" : ""}>${esc(t("bzPhones"))}</option></select><small class="hint">${esc(t("hBuzz"))}</small></div>
        <div class="field"><label>${esc(t("introLabel"))}</label><select id="stIntro"><option value="1">${esc(t("on"))}</option><option value="0" ${settings.intro ? "" : "selected"}>${esc(t("off"))}</option></select><small class="hint">${esc(t("hIntro"))}</small></div>
      </div>
      <h3 style="margin:20px 0 6px">▦ ${esc(t("boardSize"))}</h3>
      <p class="tiny muted" style="margin:0 0 10px">${esc(t("boardSizeHint"))}</p>
      <div class="cat-picks" id="stCats">${quiz.categories.map((c, i) => `<label class="chk ${c.questions.length ? "" : "off"}"><input type="checkbox" data-cat="${i}" ${i < 5 && c.questions.length ? "checked" : ""} ${c.questions.length ? "" : "disabled"}> ${esc(c.name)} <span class="tiny muted">(${c.questions.length})</span></label>`).join("")}</div>
      <div class="row" style="margin-top:10px;align-items:center"><b class="tiny">${esc(t("rowsLabel"))}</b><div class="seg" id="stRows">${[3, 4, 5].map((n) => `<button type="button" data-v="${n}" class="${n === rows ? "on" : ""}">${n}</button>`).join("")}</div><span class="tiny muted" id="stSizeInfo"></span></div>
      <h3 style="margin:20px 0 6px">🏆 ${esc(t("prizes"))}</h3>
      <p class="tiny muted" style="margin:0 0 10px">${esc(t("prizesHint"))}</p>
      ${R.prizeSetupHtml(prizes)}
      <h3 style="margin:20px 0 10px">${esc(t("teams"))}</h3><div class="team-inputs" id="stTeams">${teamRows(settings.teamCount)}</div>
      <h3 style="margin:20px 0 10px">🎵 ${esc(t("music"))}</h3>
      <div class="tracks" id="stTracks">${[...Object.entries(TRACKS), ["off", { name: t("noMusic"), desc: "" }]].map(([k, v]) => `<div class="track ${k === music ? "sel" : ""}" data-k="${k}"><b>${esc(v.name)}</b><span class="tiny muted">${esc(v.desc)}</span>${k !== "off" ? `<button class="btn sm ghost" data-prev="${k}" style="align-self:flex-start">▶ ${esc(t("previewMusic"))}</button>` : ""}</div>`).join("")}</div>
      <div class="row" style="margin-top:22px;justify-content:flex-end"><button class="btn ghost" data-cancel>${esc(t("cancel"))}</button><button class="btn gold lg" data-start>▶ ${esc(t("startGame"))}</button></div>`;
    R.bindPrizeSetup(box, prizes);
    $("#stCount", box).onchange = (e) => { $("#stTeams", box).innerHTML = teamRows(+e.target.value); };
    const picked = () => $$("[data-cat]:checked", box).map((x) => +x.dataset.cat);
    const sizeInfo = () => {
      const p = picked();
      $$("[data-cat]", box).forEach((x) => { if (!x.checked && quiz.categories[+x.dataset.cat].questions.length) x.disabled = p.length >= 6; });
      const total = p.reduce((n, i) => n + Math.min(rows, quiz.categories[i].questions.length), 0);
      $("#stSizeInfo", box).textContent = `${p.length} × ${rows} → ${total} ${t("questions")}`;
      box.querySelector("[data-start]").disabled = p.length < 1;
    };
    $("#stCats", box).onchange = sizeInfo;
    $("#stRows", box).onclick = (e) => { const b = e.target.closest("[data-v]"); if (!b) return; rows = +b.dataset.v; $$("#stRows button", box).forEach((x) => x.classList.toggle("on", x === b)); sizeInfo(); };
    sizeInfo();
    $("#stTracks", box).onclick = (e) => {
      const p = e.target.closest("[data-prev]");
      if (p) { e.stopPropagation(); if (p.dataset.playing) { stopPreview(); delete p.dataset.playing; p.textContent = "▶ " + t("previewMusic"); return; } $$("[data-prev]", box).forEach((b) => { delete b.dataset.playing; b.textContent = "▶ " + t("previewMusic"); }); previewTrack(p.dataset.prev); p.dataset.playing = 1; p.textContent = "■ " + t("stop"); return; }
      const tr = e.target.closest(".track"); if (!tr) return;
      music = tr.dataset.k; $$(".track", box).forEach((x) => x.classList.toggle("sel", x === tr));
    };
    box.querySelector("[data-cancel]").onclick = () => { stopPreview(); close(); };
    box.querySelector("[data-start]").onclick = () => {
      stopPreview();
      const n = +$("#stCount", box).value;
      const opts = { timer: Math.max(5, Math.min(300, +$("#stTimer", box).value || 30)), specials: +$("#stSpecial", box).value, minus: $("#stMinus", box).value === "1", steal: $("#stSteal", box).value === "1", intro: $("#stIntro", box).value === "1", music, buzzers: $("#stBuzz", box).value === "1", prizes };
      updateSettings({ teamCount: n, specials: opts.specials, minus: opts.minus, steal: opts.steal, intro: opts.intro, music, buzzers: opts.buzzers, prizes });
      const teams = Array.from({ length: n }, (_, i) => ({ name: $(`[data-tn="${i}"]`, box).value.trim() || `${t("team")} ${i + 1}`, avatar: $(`[data-av="${i}"]`, box).value, score: 0, correct: 0, wrong: 0, streak: 0, cards: { smart: 0, dollar: 0 } }));
      close();
      startGame(fitBoard(S.clone(quiz), picked(), rows), teams, opts);
    };
  }, { wide: true });
}

// Keep the chosen categories and `rows` questions from each, spread from easy to hard.
function fitBoard(quiz, catIdx, rows) {
  quiz.categories = catIdx.map((i) => quiz.categories[i]).filter(Boolean).map((c) => {
    const n = c.questions.length, take = Math.min(rows, n);
    const idx = take === n ? c.questions.map((_, i) => i) : Array.from({ length: take }, (_, i) => Math.round((i * (n - 1)) / Math.max(1, take - 1)));
    return { ...c, questions: [...new Set(idx)].map((i, r) => ({ ...c.questions[i], points: (r + 1) * 100 })) };
  });
  return quiz;
}

function startGame(quiz, teams, opts) {
  const cells = [];
  quiz.categories.forEach((c, ci) => c.questions.forEach((_, qi) => cells.push(`${ci}_${qi}`)));
  const specials = {};
  const types = shuffle([...SPECIAL_TYPES]);
  shuffle(cells).slice(0, opts.specials).forEach((k, i) => (specials[k] = types[i % types.length]));
  g = { id: S.uid("game"), quiz, teams, ...opts, used: {}, specials, turn: 0, active: null, log: [], startedAt: new Date().toISOString() };
  undoStack = [];
  if (settings.battleMedia !== false) autoMedia(quiz.categories.flatMap((c) => c.questions), quiz.topic || quiz.title, () => persist());
  if (opts.buzzers) setupBuzzers();
  enterGame();
  const go = () => R.showcase(g.prizes, () => { if (!g) return; renderBoard(); startMusic(g.music); });
  if (opts.intro) intro(go); else go();
}

// Phones connect to the game; redraw when a team joins or buzzes.
async function setupBuzzers() {
  const ok = await BZ.startBuzzers(g.teams, () => { if (!g) return; if (g.active) renderStage(); else if (!document.querySelector(".overlay")) renderBoard(); });
  if (!ok) { toast(t("liveNoBackend")); g.buzzers = false; return; }
  BZ.onBuzz((ti) => { if (!g?.active || g.active.resolved) return; stopTimer(); g.active.buzzed = ti; fx("🔔", g.teams[ti].avatar + " " + g.teams[ti].name, "gold", 1100); renderStage(); });
  if (!g.active) renderBoard();
}

export function resumeGame(saved) {
  g = saved; g.active = null; undoStack = [];
  if (g.buzzers) setupBuzzers();
  enterGame(); renderBoard(); startMusic(g.music);
}

function enterGame() {
  document.body.classList.add("in-game");
  $("#app").classList.add("hidden"); root().classList.remove("hidden");
}
function leaveGame() {
  stopTimer(); stopMusic(); stopFanfare(); duck(false); BZ.stopBuzzers();
  document.body.classList.remove("in-game");
  root().classList.add("hidden"); root().innerHTML = ""; $("#app").classList.remove("hidden");
  if (document.fullscreenElement) document.exitFullscreen?.();
  g = null;
}
const persist = () => { if (g) S.saveSession({ ...g, active: null }); };
function snapshot() { undoStack.push(JSON.stringify({ teams: g.teams, used: g.used, turn: g.turn, log: g.log })); if (undoStack.length > 40) undoStack.shift(); }
function undo() {
  const s = undoStack.pop(); if (!s) return;
  Object.assign(g, JSON.parse(s)); persist();
  fx("↶", t("undo"), "gold");
  if (g.active) renderStage(); else renderBoard();
}

/* ================= intro ================= */
function intro(done) {
  const ov = document.createElement("div"); ov.className = "overlay intro"; document.body.appendChild(ov);
  const seq = ["3", "2", "1"]; let i = 0;
  const step = () => {
    if (i < seq.length) { ov.innerHTML = `<div class="n">${seq[i]}</div>`; sfx("count"); i++; setTimeout(step, 800); }
    else { ov.innerHTML = `<div class="center"><div class="go" style="color:var(--gold)">${esc(NAMES.board)}</div><div style="font-size:26px;font-weight:800;margin-top:14px">${g.teams.map((x) => esc(x.avatar + " " + x.name)).join("  ·  ")}</div></div>`; sfx("go"); setTimeout(() => { ov.remove(); done(); }, 1500); }
  };
  ov.onclick = () => { i = 99; ov.remove(); done(); };
  step();
}

/* ================= board ================= */
function topBar() {
  return `<div class="game-top"><span class="brand-mark ${settings.logo ? "" : "std"}">${logoHtml(settings.logo)}</span><span class="title">${esc(g.quiz.title)}</span><span class="spacer"></span>
    <button class="btn sm ghost" data-g="music" title="${esc(t("music"))}">${isMusicOn() ? "🔊" : "🔇"}</button>
    <button class="btn sm ghost" data-g="card" title="${esc(t("giveCard"))}">🎴 ${esc(t("cards"))}</button>
    <button class="btn sm ghost" data-g="wheel" title="${esc(t("wheelTitle"))}">🎡 ${esc(t("wheel"))}</button>
    <button class="btn sm ghost" data-g="undo" ${undoStack.length ? "" : "disabled"}>↶ ${esc(t("undo"))}</button>
    <button class="btn sm ghost" data-g="fs">⛶ ${esc(t("fullscreen"))}</button>
    <button class="btn sm bad" data-g="end">${esc(t("endGame"))}</button></div>`;
}
function leaderIdx() { const max = Math.max(...g.teams.map((x) => x.score)); return max > 0 ? g.teams.map((x, i) => (x.score === max ? i : -1)).filter((i) => i >= 0) : []; }
function teamCard(tm, i, onStage) {
  const lead = leaderIdx().includes(i), pts = onStage ? currentPoints() : 100;
  const showPts = onStage && g.specials[g.active.key] === "mystery" && !g.active.revealed ? "?" : pts;
  const buzzed = onStage && g.active?.buzzed === i;
  const phone = g.buzzers ? `<span class="bz-dot ${BZ.teamConnected(i) ? "on" : ""}" title="${esc(t(BZ.teamConnected(i) ? "bzConnected" : "bzNotConnected"))}">📱</span>` : "";
  return `<div class="team ${lead ? "lead" : ""} ${!onStage && g.turn === i ? "turn" : ""} ${buzzed ? "buzzed" : ""}" data-ti="${i}">${phone}<div class="av">${esc(tm.avatar)}</div><div class="nm">${esc(tm.name)}</div><div class="sc">${tm.score}</div>${tm.cards && (tm.cards.smart || tm.cards.dollar) ? `<div class="rc-chips">${R.cardsBadge(tm.cards)}</div>` : ""}
    <div class="adj">${onStage
      ? `<button class="btn sm ok" data-ok="${i}">✓ +${showPts}</button>${g.minus ? `<button class="btn sm bad" data-bad="${i}">✗${showPts === "?" ? "" : " −" + pts}</button>` : `<button class="btn sm bad" data-bad="${i}">✗</button>`}`
      : `<button class="btn sm ghost" data-adj="${i}" data-d="100">+100</button><button class="btn sm ghost" data-adj="${i}" data-d="-100">−100</button>`}</div></div>`;
}

function renderBoard() {
  if (!g) return;
  g.active = null; duck(false); stopTimer();
  const cats = g.quiz.categories, rows = Math.max(...cats.map((c) => c.questions.length));
  let cells = cats.map((c) => `<div class="cell head">${esc(c.name)}</div>`).join("");
  for (let r = 0; r < rows; r++) cats.forEach((c, ci) => {
    const q = c.questions[r];
    cells += q ? `<button class="cell q ${g.used[`${ci}_${r}`] ? "used" : ""}" data-ci="${ci}" data-qi="${r}">${q.points}</button>` : `<div class="cell blank"></div>`;
  });
  const left = cats.reduce((n, c, ci) => n + c.questions.filter((_, qi) => !g.used[`${ci}_${qi}`]).length, 0);
  root().innerHTML = `<div class="game">${topBar()}
    <div class="board" style="grid-template-columns:repeat(${cats.length},minmax(0,1fr));grid-template-rows:auto repeat(${rows},1fr)">${cells}</div>
    ${g.buzzers ? BZ.joinBoxHtml(esc, t) : ""}
    <div class="row" style="justify-content:center"><span class="tag">${esc(g.teams[g.turn].avatar + " " + g.teams[g.turn].name)} · ${esc(t("turnOf"))}</span><span class="tag">${left} ${esc(t("questions"))}</span></div>
    <div class="scores">${g.teams.map((x, i) => teamCard(x, i, false)).join("")}</div></div>`;
  if (left === 0) setTimeout(() => finish(), 600);
}

/* ================= question stage ================= */
function currentPoints() {
  const a = g.active; if (!a) return 0;
  const sp = g.specials[a.key];
  if (sp === "mystery") return a.mysteryPoints;
  if (sp === "wheel") return a.wheelPoints || 0;
  return a.q.points * (sp === "double" ? 2 : 1);
}

function openQuestion(ci, qi) {
  const key = `${ci}_${qi}`; if (g.used[key]) return;
  snapshot();
  g.used[key] = true; persist();
  const q = g.quiz.categories[ci].questions[qi];
  g.active = { ci, qi, key, q, revealed: false, wrongTeams: [], resolved: false, mysteryPoints: MYSTERY_POINTS[Math.floor(Math.random() * MYSTERY_POINTS.length)] };
  g.log.push({ cat: g.quiz.categories[ci].name, q: q.prompt + (q.text ? " " + q.text : ""), correct: [], wrong: [] });
  const sp = g.specials[key];
  duck(true);
  if (sp === "bonus") { g.log.pop(); g.active = null; return bonusCard(); }
  if (sp) { sfx("special"); fx(SPECIAL_ICON[sp], specialLabel(sp), "gold", 1300); }
  else sfx("open");
  const show = () => { if (!g?.active) return; renderStage(); resetTimer(q.timer || g.timer); if (g.buzzers) BZ.armBuzzers(key, []); };
  if (sp === "wheel") {
    const a = g.active, pick = Math.floor(Math.random() * WHEEL_POINTS.length);
    setTimeout(() => spin({ title: "🎡 " + t("spWheel"), labels: WHEEL_POINTS.map(String), pick, auto: true,
      done: (i, act, ctl) => { a.wheelPoints = WHEEL_POINTS[i]; persist(); setTimeout(() => { ctl.close(); show(); }, 1300); } }), 1100);
    return;
  }
  show();
}

// 🎁 Free points for the team whose turn it is, no question.
function bonusCard() {
  const i = g.turn, tm = g.teams[i], pts = BONUS_POINTS[Math.floor(Math.random() * BONUS_POINTS.length)];
  sfx("special");
  setTimeout(() => {
    tm.score += pts; sfx("bonus"); fx("🎁 +" + pts, `${t("bonusFor")} ${tm.avatar} ${tm.name}`, "ok", 1800); if (settings.confetti) confetti(60);
    g.turn = (i + 1) % g.teams.length; persist(); renderBoard();
  }, 700);
}

function renderStage() {
  const a = g.active, q = a.q, sp = g.specials[a.key];
  const choice = q.type === "mc" || q.type === "tf";
  const chips = q.type === "order" ? `<div class="chips">${scramble(orderWords(q.answer), q.answer.length * 31 + 7).map((w) => `<span class="chip">${esc(w)}</span>`).join("")}</div>` : "";
  const opts = !choice ? chips : `<div class="opts">${q.options.map((o, i) => `<div class="opt ${a.revealed ? (o === q.answer ? "right" : "dim") : ""}"><span class="k">${"ABCDEF"[i]}</span><span>${esc(o)}</span></div>`).join("")}</div>`;
  const ans = !a.revealed ? "" : !choice
    ? `<div class="answer"><div class="ans">✓ ${esc(q.answer)}</div>${q.explanation ? `<div class="why">💡 ${esc(q.explanation)}</div>` : ""}</div>`
    : q.explanation ? `<div class="answer"><div class="why">💡 ${esc(q.explanation)}</div></div>` : "";
  root().innerHTML = `<div class="game">${topBar()}
    <div class="stage ${settings.battleMedia !== false && q.media?.url ? "has-media" : ""}">
      <div class="stage-top"><span class="tag">${esc(g.quiz.categories[a.ci].name)}</span>
        ${sp ? `<span class="special-badge" ${sp === "steal" ? `title="${esc(t("spStealDesc"))}"` : ""}>${SPECIAL_ICON[sp]} ${esc(specialLabel(sp))}</span>` : ""}
        <span class="tag gold">${sp === "mystery" && !a.revealed ? "? " : currentPoints() + " "}${esc(t("pts"))}</span></div>
      <div class="ring" id="ring"><svg width="108" height="108"><circle cx="54" cy="54" r="48" stroke="#26315e" stroke-width="9" fill="none"/><circle id="ringArc" cx="54" cy="54" r="48" stroke="var(--gold)" stroke-width="9" fill="none" stroke-linecap="round" stroke-dasharray="301.6" stroke-dashoffset="0"/></svg><div class="num" id="ringNum"></div></div>
      ${q.prompt ? `<h2 class="prompt">${esc(q.prompt)}</h2>` : ""}
      ${settings.battleMedia !== false ? mediaHtml(q.media) : ""}
      ${q.text ? `<div class="example">${exampleHtml(q.text)}</div>` : ""}
      ${opts}${ans}
      ${a.buzzed != null && !a.resolved ? `<div class="banner buzz-banner">🔔 ${esc(g.teams[a.buzzed].avatar + " " + g.teams[a.buzzed].name)} · ${esc(t("bzFirst"))}</div>`
        : g.buzzers && !a.resolved && BZ.buzzerInfo()?.state.open ? `<div class="banner soft">📱 ${esc(t("bzWaiting"))}</div>` : ""}
      ${a.wrongTeams.length && !a.resolved && g.steal && a.wrongTeams.length < g.teams.length ? `<div class="banner">🔁 ${esc(t("stealNow"))}</div>` : ""}
      <div class="ctrl">
        <button class="btn primary" data-g="timer">${timer.running ? "⏸ " + esc(t("pause")) : "▶ " + esc(t("startTimer"))}</button>
        <button class="btn ghost" data-g="plus">+10s</button><button class="btn ghost" data-g="reset">↻ ${esc(t("resetT"))}</button>
        <button class="btn ok" data-g="reveal" ${a.revealed ? "disabled" : ""}>👁 ${esc(t("showAnswer"))}</button>
        <button class="btn ghost" data-g="board">${esc(t("backToBoard"))} →</button></div>
      <div class="award">${g.teams.map((x, i) => teamCard(x, i, true)).join("")}</div>
      <div class="keys">${esc(t("keyHelp"))}</div>
    </div></div>`;
  drawTimer();
  $$(".award [data-bad]").forEach((b) => { if (a.wrongTeams.includes(+b.dataset.bad) || a.resolved) b.disabled = true; });
  $$(".award [data-ok]").forEach((b) => { if (a.wrongTeams.includes(+b.dataset.ok) || a.resolved) b.disabled = true; });
}

function reveal() {
  if (!g.active || g.active.revealed) return;
  g.active.revealed = true; sfx("reveal"); stopTimer(); renderStage();
}

function award(i, ok) {
  const a = g.active; if (!a || a.resolved) return;
  snapshot();
  const prevLead = leaderIdx(), pts = currentPoints(), tm = g.teams[i], log = g.log[g.log.length - 1];
  if (ok) {
    tm.score += pts; tm.correct++; a.resolved = true; a.revealed = true; log.correct.push(tm.name);
    stopTimer(); sfx("correct"); fx("+" + pts, tm.avatar + " " + tm.name, "ok"); if (settings.confetti) confetti(70);
    if (g.specials[a.key] === "steal") {
      const others = g.teams.map((x, j) => ({ x, j })).filter((o) => o.j !== i).sort((p, q) => q.x.score - p.x.score);
      const victim = others[0];
      if (victim && victim.x.score > 0) { const take = Math.min(pts, victim.x.score); victim.x.score -= take; setTimeout(() => { sfx("steal"); fx("🦹 −" + take, `${tm.avatar} ${tm.name} ${t("stoleFrom")} ${victim.x.avatar} ${victim.x.name}`, "gold", 1800); }, 1100); }
    }
    tm.streak = (tm.streak || 0) + 1;
    if (g.prizes?.streak && tm.streak >= 3) { tm.streak = 0; R.addCard(tm, "smart"); setTimeout(() => { sfx("streak"); R.cardFx("smart", `${tm.avatar} ${tm.name}`, "🔥 " + t("streakWin")); }, g.specials[a.key] === "steal" ? 2600 : 1200); }
    g.turn = (i + 1) % g.teams.length;
  } else {
    tm.streak = 0;
    if (g.minus) tm.score -= pts;
    tm.wrong++; a.wrongTeams.push(i); log.wrong.push(tm.name);
    sfx("wrong");
    if (!g.steal || a.wrongTeams.length >= g.teams.length) { a.resolved = true; a.revealed = true; stopTimer(); g.turn = (g.turn + 1) % g.teams.length; }
    else setTimeout(() => sfx("steal"), 450);
  }
  if (g.buzzers) { a.buzzed = null; if (a.resolved) BZ.lockBuzzers(); else BZ.armBuzzers(a.key, a.wrongTeams); }
  persist(); renderStage();
  $(`.award .team[data-ti="${i}"]`)?.classList.add(ok ? "flash-ok" : "flash-bad");
  const nowLead = leaderIdx();
  if (ok && nowLead.length === 1 && !prevLead.includes(nowLead[0]) && prevLead.length) setTimeout(() => { sfx("leader"); }, 900);
}

function backToBoard() {
  if (g.active && !g.active.resolved) g.turn = (g.turn + 1) % g.teams.length;
  if (g.buzzers) BZ.clearBuzzers();
  persist(); renderBoard();
}

/* ================= timer ================= */
function resetTimer(sec) { stopTimer(); timer.left = timer.total = sec; drawTimer(); }
function stopTimer() { timer.running = false; clearInterval(timer.id); timer.id = null; }
function toggleTimer() {
  if (!g?.active) return;
  if (timer.running) { stopTimer(); renderStage(); return; }
  if (timer.left <= 0) timer.left = timer.total;
  timer.running = true;
  timer.id = setInterval(() => {
    timer.left--; drawTimer();
    if (timer.left > 0 && timer.left <= 5) sfx("tickHi"); else if (timer.left > 5) sfx("tick");
    if (timer.left <= 0) { stopTimer(); sfx("timeUp"); fx("⏰", t("timeUp"), "bad"); renderStage(); }
  }, 1000);
  renderStage();
}
function drawTimer() {
  const arc = $("#ringArc"), num = $("#ringNum"), ring = $("#ring"); if (!arc) return;
  arc.setAttribute("stroke-dashoffset", String(301.6 * (1 - timer.left / timer.total)));
  arc.setAttribute("stroke", timer.left <= 5 ? "#ff6b81" : timer.left <= 10 ? "#fbbf24" : "var(--gold)");
  num.textContent = timer.left; ring.classList.toggle("low", timer.running && timer.left <= 5);
}

/* ================= finish ================= */
async function endGame() { if (await confirmBox(t("confirmEnd"), { okText: t("endGame"), danger: true })) finish(); }
function finish() {
  if (!g || g.finished) return;
  stopTimer(); BZ.stopBuzzers();
  const top = Math.max(...g.teams.map((x) => x.score));
  const level = g.teams.map((x, i) => i).filter((i) => g.teams[i].score === top);
  // Teams level on top: play a sudden-death question first.
  if (level.length > 1 && g.tbWinner == null && !g.tbSkip) return tieBreak(level);
  g.finished = true; stopMusic();
  const ranked = g.teams.map((x, i) => ({ ...x, i })).sort((a, b) => b.score - a.score || (b.i === g.tbWinner) - (a.i === g.tbWinner));
  const tie = ranked.length > 1 && ranked[0].score === ranked[1].score && g.tbWinner == null;
  if (R.hasPrizes(g.prizes)) ranked.slice(0, 3).forEach((r, k) => { const x = g.prizes.places[k]; if (x.type) { R.addCard(g.teams[r.i], x.type, x.n); r.cards = g.teams[r.i].cards; } });
  S.addHistory({ id: g.id, date: new Date().toISOString(), title: g.quiz.title, mode: "board", teams: ranked.map(({ name, avatar, score, correct, wrong, cards }) => ({ name, avatar, score, correct, wrong, cards })),
    hardest: g.log.filter((l) => l.wrong.length && !l.correct.length).map((l) => l.q).slice(0, 5) });
  S.clearSession();
  const ov = document.createElement("div"); ov.className = "overlay winner";
  const cards = ranked.some((r) => r.cards && (r.cards.smart || r.cards.dollar)) ? `<div class="win-cards">${ranked.filter((r) => r.cards && (r.cards.smart || r.cards.dollar)).map((r) => `<span>${esc(r.avatar + " " + r.name)} ${R.cardsBadge(r.cards)}</span>`).join("")}</div>` : "";
  const footer = `${cards}<div class="rest">${ranked.slice(3).map((r, k) => `<div><span>${k + 4}. ${esc(r.avatar + " " + r.name)}</span><b>${r.score}</b></div>`).join("")}</div>
    <div class="row" style="justify-content:center;margin-top:10px"><button class="btn gold lg" data-w="again">↻ ${esc(t("playAgain"))}</button><button class="btn ghost lg" data-w="home">${esc(t("toHome"))}</button></div>`;
  const evenTop = (r) => tie && r.score === ranked[0].score;
  const places = ranked.slice(0, 3).map((r) => ({ name: r.name, avatar: r.avatar, score: r.score,
    sub: r.i === g.tbWinner ? "⚔️ " + t("tbWonBy") : evenTop(r) ? t("tie") : "" }));
  ov.innerHTML = `<div class="cer-box"></div>`;
  document.body.appendChild(ov);
  const cer = ceremony(ov.querySelector(".cer-box"), { places, prizes: g.prizes, footer, music: settings.musicVolume > 0, reduceMotion: settings.reduceMotion,
    onChampion: () => { if (settings.confetti) { confetti(160); setTimeout(() => confetti(120), 1400); } } });
  const quiz = g.quiz;
  ov.onclick = (e) => {
    const w = e.target.closest("[data-w]")?.dataset.w; if (!w) return;
    cer.stop(); stopFanfare(); ov.remove(); $("#confetti")?.remove(); leaveGame();
    if (w === "again") openSetup(quiz); else location.hash = "#/";
  };
}

/* ================= tie-break ================= */
// A question the board has not shown yet, else any question not used in this tie-break.
function tieQuestion() {
  const all = [];
  g.quiz.categories.forEach((c, ci) => c.questions.forEach((q, qi) => all.push({ q, cat: c.name, key: `${ci}_${qi}` })));
  g.tbSeen = g.tbSeen || [];
  const fresh = (x) => !g.tbSeen.includes(x.key), clear = (x) => x.q.type !== "open"; // one right answer is fairer
  let pool = all.filter((x) => !g.used[x.key] && fresh(x) && clear(x));
  if (!pool.length) pool = all.filter((x) => fresh(x) && clear(x));
  if (!pool.length) pool = all.filter(fresh);
  if (!pool.length) { g.tbSeen = []; pool = all; }
  const pick = pool[Math.floor(Math.random() * pool.length)];
  g.tbSeen.push(pick.key);
  return pick;
}
function tieBreak(level) {
  duck(true);
  const ov = document.createElement("div"); ov.className = "overlay winner tiebreak";
  document.body.appendChild(ov);
  let cur = null, shown = false;
  const draw = () => {
    const q = cur.q, choice = q.type === "mc" || q.type === "tf";
    const chips = q.type === "order" ? `<div class="chips">${scramble(orderWords(q.answer), q.answer.length * 31 + 7).map((w) => `<span class="chip">${esc(w)}</span>`).join("")}</div>` : "";
    const opts = !choice ? chips : `<div class="opts">${q.options.map((o, i) => `<div class="opt ${shown ? (o === q.answer ? "right" : "dim") : ""}"><span class="k">${"ABCDEF"[i]}</span><span>${esc(o)}</span></div>`).join("")}</div>`;
    ov.innerHTML = `<div class="win-card tb-card">
      <div class="tb-title">⚔️ ${esc(t("tbTitle"))}</div>
      <div class="tb-teams">${level.map((i) => `<span>${esc(g.teams[i].avatar + " " + g.teams[i].name)}</span>`).join(`<b>VS</b>`)}</div>
      <div class="muted">${esc(t("tbHint"))}</div>
      <div class="stage tb-stage"><span class="tag">${esc(cur.cat)}</span>
        ${q.prompt ? `<h2 class="prompt">${esc(q.prompt)}</h2>` : ""}
        ${q.text ? `<div class="example">${exampleHtml(q.text)}</div>` : ""}
        ${opts}
        ${shown && !choice ? `<div class="answer"><div class="ans">✓ ${esc(q.answer)}</div></div>` : ""}</div>
      <div class="row tb-win">${level.map((i) => `<button class="btn gold lg" data-tb="${i}">✓ ${esc(g.teams[i].avatar + " " + g.teams[i].name)}</button>`).join("")}</div>
      <div class="row tb-more">
        <button class="btn ghost" data-tbx="show">${esc(shown ? t("tbHide") : t("tbShow"))}</button>
        <button class="btn ghost" data-tbx="next">↻ ${esc(t("tbNext"))}</button>
        <button class="btn ghost" data-tbx="skip">${esc(t("tbSkip"))}</button></div></div>`;
  };
  const next = () => { cur = tieQuestion(); shown = false; draw(); sfx("open"); };
  sfx("drumroll"); setTimeout(() => sfx("special"), 300);
  cur = tieQuestion(); draw();
  ov.onclick = (e) => {
    const win = e.target.closest("[data-tb]"), x = e.target.closest("[data-tbx]")?.dataset.tbx;
    if (win) {
      const i = +win.dataset.tb; g.tbWinner = i; persist();
      sfx("correct"); fx("⚔️ " + g.teams[i].avatar + " " + g.teams[i].name, t("tbWonBy"), "ok", 1500);
      ov.remove(); setTimeout(() => finish(), 1500);
    } else if (x === "show") { shown = !shown; if (shown) sfx("reveal"); draw(); }
    else if (x === "next") next();
    else if (x === "skip") { g.tbSkip = true; ov.remove(); finish(); }
  };
}

/* ================= effects ================= */
function fx(big, small, cls, ms = 1000) {
  const ov = document.createElement("div"); ov.className = "overlay";
  ov.innerHTML = `<div class="fx ${cls}">${esc(big)}${small ? `<small>${esc(small)}</small>` : ""}</div>`;
  document.body.appendChild(ov); setTimeout(() => ov.remove(), ms);
}
export function confetti(n) {
  if (settings.reduceMotion) return;
  let c = $("#confetti");
  if (!c) { c = document.createElement("canvas"); c.id = "confetti"; document.body.appendChild(c); }
  const ctx = c.getContext("2d"); c.width = innerWidth; c.height = innerHeight;
  const colors = ["#ffc83d", "#14b8a6", "#22c55e", "#f25f5c", "#f97316", "#0d9488"];
  const parts = Array.from({ length: n }, () => ({ x: c.width / 2 + (Math.random() - 0.5) * 200, y: c.height * 0.35, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 14 - 4, r: Math.random() * 6 + 4, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4, col: colors[(Math.random() * colors.length) | 0] }));
  c._parts = (c._parts || []).concat(parts);
  if (c._running) return; c._running = true;
  const step = () => {
    ctx.clearRect(0, 0, c.width, c.height);
    c._parts = c._parts.filter((p) => p.y < c.height + 20);
    c._parts.forEach((p) => { p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.col; ctx.fillRect(-p.r / 2, -p.r, p.r, p.r * 2); ctx.restore(); });
    if (c._parts.length) requestAnimationFrame(step); else { c._running = false; c.remove(); }
  };
  step();
}

/* ================= events ================= */
document.addEventListener("click", (e) => {
  if (!g || root().classList.contains("hidden")) return;
  const cell = e.target.closest(".cell.q"); if (cell) return openQuestion(+cell.dataset.ci, +cell.dataset.qi);
  const ok = e.target.closest("[data-ok]"); if (ok) return award(+ok.dataset.ok, true);
  const bad = e.target.closest("[data-bad]"); if (bad) return award(+bad.dataset.bad, false);
  const adj = e.target.closest("[data-adj]"); if (adj) { snapshot(); g.teams[+adj.dataset.adj].score += +adj.dataset.d; persist(); return renderBoard(); }
  const a = e.target.closest("[data-g]")?.dataset.g; if (!a) return;
  if (a === "music") { toggleMusic(g.music); e.target.closest("button").textContent = isMusicOn() ? "🔊" : "🔇"; }
  if (a === "undo") undo();
  if (a === "card") R.giveCardModal({ holders: g.teams, label: (h) => h.avatar + " " + h.name, onGive: (i, type) => { snapshot(); R.addCard(g.teams[i], type); persist(); R.cardFx(type, g.teams[i].avatar + " " + g.teams[i].name); if (g.active) renderStage(); else renderBoard(); } });
  if (a === "wheel") wheelTool({ teams: g.teams, names: () => settings.wheelNames || [], saveNames: (n) => updateSettings({ wheelNames: n }),
    setTurn: (i) => { g.turn = i; persist(); if (!g.active) renderBoard(); } });
  if (a === "fs") { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); }
  if (a === "end") endGame();
  if (a === "timer") toggleTimer();
  if (a === "plus") { timer.left += 10; timer.total = Math.max(timer.total, timer.left); drawTimer(); }
  if (a === "reset") { resetTimer(g.active.q.timer || g.timer); renderStage(); }
  if (a === "reveal") reveal();
  if (a === "board") backToBoard();
});
document.addEventListener("keydown", (e) => {
  if (!g || g.finished || document.querySelector(".modal-back,.overlay") || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!g.active) {
    // On the board the arrows move between the squares that are left; Enter or Space opens one.
    const cells = $$(".board .cell.q:not(.used)"); if (!cells.length) return;
    const cur = document.activeElement?.closest?.(".board .cell.q:not(.used)");
    if (arrow) {
      e.preventDefault();
      if (!cur) return cells[0].focus();
      const [dx, dy] = arrow, ci = +cur.dataset.ci, qi = +cur.dataset.qi;
      const score = (c) => { const x = +c.dataset.ci - ci, y = +c.dataset.qi - qi;
        if (dx ? Math.sign(x) !== dx : Math.sign(y) !== dy) return Infinity;
        return dx ? Math.abs(x) * 10 + Math.abs(y) : Math.abs(y) * 10 + Math.abs(x); };
      const best = cells.reduce((b, c) => (score(c) < score(b) ? c : b), cells[0]);
      if (score(best) < Infinity) best.focus();
    } else if ((e.key === "Enter" || e.code === "Space") && cur) { e.preventDefault(); cur.click(); }
    return;
  }
  // On a question: → shows the answer, then goes back to the board; ← board; ↑ timer; ↓ +10 s.
  if (e.code === "Space" || e.key === "ArrowUp") { e.preventDefault(); toggleTimer(); }
  else if (e.key === "ArrowDown") { e.preventDefault(); timer.left += 10; timer.total = Math.max(timer.total, timer.left); drawTimer(); }
  else if (e.key === "ArrowRight") { e.preventDefault(); g.active.revealed ? backToBoard() : reveal(); }
  else if (e.key === "a" || e.key === "A") reveal();
  else if (e.key === "Escape" || e.key === "ArrowLeft") backToBoard();
});
window.addEventListener("beforeunload", () => persist());
