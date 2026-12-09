// Connection to the Activity Hub Supabase project (same login as Activity Hub).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "../../js/config.js";

let sb = null;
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
