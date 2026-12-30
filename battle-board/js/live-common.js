// Shared by the host screen and the student phone page (Smart Race).
// Answer tiles: own colours and shapes.
export const TILES = [
  { color: "#0ea5a4", name: "hex", svg: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2 21 7v10l-9 5-9-5V7z"/></svg>' },
  { color: "#e8467c", name: "star", svg: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="m12 2 2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.6z"/></svg>' },
  { color: "#f59e0b", name: "heart", svg: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 21s-8-5.2-8-11.2A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8C20 15.8 12 21 12 21z"/></svg>' },
  { color: "#6366f1", name: "moon", svg: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M20 15.3A8.5 8.5 0 0 1 8.7 4 8.5 8.5 0 1 0 20 15.3z"/></svg>' },
  { color: "#22a06b", name: "leaf", svg: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M20 4C9 4 4 9 4 16v4h2v-3c2 0 9-1 12-7 1-2 2-4 2-6z"/></svg>' },
  { color: "#8b5cf6", name: "drop", svg: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2s7 7.6 7 12.5A7 7 0 0 1 5 14.5C5 9.6 12 2 12 2z"/></svg>' },
];

export const channelName = (pin) => "smartquiz-" + pin;

export function scoreFor(ms, durationMs, streak) {
  const speed = Math.max(0, Math.min(1, 1 - ms / durationMs));
  return Math.round(500 + 500 * speed) + Math.min(300, Math.max(0, streak - 1) * 100);
}

// Loose comparison for typed answers: case, extra spaces, curly quotes and end punctuation don't matter.
export const normText = (s) => String(s ?? "").toLowerCase().replace(/[’‘`´]/g, "'").replace(/[“”]/g, '"').replace(/[.!?,;:]+$/g, "").replace(/\s+/g, " ").trim();
export function typedAnswers(q) {
  return [q.answer, ...(q.accept || [])].flatMap((a) => String(a).split(/\s*\|\s*/)).map(normText).filter(Boolean);
}
export const checkTyped = (q, text) => typedAnswers(q).includes(normText(text));
// Words for "put in order" (punctuation stays attached to its word).
export const orderWords = (answer) => String(answer).trim().split(/\s+/);
export function scramble(words, seed) {
  // Same order on every phone and the projector for one question.
  const a = words.map((w, i) => [w, i]); let x = seed || 7;
  for (let i = a.length - 1; i > 0; i--) { x = (x * 9301 + 49297) % 233280; const j = Math.floor((x / 233280) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  if (a.every(([, i], k) => i === k) && a.length > 1) a.push(a.shift());
  return a.map(([w]) => w);
}

// Nickname filter: blocks rude words (English, Uzbek, Russian) and fake "teacher" names.
const BAD = ["fuck","shit","bitch","dick","cunt","pussy","asshole","bastard","nigg","whore","slut","sex","porn","penis","vagina","boob",
  "jalab","qotoq","haromi","dalbayob","dolbayob","blyat","pizd","ebat","eblan","mudak","pidor","gandon"];
const BAD_WORDS = ["sik","om","amingni","suka","xuy","huy","chmo","eshak","ahmoq","axmoq","tentak"]; // only as whole words
export function badName(name) {
  const n = " " + String(name).toLowerCase().replace(/[0@]/g, "o").replace(/[1!|]/g, "i").replace(/3/g, "e").replace(/\$/g, "s").replace(/[^a-zа-яёʻ'‘ ]/gi, "") + " ";
  return BAD.some((w) => n.includes(w)) || BAD_WORDS.some((w) => n.includes(" " + w + " ")) || /\b(teacher|ustoz|admin)\b/i.test(name);
}

// Team colours for Smart Race team mode.
export const TEAMS = [
  { name: "Red", color: "#ef4444", emoji: "🔴" },
  { name: "Blue", color: "#3b82f6", emoji: "🔵" },
  { name: "Green", color: "#22c55e", emoji: "🟢" },
  { name: "Yellow", color: "#eab308", emoji: "🟡" },
];

// ---------- Join address ----------
// SHORT_JOIN: a short address shown on the projector, e.g. "smartquiz.netlify.app". Empty = use the /join page of this site.
export const SHORT_JOIN = "";
const fullJoin = () => new URL("join.html", location.href.split("#")[0]).href;
// Link inside the QR code (full address, PIN included).
export const joinLink = (pin) => fullJoin() + "?pin=" + pin;
// Address students type by hand.
export const joinShown = () => SHORT_JOIN || new URL("../join", location.href.split("#")[0]).href.replace(/^https?:\/\//, "");

// Animals a student can pick on the phone after typing their name.
export const AVATARS = ["🐶", "🐱", "🦊", "🐼", "🐨", "🐯", "🦁", "🐸", "🐵", "🐧", "🐰", "🐻", "🐮", "🐷", "🐔", "🦄", "🐙", "🦋", "🐢", "🐬", "🦉", "🐝", "🦖", "🐳"];
