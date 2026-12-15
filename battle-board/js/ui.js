import { t } from "./i18n.js";
import { sfx } from "./audio.js";

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
// Brand logo for the corner: the teacher's own logo (Settings → Branding) or the built-in one.
export const LOGO_URL = new URL("../img/logo.svg", import.meta.url).href;
export const logoHtml = (custom) => custom ? `<img src="${esc(custom)}" alt="">` : `<img src="${LOGO_URL}" alt="Smart English Arena" class="std">`;
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let toastTimer;
export function toast(msg) {
  let el = $("#toast");
  if (!el) { el = document.createElement("div"); el.id = "toast"; el.className = "toast"; document.body.appendChild(el); }
  el.textContent = msg; el.classList.remove("hidden");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add("hidden"), 2400);
}

// Opens a modal. `build(box, close)` fills it. Returns close().
export function modal(build, { wide = false } = {}) {
  const back = document.createElement("div");
  back.className = "modal-back";
  back.innerHTML = `<div class="modal" role="dialog" aria-modal="true" ${wide ? 'style="width:min(980px,100%)"' : ""}></div>`;
  const box = back.firstChild;
  const close = () => { back.remove(); document.removeEventListener("keydown", onKey); };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  back.addEventListener("pointerdown", (e) => { if (e.target === back) close(); });
  document.addEventListener("keydown", onKey);
  $("#modalRoot").appendChild(back);
  build(box, close);
  return close;
}

export function confirmBox(message, { okText = t("done"), danger = false } = {}) {
  return new Promise((resolve) => {
    modal((box, close) => {
      box.style.width = "min(460px,100%)";
      box.innerHTML = `<p style="font-size:17px;margin:0 0 20px">${esc(message)}</p>
        <div class="row" style="justify-content:flex-end"><button class="btn ghost" data-no>${esc(t("cancel"))}</button><button class="btn ${danger ? "bad" : "primary"}" data-yes>${esc(okText)}</button></div>`;
      box.querySelector("[data-no]").onclick = () => { close(); resolve(false); };
      box.querySelector("[data-yes]").onclick = () => { close(); resolve(true); };
      box.querySelector("[data-yes]").focus();
    });
  });
}

// Renders "She ___ to school" with a styled gap.
export function exampleHtml(text) {
  return esc(text).replace(/_{2,}/g, '<span class="gap">&nbsp;</span>').replace(/\n/g, "<br>");
}

// Soft click on every button press.
document.addEventListener("click", (e) => { if (e.target.closest("button,.btn")) sfx("click"); }, true);
