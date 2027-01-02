import { SUPABASE_URL, SUPABASE_ANON_KEY, TELEGRAM_URL, PLAY_ORIGIN } from "./config.js";
import { imageToThumb, autoThumb, coverHtml, thumbSrc } from "./thumbs.js";

const api = await import(SUPABASE_URL && SUPABASE_ANON_KEY ? "./backend-supabase.js" : "./backend-local.js");

const $app = document.getElementById("app");
const $nav = document.getElementById("nav");
const BASE = new URL(".", location.href.split("#")[0]);
const PLAY_CACHE = "activity-hub-play";

export const CATEGORIES = [
  { id: "game", label: "O'yin", icon: "🎮" },
  { id: "activity", label: "Faoliyat", icon: "🧩" },
  { id: "quiz", label: "Test / Viktorina", icon: "❓" },
  { id: "material", label: "Material", icon: "📚" },
  { id: "other", label: "Boshqa", icon: "📁" },
];
const KIND_LABEL = { link: "Havola", bundle: "HTML / ZIP", pdf: "PDF" };
const SOURCE_LABEL = { netlify: "Netlify", vercel: "Vercel", drive: "Google Drive", web: "Veb", html: "HTML", zip: "ZIP", pdf: "PDF" };
const TEXT_EXT = ["html", "htm", "css", "js", "mjs", "json", "txt", "svg", "md", "xml", "csv"];
const MIME = {
  html: "text/html", htm: "text/html", css: "text/css", js: "text/javascript", mjs: "text/javascript",
  json: "application/json", txt: "text/plain", svg: "image/svg+xml", md: "text/markdown", xml: "application/xml", csv: "text/csv",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", ico: "image/x-icon",
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", mp4: "video/mp4", webm: "video/webm",
  woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf", pdf: "application/pdf", wasm: "application/wasm",
};

let user = null;

// ---------- yordamchilar ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ext = (p) => (p.split(".").pop() || "").toLowerCase();
const mimeOf = (p) => (MIME[ext(p)] || "application/octet-stream") + (TEXT_EXT.includes(ext(p)) ? ";charset=utf-8" : "");
const isText = (p) => TEXT_EXT.includes(ext(p));
const cat = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1];
const OYLAR = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const fmtDate = (s) => { const d = s ? new Date(s) : null; return d && !isNaN(d) ? `${d.getDate()}-${OYLAR[d.getMonth()]}, ${d.getFullYear()}` : ""; };

// Kutubxonalar faqat kerak bo'lganda yuklanadi (sahifa tezroq ochiladi)
const loaded = {};
function loadScript(src) {
  return (loaded[src] ||= new Promise((ok, no) => {
    const el = document.createElement("script"); el.src = src; el.onload = ok;
    el.onerror = () => { delete loaded[src]; no(new Error("Kutubxonani yuklab bo'lmadi")); };
    document.head.appendChild(el);
  }));
}
const vendor = (f) => new URL("vendor/" + f, BASE).href;
const needZip = () => (window.JSZip ? Promise.resolve() : loadScript(vendor("jszip.min.js")));
function needEditor() {
  if (!document.getElementById("cm-css")) document.head.insertAdjacentHTML("beforeend", `<link id="cm-css" rel="stylesheet" href="${vendor("codemirror.css")}">`);
  return window.CodeMirror ? Promise.resolve() : loadScript(vendor("codemirror.js"));
}

// Kim tahrirlay oladi: muallif yoki admin (bazadagi qoidalar ham shunday)
const canEdit = (item) => !!user && (user.isAdmin || (!!item.created_by && item.created_by.toLowerCase() === user.email));

// Tasdiqlash oynasi (brauzerning confirm() o'rniga)
function confirmBox(text, { ok = "Ha", danger = false } = {}) {
  return new Promise((resolve) => {
    const m = document.createElement("div");
    m.className = "cmodal";
    m.innerHTML = `<div class="cbox card pad" role="dialog" aria-modal="true"><p>${esc(text)}</p>
      <div class="actions"><button class="btn" data-v="0">Bekor qilish</button><button class="btn ${danger ? "danger solid" : "primary"}" data-v="1">${esc(ok)}</button></div></div>`;
    const done = (v) => { m.remove(); document.removeEventListener("keydown", key); resolve(v); };
    const key = (e) => { if (e.key === "Escape") done(false); if (e.key === "Enter") done(true); };
    m.onclick = (e) => { if (e.target === m) done(false); const b = e.target.closest("[data-v]"); if (b) done(b.dataset.v === "1"); };
    document.addEventListener("keydown", key);
    document.body.appendChild(m);
    m.querySelector('[data-v="1"]').focus();
  });
}

// Sevimlilar va yaqinda ochilganlar (shu brauzerda, har bir ustoz uchun alohida)
const store = {
  key: (k) => `hub.${k}.${user?.email || "guest"}`,
  get(k) { try { return JSON.parse(localStorage.getItem(this.key(k))) || []; } catch { return []; } },
  set(k, v) { try { localStorage.setItem(this.key(k), JSON.stringify(v)); } catch {} },
};
const isFav = (id) => store.get("fav").includes(id);
function toggleFav(id) { const f = store.get("fav"); store.set("fav", f.includes(id) ? f.filter((x) => x !== id) : [id, ...f]); return !f.includes(id); }
function addRecent(id) { store.set("recent", [id, ...store.get("recent").filter((x) => x !== id)].slice(0, 8)); }

// O'chirilishi kutilayotganlar: 6 soniya ichida "Bekor qilish" mumkin
const pendingDelete = new Map();

// Kartochka muqovasi: generatsiya qilingan muqova ustida rasm (rasm ochilmasa olib tashlanadi)
function thumbHtml(item) {
  const c = cat(item.category);
  const src = thumbSrc(item);
  const vid = itemVideo(item);
  return `<div class="thumb c-${c.id}">${coverHtml(item, c.icon)}${src ? `<img src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}${vid ? `<span class="tile-video" data-video="${vid}">▶ Video</span>` : ""}</div>`;
}
// Ochilmagan rasmlarni yashiradi (masalan, Drive fayli yopiq bo'lsa)
document.addEventListener("error", (e) => {
  if (e.target.tagName === "IMG" && e.target.parentElement?.classList.contains("thumb")) e.target.remove();
}, true);

function toast(msg, isError, action) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  if (action) {
    const b = document.createElement("button");
    b.className = "toast-act"; b.textContent = action.label;
    b.onclick = () => { t.hidden = true; action.run(); };
    t.append(" ", b);
  }
  t.className = "toast" + (isError ? " error" : "");
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.hidden = true), action ? 6000 : isError ? 6000 : 2500);
}

function detectSource(url) {
  const h = (() => { try { return new URL(url).hostname; } catch { return ""; } })();
  if (h.endsWith("netlify.app") || h.endsWith("netlify.com")) return "netlify";
  if (h.endsWith("vercel.app")) return "vercel";
  if (h.includes("drive.google.com") || h.includes("docs.google.com")) return "drive";
  return "web";
}

// Google Drive havolasini sayt ichida ko'rsatiladigan ko'rinishga keltiradi
function embedUrl(url) {
  const m = url.match(/drive\.google\.com\/file\/d\/([^/]+)/) || url.match(/drive\.google\.com\/open\?id=([^&]+)/);
  if (m) return `https://drive.google.com/file/d/${m[1]}/preview`;
  const d = url.match(/docs\.google\.com\/(document|presentation|spreadsheets)\/d\/([^/]+)/);
  if (d) return `https://docs.google.com/${d[1]}/d/${d[2]}/preview`;
  const f = url.match(/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([^/?]+)/);
  if (f) return `https://drive.google.com/embeddedfolderview?id=${f[1]}#grid`;
  return url;
}

function playUrl(id, path) {
  const enc = path.split("/").map(encodeURIComponent).join("/");
  return new URL(`play/${id}/${enc}`, BASE).href;
}

// Paket (HTML/ZIP) fayllarini Service Worker keshiga yozadi
async function stageBundle(item) {
  const cache = await caches.open(PLAY_CACHE);
  await Promise.all(
    (item.files || []).map(async (f) => {
      const blob = await api.getFile(item.id, f.path);
      await cache.put(playUrl(item.id, f.path), new Response(blob, { headers: { "content-type": mimeOf(f.path) } }));
    })
  );
}

// Xavfsiz ochish: o'yin fayllari alohida saytga (PLAY_ORIGIN) yuboriladi va o'sha yerda ochiladi.
// Shunda yuklangan o'yin Hub'dagi login sessiyasiga yeta olmaydi.
async function bundleFiles(item, overrides = {}) {
  return Promise.all((item.files || []).map(async (f) => ({
    path: f.path, type: mimeOf(f.path),
    buf: f.path in overrides ? new TextEncoder().encode(overrides[f.path]).buffer : await (await api.getFile(item.id, f.path)).arrayBuffer(),
  })));
}
function sendToPlayHost(win, item, filesPromise) {
  return new Promise((resolve, reject) => {
    const onMsg = async (e) => {
      if (e.origin !== PLAY_ORIGIN || e.source !== win || e.data?.type !== "play-ready") return;
      removeEventListener("message", onMsg); clearTimeout(timer);
      try {
        const files = await filesPromise;
        win.postMessage({ type: "stage", id: item.id, entry: item.entry, files }, PLAY_ORIGIN, files.map((f) => f.buf));
        resolve();
      } catch (err) { reject(err); }
    };
    addEventListener("message", onMsg);
    const timer = setTimeout(() => { removeEventListener("message", onMsg); reject(new Error("O'yin ochiladigan sayt javob bermadi")); }, 20000);
  });
}
function playHostFrame(box, item, overrides) {
  const files = bundleFiles(item, overrides);
  box.innerHTML = `<iframe allow="fullscreen; autoplay; clipboard-write"></iframe>`;
  const fr = box.querySelector("iframe");
  const done = sendToPlayHost(fr.contentWindow, item, files);
  fr.src = PLAY_ORIGIN + "/";
  return done;
}

async function swReady() {
  if (!("serviceWorker" in navigator)) return false;
  try {
    await navigator.serviceWorker.register(new URL("sw.js", BASE).href, { scope: BASE.pathname });
    await navigator.serviceWorker.ready;
    return true;
  } catch (e) {
    console.warn("Service worker ishlamadi", e);
    return false;
  }
}

// ZIP ichidagi fayllarni o'qiydi, umumiy bosh papkani olib tashlaydi
async function readZip(file) {
  await needZip();
  const zip = await JSZip.loadAsync(file);
  let entries = Object.values(zip.files).filter((f) => !f.dir && !f.name.startsWith("__MACOSX/") && !f.name.split("/").pop().startsWith("."));
  const parts = entries.map((e) => e.name.split("/"));
  let prefix = "";
  if (parts.length && parts.every((p) => p.length > 1 && p[0] === parts[0][0])) prefix = parts[0][0] + "/";
  const out = [];
  for (const e of entries) {
    const path = e.name.slice(prefix.length);
    const data = await e.async("uint8array");
    out.push({ path, blob: new Blob([data], { type: mimeOf(path) }) });
  }
  return out;
}

function pickEntry(paths) {
  const htmls = paths.filter((p) => /\.html?$/i.test(p)).sort((a, b) => a.split("/").length - b.split("/").length || a.length - b.length);
  return htmls.find((p) => /(^|\/)index\.html?$/i.test(p)) || htmls[0] || paths[0];
}

// ---------- marshrutlash ----------
async function route() {
  const hash = location.hash.slice(1) || "/";
  const [, page, id] = hash.split("/");
  renderNav();
  if (!user) return renderLogin();
  if (!user.isTeacher) return renderNoAccess();
  try {
    if (!page) return await renderCatalog();
    if (page === "new") return renderForm(null);
    if (page === "item") return await renderItem(id);
    if (page === "edit" || page === "code") {
      const it = await api.getItem(id);
      if (it && !canEdit(it)) { toast("Bu materialni faqat muallif yoki admin tahrirlay oladi", true); location.hash = `#/item/${id}`; return; }
      return page === "edit" ? renderForm(it) : await renderCode(id);
    }
    if (page === "teachers" && user.isAdmin) return await renderTeachers();
    if (page === "backup") return renderBackup();
    if (page === "account") return renderAccount();
    location.hash = "#/";
  } catch (e) {
    console.error(e);
    $app.innerHTML = `<div class="card pad"><h2>Xatolik</h2><p>${esc(e.message)}</p><a class="btn" href="#/">Bosh sahifa</a></div>`;
  }
}

const TG_ICON = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M9.8 15.4 9.6 19c.4 0 .6-.2.8-.4l2-1.9 4.1 3c.8.4 1.3.2 1.5-.7l2.7-12.6c.3-1.1-.4-1.6-1.1-1.3L3.7 10.8c-1.1.4-1.1 1-.2 1.3l4.1 1.3 9.5-6c.4-.3.9-.1.6.2z"/></svg>`;
const tgLink = (cls = "btn tg") => (TELEGRAM_URL ? `<a class="${cls}" href="${esc(TELEGRAM_URL)}" target="_blank" rel="noopener">${TG_ICON} Telegram</a>` : "");

// Yorug' / qorong'i rejim
const themeBtn = () => `<button class="btn ghost icon" type="button" id="theme" title="Yorug' / qorong'i rejim" aria-label="Yorug' / qorong'i rejim"><span class="ico">${document.documentElement.dataset.theme === "dark" ? "☀️" : "🌙"}</span><span class="lbl"> Rejim</span></button>`;
document.addEventListener("click", (e) => {
  if (e.target.closest("#theme")) {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("hub.theme", next); } catch {}
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#0f1220" : "#1a5fd0");
    e.target.closest("#theme").querySelector(".ico").textContent = next === "dark" ? "☀️" : "🌙";
  }
  if (e.target.closest("#menu-btn")) document.body.classList.toggle("nav-open");
  else if (e.target.closest("#nav a, #nav button:not(#theme)")) document.body.classList.remove("nav-open");
});

function renderNav() {
  document.body.classList.remove("nav-open");
  const menuBtn = document.getElementById("menu-btn");
  if (!user || !user.isTeacher) {
    $nav.innerHTML = tgLink() + themeBtn() + (user ? `<button class="btn ghost" id="logout">Chiqish</button>` : "");
    if (menuBtn) menuBtn.hidden = !user;
  } else {
    const here = (h) => (location.hash || "#/").startsWith(h) ? "on" : "";
    $nav.innerHTML = `
      <a class="btn primary" href="#/new">+ Qo'shish</a>
      <a class="btn ghost" href="battle-board/">🏆 Grammarland</a>
      ${videoBtn("hub", "▶ Qo'llanma")}
      ${tgLink()}
      ${user.isAdmin ? `<a class="btn ghost ${here("#/teachers")}" href="#/teachers">👥 Ustozlar</a>` : ""}
      <a class="btn ghost ${here("#/backup")}" href="#/backup">💾 Zaxira</a>
      ${themeBtn()}
      <a class="who" href="#/account" title="Parolni o'zgartirish">${esc(user.email)} 🔑</a>
      <button class="btn ghost" id="logout">Chiqish</button>`;
    if (menuBtn) menuBtn.hidden = false;
  }
  document.getElementById("logout")?.addEventListener("click", async () => {
    await api.signOut();
    user = null;
    location.hash = "#/";
    route();
  });
}

// ---------- kirish ----------
function authError(err) {
  const m = err.message || "";
  if (/invalid login credentials/i.test(m)) return "Email yoki parol noto'g'ri. Birinchi marta bo'lsangiz, \"Ro'yxatdan o'tish\" ni bosing.";
  if (/email not confirmed/i.test(m)) return "Avval pochtangizga kelgan \"Confirm your email address\" xatidagi havolani bosing (Spam papkasini ham tekshiring).";
  if (/already registered|already been registered/i.test(m)) return "Bu email allaqachon ro'yxatdan o'tgan. Parolingiz bilan \"Kirish\" ni bosing.";
  if (/rate limit/i.test(m)) return "Pochta xatlari limiti tugadi (soatiga bir nechta). Parolingiz bo'lsa, parol bilan kiring. Bo'lmasa, 1 soatdan keyin urinib ko'ring.";
  if (/password/i.test(m) && /least|short|weak/i.test(m)) return "Parol juda qisqa: kamida 6 ta belgi bo'lsin.";
  return "Xatolik: " + m;
}

const GOOGLE_ICON = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 2.9-2.2 5.4-4.7 7.1l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.5z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>`;

function renderLogin() {
  $app.innerHTML = `
    <div class="login card pad">
      <img class="login-logo" src="img/logo.png" alt="Activity Hub logotipi">
      <h1>Activity Hub</h1>
      <p class="muted">Ustozlar uchun o'yinlar, faoliyatlar va materiallar markazi.</p>
      <p>${videoBtn("hub", "▶ Video qo'llanma")}</p>
      ${api.isDemo ? "" : `<button class="btn google wide" type="button" id="google-btn">${GOOGLE_ICON}<span>Google bilan kirish</span></button>
      <div class="or-line"><span>yoki email va parol</span></div>`}
      <form id="login-form">
        <label>Email<input id="email" type="email" name="email" required placeholder="ustoz@maktab.uz" autocomplete="email"></label>
        <label>Parol<input id="password" type="password" name="password" minlength="6" placeholder="kamida 6 ta belgi" autocomplete="current-password"></label>
        <button class="btn primary wide" data-act="login">Kirish</button>
        ${api.isDemo ? "" : `<button class="btn wide" type="button" data-act="signup">Ro'yxatdan o'tish (birinchi marta)</button>
        <button class="btn ghost wide small" type="button" data-act="link">Parolsiz: emailga kirish havolasini yuborish</button>`}
      </form>
      <p id="login-msg" class="muted small"></p>
      ${TELEGRAM_URL ? `<p class="small">Yangiliklar: ${tgLink("tg-inline")}</p>` : ""}
    </div>
    <div class="login-arena">${arenaCard(true)}</div>`;
  const form = document.getElementById("login-form");
  const msg = document.getElementById("login-msg");
  const run = async (act) => {
    const email = form.email.value.trim().toLowerCase();
    const password = form.password.value;
    if (!form.email.reportValidity()) return;
    if (act !== "link" && !api.isDemo && password.length < 6) {
      msg.textContent = "Parolni kiriting (kamida 6 ta belgi).";
      return;
    }
    form.querySelectorAll("button").forEach((b) => (b.disabled = true));
    msg.textContent = "Kuting…";
    try {
      const r = act === "signup" ? await api.signUp(email, password)
        : act === "link" ? await api.signIn(email)
        : await api.signInPassword(email, password);
      if (r.immediate) {
        user = await api.currentUser();
        return route();
      }
      msg.textContent = act === "signup"
        ? `Deyarli tayyor! ${email} pochtasiga "Confirm your email address" xati yuborildi (Spam papkasini ham tekshiring). Undagi havolani bir marta bosing, keyin har doim parol bilan kirasiz.`
        : `${email} manziliga kirish havolasi yuborildi. Pochtangizni oching va havolani bosing.`;
    } catch (err) {
      msg.textContent = authError(err);
    }
    form.querySelectorAll("button").forEach((b) => (b.disabled = false));
  };
  const gbtn = document.getElementById("google-btn");
  if (gbtn) gbtn.onclick = async () => {
    gbtn.disabled = true;
    msg.textContent = "Google sahifasi ochilmoqda…";
    try { await api.signInGoogle(); } catch (err) { msg.textContent = authError(err); gbtn.disabled = false; }
  };
  form.onsubmit = (e) => { e.preventDefault(); run("login"); };
  form.querySelectorAll("button[type=button]").forEach((b) => (b.onclick = () => run(b.dataset.act)));
}

function renderAccount() {
  $app.innerHTML = `
    <div class="card pad form-card">
      <a href="#/" class="muted small">← Katalog</a>
      <h1>Parol</h1>
      <p class="muted">Parol o'rnatsangiz, keyingi safar email xatini kutmasdan email va parol bilan kirasiz.</p>
      <form id="pw-form">
        <label>Yangi parol<input id="new-password" type="password" name="password" required minlength="6" autocomplete="new-password" placeholder="kamida 6 ta belgi"></label>
        <div class="form-actions"><button class="btn primary">Saqlash</button><span id="pw-msg" class="muted small"></span></div>
      </form>
    </div>`;
  document.getElementById("pw-form").onsubmit = async (e) => {
    e.preventDefault();
    const out = document.getElementById("pw-msg");
    try {
      await api.setPassword(e.target.password.value);
      out.textContent = "Parol saqlandi. Endi email va parol bilan kira olasiz.";
      e.target.reset();
    } catch (err) { out.textContent = authError(err); }
  };
}

function renderNoAccess() {
  $app.innerHTML = `
    <div class="login card pad">
      <h2>Ruxsat yo'q</h2>
      <p><b>${esc(user.email)}</b> ustozlar ro'yxatida yo'q. Administratordan sizni ro'yxatga qo'shishini so'rang.</p>
      <button class="btn wide" type="button" id="noaccess-out">Boshqa hisob bilan kirish</button>
    </div>`;
  document.getElementById("noaccess-out").onclick = async () => { await api.signOut(); user = null; location.hash = "#/"; route(); };
}

// ---------- video qo'llanmalar ----------
// Har bir dastur yoki sahifaning videosi: videos/<kalit>-uz.mp4 va videos/<kalit>-en.mp4
const VIDEO_TITLES = { hub: "Activity Hub", arena: "Grammarland", lexigo: "LexiGo", mindmaps: "Speaking MindMap" };
// Yuklangan o'yinlar uchun video: nomida shu so'z bo'lsa, video tugmasi chiqadi.
const itemVideo = (item) => (/lexi\s*go/i.test(item?.title || "") ? "lexigo" : "");
function openVideo(key, lang = "uz") {
  document.getElementById("video-modal")?.remove();
  const m = document.createElement("div");
  m.id = "video-modal";
  m.className = "vmodal";
  m.innerHTML = `<div class="vbox card">
    <div class="vhead"><b>▶ ${esc(VIDEO_TITLES[key] || "")} · Video qo'llanma</b>
      <div class="vlang"><button data-l="uz">O'zbekcha</button><button data-l="en">English</button></div>
      <button class="btn ghost small" data-close>✕</button></div>
    <video controls autoplay playsinline></video></div>`;
  document.body.appendChild(m);
  const v = m.querySelector("video");
  const set = (l) => { v.src = `videos/${key}-${l}.mp4`; v.play().catch(() => {}); m.querySelectorAll(".vlang button").forEach((b) => b.classList.toggle("on", b.dataset.l === l)); };
  set(lang);
  const close = () => { v.pause(); m.remove(); document.removeEventListener("keydown", esc_); };
  const esc_ = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", esc_);
  m.onclick = (e) => { if (e.target === m || e.target.closest("[data-close]")) close(); const b = e.target.closest(".vlang button"); if (b) set(b.dataset.l); };
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-video]");
  if (!b) return;
  e.preventDefault();
  e.stopPropagation();
  openVideo(b.dataset.video);
}, true);
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-book]");
  if (!b) return;
  e.preventDefault();
  e.stopPropagation();
  window.open(b.dataset.book, "_blank", "noopener");
}, true);
const videoBtn = (key, label = "▶ Video") => `<button class="btn ghost" type="button" data-video="${key}">${label}</button>`;

// ---------- katalog ----------
// Ichki dasturlar: katalogda oddiy kartochka bo'lib, boshqa o'yinlar bilan yonma-yon turadi.
// Yangi dastur qo'shish uchun shu ro'yxatga bitta qator qo'shing.
const PROGRAMS = [
  {
    id: "arena",
    program: true,
    title: "Grammarland",
    description: "Ingliz tili grammatikasi o'yinlari: proyektorda Battle Board va telefonda Smart Race. 108 ta tayyor mavzu, AI generator, Excel hisobot.",
    url: "battle-board/",
    cover: "battle-board/img/cover.png",
    video: "arena",
    category: "game",
    subject: "Ingliz tili",
    tags: ["grammatika", "jamoaviy", "AI"],
  },
  {
    id: "speaking-mindmaps",
    program: true,
    title: "Speaking MindMap",
    description: "Kids 1 uchun gapirish darslari: 15 mavzu, har birida 12 dars. Savol, kalit so'z va javob bosqichma-bosqich ochiladi, ovozli o'qish, o'quvchilar g'ildiragi, speaking test va natijalar jadvali.",
    url: "speaking-mindmaps/",
    cover: "speaking-mindmaps/cover.jpg",
    book: "speaking-mindmaps/Students_Book.pdf",
    video: "mindmaps",
    category: "activity",
    subject: "Ingliz tili",
    tags: ["speaking", "kids", "mindmap"],
  },
];

const filters = { q: "", cat: "", subject: "", grade: "", kind: "", sort: "new" };
const SORTS = {
  new: { label: "Yangilari", fn: (a, b) => (b.updated_at || "").localeCompare(a.updated_at || "") },
  az: { label: "Nomi (A–Z)", fn: (a, b) => (a.title || "").localeCompare(b.title || "") },
  old: { label: "Eskilari", fn: (a, b) => (a.updated_at || "").localeCompare(b.updated_at || "") },
};

const arenaCard = (guest) => `
  <section class="arena-card">
    <img class="arena-logo" src="battle-board/img/logo.png" alt="">
    <div class="arena-txt">
      <h2>Grammarland</h2>
      <p>Ingliz tili grammatikasi bo'yicha sinf o'yinlari: proyektorda jamoaviy <b>Battle Board</b> va o'quvchilar telefonida <b>Smart Race</b>. 108 ta tayyor mavzu, AI generator, Excel hisobot.</p>
    </div>
    <div class="arena-btns">
      ${guest ? `<a class="btn primary" href="battle-board/#/quizzes/bank">▶ Mehmon sifatida o'ynash</a>`
        : `<a class="btn primary" href="battle-board/">🏆 Arenani ochish</a><a class="btn" href="battle-board/#/ai">✨ AI bilan test</a>`}
      <a class="btn ghost" href="battle-board/#/help">❓ Qanday ishlaydi</a>
      ${videoBtn("arena")}
    </div>
  </section>`;

function programTile(p) {
  return `<a class="tile card program" data-id="${esc(p.id)}" href="${esc(p.url)}">
    <div class="thumb c-${cat(p.category).id}"><img src="${esc(p.cover)}" alt="">${p.video ? `<span class="tile-video" data-video="${esc(p.video)}">▶ Video</span>` : ""}${p.book ? `<span class="tile-book" data-book="${esc(p.book)}">📖 Students' Book</span>` : ""}</div>
    <div class="tile-body">
      <h3>${esc(p.title)}</h3>
      <p class="muted small clamp">${esc(p.description)}</p>
      <div class="meta">
        <span class="tag kind">Dastur</span>
        ${p.subject ? `<span class="tag">${esc(p.subject)}</span>` : ""}
        ${(p.tags || []).slice(0, 3).map((t) => `<span class="tag soft">#${esc(t)}</span>`).join("")}
      </div>
    </div></a>`;
}

const who = (email) => (email || "").split("@")[0];

function itemTile(i) {
  const fav = isFav(i.id);
  return `<a class="tile card" href="#/item/${i.id}">
    ${thumbHtml(i)}
    <button class="fav ${fav ? "on" : ""}" type="button" data-fav="${i.id}" title="${fav ? "Sevimlilardan olib tashlash" : "Sevimlilarga qo'shish"}" aria-label="Sevimli">${fav ? "★" : "☆"}</button>
    <div class="tile-body">
      <h3>${esc(i.title)}</h3>
      <p class="muted small clamp">${esc(i.description || "")}</p>
      <div class="meta">
        <span class="tag kind">${esc(SOURCE_LABEL[i.source] || KIND_LABEL[i.kind])}</span>
        ${i.subject ? `<span class="tag">${esc(i.subject)}</span>` : ""}
        ${i.grade ? `<span class="tag">${esc(i.grade)}</span>` : ""}
        ${(i.tags || []).slice(0, 3).map((t) => `<span class="tag soft">#${esc(t)}</span>`).join("")}
      </div>
      ${i.created_by ? `<div class="by muted small">👤 ${esc(who(i.created_by))} · ${fmtDate(i.updated_at)}</div>` : ""}
    </div></a>`;
}

async function renderCatalog() {
  const own = (await api.listItems()).filter((i) => !pendingDelete.has(i.id));
  const items = [...PROGRAMS, ...own];
  const uniq = (k) => [...new Set(items.map((i) => i[k]).filter(Boolean))].sort();
  const subjects = uniq("subject");
  const grades = uniq("grade");
  const byId = new Map(items.map((i) => [i.id, i]));
  const recent = store.get("recent").map((id) => byId.get(id)).filter(Boolean).slice(0, 6);
  const games = items.filter((i) => i.category === "game").length;

  $app.innerHTML = `
    <section class="hero card">
      <div class="hero-text">
        <h1>Xush kelibsiz! 👋</h1>
        <p class="muted">Darslaringiz uchun o'yinlar, faoliyatlar va materiallar bir joyda. Mosini toping yoki o'zingiznikini qo'shing.</p>
      </div>
      <div class="hero-stats">
        <div><b>${items.length}</b><span>jami</span></div>
        <div><b>${games}</b><span>o'yin</span></div>
        <div><b>${store.get("fav").filter((id) => byId.has(id)).length}</b><span>sevimli</span></div>
      </div>
    </section>
    ${recent.length ? `<section class="recent"><span class="muted small">🕘 Yaqinda ochilgan:</span>${recent.map((i) => `<a class="chip" href="${i.program ? esc(i.url) : `#/item/${i.id}`}">${cat(i.category).icon} ${esc(i.title)}</a>`).join("")}</section>` : ""}
    <section class="toolbar">
      <input id="q" type="search" placeholder="🔎 Qidirish: nomi, tavsif, teg…" value="${esc(filters.q)}">
      <select id="f-subject"><option value="">Barcha fanlar</option>${subjects.map((s) => `<option ${s === filters.subject ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
      <select id="f-grade"><option value="">Barcha sinflar</option>${grades.map((s) => `<option ${s === filters.grade ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
      <select id="f-kind"><option value="">Barcha turlar</option>${Object.entries(KIND_LABEL).map(([k, v]) => `<option value="${k}" ${k === filters.kind ? "selected" : ""}>${v}</option>`).join("")}</select>
      <select id="f-sort" title="Saralash">${Object.entries(SORTS).map(([k, v]) => `<option value="${k}" ${k === filters.sort ? "selected" : ""}>${v.label}</option>`).join("")}</select>
    </section>
    <section class="chips" id="chips"></section>
    <section id="grid" class="grid"></section>`;

  const drawChips = () => {
    const favN = store.get("fav").filter((id) => byId.has(id)).length;
    document.getElementById("chips").innerHTML = `
      <button class="chip ${!filters.cat ? "on" : ""}" data-cat="">Hammasi <span>${items.length}</span></button>
      <button class="chip ${filters.cat === "fav" ? "on" : ""}" data-cat="fav">⭐ Sevimlilar <span>${favN}</span></button>
      ${CATEGORIES.map((c) => {
        const n = items.filter((i) => i.category === c.id).length;
        return n || filters.cat === c.id ? `<button class="chip ${filters.cat === c.id ? "on" : ""}" data-cat="${c.id}">${c.icon} ${c.label} <span>${n}</span></button>` : "";
      }).join("")}`;
  };
  const draw = () => {
    const q = filters.q.toLowerCase();
    const favs = store.get("fav");
    const list = items.filter((i) =>
      (!filters.cat || (filters.cat === "fav" ? favs.includes(i.id) : i.category === filters.cat)) &&
      (!filters.subject || i.subject === filters.subject) &&
      (!filters.grade || i.grade === filters.grade) &&
      (!filters.kind || (!i.program && i.kind === filters.kind)) &&
      (!q || [i.title, i.description, i.subject, i.grade, ...(i.tags || [])].join(" ").toLowerCase().includes(q))
    ).sort((a, b) => (b.program ? 1 : 0) - (a.program ? 1 : 0) || SORTS[filters.sort].fn(a, b));
    const grid = document.getElementById("grid");
    if (!own.length && !filters.cat && !q) {
      grid.innerHTML = list.map((i) => (i.program ? programTile(i) : itemTile(i))).join("") + `<div class="empty card pad"><h2>Hali hech narsa yo'q</h2><p class="muted">Birinchi o'yin yoki materialingizni qo'shing: Netlify/Vercel/Drive havolasi, HTML fayl, ZIP yoki PDF.</p><a class="btn primary" href="#/new">+ Qo'shish</a></div>`;
      return;
    }
    grid.innerHTML = list.length ? list.map((i) => (i.program ? programTile(i) : itemTile(i))).join("")
      : `<div class="empty card pad"><p class="muted">${filters.cat === "fav" ? "Hali sevimlilar yo'q. Kartochkadagi ☆ belgisini bosing." : "Hech narsa topilmadi."}</p></div>`;
  };
  drawChips(); draw();

  document.getElementById("q").oninput = (e) => { filters.q = e.target.value; draw(); };
  document.getElementById("f-subject").onchange = (e) => { filters.subject = e.target.value; draw(); };
  document.getElementById("f-grade").onchange = (e) => { filters.grade = e.target.value; draw(); };
  document.getElementById("f-kind").onchange = (e) => { filters.kind = e.target.value; draw(); };
  document.getElementById("f-sort").onchange = (e) => { filters.sort = e.target.value; draw(); };
  document.getElementById("chips").onclick = (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    filters.cat = b.dataset.cat;
    drawChips(); draw();
  };
  document.getElementById("grid").addEventListener("click", (e) => {
    const pt = e.target.closest(".tile.program");
    if (pt && !e.target.closest("[data-video]")) addRecent(pt.dataset.id);
    const f = e.target.closest("[data-fav]");
    if (!f) return;
    e.preventDefault(); e.stopPropagation();
    const on = toggleFav(f.dataset.fav);
    toast(on ? "⭐ Sevimlilarga qo'shildi" : "Sevimlilardan olib tashlandi");
    drawChips(); draw();
  });
}

// ---------- ko'rish ----------
async function renderItem(id) {
  const item = await api.getItem(id);
  if (!item || pendingDelete.has(id)) throw new Error("Topilmadi");
  addRecent(item.id);
  const c = cat(item.category), mine = canEdit(item);
  const draw = () => `
    <div class="item-head card pad">
      <a href="#/" class="back muted small">← Katalog</a>
      <div class="item-title">
        <div>
          <h1>${c.icon} ${esc(item.title)}</h1>
          ${item.description ? `<p class="muted">${esc(item.description)}</p>` : ""}
          <div class="meta">
            <span class="tag kind">${esc(SOURCE_LABEL[item.source] || KIND_LABEL[item.kind])}</span>
            <span class="tag">${c.label}</span>
            ${item.subject ? `<span class="tag">${esc(item.subject)}</span>` : ""}
            ${item.grade ? `<span class="tag">${esc(item.grade)}</span>` : ""}
            ${(item.tags || []).map((t) => `<span class="tag soft">#${esc(t)}</span>`).join("")}
          </div>
          <p class="by muted small">${item.created_by ? `👤 ${esc(who(item.created_by))} · ` : ""}Yangilangan: ${fmtDate(item.updated_at)}</p>
        </div>
        <button class="btn fav-btn ${isFav(item.id) ? "on" : ""}" id="fav" type="button">${isFav(item.id) ? "★ Sevimli" : "☆ Sevimlilarga"}</button>
      </div>
      <div class="actions">
        <button class="btn primary" id="fullscreen">⛶ To'liq ekran</button>
        <button class="btn" id="open-new">↗ Yangi oynada</button>
${itemVideo(item) ? videoBtn(itemVideo(item), "▶ Video qo'llanma") : ""}
        <button class="btn" id="copy-link">🔗 Havolani nusxalash</button>
        ${item.kind === "bundle" ? `<button class="btn" id="download">⬇ ZIP</button>` : ""}
        <button class="btn" id="duplicate">⧉ Nusxa olish</button>
        ${mine ? `${item.kind === "bundle" ? `<a class="btn" href="#/code/${item.id}">✏️ Kod</a>` : ""}
        <a class="btn" href="#/edit/${item.id}">⚙ Ma'lumotlar</a>
        <button class="btn danger" id="del">🗑 O'chirish</button>` : `<span class="muted small">Faqat muallif yoki admin tahrirlay oladi</span>`}
      </div>
    </div>
    ${item.kind === "link" && (item.source === "netlify" || item.source === "vercel") ? `<p class="note small">Bu o'yin ${SOURCE_LABEL[item.source]}'da joylashgan, shuning uchun bu yerda faqat ko'rish mumkin. Kodini tahrirlash uchun loyihani ZIP qilib yuklang (README'da qanday qilish yozilgan).</p>` : ""}
    <div class="viewer card" id="viewer"><div class="loading"><div class="spinner"></div><span class="muted small">Yuklanmoqda…</span></div></div>`;
  $app.innerHTML = draw();

  const viewer = document.getElementById("viewer");
  let src = "";
  const onPlayHost = item.kind === "bundle" && !!PLAY_ORIGIN;
  const show = (url) => {
    viewer.insertAdjacentHTML("beforeend", `<iframe src="${esc(url)}" allow="fullscreen; autoplay; clipboard-write" allowfullscreen></iframe>`);
    const fr = viewer.querySelector("iframe");
    fr.addEventListener("load", () => viewer.querySelector(".loading")?.remove(), { once: true });
    setTimeout(() => viewer.querySelector(".loading")?.remove(), 12000);
  };
  try {
    if (onPlayHost) {
      const loading = viewer.innerHTML;
      playHostFrame(viewer, item).then(() => setTimeout(() => viewer.querySelector(".loading")?.remove(), 600)).catch((err) => { viewer.innerHTML = `<p class="muted center">${esc(err.message)}</p>`; });
      viewer.insertAdjacentHTML("afterbegin", loading);
    } else {
      if (item.kind === "link") {
        src = embedUrl(item.url);
      } else if (item.kind === "pdf") {
        const blob = await api.getFile(item.id, item.files[0].path);
        src = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
      } else if (await swReady()) {
        await stageBundle(item);
        src = playUrl(item.id, item.entry);
      } else {
        const html = await (await api.getFile(item.id, item.entry)).text();
        src = URL.createObjectURL(new Blob([html], { type: "text/html" }));
      }
      show(src);
    }
  } catch (err) {
    viewer.innerHTML = `<p class="muted center">Ochib bo'lmadi: ${esc(err.message)}</p>`;
  }

  document.getElementById("open-new").onclick = () => {
    if (!onPlayHost) return window.open(item.kind === "link" ? item.url : src, "_blank");
    const w = window.open(PLAY_ORIGIN + "/", "_blank");
    if (w) sendToPlayHost(w, item, bundleFiles(item)).catch((err) => toast(err.message, true));
  };
  document.getElementById("fullscreen").onclick = () => viewer.requestFullscreen?.();
  document.getElementById("download")?.addEventListener("click", () => downloadZip(item));
  document.getElementById("fav").onclick = (e) => {
    const on = toggleFav(item.id);
    e.target.classList.toggle("on", on);
    e.target.textContent = on ? "★ Sevimli" : "☆ Sevimlilarga";
  };
  document.getElementById("copy-link").onclick = async () => {
    const url = location.href.split("#")[0] + "#/item/" + item.id;
    try { await navigator.clipboard.writeText(url); toast("Havola nusxalandi. Uni boshqa ustozlarga yuboring."); }
    catch { prompt("Havolani nusxalang:", url); }
  };
  document.getElementById("duplicate").onclick = async (e) => {
    if (!(await confirmBox(`"${item.title}" dan nusxa olinsinmi? Nusxa sizning nomingizda saqlanadi va uni o'zgartira olasiz.`, { ok: "Nusxa olish" }))) return;
    e.target.disabled = true;
    try {
      const copy = { ...item, id: crypto.randomUUID(), title: item.title + " (nusxa)", created_by: user.email, created_at: new Date().toISOString() };
      for (const f of item.files || []) await api.putFile(copy.id, f.path, await api.getFile(item.id, f.path));
      const saved = await api.saveItem(copy);
      toast("Nusxa olindi");
      location.hash = `#/item/${saved.id}`;
    } catch (err) { toast("Xatolik: " + err.message, true); e.target.disabled = false; }
  };
  document.getElementById("del")?.addEventListener("click", async () => {
    if (!(await confirmBox(`"${item.title}" o'chirilsinmi? Fayllari ham o'chadi.`, { ok: "O'chirish", danger: true }))) return;
    const timer = setTimeout(async () => {
      pendingDelete.delete(item.id);
      try { await api.deleteItem(item); } catch (err) { toast("O'chirib bo'lmadi: " + err.message, true); if (!location.hash.slice(2)) route(); }
    }, 6000);
    pendingDelete.set(item.id, timer);
    location.hash = "#/";
    toast(`"${item.title}" o'chirildi`, false, { label: "↶ Bekor qilish", run: () => { clearTimeout(timer); pendingDelete.delete(item.id); toast("Qaytarildi"); if (!location.hash.slice(2)) route(); } });
  });
}

async function downloadZip(item) {
  await needZip();
  const zip = new JSZip();
  for (const f of item.files) zip.file(f.path, await api.getFile(item.id, f.path));
  const blob = await zip.generateAsync({ type: "blob" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = (item.title || "activity").replace(/[^\p{L}\p{N}\-_ ]/gu, "").trim() + ".zip";
  a.click();
}

// ---------- qo'shish / ma'lumotlarni tahrirlash ----------
function renderForm(item) {
  const isNew = !item;
  item = item || { category: "game", kind: "link", tags: [] };
  $app.innerHTML = `
    <div class="card pad form-card">
      <a href="${isNew ? "#/" : `#/item/${item.id}`}" class="muted small">← Orqaga</a>
      <h1>${isNew ? "Yangi qo'shish" : "Ma'lumotlarni tahrirlash"}</h1>
      <form id="f">
        <label>Nomi *<input name="title" required value="${esc(item.title || "")}" placeholder="Masalan: Hayvonlar viktorinasi"></label>
        <label>Tavsif<textarea name="description" rows="2" placeholder="Qisqacha: nima haqida, qanday o'ynaladi">${esc(item.description || "")}</textarea></label>
        <div class="row">
          <label>Kategoriya<select name="category">${CATEGORIES.map((c) => `<option value="${c.id}" ${c.id === item.category ? "selected" : ""}>${c.icon} ${c.label}</option>`).join("")}</select></label>
          <label>Fan<input name="subject" value="${esc(item.subject || "")}" placeholder="Ingliz tili"></label>
          <label>Sinf / daraja<input name="grade" value="${esc(item.grade || "")}" placeholder="5-sinf"></label>
        </div>
        <label>Teglar (vergul bilan)<input name="tags" value="${esc((item.tags || []).join(", "))}" placeholder="so'z boyligi, hayvonlar"></label>

        ${isNew ? `
        <fieldset>
          <legend>Manba</legend>
          <div class="seg" id="kind-seg">
            <label><input type="radio" name="src" value="link" checked> 🔗 Havola</label>
            <label><input type="radio" name="src" value="html"> 📄 HTML fayl</label>
            <label><input type="radio" name="src" value="zip"> 🗜️ ZIP</label>
            <label><input type="radio" name="src" value="pdf"> 📕 PDF</label>
          </div>
          <div data-src="link"><label>Havola (Netlify, Vercel, Google Drive yoki boshqa)<input name="url" type="url" placeholder="https://mening-oyinim.netlify.app"></label></div>
          <div data-src="html" hidden><label>HTML fayl<input name="html" type="file" accept=".html,.htm"></label></div>
          <div data-src="zip" hidden><label>ZIP fayl (ichida index.html bo'lishi kerak)<input name="zip" type="file" accept=".zip"></label></div>
          <div data-src="pdf" hidden><label>PDF fayl<input name="pdf" type="file" accept="application/pdf,.pdf"></label></div>
        </fieldset>` : item.kind === "link" ? `
        <label>Havola<input name="url" type="url" required value="${esc(item.url)}"></label>` : ""}

        <fieldset class="thumb-field">
          <legend>Muqova rasmi</legend>
          <div class="thumb-edit">
            <div class="tile card thumb-preview" id="thumb-preview"></div>
            <div>
              <div class="actions">
                <label class="btn">🖼 Rasm tanlash<input type="file" id="thumb-file" accept="image/*" hidden></label>
                <button class="btn" type="button" id="thumb-auto">✨ Avtomatik</button>
                <button class="btn ghost" type="button" id="thumb-clear">✕ Olib tashlash</button>
              </div>
              <p class="muted small" id="thumb-msg">Kartochkada ko'rinadigan rasm. Rasmni nusxalab (skrinshot ham bo'ladi) shu sahifada <b>Ctrl+V</b> bosib qo'yishingiz ham mumkin.
              Rasm tanlamasangiz, avtomatik topiladi: havolada sayt ko'rinishi, ZIP'da ichidagi rasm, PDF'da birinchi sahifa.</p>
            </div>
          </div>
        </fieldset>

        <div class="form-actions">
          <button class="btn primary" id="save">Saqlash</button>
          <span id="status" class="muted small"></span>
          <progress class="upload" id="prog" hidden></progress>
        </div>
      </form>
    </div>`;

  const form = document.getElementById("f");

  // --- muqova rasmi ---
  // thumb: undefined = hali tanlanmagan (saqlashda avtomatik topiladi),
  // "" = avtomatik (havolada sayt ko'rinishi), "none" = rasmsiz, boshqasi = rasm manzili
  let thumb = isNew ? undefined : item.thumbnail || "";
  let thumbIsAuto = false;
  const tmsg = document.getElementById("thumb-msg");
  const srcType = () => (isNew ? form.src.value : item.kind);
  const draft = () => {
    const fd = new FormData(form);
    const s = srcType();
    const kind = s === "link" || s === "pdf" ? s : "bundle";
    return { ...item, kind, title: fd.get("title"), category: fd.get("category"), subject: fd.get("subject"), tags: fd.get("tags").split(","), url: fd.get("url")?.trim() ?? item.url };
  };
  const drawThumb = () => {
    document.getElementById("thumb-preview").innerHTML = thumbHtml({ ...draft(), thumbnail: thumb || "" });
  };
  const setThumb = (v, note, auto = false) => {
    thumb = v;
    thumbIsAuto = auto;
    drawThumb();
    if (note) tmsg.textContent = note;
  };
  const useImage = async (file) => {
    try { setThumb(await imageToThumb(file), "Rasm qo'yildi. Saqlashni unutmang."); }
    catch (err) { toast(err.message, true); }
  };
  // Tanlangan manbadan avtomatik muqova
  const findAuto = async () => {
    const s = srcType();
    if (s === "link") return "";
    if (!isNew) return autoThumb({ kind: item.kind, files: item.files || [], getBlob: (p) => api.getFile(item.id, p) });
    const file = form[s].files[0];
    if (!file) return "none";
    if (s === "pdf") return (await autoThumb({ kind: "pdf", files: [{ path: file.name, blob: file }] })) || "none";
    if (s === "zip") return (await autoThumb({ kind: "bundle", files: (await readZip(file)).map((u) => ({ path: u.path, size: u.blob.size, blob: u.blob })) })) || "none";
    return "none";
  };
  const runAuto = async (quiet) => {
    tmsg.textContent = "Qidirilmoqda…";
    const v = await findAuto();
    const note = srcType() === "link"
      ? "Sayt ko'rinishi avtomatik olinadi (birinchi marta bir necha soniya vaqt olishi mumkin)."
      : v !== "none" ? "Avtomatik rasm topildi." + (quiet ? "" : " Saqlashni unutmang.")
      : "Mos rasm topilmadi: nomi va belgisidan muqova yasaldi. Xohlasangiz, o'zingiz rasm tanlang.";
    setThumb(v, note, true);
  };
  document.getElementById("thumb-file").onchange = (e) => e.target.files[0] && useImage(e.target.files[0]);
  document.getElementById("thumb-clear").onclick = () => setThumb("none", "Rasm olib tashlandi: kartochkada nomi va belgisi ko'rinadi.");
  document.getElementById("thumb-auto").onclick = async (e) => {
    e.target.disabled = true;
    await runAuto(false);
    e.target.disabled = false;
  };
  form.addEventListener("input", (e) => { if (e.target.type !== "file") drawThumb(); });
  form.addEventListener("change", (e) => {
    // Manba yoki fayl o'zgarsa va rasmni o'zingiz tanlamagan bo'lsangiz, muqova qayta topiladi
    if (isNew && (thumb === undefined || thumbIsAuto) && (e.target.name === "src" || ["html", "zip", "pdf"].includes(e.target.name))) {
      thumb = undefined;
      if (e.target.type === "file") return runAuto(true);
    }
    drawThumb();
  });
  document.onpaste = (e) => {
    if (!document.getElementById("thumb-preview")) return (document.onpaste = null);
    const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith("image/"));
    if (file) { e.preventDefault(); useImage(file); }
  };
  drawThumb();

  if (isNew) {
    form.querySelectorAll("input[name=src]").forEach((r) =>
      r.addEventListener("change", () => {
        form.querySelectorAll("[data-src]").forEach((d) => (d.hidden = d.dataset.src !== form.src.value));
      })
    );
  }

  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = document.getElementById("save");
    const status = document.getElementById("status");
    btn.disabled = true;
    try {
      const fd = new FormData(form);
      const row = {
        ...item,
        title: fd.get("title").trim(),
        description: fd.get("description").trim(),
        category: fd.get("category"),
        subject: fd.get("subject").trim(),
        grade: fd.get("grade").trim(),
        tags: fd.get("tags").split(",").map((t) => t.trim()).filter(Boolean),
      };
      if (!row.created_by) row.created_by = user.email;
      if (!row.id) row.id = crypto.randomUUID();
      let uploads = [];

      if (isNew) {
        const srcType = fd.get("src");
        if (srcType === "link") {
          const url = fd.get("url").trim();
          if (!url) throw new Error("Havolani kiriting");
          Object.assign(row, { kind: "link", url, source: detectSource(url), files: [] });
        } else {
          const file = fd.get(srcType);
          if (!file || !file.size) throw new Error("Faylni tanlang");
          if (srcType === "pdf") {
            uploads = [{ path: file.name, blob: file }];
            Object.assign(row, { kind: "pdf", source: "pdf" });
          } else if (srcType === "html") {
            uploads = [{ path: "index.html", blob: new Blob([await file.text()], { type: "text/html" }) }];
            Object.assign(row, { kind: "bundle", source: "html", entry: "index.html" });
          } else {
            status.textContent = "ZIP ochilmoqda…";
            uploads = await readZip(file);
            if (!uploads.length) throw new Error("ZIP bo'sh");
            Object.assign(row, { kind: "bundle", source: "zip", entry: pickEntry(uploads.map((u) => u.path)) });
          }
          row.files = uploads.map((u) => ({ path: u.path, size: u.blob.size }));
        }
      } else if (item.kind === "link") {
        row.url = fd.get("url").trim();
        row.source = detectSource(row.url);
      }

      if (thumb === undefined && row.kind !== "link") {
        status.textContent = "Muqova rasmi tayyorlanmoqda…";
        thumb = (await autoThumb({ kind: row.kind, files: uploads.map((u) => ({ path: u.path, size: u.blob.size, blob: u.blob })) })) || "none";
      }
      row.thumbnail = thumb || "";

      const prog = document.getElementById("prog");
      if (uploads.length) { prog.hidden = false; prog.max = uploads.length; prog.value = 0; }
      for (let i = 0; i < uploads.length; i++) {
        status.textContent = `Yuklanmoqda ${i + 1}/${uploads.length}…`;
        prog.value = i;
        await api.putFile(row.id, uploads[i].path, uploads[i].blob);
      }
      const saved = await api.saveItem(row);
      if (saved.thumbnailMissing) toast("Saqlandi, lekin muqova rasmi saqlanmadi: Supabase'da bitta SQL buyruqni ishga tushirish kerak (README → Muqova rasmlari).", true);
      else toast("Saqlandi");
      location.hash = `#/item/${saved.id}`;
    } catch (err) {
      console.error(err);
      status.textContent = "";
      toast("Xatolik: " + err.message, true);
      btn.disabled = false;
    }
  };
}

// ---------- kod muharriri ----------
async function renderCode(id) {
  const item = await api.getItem(id);
  if (!item || item.kind !== "bundle") throw new Error("Bu materialni kod sifatida tahrirlab bo'lmaydi");
  const textFiles = () => item.files.filter((f) => isText(f.path)).sort((a, b) => (a.path === item.entry ? -1 : b.path === item.entry ? 1 : a.path.localeCompare(b.path)));
  const otherFiles = () => item.files.filter((f) => !isText(f.path));
  const buffers = {}; // path -> { doc, dirty }
  let current = null;
  const useSW = await swReady();
  await needEditor();

  $app.innerHTML = `
    <div class="code-head">
      <div><a href="#/item/${item.id}" class="muted small">← ${esc(item.title)}</a><h2>✏️ Kodni tahrirlash</h2></div>
      <div class="actions">
        <button class="btn" id="add-file">+ Fayl</button>
        <label class="btn">Fayl yuklash<input type="file" id="upload" multiple hidden></label>
        <button class="btn" id="preview-btn">▶ Ko'rish</button>
        <button class="btn primary" id="save-all">💾 Saqlash</button>
      </div>
    </div>
    <div class="code-wrap">
      <aside class="files card" id="files"></aside>
      <div class="editor card" id="editor"></div>
      <div class="preview card" id="preview"><p class="muted center small">"▶ Ko'rish" tugmasini bosing</p></div>
    </div>`;

  const cm = CodeMirror(document.getElementById("editor"), { lineNumbers: true, lineWrapping: true, tabSize: 2, indentUnit: 2 });
  const modeOf = (p) => ({ html: "htmlmixed", htm: "htmlmixed", svg: "xml", xml: "xml", css: "css", js: "javascript", mjs: "javascript", json: { name: "javascript", json: true } }[ext(p)] || null);

  const drawFiles = () => {
    document.getElementById("files").innerHTML = `
      ${textFiles().map((f) => `<button class="file ${f.path === current ? "on" : ""}" data-path="${esc(f.path)}">${buffers[f.path]?.dirty ? "● " : ""}${esc(f.path)}${f.path === item.entry ? ' <span class="tag soft">asosiy</span>' : ""}</button>`).join("")}
      ${otherFiles().length ? `<div class="muted small sep">Boshqa fayllar</div>${otherFiles().map((f) => `<div class="file static small">${esc(f.path)}</div>`).join("")}` : ""}`;
  };

  async function open(path) {
    if (!buffers[path]) {
      const text = await (await api.getFile(item.id, path)).text();
      buffers[path] = { doc: CodeMirror.Doc(text, modeOf(path)), dirty: false };
      buffers[path].doc.on("change", () => { if (!buffers[path].dirty) { buffers[path].dirty = true; drawFiles(); } });
    }
    current = path;
    cm.swapDoc(buffers[path].doc);
    drawFiles();
    cm.focus();
  }

  async function saveAll() {
    const dirty = Object.entries(buffers).filter(([, b]) => b.dirty);
    for (const [path, b] of dirty) {
      await api.putFile(item.id, path, new Blob([b.doc.getValue()], { type: mimeOf(path) }));
      b.dirty = false;
      const f = item.files.find((x) => x.path === path);
      if (f) f.size = b.doc.getValue().length;
    }
    Object.assign(item, await api.saveItem(item));
    drawFiles();
    return dirty.length;
  }

  async function preview() {
    const pv = document.getElementById("preview");
    pv.classList.add("on");
    if (PLAY_ORIGIN) {
      const overrides = Object.fromEntries(Object.entries(buffers).map(([path, b]) => [path, b.doc.getValue()]));
      await playHostFrame(pv, item, overrides).catch((err) => toast(err.message, true));
    } else if (useSW) {
      const cache = await caches.open(PLAY_CACHE);
      await stageBundle({ ...item, files: item.files.filter((f) => !buffers[f.path]) });
      for (const [path, b] of Object.entries(buffers)) {
        await cache.put(playUrl(item.id, path), new Response(b.doc.getValue(), { headers: { "content-type": mimeOf(path) } }));
      }
      pv.innerHTML = `<iframe src="${playUrl(item.id, item.entry)}?t=${Date.now()}"></iframe>`;
    } else {
      const html = buffers[item.entry]?.doc.getValue() ?? (await (await api.getFile(item.id, item.entry)).text());
      pv.innerHTML = `<iframe></iframe>`;
      pv.querySelector("iframe").srcdoc = html;
    }
  }

  document.getElementById("files").onclick = (e) => {
    const b = e.target.closest("button.file");
    if (b) open(b.dataset.path);
  };
  document.getElementById("save-all").onclick = async () => {
    try {
      const n = await saveAll();
      toast(n ? `Saqlandi (${n} fayl)` : "O'zgarish yo'q");
    } catch (err) { toast("Xatolik: " + err.message, true); }
  };
  document.getElementById("preview-btn").onclick = () => preview().catch((err) => toast(err.message, true));
  document.getElementById("add-file").onclick = async () => {
    const path = prompt("Yangi fayl nomi (masalan: style.css yoki js/game.js)");
    if (!path) return;
    if (item.files.some((f) => f.path === path)) return open(path);
    await api.putFile(item.id, path, new Blob([""], { type: mimeOf(path) }));
    item.files.push({ path, size: 0 });
    Object.assign(item, await api.saveItem(item));
    if (isText(path)) open(path); else drawFiles();
  };
  document.getElementById("upload").onchange = async (e) => {
    for (const file of e.target.files) {
      await api.putFile(item.id, file.name, file);
      delete buffers[file.name];
      if (!item.files.some((f) => f.path === file.name)) item.files.push({ path: file.name, size: file.size });
    }
    Object.assign(item, await api.saveItem(item));
    toast(`${e.target.files.length} ta fayl yuklandi`);
    drawFiles();
  };
  cm.setOption("extraKeys", { "Ctrl-S": () => document.getElementById("save-all").click(), "Cmd-S": () => document.getElementById("save-all").click() });
  window.onbeforeunload = () => (Object.values(buffers).some((b) => b.dirty) ? true : undefined);

  const first = textFiles()[0];
  if (first) await open(first.path); else drawFiles();
}

// ---------- ustozlar ----------
async function renderTeachers() {
  const list = await api.listTeachers();
  $app.innerHTML = `
    <div class="card pad form-card">
      <a href="#/" class="muted small">← Katalog</a>
      <h1>Ustozlar ro'yxati</h1>
      <p class="muted">Faqat shu ro'yxatdagi emaillar saytga kira oladi.</p>
      <form id="add" class="row inline">
        <input name="email" type="email" required placeholder="ustoz@maktab.uz">
        <label class="check"><input type="checkbox" name="admin"> Admin</label>
        <button class="btn primary">Qo'shish</button>
      </form>
      <table class="table">
        <thead><tr><th>Email</th><th>Rol</th><th></th></tr></thead>
        <tbody>${list.map((t) => `<tr><td>${esc(t.email)}</td><td>${t.is_admin ? "Admin" : "Ustoz"}</td><td>${t.email === user.email ? "" : `<button class="btn small danger" data-rm="${esc(t.email)}">Olib tashlash</button>`}</td></tr>`).join("")}</tbody>
      </table>
    </div>`;
  document.getElementById("add").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api.addTeacher(e.target.email.value.trim(), e.target.admin.checked);
      toast("Qo'shildi");
      renderTeachers();
    } catch (err) { toast("Xatolik: " + err.message, true); }
  };
  $app.querySelector("tbody").onclick = async (e) => {
    const email = e.target.dataset?.rm;
    if (!email || !confirm(`${email} ro'yxatdan olib tashlansinmi?`)) return;
    await api.removeTeacher(email);
    renderTeachers();
  };
}

// ---------- zaxira (eksport / import) ----------
function renderBackup() {
  $app.innerHTML = `
    <div class="card pad form-card">
      <a href="#/" class="muted small">← Katalog</a>
      <h1>Zaxira nusxa</h1>
      <p class="muted">Butun katalogni (barcha o'yinlar, fayllar va ma'lumotlar) bitta ZIP faylga saqlab oling yoki ZIP'dan qayta tiklang.
      ${api.isDemo ? "Sinov rejimida ma'lumotlar faqat shu brauzerda turadi. Supabase ulangach, shu ZIP orqali hammasini ko'chirib o'tkazasiz." : ""}</p>
      <div class="form-actions"><button class="btn primary" id="export">⬇ Zaxira ZIP yuklab olish</button></div>
      <label>Zaxiradan tiklash (.zip)<input type="file" id="import" accept=".zip"></label>
      <p id="bk-status" class="muted small"></p>
    </div>`;
  const status = document.getElementById("bk-status");
  document.getElementById("export").onclick = async (e) => {
    e.target.disabled = true;
    try {
      await needZip();
      const items = await api.listItems({ full: true });
      const zip = new JSZip();
      zip.file("items.json", JSON.stringify(items, null, 2));
      let n = 0;
      for (const it of items) for (const f of it.files || []) {
        status.textContent = `Fayllar yig'ilmoqda: ${++n}`;
        zip.file(`files/${it.id}/${f.path}`, await api.getFile(it.id, f.path));
      }
      const blob = await zip.generateAsync({ type: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `activity-hub-zaxira-${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      status.textContent = `Tayyor: ${items.length} ta material, ${n} ta fayl.`;
    } catch (err) { toast("Xatolik: " + err.message, true); }
    e.target.disabled = false;
  };
  document.getElementById("import").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      await needZip();
      const zip = await JSZip.loadAsync(file);
      const items = JSON.parse(await zip.file("items.json").async("string"));
      const existing = new Set((await api.listItems()).map((i) => i.id));
      let done = 0;
      for (const it of items) {
        status.textContent = `Tiklanmoqda: ${++done}/${items.length} — ${it.title}`;
        for (const f of it.files || []) {
          const z = zip.file(`files/${it.id}/${f.path}`);
          if (z) await api.putFile(it.id, f.path, new Blob([await z.async("uint8array")], { type: mimeOf(f.path) }));
        }
        await api.saveItem(it);
      }
      const added = items.filter((i) => !existing.has(i.id)).length;
      status.textContent = `Tayyor: ${items.length} ta material tiklandi (${added} ta yangi).`;
      toast("Zaxira tiklandi");
    } catch (err) { toast("Xatolik: zaxira faylini o'qib bo'lmadi (" + err.message + ")", true); }
  };
}

// ---------- ishga tushirish ----------
try {
  if (api.isDemo) document.getElementById("demo-banner").hidden = false;
  await api.init();
  user = await api.currentUser();
  // Kirish havolasidan qolgan tokenni manzil satridan tozalash
  if (/access_token|refresh_token|error_description/.test(location.hash)) {
    history.replaceState(null, "", location.pathname + location.search + "#/");
  }
} catch (e) {
  console.error(e);
  toast("Ulanishda xatolik: " + e.message, true);
}
window.addEventListener("hashchange", () => {
  window.onbeforeunload = null;
  route();
});
swReady();
route();
