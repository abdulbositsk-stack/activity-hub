// Smart Battle buzzer mode: one phone per team buzzes in (Supabase Realtime, same join page as Smart Quiz).
import { channelName, joinLink, joinShown } from "./live-common.js";
import { sfx } from "./audio.js";

let B = null;
export const buzzerOn = () => !!B;
export const buzzerInfo = () => B && { pin: B.pin, taken: { ...B.taken }, state: { ...B.state } };

// teams: [{name, avatar}], onChange(): redraw host screen
export async function startBuzzers(teams, onChange) {
  stopBuzzers();
  let client;
  try { client = await (await import("./cloud.js")).client(); } catch { client = null; }
  if (!client) return false;
  const pin = String(Math.floor(100000 + Math.random() * 900000));
  B = { client, pin, teams: teams.map((x) => ({ name: x.name, avatar: x.avatar })), taken: {}, online: new Set(), state: { open: false, key: null, first: null, excluded: [] }, onChange };
  const ch = client.channel(channelName(pin), { config: { broadcast: { self: false }, presence: { key: "host" } } });
  B.ch = ch;
  ch.on("presence", { event: "sync" }, () => {
    if (!B) return;
    const now = new Set(Object.keys(ch.presenceState()).filter((k) => k !== "host"));
    B.online = now; B.onChange?.();
  });
  ch.on("broadcast", { event: "hello" }, () => pushAll());
  ch.on("broadcast", { event: "claim" }, ({ payload }) => {
    if (!B) return; const t = +payload.team;
    if (!(t >= 0 && t < B.teams.length)) return;
    if (B.taken[t] && B.taken[t] !== payload.id && B.online.has(B.taken[t])) return pushAll();
    for (const k of Object.keys(B.taken)) if (B.taken[k] === payload.id) delete B.taken[k];
    B.taken[t] = payload.id; sfx("join"); pushAll(); B.onChange?.();
  });
  ch.on("broadcast", { event: "buzz" }, ({ payload }) => {
    if (!B) return; const s = B.state, t = +payload.team;
    if (!s.open || s.first != null || payload.key !== s.key || B.taken[t] !== payload.id || s.excluded.includes(t)) return;
    s.first = t; s.open = false; push("bstate", s); sfx("special"); B.onBuzz?.(t); B.onChange?.();
  });
  ch.subscribe(async (st) => { if (st === "SUBSCRIBED") await ch.track({ role: "host", kind: "battle" }); });
  return true;
}
const push = (event, payload) => B?.ch?.send({ type: "broadcast", event, payload });
function pushAll() { if (!B) return; push("bteams", { teams: B.teams, taken: B.taken }); push("bstate", B.state); }

// Open buzzers for a question (teams in `excluded` already answered wrong).
export function armBuzzers(key, excluded = []) { if (!B) return; B.state = { open: true, key, first: null, excluded: [...excluded] }; push("bstate", B.state); B.onChange?.(); }
export function lockBuzzers() { if (!B) return; B.state = { ...B.state, open: false }; push("bstate", B.state); }
export function clearBuzzers() { if (!B) return; B.state = { open: false, key: null, first: null, excluded: [] }; push("bstate", B.state); }
export const onBuzz = (fn) => { if (B) B.onBuzz = fn; };
export function stopBuzzers() {
  if (!B) return;
  push("bend", {});
  try { B.ch.untrack(); B.client.removeChannel(B.ch); } catch {}
  B = null;
}
export const teamConnected = (i) => !!(B && B.taken[i] && B.online.has(B.taken[i]));
export function joinBoxHtml(esc, t) {
  if (!B) return "";
  let qr = "";
  try { const q = window.qrcode(0, "M"); q.addData(joinLink(B.pin)); q.make(); qr = q.createSvgTag({ cellSize: 3, margin: 1, scalable: true }); } catch {}
  return `<div class="bz-join"><div class="bz-qr">${qr}</div><div><div class="tiny muted">${esc(t("bzJoin"))}</div><div class="bz-url">${esc(joinShown())}</div><div class="bz-pin">PIN <b>${B.pin.slice(0, 3)} ${B.pin.slice(3)}</b></div></div></div>`;
}
