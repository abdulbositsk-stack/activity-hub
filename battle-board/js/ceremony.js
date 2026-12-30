// Award ceremony at the end of a game: 3rd place, then 2nd, then (after a longer drum roll) the champion.
// Each place shows its name, avatar, score and the prize card it receives.
import { t } from "./i18n.js";
import { esc } from "./ui.js";
import { sfx, playFanfare } from "./audio.js";
import { cardHtml } from "./rewards.js";

const MEDAL = ["🥇", "🥈", "🥉"];
const cardName = (type) => t(type === "dollar" ? "cardDollar" : "cardSmart");

// places: [{ name, avatar, sub, score }] for 1st, 2nd, 3rd (may be shorter).
// prizes: the game's prize settings ({ places: [{ type, n }] }) or null.
// footer: HTML shown when the ceremony ends; onEnd(box) runs then (bind buttons there).
// onChampion runs when 1st place appears (confetti, tell the phones).
export function ceremony(box, { places, prizes, footer = "", onEnd, onChampion, music = true, reduceMotion = false }) {
  const prizeOf = (k) => (prizes?.places?.[k]?.type ? prizes.places[k] : null);
  const ped = (k) => {
    const p = places[k]; if (!p) return "";
    const pz = prizeOf(k);
    return `<div class="cer-place p${k + 1}" data-k="${k}">
      <div class="cer-who">
        <div class="cer-medal">${MEDAL[k]}</div>
        ${p.avatar ? `<div class="cer-av">${esc(p.avatar)}</div>` : ""}
        <div class="cer-nm">${esc(p.name)}</div>
        ${p.sub ? `<div class="cer-sub">${esc(p.sub)}</div>` : ""}
        <div class="cer-pts">${p.score} ${esc(t("pts"))}</div>
      </div>
      <div class="cer-block"><span>${k + 1}</span></div>
      ${pz ? `<div class="cer-prize">${cardHtml(pz.type, { n: pz.n, size: k === 0 ? "lg" : "" })}</div>` : ""}
    </div>`;
  };
  box.innerHTML = `<div class="cer ${reduceMotion ? "still" : ""}">
    <div class="cer-lights"><i></i><i></i><i></i></div>
    <div class="cer-title">🏆 ${esc(t("cerTitle"))}</div>
    <div class="cer-call" id="cerCall">&nbsp;</div>
    <div class="cer-stage">${ped(1)}${ped(0)}${ped(2)}</div>
    <div class="cer-foot" hidden>${footer}</div>
    <button class="btn sm ghost cer-skip" type="button">⏭ ${esc(t("cerSkip"))}</button>
  </div>`;
  const cer = box.querySelector(".cer"), call = box.querySelector("#cerCall");
  const timers = [];
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  const say = (txt, cls = "") => { call.className = "cer-call " + cls; call.textContent = txt; void call.offsetWidth; call.classList.add("in"); };
  let ended = false, champ = false;
  const champion = () => { if (champ) return; champ = true; onChampion?.(); };
  const end = () => {
    if (ended) return; ended = true; timers.forEach(clearTimeout);
    cer.querySelectorAll(".cer-place").forEach((x) => x.classList.add("on", "prized"));
    champion();
    const f = cer.querySelector(".cer-foot"); f.hidden = false; cer.querySelector(".cer-skip").remove();
    if (places[0]) say(`${MEDAL[0]} ${t("cerChampion")}: ${places[0].name}`, "gold");
    onEnd?.(box);
  };
  cer.querySelector(".cer-skip").onclick = end;

  // Timeline. Places that do not exist are skipped.
  let ms = 700;
  [2, 1].forEach((k) => {
    if (!places[k]) return;
    const p = places[k], pz = prizeOf(k);
    at(ms, () => { say(t(k === 2 ? "cerThird" : "cerSecond")); sfx("drumroll"); });
    at(ms + 1700, () => { cer.querySelector(`.cer-place[data-k="${k}"]`).classList.add("on"); sfx("leader"); say(`${MEDAL[k]} ${p.name}`, "who"); });
    if (pz) at(ms + 2600, () => { cer.querySelector(`.cer-place[data-k="${k}"]`).classList.add("prized"); sfx(pz.type === "dollar" ? "cash" : "cardWin"); say(`🎁 ${p.name} · ${pz.n > 1 ? pz.n + " × " : ""}${cardName(pz.type)}`, "prize"); });
    ms += pz ? 4300 : 3300;
  });
  if (places[0]) {
    const p = places[0], pz = prizeOf(0);
    at(ms, () => { say(t("cerFirst"), "suspense"); cer.classList.add("dim"); sfx("drumroll"); });
    at(ms + 1500, () => sfx("drumroll"));
    at(ms + 3000, () => {
      cer.classList.remove("dim"); cer.classList.add("champ");
      cer.querySelector('.cer-place[data-k="0"]').classList.add("on");
      sfx("winner"); if (music) setTimeout(playFanfare, 1200);
      say(`${MEDAL[0]} ${p.name}!`, "gold"); champion();
    });
    if (pz) at(ms + 4300, () => { cer.querySelector('.cer-place[data-k="0"]').classList.add("prized"); sfx(pz.type === "dollar" ? "cash" : "cardWin"); say(`🎁 ${p.name} · ${pz.n > 1 ? pz.n + " × " : ""}${cardName(pz.type)}`, "prize gold"); });
    ms += pz ? 6200 : 5000;
  }
  at(ms, end);
  return { end, stop: () => timers.forEach(clearTimeout) };
}
