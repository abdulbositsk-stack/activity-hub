// Shared by the host screen and the student phone page (Smart Quiz).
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
