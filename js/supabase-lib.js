// Loads supabase-js from this site (vendor/supabase.js), so the Hub keeps working
// when a public CDN is slow or blocked. Falls back to the CDN if the file is missing.
const LOCAL = new URL("../vendor/supabase.js", import.meta.url).href;
const CDN = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.0/+esm";
let lib = null;
export async function createClient(url, key, options) {
  if (!lib) {
    if (!window.supabase?.createClient) {
      try {
        await new Promise((ok, no) => { const s = document.createElement("script"); s.src = LOCAL; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
      } catch {}
    }
    lib = window.supabase?.createClient ? window.supabase : await import(CDN);
  }
  return lib.createClient(url, key, options);
}
