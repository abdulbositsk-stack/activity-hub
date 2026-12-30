// Pictures and GIFs for questions: keyword search + small cache.
const STOP = new Set("a an the and or but if then than so to of in on at by for with from up down out over under again is are was were be been being am do does did have has had will would shall should can could may might must not no yes i you he she it we they me him her us them my your his its our their this that these those there here what which who whom whose when where why how all any some each every very just also too only own same other such into about after before during while because until as".split(" "));
const cache = new Map();

// "I ___ to the cinema on Saturday." + topic "Past Simple" → "cinema saturday"
export function keywords(q, topic = "") {
  const text = [q.text, q.answer && q.type !== "tf" ? q.answer : "", q.prompt].join(" ");
  const words = (text.toLowerCase().match(/[a-z][a-z'-]{2,}/g) || []).filter((w) => !STOP.has(w) && !/^(true|false|correct|sentence|choose|word|words|answer|gap|fill|mistake|order|put|find|which|completes|form)$/.test(w));
  const uniq = [...new Set(words)].sort((a, b) => b.length - a.length).slice(0, 2);
  return uniq.length ? uniq.join(" ") : topic;
}

export async function findMedia(query, opts = {}) {
  const key = query + "|" + (opts.kind || "any") + "|" + (opts.limit || 8);
  if (cache.has(key)) return cache.get(key);
  let items = [];
  try { items = await (await import("./cloud.js")).searchMedia(query, opts); } catch {}
  cache.set(key, items);
  return items;
}

// Fill in a picture for every question that has none (used when a game starts). Runs a few at a time.
export async function autoMedia(questions, topic, onEach) {
  const todo = questions.filter((q) => !q.media && !q.noMedia);
  let i = 0;
  const worker = async () => {
    while (i < todo.length) {
      const q = todo[i++];
      const items = await findMedia(keywords(q, topic), { limit: 6 });
      if (items.length) { const pick = items[Math.floor(Math.random() * Math.min(3, items.length))]; q.media = { url: pick.url, kind: pick.kind, credit: pick.credit }; onEach?.(q); }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
}

export const mediaHtml = (m, cls = "") => m?.url ? `<figure class="q-media ${cls}"><img src="${m.url.replace(/"/g, "&quot;")}" alt="" loading="eager" referrerpolicy="no-referrer" onerror="this.closest('figure').remove()">${m.credit ? `<figcaption>${String(m.credit).replace(/[<>&]/g, "")}</figcaption>` : ""}</figure>` : "";

// Tap a question picture or GIF to see it full screen; tap again to close.
if (typeof document !== "undefined") document.addEventListener("click", (e) => {
  const z = e.target.closest(".q-zoom"); if (z) return z.remove();
  const img = e.target.closest(".q-media img"); if (!img || img.closest(".thumb")) return;
  const ov = document.createElement("div"); ov.className = "q-zoom";
  const big = document.createElement("img"); big.src = img.src; big.alt = ""; big.referrerPolicy = "no-referrer";
  ov.appendChild(big); document.body.appendChild(ov);
});
