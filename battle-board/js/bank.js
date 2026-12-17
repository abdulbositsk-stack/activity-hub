// Builds playable quizzes from the hand-written grammar bank.
import { GRAMMAR_BANK } from "./bank-data.js";
import { GRAMMAR_BANK_2 } from "./bank-data2.js";
import { uid } from "./store.js";

// CEFR level of each topic (the grammar point itself, not the class age).
const CEFR = {"be: am / is / are": "A1", "Subject pronouns": "A1", "a / an": "A1", "Possessive adjectives": "A1", "can / can’t": "A1", "Present Simple": "A1", "Present Continuous": "A1", "there is / there are": "A1", "Prepositions of place": "A1", "Past Simple": "A2", "Countable & uncountable nouns": "A2", "Comparatives": "A2", "Superlatives": "A2", "Future: will / going to": "A2", "Present Perfect basics": "A2", "Zero Conditional": "A2", "First Conditional": "B1", "Question tags": "B1", "be / have got": "A1", "Plural nouns": "A1", "this / that / these / those": "A1", "Present Simple vs Continuous": "A2", "Adverbs of frequency": "A1", "Object pronouns": "A1", "Past Simple vs Present Perfect": "B1", "used to": "B1", "Future arrangements": "A2", "Modal verbs": "B1", "Second Conditional": "B1", "Relative clauses": "B1", "Passive voice": "B1", "Reported speech": "B2", "Gerunds & infinitives": "B1", "Third Conditional": "B2", "Mixed Conditionals": "C1", "Cleft sentences": "C1", "Present Simple for work": "A1", "Articles: a / an / the": "A2", "Imperatives & requests": "A1", "Past Simple for experience": "A2", "Present Continuous for arrangements": "A2", "some / any / much / many": "A2", "Future forms": "B1", "Present Perfect": "B1", "Comparative business language": "B1", "Conditionals for negotiation": "B2", "Modal deductions": "B2", "Linking words": "B2", "Passive reporting": "C1", "Reported questions": "B2", "Participle clauses": "C1", "Inversion for emphasis": "C1", "Subjunctive & formal English": "C1", "Advanced relative clauses": "C1"};
const ORDER = ["A1", "A2", "B1", "B2", "C1"];
export const BANK = [...GRAMMAR_BANK.map((b) => ({ ...b, level: CEFR[b.topic] || "B1" })), ...GRAMMAR_BANK_2]
  .map((b, i) => ({ ...b, id: "bank_" + i }))
  .sort((a, b) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level) || a.topic.localeCompare(b.topic));
export const LEVELS = ORDER;
export { toCefr } from "./store.js";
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
