import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft } from "lucide-react";
import { loadKidStars, addKidStar, removeKidStar, reciters } from "./hifz";

type SMeta = { number: number; englishName: string; name: string; numberOfAyahs: number };
type Ayah = { text: string; g: number };
const ORDER = Array.from({ length: 37 }, (_, i) => 114 - i);
const cx = (...a: any[]) => a.filter(Boolean).join(" ");
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
function getLang() { try { return (document.documentElement.lang || "en").slice(0, 2).toLowerCase(); } catch { return "en"; } }

/* Spoken cues */
const CUES: Record<string, Record<string, string>> = {
  en: { now: "Now say it without looking!", ask: "Did you get it?", again: "Let's listen again.", tryAgain: "Try again without looking!", well: "MashaAllah! Well done!", tryLater: "Good try! Let's practise again next time." },
  ar: { now: "الآن اقرأها بدون أن تنظر!", ask: "هل حفظتها؟", again: "لنستمع مرة أخرى.", tryAgain: "حاول مرة أخرى بدون أن تنظر!", well: "ما شاء الله! أحسنت!", tryLater: "محاولة جيدة! لنتدرب مرة أخرى لاحقًا." },
  fr: { now: "Maintenant, récite sans regarder !", ask: "Tu l'as réussi ?", again: "Écoutons encore.", tryAgain: "Essaie encore sans regarder !", well: "Masha'Allah ! Bravo !", tryLater: "Bien essayé ! On s'entraînera encore la prochaine fois." },
  ur: { now: "اب بغیر دیکھے پڑھو!", ask: "کیا تم نے یاد کر لیا؟", again: "چلو دوبارہ سنتے ہیں۔", tryAgain: "بغیر دیکھے دوبارہ کوشش کرو!", well: "ماشاءاللہ! شاباش!", tryLater: "اچھی کوشش! اگلی بار پھر مشق کریں گے۔" },
  ha: { now: "Yanzu karanta ba tare da kallo ba!", ask: "Ka iya?", again: "Mu sake saurara.", tryAgain: "Sake gwadawa ba tare da kallo ba!", well: "Masha Allah! Madalla!", tryLater: "Kyakkyawan ƙoƙari! Za mu sake yi nan gaba." },
  id: { now: "Sekarang baca tanpa melihat!", ask: "Sudah hafal?", again: "Ayo dengarkan lagi.", tryAgain: "Coba lagi tanpa melihat!", well: "Masya Allah! Hebat!", tryLater: "Bagus! Kita latihan lagi nanti ya." },
  yo: { now: "Nísinsìnyí, ka á láì wò ó!", ask: "Ṣé o mọ̀ ọ́n?", again: "Jẹ́ ká tún gbọ́ ọ.", tryAgain: "Tún gbìyànjú láì wò ó!", well: "Masha Allah! O ṣe dáadáa!", tryLater: "O gbìyànjú dáadáa! A ó tún kọ́ ọ nígbà míì." },
  ig: { now: "Ugbu a, gụọ ya n'enweghị ile anya!", ask: "Ị maara ya?", again: "Ka anyị gee ntị ọzọ.", tryAgain: "Nwaa ọzọ n'enweghị ile anya!", well: "Masha Allah! Ị mere nke ọma!", tryLater: "Ị nwara nke ọma! Anyị ga-amụ ya ọzọ oge ọzọ." },
  tl: { now: "Ngayon, bigkasin mo nang hindi tumitingin!", ask: "Nakuha mo ba?", again: "Makinig tayo ulit.", tryAgain: "Subukan ulit nang hindi tumitingin!", well: "Masha Allah! Ang galing mo!", tryLater: "Magaling ang pagsubok mo! Magsanay tayo ulit sa susunod." },
  tr: { now: "Şimdi bakmadan oku!", ask: "Ezberledin mi?", again: "Hadi tekrar dinleyelim.", tryAgain: "Bakmadan tekrar dene!", well: "Maşallah! Aferin!", tryLater: "Güzel deneme! Bir dahaki sefere tekrar çalışalım." },
  sw: { now: "Sasa isome bila kuangalia!", ask: "Umeweza?", again: "Tusikilize tena.", tryAgain: "Jaribu tena bila kuangalia!", well: "Masha Allah! Hongera!", tryLater: "Jaribio zuri! Tutafanya mazoezi tena wakati ujao." },
  bn: { now: "এখন না দেখে পড়ো!", ask: "তুমি কি পেরেছ?", again: "চলো আবার শুনি।", tryAgain: "না দেখে আবার চেষ্টা করো!", well: "মাশাআল্লাহ! খুব ভালো!", tryLater: "ভালো চেষ্টা! পরের বার আবার অনুশীলন করব।" },
  ms: { now: "Sekarang baca tanpa melihat!", ask: "Sudah hafal?", again: "Jom dengar lagi.", tryAgain: "Cuba lagi tanpa melihat!", well: "Masya-Allah! Hebat!", tryLater: "Cubaan yang bagus! Kita berlatih lagi nanti." },
};

/* Screen text */
const UI: Record<string, Record<string, string>> = {
  en: { myQuran: "My Qur'an", title: "Learn a surah, one step at a time 📖", have: "You have {n} ⭐ surahs", have1: "You have 1 ⭐ surah", today: "Today: {a} of {b} new verses", goal: "Daily goal:", know: "✅ I already know some", playAll: "▶ Play all my ⭐", sayAlong: "Say it along", learnNext: "Learn next", ayat: "{n} ayat", learning: "Learning step by step", listen: "Listen {a} of {b}", listenAgain: "Let's listen again", showMe: "👀 Show me", didYou: "Did you get it?", yes: "👍 Yes", again: "🔁 Again", back: "Back to my surahs", finish: "Finish for today", keep: "Keep going", great: "Great job today! ⭐", tomorrow: "See you tomorrow! 👋", learned: "MashaAllah! You learned it! ⭐", masha: "MashaAllah! ⭐", tryLater: "Good try! Let's practise again next time.", loading: "Loading…", playing: "Playing {a} of {b}", sayAlongN: "Say it along · {a} of {b}", whichKnow: "Which surahs do you know? ⭐", tapKnow: "Tap the ones you can already say by heart.", done: "Done", noNet: "Could not load. Check your internet." },
  ar: { myQuran: "قرآني", title: "احفظ سورة خطوة بخطوة 📖", have: "عندك {n} ⭐ سور", have1: "عندك سورة واحدة ⭐", today: "اليوم: {a} من {b} آيات جديدة", goal: "هدفي اليومي:", know: "✅ أحفظ بعض السور", playAll: "▶ شغّل كل سوري ⭐", sayAlong: "اقرأ معه", learnNext: "احفظ التالية", ayat: "{n} آيات", learning: "نحفظ خطوة بخطوة", listen: "استمع {a} من {b}", listenAgain: "لنستمع مرة أخرى", showMe: "👀 أرني", didYou: "هل حفظتها؟", yes: "👍 نعم", again: "🔁 مرة أخرى", back: "العودة إلى سوري", finish: "انتهيت لليوم", keep: "أكمل", great: "أحسنت اليوم! ⭐", tomorrow: "نراك غدًا! 👋", learned: "ما شاء الله! حفظتها! ⭐", masha: "ما شاء الله! ⭐", tryLater: "محاولة جيدة! لنتدرب مرة أخرى لاحقًا.", loading: "جارٍ التحميل…", playing: "تشغيل {a} من {b}", sayAlongN: "اقرأ معه · {a} من {b}", whichKnow: "ما السور التي تحفظها؟ ⭐", tapKnow: "اضغط على السور التي تحفظها عن ظهر قلب.", done: "تم", noNet: "تعذّر التحميل. تحقّق من الإنترنت." },
  fr: { myQuran: "Mon Coran", title: "Apprends une sourate, pas à pas 📖", have: "Tu as {n} ⭐ sourates", have1: "Tu as 1 ⭐ sourate", today: "Aujourd'hui : {a} sur {b} nouveaux versets", goal: "Objectif du jour :", know: "✅ J'en connais déjà", playAll: "▶ Écouter toutes mes ⭐", sayAlong: "Récite avec lui", learnNext: "À apprendre", ayat: "{n} versets", learning: "J'apprends pas à pas", listen: "Écoute {a} sur {b}", listenAgain: "Écoutons encore", showMe: "👀 Montre-moi", didYou: "Tu l'as réussi ?", yes: "👍 Oui", again: "🔁 Encore", back: "Retour à mes sourates", finish: "Fini pour aujourd'hui", keep: "Continuer", great: "Bravo pour aujourd'hui ! ⭐", tomorrow: "À demain ! 👋", learned: "Masha'Allah ! Tu l'as apprise ! ⭐", masha: "Masha'Allah ! ⭐", tryLater: "Bien essayé ! On s'entraînera encore la prochaine fois.", loading: "Chargement…", playing: "Lecture {a} sur {b}", sayAlongN: "Récite avec lui · {a} sur {b}", whichKnow: "Quelles sourates connais-tu ? ⭐", tapKnow: "Touche celles que tu sais déjà par cœur.", done: "Terminé", noNet: "Impossible de charger. Vérifie ta connexion." },
  ur: { myQuran: "میرا قرآن", title: "سورت قدم بہ قدم یاد کرو 📖", have: "تمہارے پاس {n} ⭐ سورتیں ہیں", have1: "تمہارے پاس 1 ⭐ سورت ہے", today: "آج: {b} میں سے {a} نئی آیات", goal: "روزانہ ہدف:", know: "✅ کچھ سورتیں مجھے یاد ہیں", playAll: "▶ میری سب ⭐ سورتیں سناؤ", sayAlong: "ساتھ پڑھو", learnNext: "اگلی یاد کرو", ayat: "{n} آیات", learning: "قدم بہ قدم یاد کر رہے ہیں", listen: "سنو {a} / {b}", listenAgain: "چلو دوبارہ سنتے ہیں", showMe: "👀 دکھاؤ", didYou: "کیا یاد ہو گئی؟", yes: "👍 ہاں", again: "🔁 دوبارہ", back: "میری سورتوں پر واپس", finish: "آج کے لیے بس", keep: "جاری رکھو", great: "آج بہت اچھا کیا! ⭐", tomorrow: "کل ملتے ہیں! 👋", learned: "ماشاءاللہ! تم نے یاد کر لی! ⭐", masha: "ماشاءاللہ! ⭐", tryLater: "اچھی کوشش! اگلی بار پھر مشق کریں گے۔", loading: "لوڈ ہو رہا ہے…", playing: "چل رہی ہے {a} / {b}", sayAlongN: "ساتھ پڑھو · {a} / {b}", whichKnow: "تمہیں کون سی سورتیں یاد ہیں؟ ⭐", tapKnow: "جو سورتیں زبانی یاد ہیں ان پر ٹیپ کرو۔", done: "ہو گیا", noNet: "لوڈ نہیں ہو سکا۔ انٹرنیٹ چیک کرو۔" },
  id: { myQuran: "Al-Qur'anku", title: "Hafalkan surah, selangkah demi selangkah 📖", have: "Kamu punya {n} ⭐ surah", have1: "Kamu punya 1 ⭐ surah", today: "Hari ini: {a} dari {b} ayat baru", goal: "Target harian:", know: "✅ Aku sudah hafal beberapa", playAll: "▶ Putar semua ⭐ ku", sayAlong: "Baca bersama", learnNext: "Hafalkan berikutnya", ayat: "{n} ayat", learning: "Belajar selangkah demi selangkah", listen: "Dengar {a} dari {b}", listenAgain: "Ayo dengarkan lagi", showMe: "👀 Tunjukkan", didYou: "Sudah hafal?", yes: "👍 Ya", again: "🔁 Lagi", back: "Kembali ke surahku", finish: "Selesai hari ini", keep: "Lanjut", great: "Hebat hari ini! ⭐", tomorrow: "Sampai besok! 👋", learned: "Masya Allah! Kamu sudah hafal! ⭐", masha: "Masya Allah! ⭐", tryLater: "Bagus! Kita latihan lagi nanti ya.", loading: "Memuat…", playing: "Memutar {a} dari {b}", sayAlongN: "Baca bersama · {a} dari {b}", whichKnow: "Surah mana yang sudah kamu hafal? ⭐", tapKnow: "Ketuk surah yang sudah kamu hafal.", done: "Selesai", noNet: "Gagal memuat. Periksa internetmu." },
  ha: { myQuran: "Alƙur'anina", title: "Haddace sura, mataki-mataki 📖", have: "Kana da sura {n} ⭐", have1: "Kana da sura 1 ⭐", today: "Yau: {a} cikin {b} sababbin ayoyi", goal: "Burin yau:", know: "✅ Na riga na haddace wasu", playAll: "▶ Kunna duk surorina ⭐", sayAlong: "Karanta tare", learnNext: "Haddace na gaba", ayat: "ayoyi {n}", learning: "Muna haddacewa mataki-mataki", listen: "Saurara {a} cikin {b}", listenAgain: "Mu sake saurara", showMe: "👀 Nuna min", didYou: "Ka iya?", yes: "👍 Eh", again: "🔁 Sake", back: "Koma surorina", finish: "Na gama na yau", keep: "Ci gaba", great: "Madalla da aikin yau! ⭐", tomorrow: "Sai gobe! 👋", learned: "Masha Allah! Ka haddace ta! ⭐", masha: "Masha Allah! ⭐", tryLater: "Kyakkyawan ƙoƙari! Za mu sake yi nan gaba.", loading: "Ana lodawa…", playing: "Ana kunnawa {a} cikin {b}", sayAlongN: "Karanta tare · {a} cikin {b}", whichKnow: "Wadanne surori ka haddace? ⭐", tapKnow: "Taɓa waɗanda ka riga ka haddace.", done: "Shi ke nan", noNet: "Ba a iya lodawa ba. Duba intanet ɗinka." },
  tl: { myQuran: "Aking Qur'an", title: "Isaulo ang isang surah, hakbang-hakbang 📖", have: "Mayroon kang {n} ⭐ na surah", have1: "Mayroon kang 1 ⭐ na surah", today: "Ngayon: {a} sa {b} bagong talata", goal: "Layunin araw-araw:", know: "✅ May alam na ako", playAll: "▶ Patugtugin lahat ng ⭐ ko", sayAlong: "Sabayan mo", learnNext: "Susunod na isaulo", ayat: "{n} talata", learning: "Paisa-isang hakbang", listen: "Makinig {a} sa {b}", listenAgain: "Makinig tayo ulit", showMe: "👀 Ipakita", didYou: "Nakuha mo ba?", yes: "👍 Oo", again: "🔁 Ulit", back: "Bumalik sa mga surah ko", finish: "Tapos na ngayong araw", keep: "Ituloy", great: "Magaling ngayong araw! ⭐", tomorrow: "Hanggang bukas! 👋", learned: "Masha Allah! Naisaulo mo na! ⭐", masha: "Masha Allah! ⭐", tryLater: "Magaling ang pagsubok mo! Magsanay tayo ulit sa susunod.", loading: "Naglo-load…", playing: "Tumutugtog {a} sa {b}", sayAlongN: "Sabayan mo · {a} sa {b}", whichKnow: "Aling mga surah ang alam mo na? ⭐", tapKnow: "Pindutin ang mga alam mo na nang saulado.", done: "Tapos", noNet: "Hindi ma-load. Tingnan ang internet mo." },
  yo: { myQuran: "Kùránì mi", title: "Há sùúrà sórí, díẹ̀díẹ̀ 📖", have: "O ní sùúrà {n} ⭐", have1: "O ní sùúrà 1 ⭐", today: "Lónìí: {a} nínú {b} àyá tuntun", goal: "Àfojúsùn ojoojúmọ́:", know: "✅ Mo ti mọ díẹ̀ sórí", playAll: "▶ Gbọ́ gbogbo ⭐ mi", sayAlong: "Kà á pẹ̀lú rẹ̀", learnNext: "Kọ́ èyí tó kàn", ayat: "àyá {n}", learning: "À ń kọ́ ọ díẹ̀díẹ̀", listen: "Gbọ́ {a} nínú {b}", listenAgain: "Jẹ́ ká tún gbọ́ ọ", showMe: "👀 Fi hàn mí", didYou: "Ṣé o mọ̀ ọ́n?", yes: "👍 Bẹ́ẹ̀ni", again: "🔁 Lẹ́ẹ̀kan sí i", back: "Padà sí sùúrà mi", finish: "Ó tó fún òní", keep: "Máa bá a lọ", great: "O ṣe dáadáa lónìí! ⭐", tomorrow: "Ó dìgbà ọ̀la! 👋", learned: "Masha Allah! O ti há a sórí! ⭐", masha: "Masha Allah! ⭐", tryLater: "O gbìyànjú dáadáa! A ó tún kọ́ ọ nígbà míì.", loading: "Ó ń bọ̀…", playing: "Ó ń ká {a} nínú {b}", sayAlongN: "Kà á pẹ̀lú rẹ̀ · {a} nínú {b}", whichKnow: "Àwọn sùúrà wo lo ti mọ̀ sórí? ⭐", tapKnow: "Tẹ àwọn tí o ti mọ̀ sórí.", done: "Ó parí", noNet: "Kò lè ṣí. Ṣàyẹ̀wò íńtánẹ́ẹ̀tì rẹ." },
  ig: { myQuran: "Kur'an m", title: "Mụta surah, nwayọ nwayọ 📖", have: "Ị nwere surah {n} ⭐", have1: "Ị nwere surah 1 ⭐", today: "Taa: {a} n'ime {b} amaokwu ọhụrụ", goal: "Ebumnuche kwa ụbọchị:", know: "✅ Amaarala m ụfọdụ", playAll: "▶ Kpọọ ⭐ m niile", sayAlong: "Gụkọta ya", learnNext: "Mụta nke na-esote", ayat: "amaokwu {n}", learning: "Anyị na-amụ nwayọ nwayọ", listen: "Gee ntị {a} n'ime {b}", listenAgain: "Ka anyị gee ntị ọzọ", showMe: "👀 Gosi m", didYou: "Ị maara ya?", yes: "👍 Ee", again: "🔁 Ọzọ", back: "Laghachi na surah m", finish: "Ezuola maka taa", keep: "Gaa n'ihu", great: "Ị mere nke ọma taa! ⭐", tomorrow: "Ka ọ dị echi! 👋", learned: "Masha Allah! Ị mụtala ya! ⭐", masha: "Masha Allah! ⭐", tryLater: "Ị nwara nke ọma! Anyị ga-amụ ya ọzọ oge ọzọ.", loading: "Ọ na-ebu…", playing: "Ọ na-akpọ {a} n'ime {b}", sayAlongN: "Gụkọta ya · {a} n'ime {b}", whichKnow: "Kedu surah ị maara n'isi? ⭐", tapKnow: "Pịa ndị ị maara n'isi.", done: "Emechaala", noNet: "Enweghị ike ibu. Lelee ịntanetị gị." },
  bn: { myQuran: "আমার কুরআন", title: "ধাপে ধাপে একটি সূরা মুখস্থ করো 📖", have: "তোমার {n}টি ⭐ সূরা আছে", have1: "তোমার ১টি ⭐ সূরা আছে", today: "আজ: {b}টির মধ্যে {a}টি নতুন আয়াত", goal: "দৈনিক লক্ষ্য:", know: "✅ কিছু সূরা আমি জানি", playAll: "▶ আমার সব ⭐ চালাও", sayAlong: "সাথে পড়ো", learnNext: "পরেরটা শেখো", ayat: "{n}টি আয়াত", learning: "ধাপে ধাপে শিখছি", listen: "শোনো {a}/{b}", listenAgain: "চলো আবার শুনি", showMe: "👀 দেখাও", didYou: "তুমি কি পেরেছ?", yes: "👍 হ্যাঁ", again: "🔁 আবার", back: "আমার সূরাগুলোতে ফিরে যাও", finish: "আজকের মতো শেষ", keep: "চালিয়ে যাও", great: "আজ খুব ভালো করেছ! ⭐", tomorrow: "কাল দেখা হবে! 👋", learned: "মাশাআল্লাহ! তুমি মুখস্থ করেছ! ⭐", masha: "মাশাআল্লাহ! ⭐", tryLater: "ভালো চেষ্টা! পরের বার আবার অনুশীলন করব।", loading: "লোড হচ্ছে…", playing: "চলছে {a}/{b}", sayAlongN: "সাথে পড়ো · {a}/{b}", whichKnow: "কোন সূরাগুলো তুমি জানো? ⭐", tapKnow: "যেগুলো মুখস্থ আছে সেগুলোতে চাপ দাও।", done: "হয়েছে", noNet: "লোড করা যায়নি। ইন্টারনেট দেখো।" },
  ms: { myQuran: "Al-Quran saya", title: "Hafal surah, langkah demi langkah 📖", have: "Kamu ada {n} ⭐ surah", have1: "Kamu ada 1 ⭐ surah", today: "Hari ini: {a} daripada {b} ayat baharu", goal: "Sasaran harian:", know: "✅ Saya sudah hafal beberapa", playAll: "▶ Main semua ⭐ saya", sayAlong: "Baca bersama", learnNext: "Hafal seterusnya", ayat: "{n} ayat", learning: "Belajar langkah demi langkah", listen: "Dengar {a} daripada {b}", listenAgain: "Jom dengar lagi", showMe: "👀 Tunjukkan", didYou: "Sudah hafal?", yes: "👍 Ya", again: "🔁 Lagi", back: "Kembali ke surah saya", finish: "Cukup untuk hari ini", keep: "Teruskan", great: "Hebat hari ini! ⭐", tomorrow: "Jumpa esok! 👋", learned: "Masya-Allah! Kamu sudah hafal! ⭐", masha: "Masya-Allah! ⭐", tryLater: "Cubaan yang bagus! Kita berlatih lagi nanti.", loading: "Memuatkan…", playing: "Memainkan {a} daripada {b}", sayAlongN: "Baca bersama · {a} daripada {b}", whichKnow: "Surah mana yang kamu sudah hafal? ⭐", tapKnow: "Ketik surah yang kamu sudah hafal.", done: "Selesai", noNet: "Gagal dimuatkan. Semak internet kamu." },
};

export function KidHifz() {
  const [lang, setLang] = useState("en");
  const langRef = useRef(lang); langRef.current = lang;
  const t = (k: string, v: Record<string, string | number> = {}) => { const d = UI[langRef.current] ?? UI.en!; let s = d[k] ?? UI.en![k] ?? k; for (const [x, y] of Object.entries(v)) s = s.split(`{${x}}`).join(String(y)); return s; };

  const [list, setList] = useState<SMeta[]>([]);
  const [stars, setStars] = useState<number[]>([]);
  const [active, setActive] = useState<SMeta | null>(null);
  const [ayahs, setAyahs] = useState<Ayah[] | null>(null);
  const [cur, setCur] = useState<number | null>(null);
  const [hide, setHide] = useState<[number, number] | null>(null);
  const [msg, setMsg] = useState("");
  const [ask, setAsk] = useState<null | "show" | "check" | "end" | "goal">(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const runId = useRef(0);
  const resolver = useRef<((v: string) => void) | null>(null);
  const lineRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const [qari, setQari] = useState<string>(() => { try { return localStorage.getItem("kidQari") || reciters[0]!.id; } catch { return reciters[0]!.id; } });
  const qariRef = useRef(qari); qariRef.current = qari;
  const [knowOpen, setKnowOpen] = useState(false);
  const [goal, setGoal] = useState<number>(() => { try { return Number(localStorage.getItem("kidGoal")) || 3; } catch { return 3; } });
  const goalRef = useRef(goal); goalRef.current = goal;

  function pickQari(id: string) { setQari(id); try { localStorage.setItem("kidQari", id); } catch { /* ignore */ } }
  function pickGoal(n: number) { setGoal(n); try { localStorage.setItem("kidGoal", String(n)); } catch { /* ignore */ } }
  function toggleKnown(n: number) { if (stars.includes(n)) { setStars(s => s.filter(x => x !== n)); void removeKidStar(n); } else { setStars(s => [...s, n]); void addKidStar(n); } }
  const qariUrl = (g: number) => { const r = reciters.find(x => x.id === qariRef.current) ?? reciters[0]!; return `https://cdn.islamic.network/quran/audio/${r.bitrate}/${r.id}/${g}.mp3`; };

  useEffect(() => {
    setLang(getLang());
    const mo = new MutationObserver(() => setLang(getLang()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    try { const c = sessionStorage.getItem("kidSurahList"); if (c) setList(JSON.parse(c)); } catch { /* ignore */ }
    fetch("https://api.alquran.cloud/v1/surah").then(r => r.json()).then(j => {
      const d = (j?.data ?? []).filter((x: SMeta) => x.number >= 78).map((x: SMeta) => ({ number: x.number, englishName: x.englishName, name: x.name, numberOfAyahs: x.numberOfAyahs }));
      setList(d); try { sessionStorage.setItem("kidSurahList", JSON.stringify(d)); } catch { /* ignore */ }
    }).catch(() => {});
    void loadKidStars().then(setStars);
    return () => { mo.disconnect(); runId.current++; try { audioRef.current?.pause(); } catch { /* ignore */ } };
  }, []);
  useEffect(() => { if (cur !== null) lineRefs.current[cur]?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [cur]);

  function play(url: string, id: number): Promise<void> {
    return new Promise(res => {
      if (runId.current !== id) { res(); return; }
      const a = audioRef.current ?? new Audio(); audioRef.current = a;
      const done = () => { a.onended = null; a.onerror = null; res(); };
      a.onended = done; a.onerror = done; a.src = url;
      a.play().catch(done);
    });
  }
  function cue(key: string, id: number) {
    const l = getLang(); const set = CUES[l] ? l : "en";
    const text = CUES[set]![key] ?? CUES.en![key]!;
    return play(`/api/tts?text=${encodeURIComponent(text)}&lang=${set}&who=kid`, id);
  }
  function askFor(kind: "show" | "check" | "goal"): Promise<string> { return new Promise(r => { resolver.current = r; setAsk(kind); }); }
  function answer(v: string) { const r = resolver.current; resolver.current = null; setAsk(null); setCountdown(null); r?.(v); }
  async function playRange(a: number, b: number, id: number, A: Ayah[]) {
    for (let i = a; i <= b; i++) { if (runId.current !== id) return; setCur(i); await play(qariUrl(A[i]!.g), id); await wait(300); }
    setCur(null);
  }
  async function check(a: number, b: number, id: number, A: Ayah[], first: boolean): Promise<boolean | null> {
    setCur(null); setHide([a, b]);
    await cue(first ? "now" : "tryAgain", id);
    if (runId.current !== id) return null;
    const words = A.slice(a, b + 1).reduce((n, x) => n + x.text.trim().split(/\s+/).length, 0);
    const secs = Math.min(40, Math.max(8, words + 4));
    const timer = new Promise<string>(res => {
      let left = secs; setCountdown(left);
      const iv = setInterval(() => {
        left--;
        if (runId.current !== id || !resolver.current) { clearInterval(iv); res("x"); return; }
        if (left <= 0) { clearInterval(iv); res("time"); return; }
        setCountdown(left);
      }, 1000);
    });
    await Promise.race([askFor("show"), timer]);
    resolver.current = null; setAsk(null); setCountdown(null);
    if (runId.current !== id) return null;
    setHide(null);
    void cue("ask", id);
    const v = await askFor("check");
    if (runId.current !== id) return null;
    return v === "yes";
  }
  async function drill(a: number, b: number, first: number, again: number, id: number, A: Ayah[], maxMiss = 99): Promise<"ok" | "fail" | null> {
    let round = 0;
    while (runId.current === id) {
      if (round > 0) { setMsg(t("listenAgain")); await cue("again", id); }
      const reps = round === 0 ? first : again;
      for (let r = 0; r < reps; r++) { if (runId.current !== id) return null; setMsg(t("listen", { a: r + 1, b: reps })); await playRange(a, b, id, A); }
      if (runId.current !== id) return null;
      setMsg("");
      const ok = await check(a, b, id, A, round === 0);
      if (ok === null) return null;
      if (ok) return "ok";
      round++; if (round >= maxMiss) return "fail";
    }
    return null;
  }
  function readDaily(): { day: string; n: number; asked?: number } {
    const today = new Date().toISOString().slice(0, 10);
    try { const x = JSON.parse(localStorage.getItem("kidDaily") || "{}"); if (x.day === today) return x; } catch { /* ignore */ }
    return { day: today, n: 0 };
  }
  function writeDaily(d: { day: string; n: number; asked?: number }) { try { localStorage.setItem("kidDaily", JSON.stringify(d)); } catch { /* ignore */ } }
  /** True when the child chose to stop for today. */
  async function goalPause(id: number): Promise<boolean> {
    const d = readDaily();
    if (d.n < goalRef.current || d.asked === goalRef.current) return false;
    d.asked = goalRef.current; writeDaily(d);
    setHide(null); setMsg(t("great")); await cue("well", id);
    if (runId.current !== id) return true;
    const c = await askFor("goal");
    if (runId.current !== id) return true;
    if (c === "stop") { setMsg(t("tomorrow")); setAsk("end"); return true; }
    return false;
  }
  async function learn(n: number, A: Ayah[], id: number) {
    const key = `kidHifzPos_${n}`;
    let start = 0; try { start = Math.min(A.length - 1, Number(localStorage.getItem(key)) || 0); } catch { /* ignore */ }
    const long = A.length > 10;
    for (let i = start; i < A.length; i++) {
      if (await goalPause(id)) return;
      if (await drill(i, i, 5, 3, id, A) === null) return;
      const g0 = long ? Math.floor(i / 5) * 5 : 0;
      const gEnd = long ? Math.min(A.length - 1, g0 + 4) : A.length - 1;
      if (i > g0 && i < gEnd) { if (await drill(g0, i, 3, 3, id, A) === null) return; }
      if (long && i === gEnd && i > g0) { if (await drill(g0, gEnd, 5, 3, id, A) === null) return; }
      try { localStorage.setItem(key, String(i + 1)); } catch { /* ignore */ }
      { const d = readDaily(); d.n++; writeDaily(d); }
    }
    if (A.length > 1) {
      if (!long) {
        const r = await drill(0, A.length - 1, 5, 3, id, A, 3);
        if (r === null) return;
        if (r === "fail") { try { localStorage.removeItem(key); } catch { /* ignore */ } setMsg(t("tryLater")); await cue("tryLater", id); setAsk("end"); return; }
      } else { setMsg(t("sayAlong")); await playRange(0, A.length - 1, id, A); if (runId.current !== id) return; }
    }
    try { localStorage.removeItem(key); } catch { /* ignore */ }
    void addKidStar(n); setStars(s => (s.includes(n) ? s : [...s, n]));
    setMsg(t("learned")); await cue("well", id); setAsk("end");
  }
  async function along(A: Ayah[], id: number) {
    for (let r = 0; r < 2; r++) { if (runId.current !== id) return; setMsg(t("sayAlongN", { a: r + 1, b: 2 })); await playRange(0, A.length - 1, id, A); }
    if (runId.current !== id) return;
    setMsg(t("masha")); await cue("well", id); setAsk("end");
  }
  async function fetchAyahs(n: number): Promise<Ayah[]> {
    const j = await fetch(`https://api.alquran.cloud/v1/surah/${n}/quran-uthmani`).then(r => r.json());
    return (j?.data?.ayahs ?? []).map((x: any, i: number) => {
      let tx = String(x.text);
      if (i === 0 && n !== 1 && n !== 9) { const w = tx.split(/\s+/); if (w.length > 4 && w[0]!.startsWith("بِسْمِ")) tx = w.slice(4).join(" "); }
      return { text: tx, g: Number(x.number) };
    });
  }
  async function open(s: SMeta) {
    const id = ++runId.current;
    setActive(s); setAyahs(null); setMsg(t("loading")); setAsk(null); setHide(null); setCur(null);
    try {
      const A = await fetchAyahs(s.number);
      if (runId.current !== id) return;
      setAyahs(A); setMsg("");
      if (stars.includes(s.number)) await along(A, id); else await learn(s.number, A, id);
    } catch { setMsg(t("noNet")); setAsk("end"); }
  }
  async function playAll() {
    const id = ++runId.current;
    const queue = ORDER.filter(n => stars.includes(n)).map(n => list.find(x => x.number === n)).filter(Boolean) as SMeta[];
    if (!queue.length) return;
    setAsk(null); setHide(null); setCur(null);
    for (let q = 0; q < queue.length; q++) {
      const sm = queue[q]!;
      setActive(sm); setAyahs(null); setMsg(t("playing", { a: q + 1, b: queue.length }));
      let A: Ayah[] = []; try { A = await fetchAyahs(sm.number); } catch { continue; }
      if (runId.current !== id) return;
      setAyahs(A);
      await playRange(0, A.length - 1, id, A);
      if (runId.current !== id) return;
      await wait(800);
    }
    setMsg(t("masha")); await cue("well", id); setAsk("end");
  }
  function exit() {
    runId.current++; try { audioRef.current?.pause(); } catch { /* ignore */ }
    resolver.current = null; setAsk(null); setCountdown(null); setActive(null); setAyahs(null); setCur(null); setHide(null); setMsg("");
  }

  const todayN = (() => { try { const x = JSON.parse(localStorage.getItem("kidDaily") || "{}"); return x.day === new Date().toISOString().slice(0, 10) ? Number(x.n) || 0 : 0; } catch { return 0; } })();
  const ar = lang === "ar";
  const qariPicker = <label className="inline-flex max-w-full items-center gap-2 rounded-full border-2 border-foreground bg-background px-3 py-1 text-sm font-bold">🎙️ <select value={qari} onChange={e => pickQari(e.target.value)} className="min-w-0 bg-transparent outline-none">{reciters.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>;

  if (active) {
    const controls = (
      <div className="fixed inset-x-3 bottom-[92px] z-[55] mx-auto max-w-md rounded-3xl border-2 border-foreground bg-background p-3 shadow-lg lg:bottom-6">
        {msg && <p className="text-center text-base font-bold">{msg}</p>}
        {ask === "show" && <button type="button" onClick={() => answer("show")} className="mt-2 h-14 w-full rounded-2xl bg-primary text-lg font-bold">{t("showMe")}{countdown ? ` · ${countdown}` : ""}</button>}
        {ask === "check" && <div className="mt-1"><p className="text-center font-serif text-2xl">{t("didYou")}</p><div className="mt-2 flex gap-2"><button type="button" onClick={() => answer("yes")} className="h-14 flex-1 rounded-2xl bg-secondary text-lg font-bold text-secondary-foreground">{t("yes")}</button><button type="button" onClick={() => answer("again")} className="h-14 flex-1 rounded-2xl border-2 border-foreground text-lg font-bold">{t("again")}</button></div></div>}
        {ask === "goal" && <div className="mt-2 flex gap-2"><button type="button" onClick={() => answer("stop")} className="h-14 flex-1 rounded-2xl bg-primary text-base font-bold">{t("finish")}</button><button type="button" onClick={() => answer("more")} className="h-14 flex-1 rounded-2xl border-2 border-foreground text-base font-bold">{t("keep")}</button></div>}
        {ask === "end" && <button type="button" onClick={exit} className="mt-2 h-14 w-full rounded-2xl bg-primary text-lg font-bold">{t("back")}</button>}
      </div>
    );
    return <div className="pb-48">
      <div className="flex items-center gap-3"><button type="button" aria-label="Back" onClick={exit} className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-foreground"><ArrowLeft className="size-5 rtl:rotate-180"/></button><div className="min-w-0">{!ar && <h1 className="truncate font-serif text-3xl leading-none">{active.englishName}</h1>}<p className="text-sm text-muted-foreground">{stars.includes(active.number) ? t("sayAlong") + " ⭐" : t("today", { a: Math.min(todayN, goal), b: goal })}</p></div><span className="ms-auto font-arabic text-3xl" lang="ar" dir="rtl">{active.name}</span></div>
      <div className="mt-3">{qariPicker}</div>
      <div className="mt-4 space-y-3 rounded-3xl border-2 border-foreground bg-background p-4" dir="rtl" lang="ar">
        {!ayahs ? <p className="text-center text-sm">{t("loading")}</p> : ayahs.map((x, i) => {
          const hidden = hide && i >= hide[0] && i <= hide[1];
          return <p key={i} ref={el => { lineRefs.current[i] = el; }} className={cx("rounded-2xl px-3 py-2 font-arabic text-3xl leading-loose transition", cur === i && "bg-primary/40", hidden && "select-none blur-md")}>{x.text} <span className="text-base text-muted-foreground">﴿{i + 1}﴾</span></p>;
        })}
      </div>
      {typeof document !== "undefined" && createPortal(controls, document.body)}
    </div>;
  }

  const byNum = new Map(list.map(s => [s.number, s]));
  return <div>
    <div className="rounded-3xl border-2 border-foreground bg-primary p-5">
      <p className="text-xs font-bold uppercase">{t("myQuran")}</p>
      <h1 className="mt-1 font-serif text-3xl leading-tight">{t("title")}</h1>
      <p className="mt-1 text-sm">{stars.length === 1 ? t("have1") : t("have", { n: stars.length })}</p>
      <p className="mt-2 text-sm font-bold">{t("today", { a: Math.min(todayN, goal), b: goal })} {todayN >= goal ? "✅" : ""}</p>
      <div className="mt-1 flex max-w-48 gap-1">{Array.from({ length: goal }, (_, i) => <span key={i} className={cx("h-2.5 flex-1 rounded-full border border-foreground", i < todayN ? "bg-foreground" : "bg-background")}/>)}</div>
      <div className="mt-2 flex flex-wrap items-center gap-1 text-xs font-bold">{t("goal")}{[1, 2, 3, 5, 7, 10].map(n => <button key={n} type="button" onClick={() => pickGoal(n)} className={cx("rounded-full border-2 border-foreground px-2.5 py-0.5", goal === n ? "bg-foreground text-background" : "bg-background")}>{n}</button>)}</div>
      <div className="mt-3 flex flex-wrap gap-2">{qariPicker}<button type="button" onClick={() => setKnowOpen(true)} className="rounded-full border-2 border-foreground bg-background px-3 py-1 text-sm font-bold">{t("know")}</button>{stars.length > 0 && <button type="button" onClick={() => void playAll()} className="rounded-full border-2 border-foreground bg-foreground px-3 py-1 text-sm font-bold text-background">{t("playAll")}</button>}</div>
    </div>
    <div className="mt-4 grid grid-cols-2 gap-3">
      {ORDER.map((n, k) => {
        const s = byNum.get(n); if (!s) return null;
        const done = stars.includes(n);
        const unlocked = k === 0 || done || stars.includes(ORDER[k - 1]!);
        const next = unlocked && !done;
        return <button key={n} type="button" disabled={!unlocked} onClick={() => void open(s)} className={cx("flex min-h-32 flex-col justify-between rounded-3xl border-2 border-foreground p-3 text-start transition active:scale-95", next ? "bg-primary" : done ? "bg-secondary/15" : "bg-background opacity-50")}>
          <span className="flex items-start justify-between"><span className="grid size-8 place-items-center rounded-full border-2 border-foreground text-xs font-bold">{n}</span><span className="text-xl">{done ? "⭐" : next ? "✨" : "🔒"}</span></span>
          <span><span className="block font-arabic text-2xl" lang="ar" dir="rtl">{s.name}</span>{!ar && <b className="block truncate text-sm">{s.englishName}</b>}<small className="text-xs">{done ? t("sayAlong") : next ? t("learnNext") : t("ayat", { n: s.numberOfAyahs })}</small></span>
        </button>;
      })}
    </div>
    {knowOpen && typeof document !== "undefined" && createPortal(<div className="fixed inset-0 z-[70] flex items-end justify-center bg-foreground/40 p-3 sm:items-center" onClick={() => setKnowOpen(false)}><div className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-foreground bg-background p-5" onClick={e => e.stopPropagation()}><h3 className="font-serif text-2xl">{t("whichKnow")}</h3><p className="mt-1 text-sm text-muted-foreground">{t("tapKnow")}</p><div className="mt-3 grid grid-cols-2 gap-2">{ORDER.map(n => { const s = byNum.get(n); if (!s) return null; const on = stars.includes(n); return <button key={n} type="button" onClick={() => toggleKnown(n)} className={cx("rounded-2xl border-2 border-foreground p-2 text-start text-sm font-bold", on ? "bg-secondary text-secondary-foreground" : "bg-background")}>{on ? "⭐ " : ""}{ar ? s.name : s.englishName}</button>; })}</div><button type="button" onClick={() => setKnowOpen(false)} className="mt-4 h-12 w-full rounded-2xl bg-primary text-base font-bold">{t("done")}</button></div></div>, document.body)}
  </div>;
}
