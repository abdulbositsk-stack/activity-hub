// "How it works" page: short, step-by-step guides for every part of the platform (English + Uzbek).
import { getLang } from "./i18n.js";
import { esc } from "./ui.js";

const EN = {
  title: "How it works", sub: "Short guides for every part of Grammarland. Click a topic to open it.",
  quick: "Start a lesson in 3 steps",
  quickSteps: ["Open <b>Quizzes</b> and pick a quiz (or make one in <b>Create</b>).", "Press <b>🏆 Battle Board</b> for a team board game on the projector, or <b>📱 Smart Race</b> for a phone quiz.", "Follow the setup window and press <b>Start</b>. Results are saved in <b>Class reports</b>."],
  topics: [
    ["🏆", "Battle Board (team board game)", [
      "Teams take turns choosing a square on the board. Each square is a question; harder rows give more points (100–500).",
      "Click a square to open the question. Press <b>Start timer</b> (or Space) and let the team answer aloud.",
      "Press <b>Show answer</b> (or A) to show the correct answer, then give points with the green <b>+</b> or red <b>−</b> button on the team's card.",
      "<b>Back to board</b> (or Esc) closes the question. The game remembers itself: if the page closes, press <b>Resume game</b> on the home page.",
      "<b>Undo</b> takes back the last score change. <b>End game</b> shows the winner and saves the result in Class reports.",
    ]],
    ["⚙️", "Battle Board settings", [
      "<b>Number of teams</b>: 2 to 6 teams. Type team names and pick an animal for each.",
      "<b>Question timer</b>: seconds each team has to answer.",
      "<b>Special cards</b>: hidden surprise squares. <b>×2</b> doubles the points; <b>?</b> gives secret random points; <b>🎡</b> spin the wheel to set the points; <b>🎁</b> free bonus points with no question; <b>🦹</b> steal card: a correct answer takes the points from the leading team.",
      "<b>🎡 Wheel</b> button (top bar): spin to choose which team goes next, or type your students' names and spin to pick who answers.",
      "<b>🏆 Prizes</b>: before the game choose a Smart Card or Dollar Card for 1st, 2nd and 3rd place. The prizes are shown before the game starts and handed out on the podium. With <b>Streak reward</b> on, 3 correct answers in a row win a Smart Card. The <b>🎴 Cards</b> button gives a card to any team at any moment.",
      "<b>⚔️ Tie-break</b>: if teams finish level on top, one extra question appears. Tap the team that answers right first and it wins. You can also pick <b>Another question</b> or <b>Keep it a tie</b>.",
      "<b>Scoring</b>: choose if a wrong answer takes points away or not.",
      "<b>Steal chance</b>: after a wrong answer, another team may try to answer and win the points.",
      "<b>How teams answer</b>: the teacher judges aloud, or each team uses one phone as a buzzer (the fastest team answers first).",
      "<b>Board size</b>: tick the categories to use (up to 6) and choose 3, 4 or 5 questions per category. Short lessons need smaller boards.",
    ]],
    ["📳", "Phone buzzers", [
      "In the setup window choose <b>How teams answer → Phone buzzers</b>.",
      "Each team captain opens the address on the board (or scans the QR code), enters the PIN and taps their team.",
      "When you open a question, phones light up. The first team to press the big button answers. If they are wrong and Steal is on, the others can buzz again.",
    ]],
    ["📱", "Smart Race (everyone on phones)", [
      "Press <b>📱 Smart Race</b> on a quiz and choose <b>Everyone for themselves</b> or <b>Teams</b> (the app makes fair teams automatically).",
      "After typing their name, students pick an <b>animal avatar</b> (🐶 🦊 🐼 …). It shows in the player list, the scoreboard and on the podium. Click a question picture or GIF to show it full screen. Laptop keys: → (or Space/Enter) next, ↑ +10 seconds, ↓ stop answers now. The Next button is in the top-right corner. At the end an <b>award ceremony</b> shows 3rd, 2nd and then 1st place with their prizes.",
      "Students go to the address on the screen (or scan the QR code), type the <b>PIN</b> and their name. No account is needed.",
      "When everyone has joined, press <b>Start game</b>. Each question shows a picture, a timer and answer tiles; students answer on their phones.",
      "Faster correct answers get more points. After each question you see how many chose each answer, then the scoreboard.",
      "Rude names are blocked automatically, and you can remove a player with ✕ in the lobby.",
      "At the end, press <b>Download Excel report</b> for a summary sheet and every student's answers.",
    ]],
    ["🧩", "Question types", [
      "<b>Multiple choice</b>: pick one of 2–6 answers.",
      "<b>True / False</b>: is the sentence correct?",
      "<b>Type the answer</b>: students type the missing word(s). You can list other accepted spellings in the editor.",
      "<b>Word order</b>: students tap the shuffled words in the correct order.",
      "<b>Open answer</b>: the teacher checks it aloud (Battle Board only).",
    ]],
    ["📚", "Quizzes page", [
      "<b>My quizzes</b>: quizzes you saved or made. They are saved to your account, so you see them on any computer.",
      "<b>Grammar Library</b>: 108 ready topics from A1 to C1. Press ⋯ → <b>Save to My Quizzes</b> to change one.",
      "<b>Teachers' Library</b>: quizzes shared by all teachers. Press ⋯ → <b>Copy to My Quizzes</b> to keep one.",
      "Every card has the same buttons: 🏆 Battle Board, 📱 Smart Race and ⋯ (Edit, Share, Duplicate, Export, Delete).",
    ]],
    ["✨", "AI Generator", [
      "Open <b>Create → Generate with AI</b>. Choose the level (A1–C1), age group, topic, number of questions and question types.",
      "Press <b>Generate questions</b>. Check them, change or delete any, or ask for more.",
      "Save, then play. AI quizzes are shared in the Teachers' Library automatically; use ⋯ → <b>Unshare</b> to keep one private.",
    ]],
    ["✏️", "Editing a quiz", [
      "Change the title, level and timer at the top. Each category is a column on the Battle Board board.",
      "Click a question to edit it. <b>Picture / GIF</b>: choose one yourself, or leave it on automatic.",
      "Press <b>💾 Save</b> (it turns gold when there are unsaved changes), then <b>▶ Play</b>.",
    ]],
    ["📊", "Class reports", [
      "Every finished game is saved here with the date, team scores and the hardest questions, so you know what to revise.",
    ]],
    ["⚙️", "Settings and account", [
      "<b>🌙 / ☀️</b> in the top bar switches dark and light. <b>EN / UZ</b> changes the language.",
      "<b>Settings</b> (under the round account button): sound, music, your school name and logo.",
      "Without logging in (guest) you can play the Grammar Library. Log in with your Activity Hub teacher account to use AI, save quizzes and see the Teachers' Library.",
    ]],
  ],
};

const UZ = {
  title: "Qanday ishlaydi", sub: "Grammarland'ning har bir qismi uchun qisqa qo‘llanma. Mavzuni bosib oching.",
  quick: "Darsni 3 qadamda boshlang",
  quickSteps: ["<b>Testlar</b> bo‘limidan testni tanlang (yoki <b>Yaratish</b> orqali yangisini tuzing).", "Proyektorda jamoaviy o‘yin uchun <b>🏆 Battle Board</b>, telefonda test uchun <b>📱 Smart Race</b> ni bosing.", "Sozlash oynasini to‘ldirib, <b>Boshlash</b> ni bosing. Natijalar <b>Sinf hisobotlari</b>da saqlanadi."],
  topics: [
    ["🏆", "Battle Board (jamoaviy taxta o‘yini)", [
      "Jamoalar navbat bilan taxtadan katak tanlaydi. Har bir katak — savol; pastki qatorlar qiyinroq va ko‘proq ball beradi (100–500).",
      "Savolni ochish uchun katakni bosing. <b>Taymerni boshlash</b> (yoki Space) ni bosing, jamoa og‘zaki javob beradi.",
      "<b>Javobni ko‘rsatish</b> (yoki A) to‘g‘ri javobni ko‘rsatadi. So‘ng jamoa kartasidagi yashil <b>+</b> yoki qizil <b>−</b> tugma bilan ball bering.",
      "<b>Taxtaga qaytish</b> (yoki Esc) savolni yopadi. O‘yin o‘zini eslab qoladi: sahifa yopilsa, bosh sahifada <b>Davom ettirish</b> ni bosing.",
      "<b>Bekor qilish</b> oxirgi ball o‘zgarishini qaytaradi. <b>O‘yinni tugatish</b> g‘olibni ko‘rsatadi va natijani hisobotlarga saqlaydi.",
    ]],
    ["⚙️", "Battle Board sozlamalari", [
      "<b>Jamoalar soni</b>: 2 dan 6 gacha. Jamoa nomini yozing va hayvon belgisini tanlang.",
      "<b>Savol taymeri</b>: jamoaga javob uchun beriladigan soniyalar.",
      "<b>Maxsus kartalar</b>: yashirin sovg‘a kataklar. <b>×2</b> ballni ikki baravar qiladi; <b>?</b> yashirin tasodifiy ball; <b>🎡</b> g‘ildirak aylantirib ball tanlanadi; <b>🎁</b> savolsiz tekin bonus; <b>🦹</b> o‘g‘irlash: to‘g‘ri javob ballni yetakchi jamoadan olib beradi.",
      "Yuqoridagi <b>🎡 G‘ildirak</b> tugmasi: keyingi jamoani tanlash uchun aylantiring yoki o‘quvchilar ismini yozib, kim javob berishini tanlang.",
      "<b>🏆 Sovg‘alar</b>: o‘yindan oldin 1, 2 va 3-o‘rin uchun Smart Card yoki Dollar Card tanlang. Sovg‘alar o‘yin boshida ko‘rsatiladi va shohsupada topshiriladi. <b>Ketma-ketlik sovg‘asi</b> yoqilsa, ketma-ket 3 ta to‘g‘ri javob uchun Smart Card beriladi. <b>🎴 Kartalar</b> tugmasi istalgan paytda jamoaga karta beradi.",
      "<b>⚔️ Qo‘shimcha bellashuv</b>: o‘yin oxirida yuqorida ochko teng bo‘lsa, bitta qo‘shimcha savol chiqadi. Birinchi to‘g‘ri javob bergan jamoani bosing, u g‘olib bo‘ladi. Kerak bo‘lsa <b>Boshqa savol</b> yoki <b>Durang qoldirish</b> ni bosing.",
      "<b>Ball hisobi</b>: noto‘g‘ri javob ball olib qo‘yadimi yoki yo‘qmi.",
      "<b>Javobni tortib olish</b>: noto‘g‘ri javobdan keyin boshqa jamoa javob berib, ballni yutib olishi mumkin.",
      "<b>Jamoalar qanday javob beradi</b>: ustoz og‘zaki baholaydi yoki har jamoa bitta telefonni tugma sifatida ishlatadi (eng tez jamoa birinchi javob beradi).",
      "<b>Taxta o‘lchami</b>: kategoriyalarni belgilang (6 tagacha) va har biriga 3, 4 yoki 5 savol tanlang. Qisqa dars uchun kichik taxta qulay.",
    ]],
    ["📳", "Telefon tugmalari (buzzer)", [
      "Sozlash oynasida <b>Jamoalar qanday javob beradi → Telefon tugmalari</b> ni tanlang.",
      "Har jamoa sardori taxtadagi manzilni ochadi (yoki QR kodni skanerlaydi), PIN yozadi va jamoasini tanlaydi.",
      "Savol ochilganda telefonlar yonadi. Katta tugmani birinchi bosgan jamoa javob beradi. Noto‘g‘ri bo‘lsa va tortib olish yoqilgan bo‘lsa, boshqalar yana bosishi mumkin.",
    ]],
    ["📱", "Smart Race (hamma telefonda)", [
      "Testdagi <b>📱 Smart Race</b> ni bosing va <b>Har kim o‘zi uchun</b> yoki <b>Jamoalar</b> ni tanlang (ilova adolatli jamoalarni o‘zi tuzadi).",
      "O‘quvchilar ismini yozgandan keyin o‘ziga <b>hayvon avatarini</b> tanlaydi (🐶 🦊 🐼 …). Avatar ekrandagi ro‘yxatda, reytingda va shohsupada ko‘rinadi. Rasm yoki GIF ustiga bosilsa, butun ekranga kattalashadi. Noutbuk tugmalari: → (yoki Probel/Enter) keyingisi, ↑ +10 soniya, ↓ javoblarni hozir to‘xtatish. Keyingisi tugmasi yuqori o‘ng burchakda. Oxirida <b>taqdirlash marosimi</b>: 3, 2, keyin 1-o‘rin sovg‘alari bilan ko‘rsatiladi.",
      "O‘quvchilar ekrandagi manzilga kiradi (yoki QR kodni skanerlaydi), <b>PIN</b> va ismini yozadi. Akkaunt kerak emas.",
      "Hamma qo‘shilgach, <b>O‘yinni boshlash</b> ni bosing. Har savolda rasm, taymer va javob tugmalari chiqadi; o‘quvchilar telefonda javob beradi.",
      "Tezroq to‘g‘ri javob ko‘proq ball oladi. Har savoldan keyin qaysi javob necha marta tanlangani, so‘ng reyting ko‘rinadi.",
      "Odobsiz ismlar avtomatik to‘xtatiladi, kutish xonasida ✕ bilan o‘yinchini chiqarib yuborish mumkin.",
      "Oxirida <b>Excel hisobotni yuklab olish</b> ni bosing: umumiy natija va har bir o‘quvchining javoblari.",
    ]],
    ["🧩", "Savol turlari", [
      "<b>Bir nechta variant</b>: 2–6 javobdan bittasini tanlash.",
      "<b>To‘g‘ri / Noto‘g‘ri</b>: gap to‘g‘rimi?",
      "<b>Javobni yozish</b>: tushib qolgan so‘z(lar)ni yozish. Muharrirda boshqa to‘g‘ri yozilishlarni ham qo‘shish mumkin.",
      "<b>So‘z tartibi</b>: aralash so‘zlarni to‘g‘ri tartibda bosish.",
      "<b>Ochiq javob</b>: ustoz og‘zaki tekshiradi (faqat Battle Board).",
    ]],
    ["📚", "Testlar sahifasi", [
      "<b>Mening testlarim</b>: siz saqlagan yoki tuzgan testlar. Ular akkauntingizga saqlanadi, istalgan kompyuterda ko‘rinadi.",
      "<b>Grammatika kutubxonasi</b>: A1 dan C1 gacha 108 ta tayyor mavzu. O‘zgartirish uchun ⋯ → <b>Mening testlarimga saqlash</b>.",
      "<b>Ustozlar kutubxonasi</b>: barcha ustozlar ulashgan testlar. O‘zingizda saqlash uchun ⋯ → <b>Mening testlarimga nusxalash</b>.",
      "Har kartada bir xil tugmalar: 🏆 Battle Board, 📱 Smart Race va ⋯ (Tahrirlash, Ulashish, Nusxa, Eksport, O‘chirish).",
    ]],
    ["✨", "AI generator", [
      "<b>Yaratish → AI bilan yaratish</b> ni oching. Daraja (A1–C1), yosh guruhi, mavzu, savollar soni va turlarini tanlang.",
      "<b>Savollarni yaratish</b> ni bosing. Tekshiring, o‘zgartiring yoki o‘chiring, kerak bo‘lsa yana so‘rang.",
      "Saqlang va o‘ynang. AI testlari Ustozlar kutubxonasiga avtomatik ulashiladi; yopiq qoldirish uchun ⋯ → <b>Ulashishni to‘xtatish</b>.",
    ]],
    ["✏️", "Testni tahrirlash", [
      "Yuqorida nom, daraja va taymerni o‘zgartiring. Har bir kategoriya — Battle Board taxtasidagi bitta ustun.",
      "Savolni tahrirlash uchun ustiga bosing. <b>Rasm / GIF</b>: o‘zingiz tanlang yoki avtomatik qoldiring.",
      "<b>💾 Saqlash</b> ni bosing (saqlanmagan o‘zgarish bo‘lsa sariq bo‘ladi), so‘ng <b>▶ O‘ynash</b>.",
    ]],
    ["📊", "Sinf hisobotlari", [
      "Har bir tugagan o‘yin sana, jamoa ballari va eng qiyin savollar bilan shu yerda saqlanadi, nimani takrorlash kerakligini bilasiz.",
    ]],
    ["⚙️", "Sozlamalar va akkaunt", [
      "Yuqoridagi <b>🌙 / ☀️</b> qorong‘i va yorug‘ ko‘rinishni almashtiradi. <b>EN / UZ</b> tilni o‘zgartiradi.",
      "<b>Sozlamalar</b> (dumaloq akkaunt tugmasi ostida): ovoz, musiqa, maktab nomi va logotip.",
      "Kirmasdan (mehmon) Grammatika kutubxonasini o‘ynash mumkin. AI, testlarni saqlash va Ustozlar kutubxonasi uchun Activity Hub ustoz akkauntingiz bilan kiring.",
    ]],
  ],
};

const VID = { en: { t: "Video guide", other: "O'zbekcha" }, uz: { t: "Video qo'llanma", other: "English" } };
export function viewHelp(app) {
  const L = getLang() === "uz" ? "uz" : "en";
  const H = L === "uz" ? UZ : EN;
  let vl = L;
  app.innerHTML = `<div class="shell help">
    <div class="page-head"><div><h1>❓ ${esc(H.title)}</h1><p>${esc(H.sub)}</p></div></div>
    <section class="help-video" id="helpVideo"><div class="hv-head"><h3>▶ ${esc(VID[L].t)}</h3><button class="btn small" id="hvLang">${esc(VID[L].other)}</button></div>
      <video controls preload="metadata" playsinline poster="img/cover.png" src="../videos/arena-${L}.mp4"></video></section>
    <section class="help-quick"><h3>🚀 ${esc(H.quick)}</h3><ol>${H.quickSteps.map((s) => `<li>${s}</li>`).join("")}</ol></section>
    <div class="help-list">${H.topics.map(([i, title, steps], k) => `<details class="help-item" ${k === 0 ? "open" : ""}><summary><span class="hi">${i}</span>${esc(title)}</summary><ol>${steps.map((s) => `<li>${s}</li>`).join("")}</ol></details>`).join("")}</div>
  </div>`;
  const v = app.querySelector("#helpVideo video"), b = app.querySelector("#hvLang");
  b.onclick = () => { vl = vl === "uz" ? "en" : "uz"; v.src = `../videos/arena-${vl}.mp4`; v.play().catch(() => {}); b.textContent = VID[vl].other; };
  if (location.hash.includes("video")) setTimeout(() => app.querySelector("#helpVideo").scrollIntoView({ behavior: "smooth" }), 50);
}
