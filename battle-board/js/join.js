// Student phone page for Smart Race (answer on the phone) and Battle Board buzzer mode (one phone per team).
import { TILES, AVATARS, channelName, badName } from "./live-common.js";
import { sfx } from "./audio.js";

const TXT = {
  en: { pin: "Game PIN", name: "Your name", enter: "Enter", join: "Join", noGame: "No game found with this PIN. Check the PIN on the screen.", needName: "Type your name.", rename: "Change my name", pickAvatar: "Pick your animal",
    badName: "Please choose a different name.", connecting: "Connecting…", youreIn: "You're in!", look: "Look at the big screen. The game starts soon.", sent: "Answer sent!", wait: "Wait for the others…",
    correct: "Correct!", wrong: "Not quite", noAnswer: "Time's up", answerWas: "Correct answer", rank: "Place", pts: "points", streak: "in a row",
    end: "Game over", place: "You finished", thanks: "Well played!", kicked: "The teacher removed you from this game.", kickedName: "This name is not allowed. Join again with your real name.",
    lost: "Connection lost. Reconnecting…", playAgain: "Join another game", team: "Your team", teamRank: "Team place",
    getReady: "Get ready…", typeHere: "Type your answer", send: "Send", tapOrder: "Tap the words in the right order", clear: "Clear",
    install: "Add Smart Race to your home screen to join faster next time.", installBtn: "Add", installIos: "Tap Share, then “Add to Home Screen”.",
    prize: "Your prize", pickTeam: "Choose your team", taken: "taken", buzz: "BUZZ!", buzzWait: "Wait for the question…", buzzFirst: "You were first!", buzzAnswer: "Say your answer now",
    buzzLate: "was first", buzzOut: "Your team already answered", captain: "Team captain", buzzLocked: "Buzzers locked" },
  uz: { pin: "O‘yin PIN kodi", name: "Ismingiz", enter: "Kirish", join: "Qo‘shilish", noGame: "Bu PIN bilan o‘yin topilmadi. Ekrandagi PIN kodni tekshiring.", needName: "Ismingizni yozing.", rename: "Ismni o‘zgartirish", pickAvatar: "Hayvoningizni tanlang",
    badName: "Boshqa ism tanlang.", connecting: "Ulanmoqda…", youreIn: "Siz o‘yindasiz!", look: "Katta ekranga qarang. O‘yin tez orada boshlanadi.", sent: "Javob yuborildi!", wait: "Boshqalarni kuting…",
    correct: "To‘g‘ri!", wrong: "Noto‘g‘ri", noAnswer: "Vaqt tugadi", answerWas: "To‘g‘ri javob", rank: "O‘rin", pts: "ball", streak: "ketma-ket",
    end: "O‘yin tugadi", place: "Sizning o‘rningiz", thanks: "Barakalla!", kicked: "Ustoz sizni bu o‘yindan chiqardi.", kickedName: "Bu ismga ruxsat yo‘q. Haqiqiy ismingiz bilan qayta kiring.",
    lost: "Aloqa uzildi. Qayta ulanmoqda…", playAgain: "Boshqa o‘yinga qo‘shilish", team: "Jamoangiz", teamRank: "Jamoa o‘rni",
    getReady: "Tayyorlaning…", typeHere: "Javobingizni yozing", send: "Yuborish", tapOrder: "So‘zlarni to‘g‘ri tartibda bosing", clear: "Tozalash",
    install: "Keyingi safar tezroq kirish uchun Smart Race’ni bosh ekranga qo‘shing.", installBtn: "Qo‘shish", installIos: "“Ulashish” → “Bosh ekranga qo‘shish” ni bosing.",
    prize: "Sovg‘angiz", pickTeam: "Jamoangizni tanlang", taken: "band", buzz: "BOS!", buzzWait: "Savolni kuting…", buzzFirst: "Siz birinchisiz!", buzzAnswer: "Javobni ayting",
    buzzLate: "birinchi bo‘ldi", buzzOut: "Jamoangiz allaqachon javob berdi", captain: "Jamoa sardori", buzzLocked: "Tugmalar yopiq" },
};
let lang = "en";
try { lang = localStorage.getItem("sq.lang") || "en"; } catch {}
const T = (k) => TXT[lang][k] ?? TXT.en[k];
const app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const gapHtml = (s) => esc(s).replace(/_{2,}/g, '<span class="gap">&nbsp;</span>');
let touched = false; addEventListener("pointerdown", () => (touched = true), { once: true });
const vibrate = (ms) => { if (touched) try { navigator.vibrate?.(ms); } catch {} };
// Sounds on the phone (on by default, 🔊 button to mute).
let soundOn = true; try { soundOn = localStorage.getItem("sq.sound") !== "0"; } catch {}
const snd = (name) => { if (soundOn && touched) sfx(name); };
const sndBtn = document.createElement("button"); sndBtn.className = "snd-btn"; sndBtn.type = "button";
const drawSnd = () => { sndBtn.textContent = soundOn ? "🔊" : "🔇"; sndBtn.title = soundOn ? "Sound on" : "Sound off"; };
sndBtn.onclick = () => { soundOn = !soundOn; try { localStorage.setItem("sq.sound", soundOn ? "1" : "0"); } catch {} drawSnd(); if (soundOn) { touched = true; snd("click"); } };
drawSnd(); document.body.appendChild(sndBtn);

// Identity survives a refresh (same game).
const me = JSON.parse(sessionStorage.getItem("sq.me") || "null") || { id: "p" + Math.random().toString(36).slice(2, 10), name: "", pin: "", team: null };
const saveMe = () => sessionStorage.setItem("sq.me", JSON.stringify(me));
let client = null, ch = null, kind = null; // kind: "quiz" | "battle"
const state = { view: "pin", answered: null, q: null, timer: null, teams: null, myTeam: null, typed: "", picked: [], buzz: null, bteams: null };

document.querySelector(".lang").addEventListener("click", (e) => { const l = e.target.dataset.lang; if (l) { lang = l; try { localStorage.setItem("sq.lang", l); } catch {} drawLang(); render(state.extra); } });
function drawLang() { document.querySelectorAll(".lang button").forEach((b) => b.classList.toggle("on", b.dataset.lang === lang)); document.documentElement.lang = lang; }

const teamBadge = () => state.teams && state.myTeam != null && state.teams[state.myTeam]
  ? `<div class="team-badge" style="--c:${state.teams[state.myTeam].color}">${state.teams[state.myTeam].emoji} ${esc(T("team"))}: <b>${esc(state.teams[state.myTeam].name)}</b></div>` : "";
const send = (event, payload) => ch?.send({ type: "broadcast", event, payload });

function render(extra) {
  state.extra = extra;
  document.body.style.setProperty("--team", state.teams?.[state.myTeam]?.color || "transparent");
  const v = state.view;
  if (v === "pin") {
    app.innerHTML = `<div class="center"><img class="jlogo" src="img/mode-race.png" alt=""><div class="logo">Smart <span>Race</span></div>
      <input class="input" id="pin" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" placeholder="${esc(T("pin"))}" value="${esc(me.pin)}">
      <button class="btn" id="go">${esc(T("enter"))}</button><div class="err">${esc(extra || "")}</div>${installHint()}</div>`;
    const go = () => { const p = document.getElementById("pin").value.replace(/\D/g, ""); if (p.length !== 6) return; me.pin = p; saveMe(); connect(); };
    document.getElementById("go").onclick = go; document.getElementById("pin").onkeydown = (e) => { if (e.key === "Enter") go(); };
    document.getElementById("pin").focus(); bindInstall();
  } else if (v === "name") {
    app.innerHTML = `<div class="center"><img class="jlogo" src="img/mode-race.png" alt=""><div class="logo">Smart <span>Race</span></div><div class="muted">PIN ${esc(me.pin)}</div>
      <input class="input" id="nm" maxlength="20" autocomplete="off" placeholder="${esc(T("name"))}" value="${esc(state.draft ?? me.name)}">
      <button class="btn" id="go">${esc(T("join"))}</button><div class="err" id="err">${esc(extra || "")}</div></div>`;
    const go = () => {
      const n = document.getElementById("nm").value.replace(/\s+/g, " ").trim();
      if (!n) return (document.getElementById("err").textContent = T("needName"));
      if (badName(n)) return (document.getElementById("err").textContent = T("badName"));
      me.name = n.slice(0, 20); state.draft = null; saveMe(); state.view = "avatar"; render();
    };
    const nm = document.getElementById("nm");
    // Keep what the student typed if the screen is drawn again (reconnect, language switch).
    nm.oninput = () => (state.draft = nm.value);
    document.getElementById("go").onclick = go; nm.onkeydown = (e) => { if (e.key === "Enter") go(); };
    nm.focus(); nm.setSelectionRange(nm.value.length, nm.value.length);
  } else if (v === "avatar") {
    app.innerHTML = `<div class="center"><div class="name-tag">${esc(me.name)}</div><div class="big">${esc(T("pickAvatar"))}</div>
      <div class="avatars">${AVATARS.map((a) => `<button class="av ${me.avatar === a ? "on" : ""}" data-av="${a}">${a}</button>`).join("")}</div>
      <button class="btn ghost sm" id="back">← ${esc(T("rename"))}</button></div>`;
    app.querySelector(".avatars").onclick = (e) => { const b = e.target.closest("[data-av]"); if (!b) return; me.avatar = b.dataset.av; saveMe(); vibrate(15); snd("click"); trackMe(); };
    document.getElementById("back").onclick = () => { state.draft = me.name; me.name = ""; saveMe(); state.view = "name"; render(); };
  } else if (v === "wait") {
    app.innerHTML = `<div class="center"><div class="spinner"></div><div class="muted">${esc(extra || T("connecting"))}</div></div>`;
  } else if (v === "lobby") {
    app.innerHTML = `<div class="center"><div class="big">${esc(T("youreIn"))}</div><div class="name-tag">${me.avatar ? `<span class="my-av">${me.avatar}</span> ` : ""}${esc(me.name)}</div>${teamBadge()}<div class="muted">${esc(T("look"))}</div>
      <button class="btn ghost sm" id="rename">✏️ ${esc(T("rename"))}</button></div>`;
    document.getElementById("rename").onclick = () => { state.draft = me.name; me.name = ""; saveMe(); ch?.track({ joining: true }); state.view = "name"; render(); };
  } else if (v === "question") renderQuestion();
  else if (v === "reveal") renderReveal(extra);
  else if (v === "end") renderEnd(extra);
  else if (v === "kicked") app.innerHTML = `<div class="center"><div class="big">👋</div><div>${esc(extra === "name" ? T("kickedName") : T("kicked"))}</div><button class="btn" id="again">${esc(T("playAgain"))}</button></div>`, (document.getElementById("again").onclick = restart);
  else if (v === "bteam") renderTeamPick();
  else if (v === "buzzer") renderBuzzer();
}

/* ---------- Smart Race ---------- */
function renderQuestion() {
  const q = state.q;
  if (q.ready) {
    app.innerHTML = `<div class="center">${teamBadge()}<div class="muted">${q.idx + 1} / ${q.total}</div><div class="big">${esc(T("getReady"))}</div>${q.prompt ? `<div class="q">${esc(q.prompt)}</div>` : ""}<div class="ready-bar"><i></i></div></div>`;
    return;
  }
  if (state.answered != null) {
    const a = state.answered;
    const shown = typeof a === "number" ? `<div class="tile" style="--c:${TILES[a].color};width:120px;min-height:120px;flex:none">${TILES[a].svg}</div>` : `<div class="name-tag">${esc(a)}</div>`;
    app.innerHTML = `<div class="center">${shown}<div class="big">${esc(T("sent"))}</div><div class="muted">${esc(T("wait"))}</div></div>`;
    return;
  }
  const head = `<div class="top"><span>${q.idx + 1} / ${q.total}</span><span id="left"></span></div>${teamBadge()}
    ${q.prompt ? `<div class="q">${esc(q.prompt)}</div>` : ""}${q.text ? `<div class="ex">${gapHtml(q.text)}</div>` : ""}`;
  if (q.type === "mc" || q.type === "tf") {
    app.innerHTML = head + `<div class="tiles n${q.options.length}">${q.options.map((o, i) => `<button class="tile" style="--c:${TILES[i].color}" data-i="${i}">${TILES[i].svg}<span>${esc(o)}</span></button>`).join("")}</div>`;
    app.querySelector(".tiles").onclick = (e) => {
      const b = e.target.closest("[data-i]"); if (!b || state.answered != null) return;
      state.answered = +b.dataset.i; vibrate(30); snd("sent");
      send("answer", { id: me.id, idx: q.idx, choice: state.answered }); render();
    };
  } else if (q.type === "type") {
    app.innerHTML = head + `<div class="type-box"><input class="input" id="ans" maxlength="80" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(T("typeHere"))}" value="${esc(state.typed)}"><button class="btn" id="send">${esc(T("send"))}</button></div>`;
    const inp = document.getElementById("ans");
    inp.oninput = () => (state.typed = inp.value);
    const go = () => { const v = inp.value.trim(); if (!v || state.answered != null) return; state.answered = v; vibrate(30); snd("sent"); send("answer", { id: me.id, idx: q.idx, text: v }); render(); };
    document.getElementById("send").onclick = go; inp.onkeydown = (e) => { if (e.key === "Enter") go(); };
    inp.focus();
  } else if (q.type === "order") {
    const left = q.words.map((w, i) => i).filter((i) => !state.picked.includes(i));
    app.innerHTML = head + `<div class="order"><div class="muted tiny">${esc(T("tapOrder"))}</div>
      <div class="built">${state.picked.map((i, k) => `<button class="word on" data-back="${k}">${esc(q.words[i])}</button>`).join("") || "&nbsp;"}</div>
      <div class="pool">${left.map((i) => `<button class="word" data-w="${i}">${esc(q.words[i])}</button>`).join("")}</div>
      <div class="row2"><button class="btn ghost" id="clr" ${state.picked.length ? "" : "disabled"}>${esc(T("clear"))}</button><button class="btn" id="send" ${left.length ? "disabled" : ""}>${esc(T("send"))}</button></div></div>`;
    app.querySelector(".order").onclick = (e) => {
      const w = e.target.closest("[data-w]"), b = e.target.closest("[data-back]");
      if (w) { state.picked.push(+w.dataset.w); vibrate(10); render(); }
      if (b) { state.picked.splice(+b.dataset.back, 1); render(); }
      if (e.target.id === "clr") { state.picked = []; render(); }
      if (e.target.id === "send" && state.picked.length === q.words.length && state.answered == null) {
        state.answered = state.picked.map((i) => q.words[i]).join(" "); vibrate(30); snd("sent");
        send("answer", { id: me.id, idx: q.idx, order: state.picked }); render();
      }
    };
  }
  tickLeft();
}
function renderReveal(r) {
  const mine = r.results?.[me.id];
  const cls = !mine?.answered ? "none" : mine.ok ? "ok" : "bad";
  if (mine?.ok) { vibrate([40, 60, 40]); snd("correct"); } else { vibrate(200); snd(mine?.answered ? "wrong" : "timeUp"); }
  const myTeam = r.teams?.find((x) => x.i === state.myTeam);
  app.innerHTML = `<div class="center">${teamBadge()}<div class="res ${cls}"><div class="big">${esc(!mine?.answered ? T("noAnswer") : mine.ok ? T("correct") : T("wrong"))}</div>
    ${mine?.ok ? `<div class="pill" style="margin-top:12px">+${mine.gained}${mine.streak >= 2 ? ` · 🔥 ${mine.streak} ${esc(T("streak"))}` : ""}</div>` : ""}</div>
    ${!mine?.ok ? `<div class="why"><div class="muted">${esc(T("answerWas"))}</div><b>${esc(r.answer)}</b></div>` : ""}
    ${r.explanation ? `<div class="why">💡 ${esc(r.explanation)}</div>` : ""}
    ${mine ? `<div class="muted">${esc(T("rank"))} <b class="hi">#${mine.rank}</b> · <b class="hi">${mine.score}</b> ${esc(T("pts"))}</div>` : ""}
    ${myTeam ? `<div class="muted">${esc(T("teamRank"))} <b class="hi">#${myTeam.rank}</b></div>` : ""}</div>`;
}
function renderEnd(e) {
  const mine = e.results?.[me.id], myTeam = e.teams?.find((x) => x.i === state.myTeam);
  const rank = myTeam ? myTeam.rank : mine?.rank;
  const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : "🎉";
  const prize = myTeam ? myTeam.prize : mine?.prize;
  const prizeHtml = prize?.type ? `<div class="my-prize"><div class="muted">🎁 ${esc(T("prize"))}</div><div class="rcard ${prize.type === "dollar" ? "dollar" : "smart"}"><span class="rc-shine"></span><span class="rc-ico">${prize.type === "dollar" ? "$" : "★"}</span><b>${prize.type === "dollar" ? "Dollar Card" : "Smart Card"}</b>${prize.n > 1 ? `<span class="rc-n">×${prize.n}</span>` : ""}</div></div>` : "";
  app.innerHTML = `<div class="center"><div class="muted">${esc(T("end"))}</div><div style="font-size:72px">${medal}</div>${teamBadge()}
    ${myTeam ? `<div class="big">${esc(T("teamRank"))}: #${myTeam.rank}</div>` : ""}
    ${mine ? `<div class="${myTeam ? "" : "big"}">${esc(T("place"))}: #${mine.rank}</div><div class="pill">${mine.score} ${esc(T("pts"))} · ✓ ${mine.correct}/${e.total}</div>` : ""}
    ${prizeHtml}<div class="muted">${esc(T("thanks"))}</div><button class="btn" id="again" style="margin-top:20px">${esc(T("playAgain"))}</button>${installHint()}</div>`;
  document.getElementById("again").onclick = restart; bindInstall();
}
function tickLeft() {
  clearInterval(state.timer);
  const end = Date.now() + (state.q.remainingMs || 0);
  const draw = () => { const el = document.getElementById("left"); if (el) { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); el.textContent = "⏱ " + s; el.classList.toggle("low", s <= 5); } };
  draw(); state.timer = setInterval(draw, 300);
}

/* ---------- Battle Board buzzer ---------- */
function renderTeamPick() {
  const b = state.bteams; if (!b) { app.innerHTML = `<div class="center"><div class="spinner"></div><div class="muted">${esc(T("connecting"))}</div></div>`; return; }
  app.innerHTML = `<div class="center"><img class="jlogo" src="img/mode-board.png" alt=""><div class="logo">Battle <span>Board</span></div><div class="big" style="font-size:24px">${esc(T("pickTeam"))}</div>
    <div class="team-pick">${b.teams.map((tm, i) => { const taken = b.taken[i] && b.taken[i] !== me.id; return `<button class="tp" data-t="${i}" ${taken ? "disabled" : ""}><span>${esc(tm.avatar)}</span><b>${esc(tm.name)}</b>${taken ? `<small>${esc(T("taken"))}</small>` : ""}</button>`; }).join("")}</div></div>`;
  app.querySelector(".team-pick").onclick = (e) => { const x = e.target.closest("[data-t]"); if (!x || x.disabled) return; me.team = +x.dataset.t; saveMe(); send("claim", { id: me.id, team: me.team }); state.view = "wait"; render(); };
}
function renderBuzzer() {
  const b = state.bteams, tm = b?.teams[me.team], z = state.buzz || {};
  const out = (z.excluded || []).includes(me.team);
  let label = T("buzzWait"), cls = "idle", sub = "";
  if (z.first != null) {
    if (z.first === me.team) { label = T("buzzFirst"); sub = T("buzzAnswer"); cls = "first"; }
    else { label = `${b.teams[z.first]?.avatar || ""} ${b.teams[z.first]?.name || ""}`; sub = T("buzzLate"); cls = "late"; }
  } else if (z.open && out) { label = T("buzzOut"); cls = "late"; }
  else if (z.open) { label = T("buzz"); cls = "armed"; }
  app.innerHTML = `<div class="center buzz-wrap"><div class="team-badge" style="--c:var(--gold)">${esc(tm?.avatar || "")} ${esc(T("captain"))}: <b>${esc(tm?.name || "")}</b></div>
    <button class="buzz ${cls}" id="bz" ${z.open && !out && z.first == null ? "" : "disabled"}><span>${esc(label)}</span>${sub ? `<small>${esc(sub)}</small>` : ""}</button></div>`;
  document.getElementById("bz").onclick = () => { if (!z.open || z.first != null || out) return; vibrate(60); snd("buzz"); send("buzz", { id: me.id, team: me.team, key: z.key, at: Date.now() }); z.open = false; renderBuzzer(); };
}

/* ---------- connection ---------- */
async function connect() {
  if (!["name", "avatar"].includes(state.view)) { state.view = "wait"; render(); }
  try { const { client: getClient } = await import("./cloud.js"); client = client || (await getClient()); } catch { client = null; }
  if (!client) { state.view = "pin"; return render("Connection unavailable"); }
  leave();
  let hostSeen = false;
  ch = client.channel(channelName(me.pin), { config: { broadcast: { self: false }, presence: { key: me.id } } });
  ch.on("presence", { event: "sync" }, () => {
    const h = ch.presenceState().host?.[0]; if (!h) return;
    const first = !hostSeen; hostSeen = true; kind = h.kind === "battle" ? "battle" : "quiz";
    if (first && state.view === "wait") {
      if (kind === "battle") { state.view = "bteam"; send("hello", { id: me.id }); if (me.team != null) send("claim", { id: me.id, team: me.team }); render(); }
      else if (me.name) trackMe(); else { state.view = "name"; render(); }
    } else if (first && (state.view === "name" || state.view === "avatar")) {
      // Reconnected while the student is typing: leave the name box alone.
    }
  });
  // Smart Race events
  ch.on("broadcast", { event: "lobby" }, () => { if (kind === "quiz" && (state.view === "wait" || state.view === "lobby")) { state.view = "lobby"; render(); } });
  ch.on("broadcast", { event: "teams" }, ({ payload }) => { state.teams = payload.teams; state.myTeam = payload.assign?.[me.id] ?? null; if (["lobby", "question", "reveal"].includes(state.view)) render(state.extra); });
  ch.on("broadcast", { event: "question" }, ({ payload }) => {
    if (state.q?.idx !== payload.idx) { state.answered = null; state.typed = ""; state.picked = []; }
    const opened = state.q?.idx === payload.idx && state.q?.ready && !payload.ready;
    if (state.q?.idx !== payload.idx || opened) { vibrate(20); snd(opened ? "go" : "whoosh"); }
    state.q = payload; state.view = "question";
    // Same open question sent again (e.g. +10s): keep what the student is doing, just fix the timer.
    if (!opened && !payload.ready && document.getElementById("left")) return tickLeft();
    render();
  });
  ch.on("broadcast", { event: "reveal" }, ({ payload }) => { clearInterval(state.timer); state.view = "reveal"; render(payload); });
  ch.on("broadcast", { event: "end" }, ({ payload }) => { clearInterval(state.timer); state.view = "end"; render(payload); const myRes = payload?.results?.[me.id], myT = payload?.teams?.find((x) => x.i === state.myTeam), pz = (myT || myRes)?.prize;
    snd(myRes?.rank === 1 || myT?.rank === 1 ? "winner" : "leader"); if (pz?.type) setTimeout(() => snd(pz.type === "dollar" ? "cash" : "cardWin"), 1600); sessionStorage.removeItem("sq.me"); });
  ch.on("broadcast", { event: "kick" }, ({ payload }) => { if (payload.id === me.id) { leave(); if (payload.reason === "name") { me.name = ""; saveMe(); } state.view = "kicked"; render(payload.reason); } });
  // Battle Board buzzer events
  ch.on("broadcast", { event: "bteams" }, ({ payload }) => {
    state.bteams = payload;
    if (me.team != null && payload.taken[me.team] === me.id) { if (state.view !== "buzzer") { state.view = "buzzer"; } render(); }
    else if (me.team != null && payload.taken[me.team] && payload.taken[me.team] !== me.id) { me.team = null; saveMe(); state.view = "bteam"; render(); }
    else if (state.view === "bteam" || state.view === "wait") { state.view = "bteam"; render(); }
  });
  ch.on("broadcast", { event: "bstate" }, ({ payload }) => {
    const prev = state.buzz; state.buzz = payload;
    if (payload.open && !prev?.open && payload.first == null) { vibrate(25); snd("tickHi"); }
    if (payload.first === me.team && prev?.first !== me.team) { vibrate([80, 40, 80]); snd("correct"); }
    if (state.view === "buzzer") renderBuzzer();
  });
  ch.on("broadcast", { event: "bend" }, () => { state.view = "end"; render({ results: {}, total: 0 }); sessionStorage.removeItem("sq.me"); });
  ch.subscribe(async (status) => {
    if (status === "SUBSCRIBED") {
      await ch.track({ joining: true });
      setTimeout(() => { if (!hostSeen && state.view === "wait") { leave(); state.view = "pin"; render(T("noGame")); } }, 5000);
    }
    if ((status === "CHANNEL_ERROR" || status === "TIMED_OUT") && !["pin", "end", "kicked"].includes(state.view)) {
      // On the name screen, reconnect quietly so typing is not interrupted.
      if (!["name", "avatar"].includes(state.view)) { state.view = "wait"; render(T("lost")); }
      setTimeout(connect, 2500);
    }
  });
}
async function trackMe() {
  state.view = "wait"; render();
  await ch.track({ name: me.name, avatar: me.avatar || "" });
  send("hello", { id: me.id });
  setTimeout(() => { if (state.view === "wait") { state.view = "lobby"; render(); } }, 1500);
}
function leave() { if (ch) { try { client.removeChannel(ch); } catch {} ch = null; } }
function restart() { leave(); me.pin = ""; me.team = null; saveMe(); Object.assign(state, { view: "pin", answered: null, q: null, teams: null, myTeam: null, buzz: null, bteams: null }); render(); }

/* ---------- add to home screen ---------- */
let installEvt = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; if (state.view === "pin" || state.view === "end") render(state.extra); });
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
function installHint() {
  if (standalone()) return "";
  if (installEvt) return `<div class="install">📲 ${esc(T("install"))} <button class="btn sm" id="inst">${esc(T("installBtn"))}</button></div>`;
  if (isIos) return `<div class="install">📲 ${esc(T("install"))}<br><small>${esc(T("installIos"))}</small></div>`;
  return "";
}
function bindInstall() { const b = document.getElementById("inst"); if (b) b.onclick = async () => { installEvt.prompt(); await installEvt.userChoice; installEvt = null; render(state.extra); }; }

if ("serviceWorker" in navigator) navigator.serviceWorker.register("join-sw.js", { scope: "./join.html" }).catch(() => {});
drawLang();
const urlPin = new URLSearchParams(location.search).get("pin");
if (urlPin && /^\d{6}$/.test(urlPin) && urlPin !== me.pin) { me.pin = urlPin; me.team = null; saveMe(); connect(); }
else if (me.pin && (me.name || me.team != null)) connect();
else render();
