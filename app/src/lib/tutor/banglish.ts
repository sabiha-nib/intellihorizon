// Banglish (Bangla written in Latin letters) understanding. Pure and offline: it recognises Banglish questions and maps
// common curriculum words to their Bangla-script form for searching the Bangla-medium books, tolerating the many ways
// students spell the same word (sourojogot, sourjogot, shourjo jogot -> সৌরজগৎ). The model does the deeper
// understanding; this keeps search working even when no model is available.

/** Everyday Banglish function words. They mark a question as Banglish and are never search words. */
export const BANGLISH_FUNCTION = new Set([
  "ki", "kii", "kee", "keno", "kno", "kn", "kivabe", "kibhabe", "kemne", "kemon", "kothay", "kokhon", "koto", "koyta", "kon", "konta", "kara", "kake", "kar",
  "er", "ar", "aar", "ta", "ti", "ke", "te", "e", "ra", "der", "gulo", "guli", "jonno", "theke", "diye", "niye", "moddhe", "modhe", "sathe", "shathe", "upor",
  "hoy", "hoi", "hoyna", "hoye", "hocche", "hoyeche", "hobe", "holo", "hole", "na", "nai", "nei", "ache", "achhe", "chilo", "thake", "dhora", "dhore", "bola", "bole", "bolte",
  "bujhao", "bujhaw", "bujhai", "bujhte", "bujhi", "bujhina", "bolo", "bolun", "koro", "korun", "kore", "korte", "korbo", "kori", "dao", "din", "dekhao", "likho", "likhbo",
  "ekhon", "akhon", "tahole", "taile", "accha", "acha", "amar", "ami", "amake", "tumi", "tomar", "apni", "eta", "eti", "ei", "oi", "seta", "sei", "mane", "jodi", "kintu", "abar", "aro",
  "easy", "kore", "short", "details", "detail", "please", "plz", "pls", "vai", "bhai", "apu", "sir", "miss", "problem", "hocche",
]);

/** Curriculum words in Banglish -> Bangla script (one canonical spelling each; matching is fuzzy). */
const LEXICON: Record<string, string> = {
  sourojogot: "সৌরজগৎ", groho: "গ্রহ", upogroho: "উপগ্রহ", bamon: "বামন", surjo: "সূর্য", prithibi: "পৃথিবী", chad: "চাঁদ", nokkhotro: "নক্ষত্র",
  kokkhopoth: "কক্ষপথ", aborton: "আবর্তন", poribhromon: "পরিভ্রমণ", mohakorsho: "মহাকর্ষ", maddhakorshon: "মাধ্যাকর্ষণ", akorshon: "আকর্ষণ", sodossho: "সদস্য",
  mohakash: "মহাকাশ", jotishko: "জ্যোতিষ্ক", grohon: "গ্রহণ", rit: "ঋতু", din: "দিন", raat: "রাত",
  salokshongshleshon: "সালোকসংশ্লেষণ", kosh: "কোষ", koshgohobor: "কোষগহ্বর", nucleus: "নিউক্লিয়াস", poromanu: "পরমাণু", onu: "অণু", gothon: "গঠন", moulik: "মৌলিক", jougik: "যৌগিক",
  goti: "গতি", beg: "বেগ", druti: "দ্রুতি", toron: "ত্বরণ", bol: "বল", bhor: "ভর", ojon: "ওজন", shokti: "শক্তি", kaj: "কাজ", khomota: "ক্ষমতা", chap: "চাপ",
  tap: "তাপ", tapmatra: "তাপমাত্রা", biddut: "বিদ্যুৎ", chumbok: "চুম্বক", shobdo: "শব্দ", alo: "আলো", protiphalon: "প্রতিফলন", protisoron: "প্রতিসরণ", chaya: "ছায়া",
  podartho: "পদার্থ", mishron: "মিশ্রণ", drobon: "দ্রবণ", odrobon: "অদ্রবণীয়", bikriya: "বিক্রিয়া", oxygen: "অক্সিজেন", hydrogen: "হাইড্রোজেন", karbon: "কার্বন", pani: "পানি", batash: "বাতাস", bayu: "বায়ু",
  shoshon: "শ্বসন", poripak: "পরিপাক", rokto: "রক্ত", hrittpindo: "হৃৎপিণ্ড", fusfus: "ফুসফুস", jibanu: "জীবাণু", rog: "রোগ", pushti: "পুষ্টি", khaddo: "খাদ্য", vitamin: "ভিটামিন",
  jib: "জীব", jibon: "জীবন", udbhid: "উদ্ভিদ", prani: "প্রাণী", ful: "ফুল", bij: "বীজ", pata: "পাতা", shikor: "মূল", kando: "কাণ্ড", projonon: "প্রজনন", bongshogoti: "বংশগতি",
  jolbayu: "জলবায়ু", paribesh: "পরিবেশ", dushon: "দূষণ", bastutontro: "বাস্তুতন্ত্র", durjog: "দুর্যোগ", bonna: "বন্যা", ghurnijhor: "ঘূর্ণিঝড়", bhumikompo: "ভূমিকম্প", brishti: "বৃষ্টি", megh: "মেঘ",
  somikoron: "সমীকরণ", bhognangsho: "ভগ্নাংশ", onupat: "অনুপাত", somanupat: "সমানুপাত", shotokora: "শতকরা", lav: "লাভ", khoti: "ক্ষতি", sonkhya: "সংখ্যা", jamiti: "জ্যামিতি",
  tribhuj: "ত্রিভুজ", chaturbhuj: "চতুর্ভুজ", brittyo: "বৃত্ত", khetrofol: "ক্ষেত্রফল", porisima: "পরিসীমা", kon: "কোণ", rekha: "রেখা", bijgonit: "বীজগণিত", got: "গুণ", vag: "ভাগ", sutro: "সূত্র",
  sondhi: "সন্ধি", somas: "সমাস", kriya: "ক্রিয়া", bisheshyo: "বিশেষ্য", bisheshon: "বিশেষণ", sorbonam: "সর্বনাম", bakyo: "বাক্য", pod: "পদ", dhoni: "ধ্বনি", borno: "বর্ণ", banan: "বানান",
  kobita: "কবিতা", golpo: "গল্প", lekhok: "লেখক", kobi: "কবি", mulbhab: "মূলভাব", sharangsho: "সারাংশ", rochona: "রচনা",
  muktijuddho: "মুক্তিযুদ্ধ", bhasha: "ভাষা", andolon: "আন্দোলন", songbidhan: "সংবিধান", nagorik: "নাগরিক", orthoniti: "অর্থনীতি", itihas: "ইতিহাস", shongskriti: "সংস্কৃতি", jonosonkhya: "জনসংখ্যা", sorkar: "সরকার",
  computer: "কম্পিউটার", internet: "ইন্টারনেট", network: "নেটওয়ার্ক", tottho: "তথ্য", projukti: "প্রযুক্তি", jogajog: "যোগাযোগ", input: "ইনপুট", output: "আউটপুট",
  pluto: "প্লুটো", newton: "নিউটন", tritiyo: "তৃতীয়", prothom: "প্রথম", ditiyo: "দ্বিতীয়", durotto: "দূরত্ব", somoy: "সময়", borof: "বরফ",
};

/** Folds the common spelling variations of Banglish into one key: aspirates, sh/s, w/o, vowel spellings, double letters. */
export function fold(w: string): string {
  let s = w.toLowerCase().replace(/[^a-z]/g, "");
  s = s.replace(/sh|ch(?=h)|zh/g, "s").replace(/kh/g, "k").replace(/gh/g, "g").replace(/chh/g, "c").replace(/ch/g, "c").replace(/jh/g, "j").replace(/th/g, "t").replace(/dh/g, "d").replace(/ph/g, "f").replace(/bh/g, "b").replace(/rh/g, "r");
  s = s.replace(/w/g, "o").replace(/v/g, "b").replace(/z/g, "j").replace(/q/g, "k").replace(/x/g, "ks");
  s = s.replace(/ou|ow|au|aw|oa/g, "o").replace(/oo|uu/g, "u").replace(/ee|ii|y/g, "i").replace(/a/g, "o");
  return s.replace(/(.)\1+/g, "$1");
}
function dist(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const FOLDED = Object.entries(LEXICON).map(([k, bn]) => ({ key: fold(k), bn }));
const SUFFIXES = ["gulor", "gulo", "der", "ere", "ke", "te", "er", "ra", "re", "ti", "ta", "r", "e"];
/** Strips a dropped vowel between consonants, as students often do ("sourjogot" vs "sourojogot"). */
const skeleton = (k: string) => k.replace(/([bcdfgjklmnprstk])o(?=[bcdfgjklmnprst])/g, "$1");

function lookup(word: string): string | null {
  const base = fold(word);
  if (base.length < 3) return null;
  const forms = [base, ...SUFFIXES.filter((x) => base.endsWith(fold(x)) && base.length - fold(x).length >= 3).map((x) => base.slice(0, base.length - fold(x).length))];
  for (const f of forms) {
    const exact = FOLDED.find((e) => e.key === f || skeleton(e.key) === skeleton(f));
    if (exact) return exact.bn;
  }
  for (const f of forms) {
    if (f.length < 5) continue;
    const tol = f.length >= 9 ? 2 : 1;
    const near = FOLDED.filter((e) => e.key.length >= 5).map((e) => ({ e, d: Math.min(dist(e.key, f), dist(skeleton(e.key), skeleton(f))) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d <= tol) return near.e.bn;
  }
  return null;
}

/** Is this Latin-script text Banglish? Two or more Banglish function words, or a third of the words. */
export function isBanglish(text: string): boolean {
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  const bn = (text.match(/[ঀ-৿]/g) ?? []).length;
  if (latin < 4 || bn > latin) return false;
  const ws = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const n = ws.filter((w) => BANGLISH_FUNCTION.has(w)).length;
  if (n >= 2 || (ws.length >= 2 && n / ws.length >= 0.34)) return true;
  // One Banglish word plus a Banglish curriculum word ("Poromanur gothon explain koro", "shourjo jogot ki").
  const hits = ws.filter((w) => !BANGLISH_FUNCTION.has(w) && lookup(w) !== null).length + (ws.some((w, i) => i + 1 < ws.length && lookup(w + ws[i + 1])) ? 1 : 0);
  return (n >= 1 && hits >= 1) || hits >= 2;
}

/**
 * Bangla-script search words for a Banglish (or mixed) question: each Latin word is matched against the curriculum
 * lexicon (spelling variations and endings tolerated); adjacent words are also tried joined ("shourjo jogot").
 * Unknown words are returned as they are, so English science terms still reach the glossary.
 */
export function banglishTerms(text: string): { bangla: string[]; unknown: string[] } {
  const ws = (text.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => !BANGLISH_FUNCTION.has(w));
  const bangla: string[] = [];
  const unknown: string[] = [];
  for (let i = 0; i < ws.length; i++) {
    const joined = i + 1 < ws.length ? lookup(ws[i] + ws[i + 1]) : null;
    if (joined) { if (!bangla.includes(joined)) bangla.push(joined); i++; continue; }
    const hit = lookup(ws[i]);
    if (hit) { if (!bangla.includes(hit)) bangla.push(hit); } else unknown.push(ws[i]);
  }
  return { bangla, unknown };
}
