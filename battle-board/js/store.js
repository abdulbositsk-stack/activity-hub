// Local storage for quizzes, settings, saved games and game history.
const K = {
  quizzes: "sea.quizzes.v1",
  settings: "sea.settings.v1",
  session: "sea.activeGame.v1",
  history: "sea.history.v1",
  deleted: "sea.deleted.v1",
};

// Levels are CEFR everywhere. Old word levels (earlier versions, imports) are converted.
export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1"];
const OLD_LEVELS = { beginner: "A1", elementary: "A2", "pre-intermediate": "A2", intermediate: "B1", "upper-intermediate": "B2", advanced: "C1", c2: "C1" };
export const toCefr = (l) => CEFR_LEVELS.includes(String(l || "").toUpperCase()) ? String(l).toUpperCase() : OLD_LEVELS[String(l || "").toLowerCase()] || "";

export function uid(p = "q") { return p + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
export const clone = (x) => JSON.parse(JSON.stringify(x));
const read = (k, fb) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

/* ---------- quiz model ----------
quiz = { id, title, level, age, topic, timer, source, createdAt, updatedAt, categories:[{ name, questions:[q] }] }
q    = { id, type:'mc'|'tf'|'open'|'type'|'order', prompt, text, options:[], answer, accept:[], explanation, points, timer }
   type  = student types the answer (answer + other accepted answers in accept)
   order = student puts the words of `answer` in the right order
*/
export function blankQuestion(points = 100) {
  return { id: uid("q"), type: "open", prompt: "", text: "", options: [], answer: "", accept: [], explanation: "", points, timer: null };
}
export function blankQuiz(title) {
  const now = new Date().toISOString();
  return {
    id: uid("quiz"), title, level: "", age: "", topic: "", timer: 30, source: "manual", createdAt: now, updatedAt: now,
    categories: [1, 2, 3, 4, 5].map((n) => ({ name: "Category " + n, questions: [100, 200, 300, 400, 500].map(blankQuestion) })),
  };
}

// Turn anything (new format, old Battle Board export, AI JSON) into a clean quiz.
export function normalizeQuiz(raw) {
  if (!raw || !Array.isArray(raw.categories)) throw new Error("Missing categories");
  const now = new Date().toISOString();
  const quiz = {
    id: raw.id && String(raw.id).startsWith("quiz_") ? raw.id : uid("quiz"),
    title: String(raw.title || "Quiz"),
    level: toCefr(raw.level), age: String(raw.age || raw.ageGroup || ""), topic: String(raw.topic || ""),
    timer: clampInt(raw.timer ?? raw.defaultTimer, 5, 300, 30),
    source: raw.source || "import", createdAt: raw.createdAt || now, updatedAt: now,
    categories: raw.categories.map((c, ci) => ({
      name: String(c.name || "Category " + (ci + 1)),
      questions: (Array.isArray(c.questions) ? c.questions : []).map((q, qi) => normalizeQuestion(q, (qi + 1) * 100)),
    })),
  };
  return quiz;
}

export const QTYPES = ["mc", "tf", "open", "type", "order"];
export function normalizeQuestion(q, defPoints = 100) {
  q = q || {};
  let prompt = q.prompt, text = q.text;
  if (prompt == null) {
    // Old format: "Instruction\nExample sentence"
    const parts = String(q.question || "").split(/\n+/);
    prompt = parts[0] || ""; text = parts.slice(1).join("\n");
  }
  let options = Array.isArray(q.options) ? q.options.map((o) => String(o).replace(/^\s*[A-D][.)]\s+/, "").trim()).filter(Boolean) : [];
  let answer = String(q.answer ?? "").trim();
  let type = q.type;
  if (!QTYPES.includes(type)) {
    const low = options.map((o) => o.toLowerCase());
    if (options.length === 2 && low.includes("true") && low.includes("false")) type = "tf";
    else if (options.length >= 2) type = "mc";
    else type = "open";
  }
  if (type === "tf") {
    options = ["True", "False"];
    answer = /^(t|true|to‘g‘ri|yes)$/i.test(answer) ? "True" : "False";
  }
  if (type === "mc") {
    // Accept answer given as a letter or an index
    const m = answer.match(/^([A-F])$/i);
    if (m && !options.some((o) => o.toLowerCase() === answer.toLowerCase())) answer = options["ABCDEF".indexOf(m[1].toUpperCase())] || answer;
    if (/^\d+$/.test(answer) && options[+answer]) answer = options[+answer];
    if (!options.includes(answer)) {
      const hit = options.find((o) => o.toLowerCase() === answer.toLowerCase());
      if (hit) answer = hit; else if (answer) options.push(answer);
    }
  }
  if (type === "type" || type === "order" || type === "open") options = [];
  const accept = type === "type" && Array.isArray(q.accept) ? q.accept.map((x) => String(x).trim()).filter(Boolean).slice(0, 10) : [];
  return {
    id: q.id || uid("q"), type, prompt: String(prompt || "").trim(), text: String(text || "").trim(),
    options, answer, accept,
    ...(q.media?.url && /^https:\/\//.test(q.media.url) ? { media: { url: String(q.media.url), kind: q.media.kind === "gif" ? "gif" : "photo", credit: String(q.media.credit || "").slice(0, 120) } } : {}),
    ...(q.noMedia ? { noMedia: true } : {}), explanation: String(q.explanation ?? q.note ?? "").trim(),
    points: clampInt(q.points, 0, 10000, defPoints), timer: q.timer ? clampInt(q.timer, 5, 300, null) : null,
  };
}

function clampInt(v, min, max, fb) { const n = Math.round(+v); return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(min, n)) : fb; }

export const countQuestions = (quiz) => quiz.categories.reduce((n, c) => n + c.questions.length, 0);
// Questions that work on phones. Optional: short gap-fill answers become "type the answer",
// corrected sentences ("Fix the Mistake") become "put the words in order".
export function liveQuestions(quiz, { gapAsType = false, fixAsOrder = false } = {}) {
  const out = [];
  for (const c of quiz.categories) for (const q of c.questions) {
    if ((q.type === "mc" || q.type === "tf") && q.options.length >= 2 && q.options.includes(q.answer)) out.push(q);
    else if (q.type === "type" && q.answer) out.push(q);
    else if (q.type === "order" && q.answer.trim().split(/\s+/).length >= 3) out.push(q);
    else if (q.type === "open" && gapAsType && /___/.test(q.text) && q.answer && q.answer.split(/\s+/).length <= 4 && !/[\/(]|\bor\b/i.test(q.answer))
      out.push({ ...q, type: "type", prompt: q.prompt || "Type the missing word(s)." });
    else if (q.type === "open" && fixAsOrder && (/fix|mistake|xato/i.test(c.name) || /^find the mistake/i.test(q.prompt)) && q.answer.split(/\s+/).length >= 4 && q.answer.split(/\s+/).length <= 12)
      out.push({ ...q, type: "order", prompt: "Put the words in the correct order.", text: "" });
  }
  return out;
}
export const liveCount = (quiz) => liveQuestions(quiz, { gapAsType: true, fixAsOrder: true }).length;

/* ---------- quizzes ---------- */
export const listQuizzes = () => read(K.quizzes, []).map((q) => (q.level && !CEFR_LEVELS.includes(q.level) ? { ...q, level: toCefr(q.level) } : q));
export const getQuiz = (id) => listQuizzes().find((q) => q.id === id) || null;
// Cloud sync hooks (set by sync.js when the teacher is signed in).
export const hooks = { quizSaved: null, quizDeleted: null, historyAdded: null };
export function saveQuiz(quiz, { silent = false } = {}) {
  if (!silent) quiz.updatedAt = new Date().toISOString();
  const all = listQuizzes(); const i = all.findIndex((q) => q.id === quiz.id);
  if (i >= 0) all[i] = quiz; else all.push(quiz);
  const ok = write(K.quizzes, all);
  if (!silent) hooks.quizSaved?.(quiz);
  return ok;
}
export function deleteQuiz(id, { silent = false } = {}) {
  write(K.quizzes, listQuizzes().filter((q) => q.id !== id));
  if (!silent) { const d = read(K.deleted, []); if (!d.includes(id)) d.push(id); write(K.deleted, d.slice(-500)); hooks.quizDeleted?.(id); }
}
export const deletedIds = () => read(K.deleted, []);
export const clearDeleted = (ids) => write(K.deleted, deletedIds().filter((x) => !ids.includes(x)));

/* ---------- settings ---------- */
const DEFAULT_SETTINGS = {
  lang: "en", platformName: "", orgName: "", logo: "", fx: true, fxVolume: 0.8, musicVolume: 0.5, music: "arenaRush",
  reduceMotion: false, confetti: true, teamCount: 3, minus: true, steal: true, specials: 3, wheelNames: [], intro: true, timer: 30,
};
export function loadSettings() { return { ...DEFAULT_SETTINGS, ...read(K.settings, {}) }; }
export function saveSettings(s) { write(K.settings, s); }

/* ---------- saved game + history ---------- */
export const loadSession = () => read(K.session, null);
export const saveSession = (g) => write(K.session, g);
export const clearSession = () => localStorage.removeItem(K.session);
export const loadHistory = () => read(K.history, []);
export function addHistory(entry, { silent = false } = {}) {
  const h = loadHistory(); if (h.some((x) => x.id === entry.id)) return;
  h.unshift(entry); h.sort((a, b) => String(b.date).localeCompare(String(a.date))); write(K.history, h.slice(0, 200));
  if (!silent) hooks.historyAdded?.(entry);
}

export function downloadJson(obj, name) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const safeName = (s) => (s || "quiz").replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "") || "quiz";
