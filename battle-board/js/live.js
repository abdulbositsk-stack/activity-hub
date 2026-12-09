// Smart Quiz host screen: students join on phones with a PIN (Supabase Realtime).
import { t, NAMES } from "./i18n.js";
import * as S from "./store.js";
import { sfx, startMusic, stopMusic, duck, toggleMusic, isMusicOn } from "./audio.js";
import { $, esc, toast, confirmBox, exampleHtml } from "./ui.js";
import { TILES, channelName, scoreFor } from "./live-common.js";
import { settings } from "./main.js";

let L = null;
const root = () => $("#game");

export async function openLive(quiz) {
  const qs = S.liveQuestions(quiz);
  if (!qs.length) return toast(t("liveNoQs"));
  let client;
  try { client = await (await import("./cloud.js")).client(); } catch { client = null; }
  if (!client) return toast(t("liveNoBackend"));

  const pin = String(Math.floor(100000 + Math.random() * 900000));
  L = { pin, quiz, qs, client, players: new Map(), online: new Set(), phase: "lobby", idx: -1, answers: new Map(), timer: null, left: 0, startedAt: 0, durationMs: 0, music: settings.music, log: [] };
  const ch = client.channel(channelName(pin), { config: { broadcast: { self: false }, presence: { key: "host" } } });
  L.ch = ch;
  ch.on("presence", { event: "sync" }, () => {
    const st = ch.presenceState(); const now = new Set();
    for (const [key, metas] of Object.entries(st)) {
      if (key === "host") continue;
      const m = metas[0]; now.add(key);
      if (!L.players.has(key) && m?.name && !L.kicked?.has(key)) { L.players.set(key, { id: key, name: String(m.name).slice(0, 20), score: 0, streak: 0, correct: 0 }); sfx("join"); }
    }
    L.online = now; if (L.phase === "lobby") renderLobby();
  });
  ch.on("presence", { event: "join" }, () => setTimeout(pushState, 300));
  ch.on("broadcast", { event: "answer" }, ({ payload }) => onAnswer(payload));
  ch.on("broadcast", { event: "hello" }, () => pushState());
  ch.subscribe(async (status) => {
    if (status === "SUBSCRIBED") { await ch.track({ role: "host" }); }
    if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") toast(t("liveConnErr"));
  });
  L.kicked = new Set();
  document.body.classList.add("in-game");
  $("#app").classList.add("hidden"); root().classList.remove("hidden");
  startMusic(L.music);
  renderLobby();
}

const send = (event, payload) => L?.ch?.send({ type: "broadcast", event, payload });
const ranked = () => [...L.players.values()].sort((a, b) => b.score - a.score);
const joinUrl = () => new URL("join.html", location.href.split("#")[0]).href;

// Current state for (re)joining phones.
function pushState() {
  if (!L) return;
  if (L.phase === "question") send("question", questionPayload());
  else if (L.phase === "reveal" || L.phase === "board") send("reveal", L.lastReveal);
  else if (L.phase === "end") send("end", L.lastEnd);
  else send("lobby", { title: L.quiz.title });
}
function questionPayload() {
  const q = L.qs[L.idx];
  return { idx: L.idx, total: L.qs.length, type: q.type, prompt: q.prompt, text: q.text, options: q.options, remainingMs: Math.max(0, L.durationMs - (Date.now() - L.startedAt)) };
}

function shell(inner) {
  return `<div class="game live">${`<div class="game-top"><span class="brand-mark">${settings.logo ? `<img src="${esc(settings.logo)}" alt="">` : "SE"}</span><span class="title">${esc(NAMES.live)} · ${esc(L.quiz.title)}</span><span class="spacer"></span>
    <span class="tag">PIN ${L.pin}</span><span class="tag">👥 ${L.players.size}</span>
    <button class="btn sm ghost" data-l="music">${isMusicOn() ? "🔊" : "🔇"}</button><button class="btn sm ghost" data-l="fs">⛶</button><button class="btn sm bad" data-l="end">${esc(t("endGame"))}</button></div>`}${inner}</div>`;
}

/* ---------- lobby ---------- */
function renderLobby() {
  const url = joinUrl();
  let qr = "";
  try { const q = window.qrcode(0, "M"); q.addData(url + "?pin=" + L.pin); q.make(); qr = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); } catch {}
  const players = [...L.players.values()];
  root().innerHTML = shell(`<div class="lobby">
    <div class="join-box"><div class="join-qr">${qr}</div>
      <div><div class="muted">${esc(t("liveGoTo"))}</div><div class="join-url">${esc(url.replace(/^https?:\/\//, ""))}</div>
      <div class="muted" style="margin-top:12px">${esc(t("liveEnterPin"))}</div><div class="pin">${L.pin.slice(0, 3)} ${L.pin.slice(3)}</div></div></div>
    <div class="row" style="justify-content:center"><span class="tag">${esc(t("liveQs"))}: ${L.qs.length}</span><span class="tag">⏱ ${L.quiz.timer || 20}s</span></div>
    <div class="players">${players.length ? players.map((p) => `<button class="player ${L.online.has(p.id) ? "" : "off"}" data-kick="${esc(p.id)}" title="${esc(t("liveKick"))}">${esc(p.name)}</button>`).join("") : `<div class="muted">${esc(t("liveWaiting"))}</div>`}</div>
    <div class="row" style="justify-content:center"><button class="btn gold lg" data-l="start" ${players.length ? "" : "disabled"}>▶ ${esc(t("startGame"))}</button></div></div>`);
}

/* ---------- question ---------- */
function startQuestion(i) {
  L.idx = i; L.phase = "question"; L.answers = new Map();
  const q = L.qs[i];
  const sec = q.timer || L.quiz.timer || 20;
  L.durationMs = sec * 1000; L.startedAt = Date.now(); L.left = sec;
  duck(true); sfx("open");
  send("question", questionPayload());
  renderQuestion();
  clearInterval(L.timer);
  L.timer = setInterval(() => {
    L.left = Math.max(0, Math.ceil((L.durationMs - (Date.now() - L.startedAt)) / 1000));
    const n = $("#lvTime"); if (n) n.textContent = L.left;
    if (L.left > 0 && L.left <= 5) sfx("tickHi");
    if (L.left <= 0) reveal();
  }, 1000);
}
function renderQuestion() {
  const q = L.qs[L.idx];
  root().innerHTML = shell(`<div class="stage">
    <div class="stage-top"><span class="tag">${L.idx + 1} / ${L.qs.length}</span></div>
    ${q.prompt ? `<h2 class="prompt">${esc(q.prompt)}</h2>` : ""}${q.text ? `<div class="example">${exampleHtml(q.text)}</div>` : ""}
    <div class="lv-mid"><div class="lv-time" id="lvTime">${L.left}</div><div class="lv-count"><b id="lvAns">${L.answers.size}</b><span>${esc(t("liveAnswers"))}</span></div></div>
    <div class="tiles n${q.options.length}">${q.options.map((o, i) => tile(o, i)).join("")}</div>
    <div class="ctrl"><button class="btn ghost" data-l="skip">${esc(t("liveSkip"))} →</button></div></div>`);
}
const tile = (o, i, cls = "") => `<div class="tile ${cls}" style="--c:${TILES[i].color}"><span class="shape">${TILES[i].svg}</span><span>${esc(o)}</span></div>`;

function onAnswer(p) {
  if (!L || L.phase !== "question" || p?.idx !== L.idx) return;
  const pl = L.players.get(p.id); if (!pl || L.answers.has(p.id)) return;
  const choice = +p.choice; if (!(choice >= 0 && choice < L.qs[L.idx].options.length)) return;
  L.answers.set(p.id, { choice, ms: Date.now() - L.startedAt });
  const n = $("#lvAns"); if (n) n.textContent = L.answers.size;
  const onlinePlayers = [...L.players.keys()].filter((id) => L.online.has(id));
  if (onlinePlayers.length && onlinePlayers.every((id) => L.answers.has(id))) setTimeout(reveal, 600);
}

/* ---------- reveal ---------- */
function reveal() {
  if (L.phase !== "question") return;
  clearInterval(L.timer); L.phase = "reveal";
  const q = L.qs[L.idx], right = q.options.indexOf(q.answer);
  const before = new Map(ranked().map((p, i) => [p.id, i]));
  const counts = q.options.map(() => 0), results = {};
  for (const pl of L.players.values()) {
    const a = L.answers.get(pl.id); let gained = 0, ok = false;
    if (a) counts[a.choice]++;
    if (a && a.choice === right) { ok = true; pl.streak++; pl.correct++; gained = scoreFor(a.ms, L.durationMs, pl.streak); pl.score += gained; }
    else pl.streak = 0;
    results[pl.id] = { ok, answered: !!a, gained, streak: pl.streak };
  }
  ranked().forEach((p, i) => { results[p.id].score = p.score; results[p.id].rank = i + 1; results[p.id].up = (before.get(p.id) ?? i) - i; });
  L.log.push({ q: q.prompt + (q.text ? " " + q.text : ""), correct: counts[right] || 0, total: L.players.size });
  L.lastReveal = { idx: L.idx, right, answer: q.answer, explanation: q.explanation, results };
  send("reveal", L.lastReveal);
  sfx("reveal");
  const max = Math.max(1, ...counts);
  root().innerHTML = shell(`<div class="stage">
    <div class="stage-top"><span class="tag">${L.idx + 1} / ${L.qs.length}</span></div>
    ${q.prompt ? `<h2 class="prompt">${esc(q.prompt)}</h2>` : ""}${q.text ? `<div class="example">${exampleHtml(q.text)}</div>` : ""}
    <div class="bars">${q.options.map((o, i) => `<div class="bar ${i === right ? "right" : ""}" style="--c:${TILES[i].color}"><div class="bar-n">${counts[i]}</div><div class="bar-fill" style="height:${Math.round((counts[i] / max) * 100)}%"></div><div class="bar-s">${TILES[i].svg}${i === right ? "✓" : ""}</div></div>`).join("")}</div>
    <div class="tiles n${q.options.length}">${q.options.map((o, i) => tile(o, i, i === right ? "right" : "dim")).join("")}</div>
    ${q.explanation ? `<div class="answer"><div class="why">💡 ${esc(q.explanation)}</div></div>` : ""}
    <div class="ctrl"><button class="btn gold lg" data-l="board">${esc(t("liveScores"))} →</button></div></div>`);
}

function renderScores() {
  L.phase = "board";
  const top = ranked().slice(0, 5), last = L.idx >= L.qs.length - 1;
  root().innerHTML = shell(`<div class="stage"><h2 class="prompt">🏅 ${esc(t("liveTop"))}</h2>
    <div class="lb">${top.map((p, i) => `<div class="lb-row"><span class="lb-r">${i + 1}</span><span class="lb-n">${esc(p.name)}${p.streak >= 3 ? ` <span title="streak">🔥${p.streak}</span>` : ""}</span><b>${p.score}</b></div>`).join("")}</div>
    <div class="ctrl"><button class="btn gold lg" data-l="${last ? "finish" : "next"}">${last ? "🏆 " + esc(t("liveFinal")) : esc(t("liveNext")) + " →"}</button></div></div>`);
}

/* ---------- end ---------- */
function finish() {
  clearInterval(L.timer); L.phase = "end"; stopMusic(); duck(false);
  const r = ranked(), results = {};
  r.forEach((p, i) => (results[p.id] = { rank: i + 1, score: p.score, correct: p.correct }));
  L.lastEnd = { podium: r.slice(0, 3).map((p) => ({ name: p.name, score: p.score })), results, total: L.qs.length };
  send("end", L.lastEnd);
  S.addHistory({ id: S.uid("game"), date: new Date().toISOString(), title: L.quiz.title, mode: "live",
    teams: r.map((p) => ({ name: p.name, avatar: "📱", score: p.score, correct: p.correct, wrong: L.qs.length - p.correct })),
    hardest: L.log.filter((x) => x.total && x.correct / x.total < 0.5).map((x) => x.q).slice(0, 5) });
  const pod = (p, cls) => p ? `<div class="pod ${cls}"><div class="nm">${esc(p.name)}</div><div class="block">${p.score}</div></div>` : "";
  root().innerHTML = shell(`<div class="win-card" style="margin:auto"><div class="trophy">🏆</div><h2>${esc(r[0]?.name || "")}</h2>
    <div class="podium">${pod(r[1], "p2")}${pod(r[0], "p1")}${pod(r[2], "p3")}</div>
    <div class="rest">${r.slice(3, 10).map((p, k) => `<div><span>${k + 4}. ${esc(p.name)}</span><b>${p.score}</b></div>`).join("")}</div>
    <div class="row" style="justify-content:center;margin-top:20px"><button class="btn ghost lg" data-l="close">${esc(t("toHome"))}</button></div></div>`);
  sfx("winner");
}

async function close(force) {
  if (!force && L.phase !== "end" && !(await confirmBox(t("confirmEnd"), { okText: t("endGame"), danger: true }))) return;
  if (L.phase !== "end") { finish(); return; }
  clearInterval(L.timer); stopMusic(); duck(false);
  try { await L.ch.untrack(); L.client.removeChannel(L.ch); } catch {}
  L = null;
  document.body.classList.remove("in-game"); root().classList.add("hidden"); root().innerHTML = ""; $("#app").classList.remove("hidden");
  if (document.fullscreenElement) document.exitFullscreen?.();
  location.hash = "#/";
}

document.addEventListener("click", async (e) => {
  if (!L) return;
  const k = e.target.closest("[data-kick]");
  if (k && L.phase === "lobby") { L.players.delete(k.dataset.kick); L.kicked.add(k.dataset.kick); send("kick", { id: k.dataset.kick }); renderLobby(); return; }
  const a = e.target.closest("[data-l]")?.dataset.l; if (!a) return;
  if (a === "start") startQuestion(0);
  if (a === "skip") reveal();
  if (a === "board") renderScores();
  if (a === "next") startQuestion(L.idx + 1);
  if (a === "finish") finish();
  if (a === "end") close(false);
  if (a === "close") close(true);
  if (a === "music") { toggleMusic(L.music); e.target.closest("button").textContent = isMusicOn() ? "🔊" : "🔇"; }
  if (a === "fs") { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); }
});
