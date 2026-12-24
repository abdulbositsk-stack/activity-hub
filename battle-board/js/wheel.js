// Spin wheel for the projector: picks a team, a student or a number of points.
import { t } from "./i18n.js";
import { sfx } from "./audio.js";
import { esc } from "./ui.js";

const COLORS = ["#14b8a6", "#f59e0b", "#1e293b", "#f25f5c", "#0d9488", "#fbbf24", "#334155", "#fb7185", "#0f766e", "#f97316"];

// Draw a wheel with `labels`, spin it and call done(index) when it stops.
// opts: { title, sub, labels, pick (forced index, optional), auto (spin at once), onClose, actions(html) }
export function spin(opts) {
  const ov = document.createElement("div"); ov.className = "overlay wheel-ov";
  ov.innerHTML = `<div class="wheel-card"><h2>${esc(opts.title)}</h2>${opts.sub ? `<div class="muted">${esc(opts.sub)}</div>` : ""}
    <div class="wheel-wrap"><div class="wheel-pin"></div><canvas width="720" height="720"></canvas><button class="wheel-hub" data-w="spin">${esc(t("spin"))}</button></div>
    <div class="wheel-result"></div><div class="row wheel-actions" style="justify-content:center"></div></div>`;
  document.body.appendChild(ov);
  const cv = ov.querySelector("canvas"), ctx = cv.getContext("2d"), labels = opts.labels, n = labels.length;
  const seg = (Math.PI * 2) / n; let angle = 0, spinning = false;
  const draw = () => {
    ctx.clearRect(0, 0, 720, 720); ctx.save(); ctx.translate(360, 360); ctx.rotate(angle);
    labels.forEach((l, i) => {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 340, i * seg, (i + 1) * seg); ctx.closePath();
      ctx.fillStyle = COLORS[i % COLORS.length]; if (n % COLORS.length === 1 && i === n - 1) ctx.fillStyle = COLORS[3]; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 4; ctx.stroke();
      ctx.save(); ctx.rotate(i * seg + seg / 2); ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#fff"; const fs = Math.max(18, Math.min(40, 420 / Math.max(6, n)));
      ctx.font = `800 ${fs}px Inter, system-ui, sans-serif`; ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 6;
      let txt = String(l); while (ctx.measureText(txt).width > 250 && txt.length > 3) txt = txt.slice(0, -2) + "…";
      ctx.fillText(txt, 320, 0); ctx.restore();
    });
    ctx.restore();
    ctx.beginPath(); ctx.arc(360, 360, 346, 0, Math.PI * 2); ctx.lineWidth = 10; ctx.strokeStyle = "#1e293b"; ctx.stroke();
  };
  draw();
  const close = () => { ov.remove(); opts.onClose?.(); };
  const go = () => {
    if (spinning) return; spinning = true;
    ov.querySelector(".wheel-result").innerHTML = ""; ov.querySelector(".wheel-actions").innerHTML = "";
    const pick = opts.pick != null ? opts.pick : Math.floor(Math.random() * n);
    // The pin is at the top (-90°). Land the middle of segment `pick` under it, with a little jitter.
    const jitter = (Math.random() - 0.5) * seg * 0.6;
    const target = -Math.PI / 2 - (pick * seg + seg / 2) - jitter;
    const turns = 6 + Math.floor(Math.random() * 3);
    const TAU = Math.PI * 2, start = angle;
    const base = (((target - start) % TAU) - TAU) % TAU; // in (-TAU, 0]: always spin the same way
    const total = base - TAU * turns;
    const dur = 4200, t0 = performance.now(); let lastSeg = -1;
    const ease = (x) => 1 - Math.pow(1 - x, 4);
    const frame = (now) => {
      const p = Math.min(1, (now - t0) / dur); angle = start + total * ease(p); draw();
      const under = Math.floor(((-Math.PI / 2 - angle) % (Math.PI * 2) + Math.PI * 4) % (Math.PI * 2) / seg);
      if (under !== lastSeg) { lastSeg = under; sfx("wheelTick"); }
      if (p < 1) return requestAnimationFrame(frame);
      spinning = false; sfx("wheelStop");
      const res = ov.querySelector(".wheel-result"); res.innerHTML = `<div class="wheel-win">${esc(labels[pick])}</div>`;
      opts.done?.(pick, ov.querySelector(".wheel-actions"), { close, again: () => { opts.pick = null; go(); } });
    };
    requestAnimationFrame(frame);
  };
  ov.addEventListener("click", (e) => {
    if (e.target.closest('[data-w="spin"]')) return go();
    if (e.target.closest('[data-w="close"]')) return close();
  });
  if (opts.auto) setTimeout(go, 500);
  return { close };
}

// The 🎡 tool in the Battle Board top bar: pick the next team, or a student from a list.
export function wheelTool({ teams, names, saveNames, setTurn }) {
  const back = document.createElement("div"); back.className = "overlay wheel-ov";
  let tab = "teams";
  const render = () => {
    back.innerHTML = `<div class="wheel-card setup"><h2>🎡 ${esc(t("wheelTitle"))}</h2>
      <div class="seg" style="margin:6px auto 14px"><button data-tab="teams" class="${tab === "teams" ? "on" : ""}">${esc(t("wheelTeams"))}</button><button data-tab="names" class="${tab === "names" ? "on" : ""}">${esc(t("wheelNames"))}</button></div>
      ${tab === "names" ? `<textarea id="whNames" rows="8" placeholder="${esc(t("wheelNamesPh"))}">${esc(names().join("\n"))}</textarea>
        <label class="chk" style="margin-top:8px"><input type="checkbox" id="whRemove"> ${esc(t("wheelRemove"))}</label>` : `<div class="wheel-teams">${teams.map((x) => `<span class="tag">${esc(x.avatar + " " + x.name)}</span>`).join("")}</div>`}
      <div class="row" style="justify-content:center;margin-top:16px"><button class="btn ghost" data-w="close">${esc(t("close"))}</button><button class="btn gold lg" data-w="go">🎡 ${esc(t("spin"))}</button></div></div>`;
  };
  render(); document.body.appendChild(back);
  back.addEventListener("click", (e) => {
    const tb = e.target.closest("[data-tab]"); if (tb) { if (tab === "names") saveNames(readNames()); tab = tb.dataset.tab; return render(); }
    const w = e.target.closest("[data-w]")?.dataset.w;
    if (w === "close") { if (tab === "names") saveNames(readNames()); back.remove(); }
    if (w === "go") {
      if (tab === "teams") {
        back.remove();
        spin({ title: "🎡 " + t("wheelTeams"), labels: teams.map((x) => x.avatar + " " + x.name), auto: true,
          done: (i, act, ctl) => { act.innerHTML = `<button class="btn gold lg" data-ok>✓ ${esc(teams[i].name)} · ${esc(t("wheelGoes"))}</button>`; act.querySelector("[data-ok]").onclick = () => { setTurn(i); ctl.close(); }; } });
      } else {
        let list = readNames(); saveNames(list);
        if (list.length < 2) return alertNeed();
        const remove = back.querySelector("#whRemove")?.checked;
        back.remove();
        const run = () => spin({ title: "🎡 " + t("wheelNames"), labels: list, auto: true,
          done: (i, act, ctl) => {
            act.innerHTML = `<button class="btn ghost" data-again>↻ ${esc(t("spinAgain"))}</button><button class="btn gold" data-ok>${esc(t("useIt"))}</button>`;
            act.querySelector("[data-ok]").onclick = () => { if (remove) { list.splice(i, 1); saveNames(list); } ctl.close(); };
            act.querySelector("[data-again]").onclick = () => { if (remove) { list.splice(i, 1); saveNames(list); } ctl.close(); if (list.length >= 2) run(); };
          } });
        run();
      }
    }
  });
  const readNames = () => { const ta = back.querySelector("#whNames"); return ta ? ta.value.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 60) : names(); };
  const alertNeed = () => { const r = back.querySelector(".row"); if (!back.querySelector(".need")) r.insertAdjacentHTML("beforebegin", `<div class="need" style="color:#f25f5c;font-weight:700;margin-top:8px">${esc(t("wheelNeed"))}</div>`); };
}
