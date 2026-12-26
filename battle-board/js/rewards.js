// Prize cards (Smart Card, Dollar Card): the teacher picks them before the game,
// can hand them out during the game, and they are given to the winners at the end.
import { t } from "./i18n.js";
import { esc, modal } from "./ui.js";
import { sfx } from "./audio.js";

export const CARD_TYPES = ["smart", "dollar"];
const MEDALS = ["🥇", "🥈", "🥉"];
const DEFAULT = { places: [{ type: "dollar", n: 1 }, { type: "smart", n: 1 }, { type: "", n: 1 }], streak: true };

export function loadPrizes(saved) {
  const p = saved && Array.isArray(saved.places) ? saved : DEFAULT;
  return {
    places: [0, 1, 2].map((i) => {
      const x = p.places[i] || {};
      return { type: CARD_TYPES.includes(x.type) ? x.type : "", n: Math.max(1, Math.min(5, +x.n || 1)) };
    }),
    streak: p.streak !== false,
  };
}
export const hasPrizes = (p) => p && p.places.some((x) => x.type);
const cardName = (type) => t(type === "dollar" ? "cardDollar" : "cardSmart");

export function cardHtml(type, { n = 1, size = "", style = "" } = {}) {
  if (!type) return "";
  return `<div class="rcard ${type} ${size}" ${style ? `style="${style}"` : ""}><span class="rc-shine"></span><span class="rc-ico">${type === "dollar" ? "$" : "★"}</span><b>${esc(cardName(type))}</b>${n > 1 ? `<span class="rc-n">×${n}</span>` : ""}</div>`;
}
// Small counters for a team or player: ★2 $1
export function cardsBadge(cards) {
  if (!cards) return "";
  return CARD_TYPES.filter((k) => cards[k] > 0).map((k) => `<span class="rc-chip ${k}" title="${esc(cardName(k))}">${k === "dollar" ? "$" : "★"}${cards[k]}</span>`).join("");
}
export function addCard(holder, type, n = 1) {
  holder.cards = holder.cards || { smart: 0, dollar: 0 };
  holder.cards[type] = (holder.cards[type] || 0) + n;
}

/* ---------- setup form ---------- */
export function prizeSetupHtml(p, { streak = true } = {}) {
  const row = (x, i) => `<div class="prize-row" data-place="${i}"><span class="medal">${MEDALS[i]}</span><span class="pl">${esc(t("place" + (i + 1)))}</span>
    <div class="seg" data-pk="type"><button type="button" data-v="" class="${!x.type ? "on" : ""}">${esc(t("prizeNone"))}</button>${CARD_TYPES.map((k) => `<button type="button" data-v="${k}" class="${x.type === k ? "on" : ""}">${k === "dollar" ? "$" : "★"} ${esc(cardName(k))}</button>`).join("")}</div>
    <select data-pk="n" ${x.type ? "" : "disabled"}>${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${n === x.n ? "selected" : ""}>×${n}</option>`).join("")}</select></div>`;
  return `<div class="prize-setup" id="prizeSetup">${p.places.map(row).join("")}
    ${streak ? `<label class="switch" style="margin-top:10px"><span><b>🔥 ${esc(t("prizeStreak"))}</b><small>${esc(t("prizeStreakDesc"))}</small></span><input type="checkbox" data-pk="streak" ${p.streak ? "checked" : ""}></label>` : ""}</div>`;
}
// Wire the form; returns a function that reads the current choice.
export function bindPrizeSetup(box, p) {
  const el = box.querySelector("#prizeSetup"); if (!el) return () => p;
  el.addEventListener("click", (e) => {
    const b = e.target.closest('[data-pk="type"] button'); if (!b) return;
    const row = b.closest(".prize-row"), i = +row.dataset.place;
    p.places[i].type = b.dataset.v;
    row.querySelectorAll('[data-pk="type"] button').forEach((x) => x.classList.toggle("on", x === b));
    row.querySelector('[data-pk="n"]').disabled = !b.dataset.v;
    if (b.dataset.v) sfx(b.dataset.v === "dollar" ? "cash" : "cardWin");
  });
  el.addEventListener("change", (e) => {
    const k = e.target.dataset.pk;
    if (k === "n") p.places[+e.target.closest(".prize-row").dataset.place].n = +e.target.value;
    if (k === "streak") p.streak = e.target.checked;
  });
  return () => p;
}

/* ---------- before the game: show what can be won ---------- */
export function showcase(p, done) {
  if (!hasPrizes(p)) return done();
  const ov = document.createElement("div"); ov.className = "overlay prize-show";
  ov.innerHTML = `<div class="ps-card"><div class="ps-title">🏆 ${esc(t("prizesToday"))}</div>
    <div class="ps-row">${p.places.map((x, i) => x.type ? `<div class="ps-place" style="animation-delay:${0.25 + i * 0.35}s"><div class="medal">${MEDALS[i]}</div>${cardHtml(x.type, { n: x.n, size: "lg" })}<div class="pl">${esc(t("place" + (i + 1)))}</div></div>` : "").join("")}</div>
    ${p.streak ? `<div class="ps-note">🔥 ${esc(t("prizeStreakDesc"))}</div>` : ""}
    <div class="tiny muted" style="margin-top:14px">${esc(t("tapToStart"))}</div></div>`;
  document.body.appendChild(ov);
  sfx("prizeShow");
  p.places.forEach((x, i) => { if (x.type) setTimeout(() => sfx(x.type === "dollar" ? "cash" : "cardWin"), 350 + i * 350); });
  let gone = false;
  const end = () => { if (gone) return; gone = true; ov.remove(); done(); };
  ov.style.pointerEvents = "auto"; ov.onclick = end;
  setTimeout(end, 5200);
}

/* ---------- during the game ---------- */
export function cardFx(type, who, note = "") {
  const ov = document.createElement("div"); ov.className = "overlay card-fx";
  ov.innerHTML = `<div class="cf-wrap">${cardHtml(type, { size: "xl" })}<div class="cf-who">${esc(who)}</div>${note ? `<div class="cf-note">${esc(note)}</div>` : ""}</div>`;
  document.body.appendChild(ov);
  sfx(type === "dollar" ? "cash" : "cardWin");
  setTimeout(() => ov.remove(), 2300);
}
// Teacher hands a card to a team (or player) at any moment.
export function giveCardModal({ holders, label, onGive }) {
  let type = "smart", who = 0;
  modal((box, close) => {
    const draw = () => {
      box.innerHTML = `<h2>🎴 ${esc(t("giveCard"))}</h2><p class="muted" style="margin-top:-4px">${esc(t("giveCardSub"))}</p>
        <div class="give-cards">${CARD_TYPES.map((k) => `<button type="button" class="give-pick ${type === k ? "on" : ""}" data-type="${k}">${cardHtml(k, { size: "lg" })}</button>`).join("")}</div>
        <div class="give-who">${holders.map((h, i) => `<button type="button" class="btn ${who === i ? "primary" : "ghost"}" data-who="${i}">${esc(label(h))} ${cardsBadge(h.cards)}</button>`).join("")}</div>
        <div class="row" style="margin-top:18px;justify-content:flex-end"><button class="btn ghost" data-x="cancel">${esc(t("cancel"))}</button><button class="btn gold lg" data-x="give">🎁 ${esc(t("giveIt"))}</button></div>`;
    };
    draw();
    box.addEventListener("click", (e) => {
      const tp = e.target.closest("[data-type]"); if (tp) { type = tp.dataset.type; sfx("click"); return draw(); }
      const w = e.target.closest("[data-who]"); if (w) { who = +w.dataset.who; sfx("click"); return draw(); }
      const x = e.target.closest("[data-x]")?.dataset.x;
      if (x === "cancel") close();
      if (x === "give") { close(); onGive(who, type); }
    });
  });
}

/* ---------- at the end ---------- */
// Cards under a podium place (0 = first). Appears after the podium has risen.
export function podiumPrizeHtml(p, place) {
  const x = p?.places[place];
  return x?.type ? `<div class="pod-prize" style="animation-delay:${[3.4, 2.9, 2.5][place]}s">${cardHtml(x.type, { n: x.n })}</div>` : "";
}
// Sounds timed with the podium prizes: 3rd, then 2nd, then 1st.
export function playPodiumPrizes(p, count = 3) {
  if (!hasPrizes(p)) return;
  [2, 1, 0].forEach((i) => { const x = p.places[i]; if (x.type && i < count) setTimeout(() => sfx(x.type === "dollar" ? "cash" : "cardWin"), [3400, 2900, 2500][i] * 1); });
}
