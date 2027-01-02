# 🎯 Activity Hub

Ustozlar uchun o'yinlar, faoliyatlar va materiallar markazi. Netlify, Vercel va Google Drive'dagi
narsalarni, HTML/ZIP o'yinlarni va PDF'larni bir joyda saqlaydi. HTML/ZIP o'yinlarning kodini
to'g'ridan-to'g'ri brauzerda tahrirlash mumkin.

## Imkoniyatlar

- **Katalog**: kategoriya (o'yin, faoliyat, test, material), fan, sinf, teglar bo'yicha filtr va qidiruv.
- **Faqat ustozlar**: Google bilan kirish; faqat "Ustozlar" ro'yxatidagi emaillar ichkariga kiradi. Admin ro'yxatni boshqaradi.
- **Qo'shish**: havola (Netlify / Vercel / Google Drive / boshqa sayt), HTML fayl, ZIP (ichida `index.html`), PDF.
- **Tahrirlash**: HTML/ZIP o'yinlar uchun kod muharriri (fayllar ro'yxati, saqlash, jonli ko'rish, yangi fayl yoki rasm yuklash).
- **Muqova rasmlari**: har bir kartochkada o'yinni tanib olish uchun rasm. O'zingiz rasm tanlaysiz (yoki Ctrl+V bilan qo'yasiz), bo'lmasa avtomatik topiladi: havolada sayt ko'rinishi, Google Drive'da fayl rasmi, ZIP'da ichidagi rasm, PDF'da birinchi sahifa. Hech narsa topilmasa, nomi va mavzusiga mos belgili muqova yasaladi.
- **Zaxira**: butun katalogni bitta ZIP'ga eksport qilish va qayta tiklash (sinov rejimidan Supabase'ga ko'chish uchun ham).
- **Telefon ilovasi**: saytni telefonda "Bosh ekranga qo'shish" mumkin.
- **ZIP yuklab olish**: tahrirlangan o'yinni ZIP qilib olib, xohlasangiz yana Netlify'ga joylash mumkin.

## Ishga tushirish

Hech qanday build kerak emas, bu oddiy statik sayt.

### 1. Sinov rejimi (darhol)
`js/config.js` bo'sh bo'lsa, sayt sinov rejimida ishlaydi: ma'lumotlar faqat brauzeringizda saqlanadi.
Mahalliy ishga tushirish: `npx serve .` yoki `python3 -m http.server`.

### 2. Haqiqiy rejim (Supabase, bepul)
1. [supabase.com](https://supabase.com) da yangi loyiha oching.
2. **SQL Editor** → `supabase/schema.sql` faylini joylang, oxiridagi emailni **o'zingiznikiga** almashtiring va **Run** bosing.
3. **Project Settings → API** dan `Project URL` va `anon public` kalitini oling va `js/config.js` ga yozing.
4. **Authentication → URL Configuration** da *Site URL* ga saytingiz manzilini yozing (masalan `https://activity-hub.netlify.app`).
5. Tavsiya: **Authentication → Providers → Email** da "Allow new users to sign up" yoqilgan bo'lsin (kirish havolasi uchun kerak). Ro'yxatda yo'q odamlar baribir hech narsani ko'ra olmaydi.

### Google bilan kirish (ixtiyoriy)
Kirish sahifasida (Activity Hub va Grammarland) faqat **"Google bilan kirish"** tugmasi bor (email/parol maydonlari olib tashlangan). Ustoz parolsiz, bitta tugma bilan kiradi.
Kim ichkariga kira olishini baribir **Ustozlar** ro'yxati hal qiladi: ro'yxatda yo'q Gmail "Ruxsat yo'q" sahifasini ko'radi.
Yoqish uchun:
1. [console.cloud.google.com](https://console.cloud.google.com) → yangi loyiha → **APIs & Services → OAuth consent screen**: *External*, ilova nomi, emailingiz. So'ng **Publish app** (aks holda faqat test foydalanuvchilar kira oladi).
2. **Credentials → Create credentials → OAuth client ID** → *Web application*.
   *Authorized redirect URIs* ga Supabase'dagi manzilni yozing: `https://<loyiha>.supabase.co/auth/v1/callback`.
3. Chiqqan **Client ID** va **Client secret** ni Supabase → **Authentication → Sign In / Providers → Google** ga yozing va yoqing.
4. Supabase → **Authentication → URL Configuration → Redirect URLs** ga saytingiz manzillarini qo'shing
   (masalan `https://activityhub.uz/**`).

### 3. Joylash
- **Netlify**: "Add new site → Import from GitHub" → shu repo. Build buyrug'i kerak emas.
- **Vercel**: "New Project" → shu repo → Framework: *Other*.

### Muqova rasmlari uchun (eski bazalar)
Agar bazani muqova rasmlari qo'shilishidan oldin sozlagan bo'lsangiz, Supabase → **SQL Editor** da bir marta shuni ishga tushiring:
```sql
alter table public.items add column if not exists thumbnail text;
```

### Egalik qoidalari (har kim o'z materialini o'zgartiradi)
Supabase → SQL Editor'da `supabase/ownership.sql` ni ishga tushiring. Shundan keyin materialni faqat
uni qo'shgan ustoz yoki admin tahrirlaydi va o'chiradi. Ko'rish hamma ustozlar uchun ochiq qoladi.
Supabase → Authentication → Sign In / Providers → Email'da **Confirm email** yoqilgan bo'lsin.

### Yuklangan o'yinlar uchun alohida sayt (xavfsizlik)
HTML/ZIP o'yinlar Hub bilan bir manzilda ochilsa, o'yin kodi ustozning login sessiyasini o'qiy oladi.
Buning oldini olish uchun `play-host` papkasini alohida sayt qilib joylang (masalan, app.netlify.com/drop
ga papkani tashlang) va uning manzilini (hozir: https://joyful-chimera-2c252a.netlify.app) `js/config.js` dagi `PLAY_ORIGIN` ga yozing.

## Netlify/Vercel'dagi o'yinni tahrirlanadigan qilish
Havola sifatida qo'shilgan o'yinni faqat ko'rish mumkin. Kodini tahrirlash uchun:
- **Netlify**: Site → Deploys → oxirgi deploy → **Download** (ZIP) → Activity Hub'ga ZIP sifatida yuklang.
- **Vercel / GitHub**: loyiha reposida **Code → Download ZIP** → yuklang.
  (Agar loyiha React/Vite kabi build qilinadigan bo'lsa, build natijasini — `dist/` yoki `build/` papkasini — ZIP qiling.)

## Tuzilishi
```
index.html            asosiy sahifa
css/style.css         dizayn
js/app.js             interfeys (katalog, ko'rish, forma, kod muharriri, ustozlar)
js/backend-local.js   sinov rejimi (IndexedDB)
js/backend-supabase.js haqiqiy rejim (Supabase)
js/config.js          Supabase sozlamalari
sw.js                 ZIP o'yinlarni sayt ichida ochib beruvchi service worker
supabase/schema.sql   baza, ruxsatlar va fayl ombori
```

## Eslatma
Yuklangan HTML o'yinlar sayt bilan bir domenda ishlaydi, shuning uchun faqat ishonchli ustozlarni ro'yxatga qo'shing.

## Grammarland (`battle-board/`)
Grammatika bellashuvlari: **Battle Board** (jamoalar proyektorda ballar taxtasidan savol tanlaydi) va
**Smart Race** (o'quvchilar telefonda `<sayt>/join` manziliga kirib PIN yozadi yoki QR kodni skanerlaydi; Supabase Realtime orqali ishlaydi). Manzil: `<sayt>/battle-board/`.
- Ustozlar bir marta Activity Hub akkaunti bilan kiradi; testlar akkauntga saqlanadi (`arena_quizzes`, `arena_history`).
- AI bilan yaratilgan testlar avtomatik **Teachers' Library** (`arena_shared`) ga chiqadi; muallif "Unshare" bilan olib tashlay oladi.
- CEFR A1–C1 darajalari, Battle Board taxta o'lchami (3–6 kategoriya × 3–5 savol), telefon "buzzer" rejimi (har jamoaga bitta telefon).
- Smart Race: yakka yoki jamoa rejimi (avtomatik bo'linadi), yozib javob berish va so'z tartibi savollari, Excel hisobot.
- Savollarga mavzuga mos GIF/rasm (`media-search` funksiyasi: GIPHY kaliti bo'lsa GIF, bo'lmasa Openverse rasmlari).
- Sozlamalar → Look: qorong'i yoki yorug' mavzu. Qisqa manzilni `battle-board/js/live-common.js` dagi `SHORT_JOIN` bilan o'zgartirish mumkin.
- Ma'lumotlar bazasi: `supabase/schema.sql` 7- va 8-bo'limlar.

### AI generator (Gemini) ni ulash
Gemini kaliti faqat serverda (Supabase Edge Function) saqlanadi, saytda ko'rinmaydi. Faqat "Ustozlar" ro'yxatidagilar foydalana oladi.
1. Kalit oling: [Google AI Studio](https://aistudio.google.com/app/apikey) → **Create API key**.
2. Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor** → nomi: `generate-quiz` →
   `supabase/functions/generate-quiz/index.ts` faylidagi kodni to'liq joylang → **Deploy**.
3. Supabase → **Edge Functions** → **Secrets** → **Add new secret**: Name `GEMINI_API_KEY`, Value — kalitingiz → **Save**.
   (Ixtiyoriy: `GEMINI_MODEL` — boshqa modelni tanlash uchun.)
4. Saytda Activity Hub'ga kiring → 🏆 Grammarland → **AI Generator**.

### Savol rasmlari (GIF)
1. `supabase/functions/media-search/index.ts` ni xuddi shunday `media-search` nomi bilan joylang ("Verify JWT" o'chiq).
2. Ixtiyoriy, GIF uchun: [GIPHY Developers](https://developers.giphy.com/dashboard/) → **Create an App** → API → kalitni
   Supabase **Secrets** ga `GIPHY_API_KEY` nomi bilan qo'ying. Kalitsiz ham bepul Openverse rasmlari ishlaydi.
