// Connection to the Activity Hub Supabase project (same login as Activity Hub).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "../../js/config.js";

let sb = null;
// The real backend asks teachers to log in (test doubles leave this out).
export const requiresLogin = true;
export async function client() {
  if (!SUPABASE_URL) return null;
  if (!sb) {
    const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.0/+esm");
    sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return sb;
}

export async function session() {
  const c = await client(); if (!c) return null;
  const { data } = await c.auth.getSession();
  return data.session || null;
}

// Calls the generate-quiz Edge Function. Throws Error(code) on failure.
export async function generateQuestions(params) {
  const c = await client(); if (!c) throw new Error("no_backend");
  const s = await session(); if (!s) throw new Error("not_signed_in");
  const { data, error } = await c.functions.invoke("generate-quiz", { body: params });
  if (error) {
    let code = "network";
    try { const b = await error.context?.json?.(); code = b?.error || code; } catch {}
    throw new Error(code);
  }
  return data;
}

// Finds GIFs/photos for a question (media-search Edge Function). Returns [] when offline or not a teacher.
export async function searchMedia(q, { limit = 8, kind = "any" } = {}) {
  const c = await client(); if (!c) return [];
  const s = await session(); if (!s) return [];
  const { data, error } = await c.functions.invoke("media-search", { body: { q, limit, kind } });
  if (error) return [];
  return data?.items || [];
}

export async function signIn(email, password) {
  const c = await client(); if (!c) throw new Error("no_backend");
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.session;
}
export async function signOut() { const c = await client(); if (c) await c.auth.signOut(); }
export async function isTeacher() { const c = await client(); if (!c) return false; const { data } = await c.rpc("is_teacher"); return !!data; }
