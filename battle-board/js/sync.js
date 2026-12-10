// Keeps quizzes and game history in the teacher's Activity Hub account.
// Local storage stays the working copy (fast, works offline); the account is the backup
// that makes the same quizzes appear on every computer.
import * as S from "./store.js";
import { wantsShare, shareQuiz, unshareQuiz } from "./shared.js";

const state = { status: "off", email: "", listeners: new Set(), queue: Promise.resolve() };
export const syncState = () => ({ status: state.status, email: state.email });
export function onSync(fn) { state.listeners.add(fn); return () => state.listeners.delete(fn); }
function set(status) { state.status = status; state.listeners.forEach((fn) => fn(syncState())); }

let api = null; // { c, uid }

// Run cloud calls one after another so saves never overtake each other.
function enqueue(fn) {
  state.queue = state.queue.then(fn).catch((e) => { console.warn("sync", e); set("error"); });
  return state.queue;
}

const row = (q) => ({ id: q.id, title: q.title || "", data: q, deleted: false, updated_at: q.updatedAt || new Date().toISOString() });

export async function startSync() {
  let cloud;
  try { cloud = await import("./cloud.js"); } catch { return set("off"); }
  const c = await cloud.client(); if (!c) return set("off");
  const s = await cloud.session();
  if (!s) { set("signedOut"); return; }
  const { data: isTeacher } = await c.rpc("is_teacher");
  if (!isTeacher) { set("notTeacher"); return; }
  api = { c, uid: s.user.id }; state.email = s.user.email || "";
  S.hooks.quizSaved = (q) => enqueue(async () => {
    set("saving"); const { error } = await c.from("arena_quizzes").upsert(row(q)); if (error) throw error;
    // Teachers' Library: AI quizzes are shared automatically; the author can unshare.
    try { if (wantsShare(q)) await shareQuiz(q); else if (q.shared === false) await unshareQuiz(q.id); } catch (e) { console.warn("share", e); }
    set("ok");
  });
  S.hooks.quizDeleted = (id) => enqueue(async () => {
    set("saving");
    const { error } = await c.from("arena_quizzes").upsert({ id, title: "", data: {}, deleted: true, updated_at: new Date().toISOString() });
    if (error) throw error; S.clearDeleted([id]); try { await unshareQuiz(id); } catch {} set("ok");
  });
  S.hooks.historyAdded = (h) => enqueue(async () => { const { error } = await c.from("arena_history").upsert({ id: h.id, data: h }); if (error) throw error; });
  c.auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT") { stop(); set("signedOut"); } });
  await pullAndMerge();
}

function stop() { api = null; S.hooks.quizSaved = S.hooks.quizDeleted = S.hooks.historyAdded = null; }

// Two-way merge: newest copy of each quiz wins; deletions on either side are respected.
export function pullAndMerge() {
  if (!api) return Promise.resolve();
  return enqueue(async () => {
    set("saving");
    const { c } = api;
    const { data: rows, error } = await c.from("arena_quizzes").select("id,data,deleted,updated_at");
    if (error) throw error;
    const remote = new Map(rows.map((r) => [r.id, r]));
    const local = new Map(S.listQuizzes().map((q) => [q.id, q]));
    const pendingDeletes = S.deletedIds();
    const push = [];
    for (const id of pendingDeletes) push.push({ id, title: "", data: {}, deleted: true, updated_at: new Date().toISOString() });
    for (const [id, r] of remote) {
      const l = local.get(id);
      if (r.deleted) { if (l && new Date(l.updatedAt) <= new Date(r.updated_at)) S.deleteQuiz(id, { silent: true }); else if (l) push.push(row(l)); continue; }
      if (pendingDeletes.includes(id)) continue;
      if (!l || new Date(r.updated_at) > new Date(l.updatedAt || 0)) S.saveQuiz(S.normalizeQuiz({ ...r.data, id }), { silent: true });
      else if (new Date(l.updatedAt) > new Date(r.updated_at)) push.push(row(l));
    }
    for (const [id, l] of local) if (!remote.has(id) && !pendingDeletes.includes(id)) push.push(row(l));
    if (push.length) { const { error: e2 } = await c.from("arena_quizzes").upsert(push); if (e2) throw e2; }
    if (pendingDeletes.length) S.clearDeleted(pendingDeletes);

    // History: union of both sides.
    const { data: hist } = await c.from("arena_history").select("id,data").order("created_at", { ascending: false }).limit(200);
    const have = new Set((hist || []).map((h) => h.id));
    (hist || []).forEach((h) => S.addHistory(h.data, { silent: true }));
    const missing = S.loadHistory().filter((h) => !have.has(h.id)).map((h) => ({ id: h.id, data: h }));
    if (missing.length) await c.from("arena_history").upsert(missing);
    set("ok");
  });
}
