// Smart Race host (projector) screen. Students join on phones with a PIN (Supabase Realtime).
import { t, NAMES } from "./i18n.js";
import * as S from "./store.js";
import * as R from "./rewards.js";
import { sfx, playFanfare, stopFanfare, startMusic, stopMusic, duck, toggleMusic, isMusicOn, TRACKS } from "./audio.js";
import { $, $$, esc, toast, confirmBox, exampleHtml, modal, logoHtml } from "./ui.js";
import { TILES, TEAMS, AVATARS, channelName, scoreFor, checkTyped, orderWords, scramble, normText, badName, joinLink, joinShown } from "./live-common.js";
import { settings, updateSettings } from "./main.js";
import { downloadReport } from "./report.js";
import { shuffle } from "./bank.js";
import { confetti } from "./game.js";
import { ceremony } from "./ceremony.js";
import { autoMedia, mediaHtml } from "./media.js";

let L = null;
const root = () => $("#game");
const READY_MS = 3000;

/* ================= setup ================= */
export function openLive(quiz) {
  const all = S.liveQuestions(quiz, { gapAsType: true, fixAsOrder: true });
  if (!all.length) return toast(t("liveNoQs"));
  const o = { mode: settings.liveMode || "solo", teams: settings.liveTeams || 2, timer: quiz.timer || settings.timer || 20, gapAsType: settings.liveGap !== false, fixAsOrder: settings.liveFix !== false, shuffle: !!settings.liveShuffle, media: settings.liveMedia !== false, music: settings.music in TRACKS || settings.music === "off" ? settings.music : "arenaRush", prizes: R.loadPrizes(settings.prizes) };
  modal((box, close) => {
    const count = () => S.liveQuestions(quiz, o).length;
    let draw = () => {
      const qs = S.liveQuestions(quiz, o), n = (k) => qs.filter((q) => q.type === k).length;
      box.innerHTML = `<h2>📱 ${esc(NAMES.live)} · ${esc(quiz.title)}</h2>
      <div class="grid g2">
        <div class="field"><label>${esc(t("lvMode"))}</label><div class="seg" data-k="mode"><button data-v="solo" class="${o.mode === "solo" ? "on" : ""}">👤 ${esc(t("lvSolo"))}</button><button data-v="teams" class="${o.mode === "teams" ? "on" : ""}">👥 ${esc(t("lvTeams"))}</button></div></div>
        ${o.mode === "teams" ? `<div class="field"><label>${esc(t("lvTeamCount"))}</label><div class="seg" data-k="teams">${[2, 3, 4].map((x) => `<button data-v="${x}" class="${o.teams === x ? "on" : ""}">${x}</button>`).join("")}</div><small class="muted tiny">${esc(t("lvAutoTeams"))}</small></div>` : `<div></div>`}
        <div class="field"><label>${esc(t("timer"))}</label><div class="seg" data-k="timer">${[10, 15, 20, 30, 45, 60].map((x) => `<button data-v="${x}" class="${o.timer === x ? "on" : ""}">${x}s</button>`).join("")}</div></div>
        <div class="field"><label>${esc(t("music"))}</label><select id="lvMusic">${[...Object.entries(TRACKS), ["off", { name: t("noMusic") }]].map(([k, v]) => `<option value="${k}" ${k === o.music ? "selected" : ""}>${esc(v.name)}</option>`).join("")}</select></div>
      </div>
      <div class="card" style="margin-top:16px;padding:14px 16px">
        <label class="switch"><span><b>${esc(t("lvGap"))}</b><small>${esc(t("lvGapDesc"))}</small></span><input type="checkbox" data-o="gapAsType" ${o.gapAsType ? "checked" : ""}></label>
        <label class="switch" style="margin-top:10px"><span><b>${esc(t("lvFix"))}</b><small>${esc(t("lvFixDesc"))}</small></span><input type="checkbox" data-o="fixAsOrder" ${o.fixAsOrder ? "checked" : ""}></label>
        <label class="switch" style="margin-top:10px"><span><b>${esc(t("lvShuffle"))}</b></span><input type="checkbox" data-o="shuffle" ${o.shuffle ? "checked" : ""}></label>
        <label class="switch" style="margin-top:10px"><span><b>🖼 ${esc(t("lvMedia"))}</b><small>${esc(t("lvMediaDesc"))}</small></span><input type="checkbox" data-o="media" ${o.media ? "checked" : ""}></label>
      </div>
      <h3 style="margin:18px 0 6px">🏆 ${esc(t("prizes"))}</h3>
      <p class="tiny muted" style="margin:0 0 10px">${esc(t("prizesHint"))}</p>
      ${R.prizeSetupHtml(o.prizes, { streak: false })}
      <div class="row" style="margin-top:14px"><span class="tag">${count()} ${esc(t("questions"))}</span>
        ${n("mc") ? `<span class="tag">☰ ${n("mc")}</span>` : ""}${n("tf") ? `<span class="tag">◐ ${n("tf")}</span>` : ""}${n("type") ? `<span class="tag">⌨ ${n("type")}</span>` : ""}${n("order") ? `<span class="tag">⇄ ${n("order")}</span>` : ""}</div>
      <div class="row" style="margin-top:20px;justify-content:flex-end"><button class="btn ghost" data-x="cancel">${esc(t("cancel"))}</button><button class="btn gold lg" data-x="go" ${count() ? "" : "disabled"}>▶ ${esc(t("lvOpenLobby"))}</button></div>`;
    };
    const redraw = draw;
    draw = () => { redraw(); R.bindPrizeSetup(box, o.prizes); };
    draw();
    box.addEventListener("click", (e) => {
      const b = e.target.closest(".seg[data-k] button");
      if (b) { const k = b.closest(".seg").dataset.k; o[k] = k === "mode" ? b.dataset.v : +b.dataset.v; draw(); return; }
      const x = e.target.closest("[data-x]")?.dataset.x;
      if (x === "cancel") close();
      if (x === "go") {
        o.music = $("#lvMusic", box).value;
        updateSettings({ liveMode: o.mode, liveTeams: o.teams, liveGap: o.gapAsType, liveFix: o.fixAsOrder, liveShuffle: o.shuffle, liveMedia: o.media, music: o.music, prizes: { ...o.prizes, streak: settings.prizes?.streak ?? true } });
        close(); startLobby(quiz, o);
      }
    });
    box.addEventListener("change", (e) => { const k = e.target.dataset.o; if (k) { o[k] = e.target.checked; draw(); } });
  }, { wide: true });
}

/* ================= connection ================= */
async function startLobby(quiz, o) {
  let qs = S.liveQuestions(quiz, o).map((q) => S.clone(q));
  if (o.shuffle) qs = shuffle(qs);
  let client;
  try { client = await (await import("./cloud.js")).client(); } catch { client = null; }
  if (!client) return toast(t("liveNoBackend"));

  const pin = String(Math.floor(100000 + Math.random() * 900000));
  L = { pin, quiz, qs, o, client, players: new Map(), online: new Set(), kicked: new Set(), phase: "lobby", idx: -1, answers: new Map(), timer: null, left: 0,
    startedAt: 0, durationMs: 0, teams: o.mode === "teams" ? TEAMS.slice(0, o.teams) : null, log: [], prevRank: new Map() };
  const ch = client.channel(channelName(pin), { config: { broadcast: { self: false }, presence: { key: "host" } } });
  L.ch = ch;
  ch.on("presence", { event: "sync" }, () => {
    const st = ch.presenceState(); const now = new Set();
    for (const [key, metas] of Object.entries(st)) {
      if (key === "host") continue;
      const m = metas[0]; now.add(key);
      const had = L.players.get(key);
      // A student changed their name in the lobby: add them again under the new one.
      if (had && L.phase === "lobby" && m?.name && m.name !== had.raw) { L.players.delete(key); addPlayer(key, m.name, m.avatar); }
      else if (had && m?.avatar && had.avatar !== m.avatar) { had.avatar = av(m.avatar); if (L.phase === "lobby") renderLobby(); }
      else if (!had && m?.name && !L.kicked.has(key)) addPlayer(key, m.name, m.avatar);
    }
    L.online = now;
    if (L.phase === "lobby") renderLobby(); else updateCounts();
  });
  ch.on("presence", { event: "join" }, () => setTimeout(pushState, 300));
  ch.on("broadcast", { event: "answer" }, ({ payload }) => onAnswer(payload));
  ch.on("broadcast", { event: "hello" }, () => pushState());
  ch.subscribe(async (status) => {
    if (status === "SUBSCRIBED") await ch.track({ role: "host" });
    if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") toast(t("liveConnErr"));
  });
  document.body.classList.add("in-game");
  $("#app").classList.add("hidden"); root().classList.remove("hidden");
  startMusic(o.music);
  renderLobby();
  if (o.media) autoMedia(qs.filter((q) => !q.noMedia), quiz.topic || quiz.title).then(() => preload(qs));
}

function addPlayer(id, rawName, avatar) {
  let name = String(rawName).replace(/\s+/g, " ").trim().slice(0, 20);
  if (!name || badName(name)) { send("kick", { id, reason: "name" }); return; }
  // Same name twice: add a number so the board stays clear.
  const taken = new Set([...L.players.values()].map((p) => normText(p.name)));
  if (taken.has(normText(name))) { let k = 2; while (taken.has(normText(`${name} ${k}`))) k++; name = `${name} ${k}`; }
  const team = L.teams ? smallestTeam() : null;
  L.players.set(id, { id, name, raw: rawName, avatar: av(avatar), team, score: 0, streak: 0, correct: 0 });
  sfx("join");
  if (L.teams) send("teams", teamsPayload());
}
// Only an animal from the phone's list is shown, never other text.
const av = (a) => (AVATARS.includes(a) ? a : "");
const who = (p) => (p.avatar ? p.avatar + " " : "") + p.name;
function smallestTeam() {
  const n = L.teams.map((_, i) => [...L.players.values()].filter((p) => p.team === i).length);
  return n.indexOf(Math.min(...n));
}
function rebalance() {
  const list = shuffle([...L.players.values()]);
  list.forEach((p, i) => (p.team = i % L.teams.length));
  send("teams", teamsPayload());
}
const teamsPayload = () => ({ teams: L.teams.map((x) => ({ name: x.name, color: x.color, emoji: x.emoji })), assign: Object.fromEntries([...L.players.values()].map((p) => [p.id, p.team])) });

const send = (event, payload) => L?.ch?.send({ type: "broadcast", event, payload });
const ranked = () => [...L.players.values()].sort((a, b) => b.score - a.score);
function teamScores() {
  if (!L.teams) return null;
  return L.teams.map((tm, i) => {
    const m = [...L.players.values()].filter((p) => p.team === i);
    return { ...tm, i, n: m.length, score: m.length ? Math.round(m.reduce((s, p) => s + p.score, 0) / m.length) : 0 };
  }).sort((a, b) => b.score - a.score);
}

// Send the current state to phones that (re)join.
function pushState() {
  if (!L) return;
  if (L.teams) send("teams", teamsPayload());
  if (L.phase === "ready" || L.phase === "question") send("question", questionPayload());
  else if (L.phase === "reveal" || L.phase === "board") send("reveal", L.lastReveal);
  else if (L.phase === "end") send("end", L.lastEnd);
  else send("lobby", { title: L.quiz.title, mode: L.o.mode });
}
function questionPayload() {
  const q = L.qs[L.idx];
  const p = { idx: L.idx, total: L.qs.length, type: q.type, prompt: q.prompt, text: q.text, ready: L.phase === "ready",
    remainingMs: L.phase === "ready" ? L.durationMs : Math.max(0, L.durationMs - (Date.now() - L.startedAt)), durationMs: L.durationMs };
  if (q.type === "mc" || q.type === "tf") p.options = q.options;
  if (q.type === "order") p.words = L.words;
  return p;
}

/* ================= screens ================= */
function shell(inner, cls = "", acts = "") {
  return `<div class="game live2 ${cls}"><div class="game-top"><span class="brand-mark ${settings.logo ? "" : "std"}">${logoHtml(settings.logo)}</span><span class="title">${esc(NAMES.live)} · ${esc(L.quiz.title)}</span><span class="spacer"></span>
    ${L.phase !== "lobby" ? `<span class="tag pin-tag">PIN <b>${L.pin}</b></span>` : ""}<span class="tag">👥 <b id="lvPlayers">${L.players.size}</b></span>
    <button class="btn sm ghost" data-l="music" title="${esc(t("music"))}">${isMusicOn() ? "🔊" : "🔇"}</button><button class="btn sm ghost" data-l="fs" title="${esc(t("fullscreen"))}">⛶</button><button class="btn sm bad" data-l="end">${esc(t("endGame"))}</button>${acts ? `<span class="lv-acts">${acts}</span>` : ""}</div>${inner}</div>`;
}
const progress = () => `<div class="lv-progress"><div style="width:${Math.round(((L.idx + 1) / L.qs.length) * 100)}%"></div></div>`;
function updateCounts() { const n = $("#lvPlayers"); if (n) n.textContent = L.players.size; }

/* ---------- lobby ---------- */
function renderLobby() {
  let qr = "";
  try { const q = window.qrcode(0, "M"); q.addData(joinLink(L.pin)); q.make(); qr = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }); } catch {}
  const players = [...L.players.values()];
  const chip = (p) => `<span class="player ${L.online.has(p.id) ? "" : "off"}"><span>${esc(who(p))}</span>${L.teams ? `<button class="mini" data-move="${esc(p.id)}" title="${esc(t("lvMove"))}">⇄</button>` : ""}<button class="mini" data-kick="${esc(p.id)}" title="${esc(t("liveKick"))}">✕</button></span>`;
  const list = !players.length ? `<div class="lv-wait"><div class="dots"><i></i><i></i><i></i></div>${esc(t("liveWaiting"))}</div>`
    : L.teams ? `<div class="team-cols n${L.teams.length}">${L.teams.map((tm, i) => `<div class="team-col" style="--c:${tm.color}"><h3>${tm.emoji} ${esc(tm.name)} <span>${players.filter((p) => p.team === i).length}</span></h3><div class="players">${players.filter((p) => p.team === i).map(chip).join("")}</div></div>`).join("")}</div>`
    : `<div class="players">${players.map(chip).join("")}</div>`;
  root().innerHTML = shell(`<div class="lv-lobby">
    <div class="lv-join">
      <div class="lv-qr">${qr}</div>
      <div class="lv-join-text"><div class="lbl">${esc(t("liveGoTo"))}</div><div class="url">${esc(joinShown())}</div>
        <div class="lbl" style="margin-top:18px">${esc(t("liveEnterPin"))}</div><div class="pin">${L.pin.slice(0, 3)} ${L.pin.slice(3)}</div></div>
    </div>
    <div class="lv-roster">
      <div class="lv-roster-head"><div class="count"><b>${players.length}</b> ${esc(t("lvJoined"))}</div>
        <div class="row">${L.teams && players.length > 1 ? `<button class="btn ghost" data-l="balance">🔀 ${esc(t("lvBalance"))}</button>` : ""}
        <button class="btn gold lg" data-l="start" ${players.length ? "" : "disabled"}>▶ ${esc(t("startGame"))}</button></div></div>
      ${list}
      <div class="row tiny muted" style="justify-content:center;gap:16px"><span>${L.qs.length} ${esc(t("questions"))}</span><span>⏱ ${L.o.timer}s</span><span>${L.teams ? "👥 " + esc(t("lvTeams")) : "👤 " + esc(t("lvSolo"))}</span></div>
      ${R.hasPrizes(L.o.prizes) ? `<div class="lobby-prizes"><b>🏆 ${esc(t("prizesToday"))}</b>${L.o.prizes.places.map((x, i) => x.type ? `<span>${["🥇", "🥈", "🥉"][i]} ${R.cardHtml(x.type, { n: x.n, size: "sm" })}</span>` : "").join("")}</div>` : ""}
    </div></div>`, "is-lobby");
}

/* ---------- question ---------- */
function startQuestion(i) {
  L.idx = i; L.phase = "ready"; L.answers = new Map();
  const q = L.qs[i];
  L.durationMs = (q.timer || L.o.timer || 20) * 1000; L.left = Math.round(L.durationMs / 1000);
  L.words = q.type === "order" ? scramble(orderWords(q.answer), i * 97 + q.answer.length) : null;
  duck(true); sfx("open");
  send("question", questionPayload());
  root().innerHTML = shell(`${progress()}<div class="lv-ready"><div class="n">${esc(t("lvQuestion"))} ${i + 1} / ${L.qs.length}</div><div class="kind">${typeLabel(q)}</div>
    ${q.prompt ? `<h2 class="prompt">${esc(q.prompt)}</h2>` : ""}${L.o.media ? mediaHtml(q.media, "big") : ""}<div class="ready-bar"><i></i></div></div>`);
  clearTimeout(L.readyT);
  L.readyT = setTimeout(() => openQuestion(), READY_MS);
}
// Warm the browser cache so pictures appear instantly.
function preload(qs) { qs.forEach((q) => { if (q.media?.url) { const i = new Image(); i.referrerPolicy = "no-referrer"; i.src = q.media.url; } }); }
const typeLabel = (q) => ({ mc: "☰ " + t("typeMc"), tf: "◐ " + t("typeTf"), type: "⌨ " + t("typeType"), order: "⇄ " + t("typeOrder") }[q.type]);

function openQuestion() {
  if (!L || L.phase !== "ready") return;
  L.phase = "question"; L.startedAt = Date.now();
  send("question", questionPayload());
  sfx("go");
  renderQuestion();
  clearInterval(L.timer);
  L.timer = setInterval(() => {
    L.left = Math.max(0, Math.ceil((L.durationMs - (Date.now() - L.startedAt)) / 1000));
    drawRing();
    if (L.left > 0 && L.left <= 5) sfx("tickHi");
    if (L.left <= 0) reveal();
  }, 250);
}
function drawRing() {
  const n = $("#lvTime"); if (!n) return;
  n.textContent = L.left;
  const frac = Math.max(0, 1 - (Date.now() - L.startedAt) / L.durationMs);
  const arc = $("#lvArc"); if (arc) { arc.style.strokeDashoffset = String(553 * (1 - frac)); arc.style.stroke = L.left <= 5 ? "var(--bad)" : "var(--gold)"; }
}
function renderQuestion() {
  const q = L.qs[L.idx];
  const body = q.type === "mc" || q.type === "tf" ? `<div class="tiles n${q.options.length}">${q.options.map((o, i) => tile(o, i)).join("")}</div>`
    : q.type === "order" ? `<div class="chips big">${L.words.map((w) => `<span class="chip">${esc(w)}</span>`).join("")}</div><div class="lv-hint">⇄ ${esc(t("lvOrderHint"))}</div>`
    : `<div class="lv-hint big">⌨ ${esc(t("lvTypeHint"))}</div>`;
  root().innerHTML = shell(`${progress()}<div class="lv-q ${L.o.media && q.media?.url ? "has-media" : ""}">
    <div class="lv-q-head"><span class="tag">${L.idx + 1} / ${L.qs.length}</span><span class="tag">${typeLabel(q)}</span></div>
    ${q.prompt ? `<h2 class="prompt">${esc(q.prompt)}</h2>` : ""}${q.text ? `<div class="example">${exampleHtml(q.text)}</div>` : ""}
    <div class="lv-mid">
      <div class="lv-ring"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="88" stroke="var(--line)" stroke-width="14" fill="none"/><circle id="lvArc" cx="100" cy="100" r="88" stroke="var(--gold)" stroke-width="14" fill="none" stroke-linecap="round" stroke-dasharray="553" stroke-dashoffset="0" transform="rotate(-90 100 100)"/></svg><div id="lvTime">${L.left}</div></div>
      ${L.o.media ? mediaHtml(q.media) : ""}
      <div class="lv-count"><b id="lvAns">${L.answers.size}</b><span>/ ${[...L.players.keys()].filter((id) => L.online.has(id)).length || L.players.size} ${esc(t("liveAnswers"))}</span></div>
    </div>
    ${body}
    </div>`, "", `<button class="btn sm ghost" data-l="addtime" title="↑">+10s</button><button class="btn gold" data-l="skip" title="→">${esc(t("liveSkip"))} →</button>`);
  drawRing();
}
const tile = (o, i, cls = "") => `<div class="tile ${cls}" style="--c:${TILES[i].color}"><span class="shape">${TILES[i].svg}</span><span>${esc(o)}</span></div>`;

function onAnswer(p) {
  if (!L || L.phase !== "question" || p?.idx !== L.idx) return;
  const pl = L.players.get(p.id); if (!pl || L.answers.has(p.id)) return;
  const q = L.qs[L.idx]; let val, ok, choice = null;
  if (q.type === "mc" || q.type === "tf") {
    choice = +p.choice; if (!(choice >= 0 && choice < q.options.length)) return;
    val = q.options[choice]; ok = val === q.answer;
  } else if (q.type === "type") {
    val = String(p.text ?? "").slice(0, 80).trim(); if (!val) return; ok = checkTyped(q, val);
  } else if (q.type === "order") {
    if (!Array.isArray(p.order)) return;
    val = p.order.map((k) => L.words[k]).filter((w) => w != null).join(" "); ok = normText(val) === normText(q.answer);
  } else return;
  L.answers.set(p.id, { choice, val, ok, ms: Date.now() - L.startedAt });
  const n = $("#lvAns"); if (n) n.textContent = L.answers.size;
  sfx("click");
  const onlinePlayers = [...L.players.keys()].filter((id) => L.online.has(id));
  if (onlinePlayers.length && onlinePlayers.every((id) => L.answers.has(id))) setTimeout(reveal, 700);
}

/* ---------- reveal ---------- */
function reveal() {
  if (!L || L.phase !== "question") return;
  clearInterval(L.timer); L.phase = "reveal";
  const q = L.qs[L.idx];
  L.prevRank = new Map(ranked().map((p, i) => [p.id, i]));
  const results = {}, logAnswers = {};
  for (const pl of L.players.values()) {
    const a = L.answers.get(pl.id); let gained = 0;
    if (a?.ok) { pl.streak++; pl.correct++; gained = scoreFor(a.ms, L.durationMs, pl.streak); pl.score += gained; } else pl.streak = 0;
    results[pl.id] = { ok: !!a?.ok, answered: !!a, gained, streak: pl.streak, team: pl.team };
    if (a) logAnswers[pl.id] = { val: a.val, ok: a.ok, ms: a.ms, pts: gained };
  }
  ranked().forEach((p, i) => { results[p.id].score = p.score; results[p.id].rank = i + 1; });
  L.log.push({ n: L.idx + 1, prompt: q.prompt, text: q.text, type: q.type, answer: q.answer, answers: logAnswers });
  const ts = teamScores();
  L.lastReveal = { idx: L.idx, type: q.type, right: q.options?.indexOf(q.answer) ?? -1, answer: q.answer, explanation: q.explanation, results,
    teams: ts && ts.map((x, r) => ({ i: x.i, rank: r + 1, score: x.score })) };
  send("reveal", L.lastReveal);
  const okN = [...L.answers.values()].filter((a) => a.ok).length;
  sfx(okN ? "reveal" : "wrong");

  let body;
  if (q.type === "mc" || q.type === "tf") {
    const right = q.options.indexOf(q.answer), counts = q.options.map(() => 0);
    for (const a of L.answers.values()) counts[a.choice]++;
    const max = Math.max(1, ...counts);
    body = `<div class="bars">${q.options.map((o, i) => `<div class="bar ${i === right ? "right" : ""}" style="--c:${TILES[i].color}"><div class="bar-n">${counts[i]}</div><div class="bar-fill" style="height:${Math.round((counts[i] / max) * 100)}%"></div><div class="bar-s">${TILES[i].svg}${i === right ? "✓" : ""}</div></div>`).join("")}</div>
      <div class="tiles n${q.options.length}">${q.options.map((o, i) => tile(o, i, i === right ? "right" : "dim")).join("")}</div>`;
  } else {
    const wrong = {}; for (const a of L.answers.values()) if (!a.ok) wrong[a.val] = (wrong[a.val] || 0) + 1;
    const common = Object.entries(wrong).sort((a, b) => b[1] - a[1]).slice(0, 3);
    body = `<div class="lv-correct"><div class="lbl">✓ ${esc(t("lvCorrectAnswer"))}</div><div class="ans">${esc(q.answer)}</div></div>
      <div class="lv-split"><div class="ok"><b>${okN}</b> ✓</div><div class="bad"><b>${L.answers.size - okN}</b> ✗</div><div class="none"><b>${L.players.size - L.answers.size}</b> —</div></div>
      ${common.length ? `<div class="lv-common"><span class="muted">${esc(t("lvCommonWrong"))}:</span> ${common.map(([w, n]) => `<span class="chip bad">${esc(w)} <small>×${n}</small></span>`).join("")}</div>` : ""}`;
  }
  root().innerHTML = shell(`${progress()}<div class="lv-q lv-reveal">
    <div class="lv-q-head"><span class="tag">${L.idx + 1} / ${L.qs.length}</span><span class="tag ok">✓ ${okN} / ${L.players.size}</span></div>
    ${q.prompt ? `<h2 class="prompt">${esc(q.prompt)}</h2>` : ""}${q.text ? `<div class="example">${exampleHtml(q.text)}</div>` : ""}
    ${body}
    ${q.explanation ? `<div class="answer"><div class="why">💡 ${esc(q.explanation)}</div></div>` : ""}
    </div>`, "", `<button class="btn gold" data-l="board" title="→">${esc(t("liveScores"))} →</button>`);
}

function renderScores() {
  L.phase = "board";
  const last = L.idx >= L.qs.length - 1, r = ranked(), ts = teamScores();
  const max = Math.max(1, ...(ts || []).map((x) => x.score));
  const teamHtml = ts ? `<div class="team-bars">${ts.map((x, k) => `<div class="team-bar" style="--c:${x.color}"><span class="nm">${k + 1}. ${x.emoji} ${esc(x.name)}</span><div class="track"><div style="width:${Math.max(4, Math.round((x.score / max) * 100))}%"></div></div><b>${x.score}</b></div>`).join("")}</div>
    <p class="tiny muted" style="margin:0">${esc(t("lvTeamAvg"))}</p>` : "";
  const top = r.slice(0, ts ? 3 : 5);
  root().innerHTML = shell(`${progress()}<div class="lv-q"><h2 class="prompt">🏅 ${esc(ts ? t("lvTeamScores") : t("liveTop"))}</h2>
    ${teamHtml}
    <div class="lb">${top.map((p, i) => { const up = (L.prevRank.get(p.id) ?? i) - i; return `<div class="lb-row" style="animation-delay:${i * 80}ms"><span class="lb-r">${i + 1}</span><span class="lb-n">${L.teams ? L.teams[p.team].emoji + " " : ""}${esc(who(p))}${p.streak >= 3 ? ` <span class="streak">🔥${p.streak}</span>` : ""}${up > 0 ? ` <span class="up">▲${up}</span>` : ""}</span><b>${p.score}</b></div>`; }).join("")}</div>
    </div>`, "", `<button class="btn gold" data-l="${last ? "finish" : "next"}" title="→">${last ? "🏆 " + esc(t("liveFinal")) : esc(t("liveNext")) + " →"}</button>`);
  sfx("leader");
}

/* ---------- end ---------- */
function finish() {
  clearInterval(L.timer); clearTimeout(L.readyT); L.phase = "end"; stopMusic(); duck(false);
  const r = ranked(), ts = teamScores(), results = {};
  const P = L.o.prizes, prizeFor = (k) => (R.hasPrizes(P) && P.places[k]?.type ? { type: P.places[k].type, n: P.places[k].n } : null);
  r.forEach((p, i) => (results[p.id] = { rank: i + 1, score: p.score, correct: p.correct, team: p.team, prize: ts ? null : prizeFor(i) }));
  L.lastEnd = { podium: r.slice(0, 3).map((p) => ({ name: p.name, score: p.score })), results, total: L.log.length,
    teams: ts && ts.map((x, k) => ({ i: x.i, rank: k + 1, score: x.score, name: x.name, emoji: x.emoji, prize: prizeFor(k) })) };
  L.report = { title: L.quiz.title, date: new Date().toISOString(), mode: L.o.mode, teams: L.teams?.map((x) => ({ name: x.name })),
    players: r.map((p) => ({ id: p.id, name: p.name, team: p.team })), questions: L.log, scores: Object.fromEntries(r.map((p) => [p.id, p.score])) };
  if (L.log.length) S.addHistory({ id: S.uid("game"), date: L.report.date, title: L.quiz.title, mode: "live",
    teams: (ts ? ts.map((x) => ({ name: x.name, avatar: x.emoji, score: x.score, correct: "", wrong: "" })) : r.slice(0, 12).map((p) => ({ name: p.name, avatar: p.avatar || "📱", score: p.score, correct: p.correct, wrong: L.log.length - p.correct }))),
    players: r.length, hardest: L.log.filter((x) => r.length && Object.values(x.answers).filter((a) => a.ok).length / r.length < 0.5).map((x) => [x.prompt, x.text].filter(Boolean).join(" ")).slice(0, 5),
    report: L.report });
  // Award ceremony: 3rd, 2nd, then the champion with their prize. Phones learn their place when the champion appears.
  const places = (ts ? ts.map((x) => ({ name: x.name, avatar: x.emoji, score: x.score, sub: "" }))
    : r.map((p) => ({ name: p.name, avatar: p.avatar, score: p.score, sub: L.teams ? `${L.teams[p.team].emoji} ${L.teams[p.team].name}` : "" }))).slice(0, 3);
  const rest = ts ? `<div class="rest">${r.slice(0, 5).map((p, k) => `<div><span>${k + 1}. ${L.teams[p.team].emoji} ${esc(who(p))}</span><b>${p.score}</b></div>`).join("")}</div>`
    : `<div class="rest">${r.slice(3, 10).map((p, k) => `<div><span>${k + 4}. ${esc(who(p))}</span><b>${p.score}</b></div>`).join("")}</div>`;
  const footer = `${rest}<div class="row" style="justify-content:center">${L.log.length ? `<button class="btn primary lg" data-l="report">📊 ${esc(t("lvReport"))}</button>` : ""}<button class="btn ghost lg" data-l="close">${esc(t("toHome"))}</button></div>`;
  root().innerHTML = shell(`<div class="cer-box"></div>`);
  let told = false;
  const tell = () => { if (!told) { told = true; send("end", L.lastEnd); } };
  L.cer = ceremony(root().querySelector(".cer-box"), { places, prizes: P, footer, music: settings.musicVolume > 0, reduceMotion: settings.reduceMotion,
    onChampion: () => { tell(); if (settings.confetti) { confetti(160); setTimeout(() => confetti(120), 1400); } } });
}

async function close(force) {
  if (!L) return;
  if (!force && L.phase !== "end") {
    if (!(await confirmBox(t("confirmEnd"), { okText: t("endGame"), danger: true }))) return;
    if (L.phase !== "lobby") { finish(); return; }
  }
  clearInterval(L.timer); clearTimeout(L.readyT); stopMusic(); stopFanfare(); duck(false);
  if (L.cer) { L.cer.stop(); if (L.lastEnd) send("end", L.lastEnd); }
  if (L.phase === "lobby") send("end", { podium: [], results: {}, total: 0 });
  try { await L.ch.untrack(); L.client.removeChannel(L.ch); } catch {}
  L = null; $("#confetti")?.remove();
  document.body.classList.remove("in-game"); root().classList.add("hidden"); root().innerHTML = ""; $("#app").classList.remove("hidden");
  if (document.fullscreenElement) document.exitFullscreen?.();
  location.hash = "#/";
}

document.addEventListener("click", async (e) => {
  if (!L || !root().contains(e.target)) return;
  const k = e.target.closest("[data-kick]");
  if (k && L.phase === "lobby") { L.players.delete(k.dataset.kick); L.kicked.add(k.dataset.kick); send("kick", { id: k.dataset.kick }); if (L.teams) send("teams", teamsPayload()); renderLobby(); return; }
  const m = e.target.closest("[data-move]");
  if (m && L.phase === "lobby") { const p = L.players.get(m.dataset.move); if (p) { p.team = (p.team + 1) % L.teams.length; send("teams", teamsPayload()); renderLobby(); } return; }
  const a = e.target.closest("[data-l]")?.dataset.l; if (!a) return;
  if (a === "start") { if (L.phase !== "lobby" || L.starting) return; L.starting = true; R.showcase(L.o.prizes, () => { if (L) startQuestion(0); }); }
  if (a === "balance") { rebalance(); renderLobby(); }
  if (a === "skip") reveal();
  if (a === "addtime" && L.phase === "question") { L.durationMs += 10000; send("question", questionPayload()); drawRing(); }
  if (a === "board") renderScores();
  if (a === "next") startQuestion(L.idx + 1);
  if (a === "finish") finish();
  if (a === "report" && L.report) downloadReport(L.report);
  if (a === "end") close(false);
  if (a === "close") close(true);
  if (a === "music") { toggleMusic(L.o.music); e.target.closest("button").textContent = isMusicOn() ? "🔊" : "🔇"; }
  if (a === "fs") { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); }
});
document.addEventListener("keydown", (e) => {
  if (!L || e.target.closest("input,textarea,select")) return;
  // Laptop keys: → / Space / Enter next step, ↑ +10 seconds, ↓ stop answering now.
  if (e.key === "ArrowUp" && L.phase === "question") { e.preventDefault(); L.durationMs += 10000; send("question", questionPayload()); drawRing(); return; }
  if (e.key === "ArrowDown" && L.phase === "question") { e.preventDefault(); reveal(); return; }
  if (e.key === " " || e.key === "Enter" || e.key === "ArrowRight") {
    e.preventDefault();
    if (L.phase === "lobby" && L.players.size) startQuestion(0);
    else if (L.phase === "question") reveal();
    else if (L.phase === "reveal") renderScores();
    else if (L.phase === "board") L.idx >= L.qs.length - 1 ? finish() : startQuestion(L.idx + 1);
  }
});
