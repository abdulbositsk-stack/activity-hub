// Local storage for quizzes, settings, saved games and game history.
const K = {
  quizzes: "sea.quizzes.v1",
  settings: "sea.settings.v1",
  session: "sea.activeGame.v1",
  history: "sea.history.v1",
};

export function uid(p = "q") { return p + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
export const clone = (x) => JSON.parse(JSON.stringify(x));
const read = (k, fb) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

/* ---------- quiz model ----------
quiz = { id, title, level, age, topic, timer, source, createdAt, updatedAt, categories:[{ name, questions:[q] }] }
q    = { id, type:'mc'|'tf'|'open', prompt, text, options:[], answer, explanation, points, timer }
*/
export function blankQuestion(points = 100) {
  return { id: uid("q"), type: "open", prompt: "", text: "", options: [], answer: "", explanation: "", points, timer: null };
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
    level: String(raw.level || ""), age: String(raw.age || raw.ageGroup || ""), topic: String(raw.topic || ""),
    timer: clampInt(raw.timer ?? raw.defaultTimer, 5, 300, 30),
    source: raw.source || "import", createdAt: raw.createdAt || now, updatedAt: now,
    categories: raw.categories.map((c, ci) => ({
      name: String(c.name || "Category " + (ci + 1)),
      questions: (Array.isArray(c.questions) ? c.questions : []).map((q, qi) => normalizeQuestion(q, (qi + 1) * 100)),
    })),
  };
  return quiz;
}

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
  if (!["mc", "tf", "open"].includes(type)) {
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
  return {
    id: q.id || uid("q"), type, prompt: String(prompt || "").trim(), text: String(text || "").trim(),
    options, answer, explanation: String(q.explanation ?? q.note ?? "").trim(),
    points: clampInt(q.points, 0, 10000, defPoints), timer: q.timer ? clampInt(q.timer, 5, 300, null) : null,
  };
}

function clampInt(v, min, max, fb) { const n = Math.round(+v); return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(min, n)) : fb; }

export const countQuestions = (quiz) => quiz.categories.reduce((n, c) => n + c.questions.length, 0);
export const liveQuestions = (quiz) => quiz.categories.flatMap((c) => c.questions).filter((q) => (q.type === "mc" || q.type === "tf") && q.options.length >= 2 && q.options.includes(q.answer));

/* ---------- quizzes ---------- */
export const listQuizzes = () => read(K.quizzes, []);
export const getQuiz = (id) => listQuizzes().find((q) => q.id === id) || null;
export function saveQuiz(quiz) {
  quiz.updatedAt = new Date().toISOString();
  const all = listQuizzes(); const i = all.findIndex((q) => q.id === quiz.id);
  if (i >= 0) all[i] = quiz; else all.push(quiz);
  return write(K.quizzes, all);
}
export function deleteQuiz(id) { write(K.quizzes, listQuizzes().filter((q) => q.id !== id)); }

/* ---------- settings ---------- */
const DEFAULT_SETTINGS = {
  lang: "en", platformName: "", orgName: "", logo: "", fx: true, fxVolume: 0.8, musicVolume: 0.5, music: "arenaRush",
  reduceMotion: false, confetti: true, teamCount: 3, minus: true, steal: true, specials: 2, intro: true, timer: 30,
};
export function loadSettings() { return { ...DEFAULT_SETTINGS, ...read(K.settings, {}) }; }
export function saveSettings(s) { write(K.settings, s); }

/* ---------- saved game + history ---------- */
export const loadSession = () => read(K.session, null);
export const saveSession = (g) => write(K.session, g);
export const clearSession = () => localStorage.removeItem(K.session);
export const loadHistory = () => read(K.history, []);
export function addHistory(entry) { const h = loadHistory(); h.unshift(entry); write(K.history, h.slice(0, 60)); }

export function downloadJson(obj, name) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const safeName = (s) => (s || "quiz").replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "") || "quiz";
