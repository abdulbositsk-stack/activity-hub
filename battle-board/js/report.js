// Class report for a finished Smart Quiz game: Excel download.
import { downloadXlsx } from "./xlsx.js";
import { safeName } from "./store.js";

const TYPE_NAMES = { mc: "Multiple choice", tf: "True / False", type: "Type the answer", order: "Word order" };
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const sec = (ms) => Math.round(ms / 100) / 10;

// report = { title, date, mode, teams?:[{name}], players:[{id,name,team}], questions:[{n,prompt,text,type,answer,answers:{id:{val,ok,ms,pts}}}], scores:{id:score} }
export function reportSheets(r) {
  const P = r.players, Q = r.questions;
  const stats = P.map((p) => {
    const mine = Q.map((q) => q.answers[p.id]).filter(Boolean);
    const ok = mine.filter((a) => a.ok).length;
    const avg = mine.length ? mine.reduce((n, a) => n + a.ms, 0) / mine.length : 0;
    return { p, score: r.scores[p.id] || 0, ok, answered: mine.length, avg };
  }).sort((a, b) => b.score - a.score);
  const teamCol = r.mode === "teams";
  const summary = [["Rank", "Name", ...(teamCol ? ["Team"] : []), "Score", "Correct", "Answered", "Questions", "Accuracy %", "Avg time (s)"]];
  stats.forEach((s, i) => summary.push([i + 1, s.p.name, ...(teamCol ? [r.teams?.[s.p.team]?.name || ""] : []), s.score, s.ok, s.answered, Q.length, pct(s.ok, Q.length), sec(s.avg)]));

  const qs = [["#", "Question", "Type", "Correct answer", "% correct", "Correct", "Wrong", "No answer", "Avg time (s)", "Most common wrong answer"]];
  Q.forEach((q) => {
    const list = Object.values(q.answers), ok = list.filter((a) => a.ok).length;
    const wrongs = {}; list.filter((a) => !a.ok).forEach((a) => (wrongs[a.val] = (wrongs[a.val] || 0) + 1));
    const common = Object.entries(wrongs).sort((a, b) => b[1] - a[1])[0];
    qs.push([q.n, [q.prompt, q.text].filter(Boolean).join(" — "), TYPE_NAMES[q.type] || q.type, q.answer, pct(ok, P.length), ok, list.length - ok, P.length - list.length,
      list.length ? sec(list.reduce((n, a) => n + a.ms, 0) / list.length) : "", common ? `${common[0]} (${common[1]})` : ""]);
  });

  const ans = [["Name", ...Q.map((q) => "Q" + q.n)]];
  stats.forEach((s) => ans.push([s.p.name, ...Q.map((q) => { const a = q.answers[s.p.id]; return !a ? "—" : (a.ok ? "✓ " : "✗ ") + a.val; })]));

  const sheets = [
    { name: "Summary", rows: summary, widths: [7, 24, ...(teamCol ? [12] : []), 9, 9, 10, 11, 12, 13] },
    { name: "Questions", rows: qs, widths: [5, 60, 16, 30, 10, 9, 9, 11, 13, 30] },
    { name: "Answers", rows: ans, widths: [24, ...Q.map(() => 18)] },
  ];
  if (teamCol && r.teams) {
    const tr = [["Rank", "Team", "Team score (average)", "Players", "Correct answers"]];
    r.teams.map((tm, i) => {
      const ss = stats.filter((s) => s.p.team === i);
      return { name: tm.name, avg: ss.length ? Math.round(ss.reduce((n, s) => n + s.score, 0) / ss.length) : 0, n: ss.length, ok: ss.reduce((n, s) => n + s.ok, 0) };
    }).sort((a, b) => b.avg - a.avg).forEach((x, i) => tr.push([i + 1, x.name, x.avg, x.n, x.ok]));
    sheets.splice(1, 0, { name: "Teams", rows: tr, widths: [7, 16, 20, 10, 16] });
  }
  return sheets;
}

export function downloadReport(r) {
  const d = new Date(r.date || Date.now());
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  downloadXlsx(reportSheets(r), `${safeName(r.title)}_${stamp}.xlsx`);
}
