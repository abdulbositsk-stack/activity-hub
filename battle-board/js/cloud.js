// Connection to the Activity Hub Supabase project (same login as Activity Hub).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "../../js/config.js";
import { createClient } from "../../js/supabase-lib.js";

let sb = null, sbP = null;
// The real backend asks teachers to log in (test doubles leave this out).
export const requiresLogin = true;
export async function client() {
  if (!SUPABASE_URL) return null;
  if (!sb) {
    sbP = sbP || createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    sb = await sbP;
    // Back from Google sign-in: read the session from the address, then tidy the address.
    if (/access_token|error_description/.test(location.hash)) {
      await sb.auth.getSession();
      history.replaceState(null, "", location.pathname + "#/");
    }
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
// Google sign-in: goes to Google and comes back to this page. The teachers list still decides access.
export async function signInGoogle() {
  const c = await client(); if (!c) throw new Error("no_backend");
  const { error } = await c.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: "select_account" } },
  });
  if (error) throw error;
}

export async function signOut() { const c = await client(); if (c) await c.auth.signOut(); }
export async function isTeacher() { const c = await client(); if (!c) return false; const { data } = await c.rpc("is_teacher"); return !!data; }
