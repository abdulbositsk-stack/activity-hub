// Supabase Edge Function: generate grammar questions with Google Gemini.
// The Gemini key stays here on the server (secret GEMINI_API_KEY), never in the browser.
// Only signed-in teachers (rows in public.teachers) may call it.
//
// Deploy:  supabase functions deploy generate-quiz
// Secret:  supabase secrets set GEMINI_API_KEY=...   (or Dashboard → Edge Functions → Secrets)
// Optional secret GEMINI_MODEL to change the model.
// Optional secret ANTHROPIC_API_KEY: if Gemini fails (limit or error), Claude writes the quiz instead.
// Optional secret CLAUDE_MODEL (default claude-haiku-5-5, the cheapest).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.117.0";
import Anthropic from "npm:@anthropic-ai/sdk";

// Public (publishable) key, same as js/config.js; used only if the runtime does not provide one.
const PUBLIC_KEY = "sb_publishable_5vx3eBcCC-B7smVIgIzGTg_9MYPY4zR";
// Each model has its own free-tier limit, so on "limit" (429) we try the next one.
// Unknown names are skipped (404), so the list can safely include future/old names.
const MODELS = [...new Set([Deno.env.get("GEMINI_MODEL"), "gemini-3.8-flash", "gemini-3.6-flash", "gemini-flash-latest",
  "gemini-3.8-flash-lite", "gemini-3.6-flash-lite", "gemini-flash-lite-latest"].filter(Boolean) as string[])];
const CATEGORIES = ["Choose the Answer", "True or False", "Fill the Gap", "Word Order", "Fix the Mistake", "Use It"];
const TYPES = ["mc", "tf", "type", "order", "open"];
const LEVELS: Record<string, string> = {
  A1: "A1 (beginner: very short sentences, everyday words)",
  A2: "A2 (elementary: simple everyday situations)",
  B1: "B1 (intermediate: common topics, some complex sentences)",
  B2: "B2 (upper-intermediate: natural, varied English)",
  C1: "C1 (advanced: sophisticated, nuanced English)",
};

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

type Q = { type: string; category: string; prompt: string; text: string; options: string[]; answer: string; accept: string[]; explanation: string; difficulty: number };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  // 1) Teacher check
  const auth = req.headers.get("Authorization") ?? "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY") ?? PUBLIC_KEY, { global: { headers: { Authorization: auth } } });
  const { data: isTeacher, error: authErr } = await sb.rpc("is_teacher");
  if (authErr || !isTeacher) return json({ error: "not_teacher" }, 401);

  const key = Deno.env.get("GEMINI_API_KEY");
  const claudeKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key && !claudeKey) return json({ error: "no_key" }, 500);

  // 2) Read and clean the request
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  const level = LEVELS[String(body.level)] ? String(body.level) : "B1";
  const topic = String(body.topic ?? "").slice(0, 200).trim();
  if (!topic) return json({ error: "no_topic" }, 400);
  const age = ["Kids", "Teens", "Adults"].includes(String(body.age)) ? String(body.age) : "Teens";
  const count = Math.max(1, Math.min(30, Math.round(Number(body.count) || 10)));
  const allowed = (Array.isArray(body.types) ? body.types : ["mc", "tf", "open"]).map(String).filter((t) => TYPES.includes(t));
  const types = allowed.length ? allowed : ["mc"];
  const explainLang = body.explainLang === "uz" ? "Uzbek (Latin script)" : "simple English";
  const notes = String(body.notes ?? "").slice(0, 500);
  const avoid = (Array.isArray(body.avoid) ? body.avoid : []).map(String).slice(0, 60).map((s) => s.slice(0, 160));

  const typeRules = [
    types.includes("mc") && `- "mc": multiple choice. "options" has exactly 4 short options, all the same grammatical kind, exactly one correct. "answer" is copied exactly from "options". Category "Choose the Answer".`,
    types.includes("tf") && `- "tf": "text" is one sentence; the student decides if it is grammatically correct. "options" is ["True","False"], "answer" is "True" or "False". Mix true and false. Category "True or False".`,
    types.includes("type") && `- "type": the student TYPES the answer on a phone. "text" is one sentence with ___ for 1 to 3 missing words; "answer" is exactly the missing words; "accept" lists other fully correct spellings (e.g. contracted form "doesn't" for "does not"), else []. Only one correct answer must be possible. "options" is []. Category "Fill the Gap".`,
    types.includes("order") && `- "order": the student puts shuffled words in order. "answer" is one natural correct sentence of 4 to 10 words with normal punctuation; "text" is ""; "prompt" is "Put the words in the correct order."; there must be only one natural word order. "options" is []. Category "Word Order".`,
    types.includes("open") && `- "open": teacher checks the answer aloud. Use category "Fill the Gap" (text has ___ and answer is the missing words), "Fix the Mistake" (text has exactly one error, answer is the corrected sentence) or "Use It" (speaking/production task, answer describes what a good answer contains). "options" is [].`,
  ].filter(Boolean).join("\n");

  const makePrompt = (n: number, part: number, parts: number) => `You are an expert ESL teacher writing questions for a live classroom grammar competition.

Grammar topic: ${topic}
Level: ${LEVELS[level]}
Learners: ${age}
Number of questions: ${n}
${parts > 1 ? `This is set ${part + 1} of ${parts} written at the same time: give this set its own situations and vocabulary (set ${part + 1}: ${["school and friends", "home and family", "travel, food and shopping", "sport, hobbies and nature"][part % 4]}).\n` : ""}
Allowed question types: ${types.join(", ")} (spread them evenly)
${notes ? `Teacher's notes: ${notes}\n` : ""}${avoid.length ? `Do not repeat or closely copy these existing questions:\n${avoid.map((a) => "- " + a).join("\n")}\n` : ""}
Rules:
${typeRules}
- "prompt" is a short instruction shown on the projector, e.g. "Choose the correct form." Keep it under 12 words.
- "text" is the example sentence (use ___ for a gap). It can be "" only when the prompt alone is the question.
- Every question tests "${topic}" at ${level} level, with exactly one clearly correct answer. No trick questions, no ambiguity, natural British or American English, culturally appropriate for Uzbekistan classrooms.
- Use different names, places and situations in every question. Never reuse a sentence.
- "explanation": one short sentence in ${explainLang} explaining why the answer is correct (the rule), max 25 words.
- "difficulty": 1 (easiest) to 5 (hardest); include a spread from 1 to 5.

Return ONLY JSON in this exact shape:
{"title": "short quiz title", "questions": [{"type": "${types.join("|")}", "category": "${CATEGORIES.join("|")}", "prompt": "...", "text": "...", "options": ["..."], "answer": "...", "accept": [], "explanation": "...", "difficulty": 1}]}`;

  // 3) Write the questions. Big sets are split into parallel smaller requests, which is much faster.
  let lastErr = "", limited = 0;
  type Res = { title: string; questions: Q[]; model: string } | null;
  const write = async (prompt: string): Promise<Res> => {
    // 3) Call Gemini (try the configured model, then fall back)
    for (const model of key ? MODELS : []) {
      try {
        // Low thinking makes the reply several times faster; a model that does not take the setting is asked again without it.
        const ask = (think: boolean) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key! },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.8, ...(think ? { thinkingConfig: { thinkingLevel: "low" } } : {}) } }),
        });
        let r = await ask(true);
        if (r.status === 404) { lastErr = `model ${model} not found`; continue; }
        let data = await r.json();
        if (r.status === 400 && /think/i.test(data?.error?.message ?? "")) { r = await ask(false); data = await r.json(); }
        if (!r.ok) { lastErr = data?.error?.message ?? `HTTP ${r.status}`; if (r.status === 429) limited++; continue; }
        const text = (data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
        const parsed = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
        const questions = clean(parsed.questions ?? [], types);
        if (!questions.length) { lastErr = "empty result"; continue; }
        return { title: String(parsed.title ?? topic).slice(0, 120), questions, model };
      } catch (e) { lastErr = String(e); }
    }
    // 4) Backup: Claude (only if the ANTHROPIC_API_KEY secret is set)
    if (claudeKey) {
      const model = Deno.env.get("CLAUDE_MODEL") || "claude-haiku-5-5";
      try {
        const client = new Anthropic({ apiKey: claudeKey });
        const msg = await client.messages.create({ model, max_tokens: 8000, output_config: { effort: "low" }, messages: [{ role: "user", content: prompt }] });
        if (msg.stop_reason === "refusal") throw new Error("refused");
        const text = msg.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("");
        const m = text.match(/\{[\s\S]*\}/);
        const parsed = JSON.parse(m ? m[0] : text);
        const questions = clean(parsed.questions ?? [], types);
        if (questions.length) return { title: String(parsed.title ?? topic).slice(0, 120), questions, model };
        lastErr = "claude: empty result";
      } catch (e) {
        if (e instanceof Anthropic.RateLimitError) limited++;
        lastErr = "claude: " + (e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : String(e));
      }
    }
    return null;
  };
  const parts = Math.ceil(count / 8);
  const sizes = Array.from({ length: parts }, (_, i) => Math.floor(count / parts) + (i < count % parts ? 1 : 0));
  const results = (await Promise.all(sizes.map((n, i) => write(makePrompt(n, i, parts))))).filter(Boolean) as NonNullable<Res>[];
  if (results.length) {
    const questions = clean(results.flatMap((r) => r.questions), types).slice(0, count);
    return json({ title: results[0].title, questions, model: results[0].model });
  }
  if (limited) return json({ error: "rate_limit", detail: lastErr }, 429);
  return json({ error: "gemini_failed", detail: lastErr }, 502);
});

// Keep only well-formed questions.
function clean(list: unknown[], types: string[]): Q[] {
  const out: Q[] = [];
  const seen = new Set<string>();
  for (const raw of list as Record<string, unknown>[]) {
    if (!raw || typeof raw !== "object") continue;
    const type = String(raw.type);
    if (!types.includes(type)) continue;
    const q: Q = {
      type,
      category: type === "order" ? "Word Order" : type === "type" ? "Fill the Gap" : CATEGORIES.includes(String(raw.category)) ? String(raw.category) : type === "mc" ? "Choose the Answer" : type === "tf" ? "True or False" : "Use It",
      prompt: String(raw.prompt ?? "").trim().slice(0, 200),
      text: String(raw.text ?? "").trim().slice(0, 400),
      options: Array.isArray(raw.options) ? raw.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 6) : [],
      answer: String(raw.answer ?? "").trim(),
      accept: Array.isArray(raw.accept) ? raw.accept.map((x) => String(x).trim()).filter(Boolean).slice(0, 6) : [],
      explanation: String(raw.explanation ?? "").trim().slice(0, 300),
      difficulty: Math.max(1, Math.min(5, Math.round(Number(raw.difficulty) || 3))),
    };
    if (type === "tf") { q.options = ["True", "False"]; q.answer = /^t/i.test(q.answer) ? "True" : "False"; }
    if (type === "mc") {
      const hit = q.options.find((o) => o.toLowerCase() === q.answer.toLowerCase());
      if (!hit || new Set(q.options.map((o) => o.toLowerCase())).size !== q.options.length || q.options.length < 2) continue;
      q.answer = hit;
    }
    if (type === "open" || type === "type" || type === "order") q.options = [];
    if (type !== "type") q.accept = [];
    if (type === "type" && (!/_{2,}/.test(q.text) || q.answer.split(/\s+/).length > 4)) continue;
    if (type === "order") { q.text = ""; q.prompt = q.prompt || "Put the words in the correct order."; const n = q.answer.split(/\s+/).length; if (n < 3 || n > 14) continue; }
    if (!q.prompt || !q.answer) continue;
    const key = (q.prompt + q.text).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key); out.push(q);
  }
  return out;
}
