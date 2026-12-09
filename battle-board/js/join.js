// Smart Quiz: student phone page.
import { TILES, channelName } from "./live-common.js";

const TXT = {
  en: { pin: "Game PIN", name: "Your name", enter: "Enter", join: "Join", noGame: "No game found with this PIN. Check the PIN on the screen.", needName: "Type your name.",
    connecting: "Connecting…", youreIn: "You're in!", look: "Look at the big screen. The game starts soon.", sent: "Answer sent!", wait: "Wait for the others…",
    correct: "Correct!", wrong: "Not quite", noAnswer: "Time's up", answerWas: "Correct answer", rank: "Place", pts: "points", streak: "in a row",
    end: "Game over", place: "You finished", thanks: "Well played!", kicked: "The teacher removed you from this game.", lost: "Connection lost. Reconnecting…", playAgain: "Join another game" },
  uz: { pin: "O‘yin PIN kodi", name: "Ismingiz", enter: "Kirish", join: "Qo‘shilish", noGame: "Bu PIN bilan o‘yin topilmadi. Ekrandagi PIN kodni tekshiring.", needName: "Ismingizni yozing.",
    connecting: "Ulanmoqda…", youreIn: "Siz o‘yindasiz!", look: "Katta ekranga qarang. O‘yin tez orada boshlanadi.", sent: "Javob yuborildi!", wait: "Boshqalarni kuting…",
    correct: "To‘g‘ri!", wrong: "Noto‘g‘ri", noAnswer: "Vaqt tugadi", answerWas: "To‘g‘ri javob", rank: "O‘rin", pts: "ball", streak: "ketma-ket",
    end: "O‘yin tugadi", place: "Sizning o‘rningiz", thanks: "Barakalla!", kicked: "Ustoz sizni bu o‘yindan chiqardi.", lost: "Aloqa uzildi. Qayta ulanmoqda…", playAgain: "Boshqa o‘yinga qo‘shilish" },
};
let lang = (navigator.language || "").startsWith("uz") ? "uz" : "en";
try { lang = localStorage.getItem("sq.lang") || lang; } catch {}
const T = (k) => TXT[lang][k];
const app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const gapHtml = (s) => esc(s).replace(/_{2,}/g, '<span class="gap">&nbsp;</span>');
const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch {} };

// Player identity survives a page refresh (same game).
const me = JSON.parse(sessionStorage.getItem("sq.me") || "null") || { id: "p" + Math.random().toString(36).slice(2, 10), name: "", pin: "" };
const saveMe = () => sessionStorage.setItem("sq.me", JSON.stringify(me));
let client = null, ch = null, state = { view: "pin", answered: null, score: 0, q: null, timer: null };

document.querySelector(".lang").addEventListener("click", (e) => { const l = e.target.dataset.lang; if (l) { lang = l; try { localStorage.setItem("sq.lang", l); } catch {} drawLang(); render(); } });
function drawLang() { document.querySelectorAll(".lang button").forEach((b) => b.classList.toggle("on", b.dataset.lang === lang)); document.documentElement.lang = lang; }

function render(extra) {
  const v = state.view;
  if (v === "pin") {
    app.innerHTML = `<div class="center"><div class="logo">Smart <span>Quiz</span></div>
      <input class="input" id="pin" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="${esc(T("pin"))}" value="${esc(me.pin)}">
      <button class="btn" id="go">${esc(T("enter"))}</button><div class="err" id="err">${esc(extra || "")}</div></div>`;
    const go = () => { const p = document.getElementById("pin").value.replace(/\D/g, ""); if (p.length !== 6) return; me.pin = p; saveMe(); state.view = "name"; render(); };
    document.getElementById("go").onclick = go; document.getElementById("pin").onkeydown = (e) => e.key === "Enter" && go();
    document.getElementById("pin").focus();
  } else if (v === "name") {
    app.innerHTML = `<div class="center"><div class="logo">Smart <span>Quiz</span></div><div class="muted">PIN ${esc(me.pin)}</div>
      <input class="input" id="nm" maxlength="20" autocomplete="off" placeholder="${esc(T("name"))}" value="${esc(me.name)}">
      <button class="btn" id="go">${esc(T("join"))}</button><div class="err" id="err">${esc(extra || "")}</div></div>`;
    const go = () => { const n = document.getElementById("nm").value.trim(); if (!n) return (document.getElementById("err").textContent = T("needName")); me.name = n.slice(0, 20); saveMe(); connect(); };
    document.getElementById("go").onclick = go; document.getElementById("nm").onkeydown = (e) => e.key === "Enter" && go();
    document.getElementById("nm").focus();
  } else if (v === "wait") {
    app.innerHTML = `<div class="center"><div class="spinner"></div><div class="muted">${esc(extra || T("connecting"))}</div></div>`;
  } else if (v === "lobby") {
    app.innerHTML = `<div class="center"><div class="big">${esc(T("youreIn"))}</div><div class="name-tag">${esc(me.name)}</div><div class="muted">${esc(T("look"))}</div></div>`;
  } else if (v === "question") {
    const q = state.q;
    if (state.answered != null) {
      app.innerHTML = `<div class="center"><div class="tile" style="--c:${TILES[state.answered].color};width:120px;min-height:120px">${TILES[state.answered].svg}</div><div class="big">${esc(T("sent"))}</div><div class="muted">${esc(T("wait"))}</div></div>`;
      return;
    }
    app.innerHTML = `<div class="top"><span>${q.idx + 1} / ${q.total}</span><span id="left"></span></div>
      ${q.prompt ? `<div class="q">${esc(q.prompt)}</div>` : ""}${q.text ? `<div class="ex">${gapHtml(q.text)}</div>` : ""}
      <div class="tiles n${q.options.length}">${q.options.map((o, i) => `<button class="tile" style="--c:${TILES[i].color}" data-i="${i}">${TILES[i].svg}<span>${esc(o)}</span></button>`).join("")}</div>`;
    app.querySelector(".tiles").onclick = (e) => {
      const b = e.target.closest("[data-i]"); if (!b || state.answered != null) return;
      state.answered = +b.dataset.i; buzz(30);
      ch.send({ type: "broadcast", event: "answer", payload: { id: me.id, idx: q.idx, choice: state.answered } });
      render();
    };
    tickLeft();
  } else if (v === "reveal") {
    const r = extra, mine = r.results?.[me.id];
    const cls = !mine?.answered ? "none" : mine.ok ? "ok" : "bad";
    if (mine?.ok) buzz([40, 60, 40]); else buzz(200);
    app.innerHTML = `<div class="center"><div class="res ${cls}"><div class="big">${esc(!mine?.answered ? T("noAnswer") : mine.ok ? T("correct") : T("wrong"))}</div>
      ${mine?.ok ? `<div class="pill" style="margin-top:12px">+${mine.gained}${mine.streak >= 2 ? ` · 🔥 ${mine.streak} ${esc(T("streak"))}` : ""}</div>` : ""}</div>
      ${!mine?.ok ? `<div class="why"><div class="muted">${esc(T("answerWas"))}</div><b>${esc(r.answer)}</b></div>` : ""}
      ${r.explanation ? `<div class="why">💡 ${esc(r.explanation)}</div>` : ""}
      ${mine ? `<div class="muted">${esc(T("rank"))} <b style="color:#fff">#${mine.rank}</b> · <b style="color:#fff">${mine.score}</b> ${esc(T("pts"))}</div>` : ""}</div>`;
  } else if (v === "end") {
    const e = extra, mine = e.results?.[me.id];
    const medal = mine?.rank === 1 ? "🥇" : mine?.rank === 2 ? "🥈" : mine?.rank === 3 ? "🥉" : "🎉";
    app.innerHTML = `<div class="center"><div class="muted">${esc(T("end"))}</div><div style="font-size:72px">${medal}</div>
      ${mine ? `<div class="big">${esc(T("place"))}: #${mine.rank}</div><div class="pill">${mine.score} ${esc(T("pts"))} · ✓ ${mine.correct}/${e.total}</div>` : ""}
      <div class="muted">${esc(T("thanks"))}</div><button class="btn" id="again" style="margin-top:20px">${esc(T("playAgain"))}</button></div>`;
    document.getElementById("again").onclick = () => { leave(); me.pin = ""; saveMe(); state.view = "pin"; render(); };
  } else if (v === "kicked") {
    app.innerHTML = `<div class="center"><div class="big">👋</div><div>${esc(T("kicked"))}</div></div>`;
  }
}

function tickLeft() {
  clearInterval(state.timer);
  const end = Date.now() + (state.q.remainingMs || 0);
  const draw = () => { const el = document.getElementById("left"); if (el) el.textContent = "⏱ " + Math.max(0, Math.ceil((end - Date.now()) / 1000)); };
  draw(); state.timer = setInterval(draw, 500);
}

async function connect() {
  state.view = "wait"; render();
  try {
    const { client: getClient } = await import("./cloud.js");
    client = client || (await getClient());
  } catch { client = null; }
  if (!client) { state.view = "name"; return render("Connection unavailable"); }
  leave();
  let hostSeen = false;
  ch = client.channel(channelName(me.pin), { config: { broadcast: { self: false }, presence: { key: me.id } } });
  ch.on("presence", { event: "sync" }, () => { if (ch.presenceState().host) hostSeen = true; });
  ch.on("broadcast", { event: "lobby" }, () => { if (state.view === "wait" || state.view === "lobby") { state.view = "lobby"; render(); } });
  ch.on("broadcast", { event: "question" }, ({ payload }) => {
    if (state.q?.idx !== payload.idx) state.answered = null;
    state.q = payload; state.view = "question"; buzz(20); render();
  });
  ch.on("broadcast", { event: "reveal" }, ({ payload }) => { clearInterval(state.timer); state.view = "reveal"; render(payload); });
  ch.on("broadcast", { event: "end" }, ({ payload }) => { clearInterval(state.timer); state.view = "end"; render(payload); sessionStorage.removeItem("sq.me"); });
  ch.on("broadcast", { event: "kick" }, ({ payload }) => { if (payload.id === me.id) { leave(); state.view = "kicked"; render(); } });
  ch.subscribe(async (status) => {
    if (status === "SUBSCRIBED") {
      await ch.track({ name: me.name });
      ch.send({ type: "broadcast", event: "hello", payload: { id: me.id } });
      setTimeout(() => { if (!hostSeen && state.view === "wait") { leave(); state.view = "pin"; render(T("noGame")); } }, 4000);
    }
    if ((status === "CHANNEL_ERROR" || status === "TIMED_OUT") && state.view !== "pin") { state.view = "wait"; render(T("lost")); setTimeout(connect, 2500); }
  });
}
function leave() { if (ch) { try { client.removeChannel(ch); } catch {} ch = null; } }

drawLang();
const urlPin = new URLSearchParams(location.search).get("pin");
if (urlPin && /^\d{6}$/.test(urlPin) && urlPin !== me.pin) { me.pin = urlPin; me.name = me.name || ""; saveMe(); state.view = "name"; }
if (me.pin && me.name) connect(); else { state.view = me.pin ? "name" : "pin"; render(); }
