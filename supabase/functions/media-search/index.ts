// Supabase Edge Function: find a fun, classroom-safe GIF or photo for a quiz question.
// GIFs: GIPHY (secret GIPHY_API_KEY, rating "g"). Backup: Openverse photos (no key, open licences).
// Only signed-in teachers may call it.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.117.0";

const PUBLIC_KEY = "sb_publishable_5vx3eBcCC-B7smVIgIzGTg_9MYPY4zR";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
type Item = { url: string; thumb: string; kind: "gif" | "photo"; w: number; h: number; credit: string; link: string };

async function giphy(q: string, limit: number, key: string): Promise<Item[]> {
  const u = `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(key)}&q=${encodeURIComponent(q)}&limit=${limit}&rating=g&lang=en&bundle=messaging_non_clips`;
  const r = await fetch(u); if (!r.ok) return [];
  const d = await r.json();
  return (d.data ?? []).map((g: any) => {
    const f = g.images?.downsized_medium ?? g.images?.downsized ?? g.images?.original, t = g.images?.fixed_width_small ?? g.images?.fixed_width;
    return { url: f?.url, thumb: t?.url ?? f?.url, kind: "gif", w: +f?.width || 0, h: +f?.height || 0, credit: "GIPHY", link: g.url } as Item;
  }).filter((x: Item) => x.url);
}
async function openverse(q: string, limit: number): Promise<Item[]> {
  const u = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=${limit}&mature=false&license_type=commercial,modification&extension=jpg,png,gif`;
  const r = await fetch(u, { headers: { "User-Agent": "SmartEnglishArena/1.0" } }); if (!r.ok) return [];
  const d = await r.json();
  return (d.results ?? []).map((p: any) => ({ url: p.url, thumb: p.thumbnail ?? p.url, kind: "photo", w: p.width || 0, h: p.height || 0,
    credit: [p.creator, (p.license ?? "").toUpperCase() && `CC ${String(p.license).toUpperCase()}`].filter(Boolean).join(" · "), link: p.foreign_landing_url } as Item)).filter((x: Item) => x.url);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY") ?? PUBLIC_KEY, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: isTeacher, error } = await sb.rpc("is_teacher");
  if (error || !isTeacher) return json({ error: "not_teacher" }, 401);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  const q = String(body.q ?? "").replace(/[^\p{L}\p{N} '\-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!q) return json({ items: [] });
  const limit = Math.max(1, Math.min(24, Number(body.limit) || 8));
  const want = body.kind === "photo" ? "photo" : body.kind === "gif" ? "gif" : "any";
  const key = Deno.env.get("GIPHY_API_KEY");
  let items: Item[] = [];
  try {
    if (want !== "photo" && key) items = await giphy(q, limit, key);
    if (items.length < limit && want !== "gif") items = items.concat(await openverse(q, limit - items.length));
  } catch (e) { return json({ error: "search_failed", detail: String(e) }, 502); }
  return json({ items, gif: !!key });
});
