// Builds playable quizzes from the hand-written grammar bank.
import { GRAMMAR_BANK } from "./bank-data.js";
import { uid } from "./store.js";

export const BANK = GRAMMAR_BANK.map((b, i) => ({ ...b, id: "bank_" + i }));
export const LEVELS = ["Beginner", "Elementary", "Pre-Intermediate", "Intermediate", "Upper-Intermediate", "Advanced"];
export const AGES = ["Kids", "Teens", "Adults"];

export function shuffle(arr) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const q = (points, type, prompt, text, answer, options = [], explanation = "") =>
  ({ id: uid("q"), type, prompt, text, options, answer, explanation, points, timer: null });

const EXPLAIN_PROMPTS = [
  "Why is this sentence correct? Explain the rule.",
  "Which word completes the sentence, and why?",
  "Explain the mistake in this sentence.",
  "Name the grammar point used in this sentence.",
  "Which rule does this sentence follow?",
];

export function buildBankQuiz(entry) {
  const d = entry.data, topic = entry.topic;
  const P = (i) => (i + 1) * 100;
  const choose = d.mc.map((it, i) => {
    if (it.k === "S") return q(P(i), "mc", "Which sentence is correct?", "", it.s, shuffle([it.s, it.w]));
    if (it.k === "G") return q(P(i), "mc", "Choose the word that completes the sentence.", it.g, it.a, shuffle([it.a, it.d1, it.d2]));
    return q(P(i), "tf", "True or false: this sentence is correct.", it.st, it.tf === "True" ? "True" : "False", ["True", "False"]);
  });
  const gap = d.gap.map((it, i) => q(P(i), "open", "Fill in the gap.", it.g, it.a));
  const fix = d.fix.map((it, i) => q(P(i), "open", "Find the mistake and correct it.", it.w, it.c));
  const explain = d.explain.map((it, i) => q(P(i), "open", EXPLAIN_PROMPTS[i] || EXPLAIN_PROMPTS[0], it.s, it.a));
  const use = d.use.map((it, i) => q(P(i), "open", `Make your own sentence: ${it.c}.`, "", it.a || `Any correct sentence using ${topic}.`));
  const now = new Date().toISOString();
  return {
    id: uid("quiz"), title: topic, level: entry.level, age: entry.age, topic, timer: 30, source: "bank", createdAt: now, updatedAt: now,
    categories: [
      { name: "Choose the Answer", questions: choose },
      { name: "Fill the Gap", questions: gap },
      { name: "Fix the Mistake", questions: fix },
      { name: "Explain the Rule", questions: explain },
      { name: "Use It", questions: use },
    ],
  };
}
