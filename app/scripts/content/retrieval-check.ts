// Usage: DATABASE_URL=... bun scripts/content/retrieval-check.ts
// Runs representative student questions through the real retrieval code (keyword search, scope filter, trust rule)
// against whatever database DATABASE_URL points at, and prints the best source for each. Read-only.
import { pgDatabase } from "../../src/lib/db/pg-d1.server";
import { retrieve } from "../../src/lib/curriculum/retrieval.server";
import { queryTerms } from "../../src/lib/curriculum/text";

const DB = pgDatabase(process.env.DATABASE_URL!) as never;
const CASES: { q: string; subject: string | null; expect: string; grade?: number }[] = [
  { q: "কাবুলিওয়ালা মিনিকে কী দিত?", subject: "bangla-1st", expect: "সপ্তবর্ণা" },
  { q: "সমানুপাত কাকে বলে?", subject: "mathematics", expect: "গণিত" },
  { q: "সালোকসংশ্লেষণ কী?", subject: "science", expect: "বিজ্ঞান" },
  { q: "কোষ কাকে বলে?", subject: "science", expect: "বিজ্ঞান" },
  { q: "মুক্তিযুদ্ধ কবে শুরু হয়?", subject: "bgs", expect: "বাংলাদেশ ও বিশ্বপরিচয়" },
  { q: "সমাস কাকে বলে?", subject: "bangla-2nd", expect: "বাংলা ব্যাকরণ ও নির্মিতি" },
  { q: "কম্পিউটারের ইনপুট ডিভাইস কী?", subject: "ict", expect: "তথ্য ও যোগাযোগ প্রযুক্তি" },
  { q: "What is a noun?", subject: "english-2nd", expect: "English Grammar and Composition" },
  { q: "What is a tense?", subject: "english-2nd", expect: "English Grammar and Composition" },
  { q: "Write about a village fair", subject: "english-1st", expect: "English For Today" },
  { q: "সালোকসংশ্লেষণ কী?", subject: null, expect: "বিজ্ঞান" },
  { q: "quantum chromodynamics gluon", subject: null, expect: "" },
  // Class 8 (Sahitya Kanika is the Bangla 1st Paper book in place of Soptoborna).
  { grade: 8, q: "গ্রন্থাগার কাকে বলে?", subject: "bangla-1st", expect: "সাহিত্য-কণিকা" },
  { grade: 8, q: "মিয়োসিস কোষ বিভাজন কাকে বলে?", subject: "science", expect: "বিজ্ঞান" },
  { grade: 8, q: "সহসমীকরণ কাকে বলে?", subject: "mathematics", expect: "গণিত" },
  { grade: 8, q: "ছেদ সেট কাকে বলে?", subject: null, expect: "গণিত" },
  { grade: 8, q: "What is a transitive verb?", subject: "english-2nd", expect: "English Grammar and Composition" },
  { grade: 8, q: "বংশগতির জনক কাকে বলা হয়?", subject: null, expect: "বিজ্ঞান" },
  { grade: 8, q: "সমাস কাকে বলে?", subject: "bangla-2nd", expect: "বাংলা ব্যাকরণ ও নির্মিতি" },
  { grade: 8, q: "quantum chromodynamics gluon", subject: null, expect: "" },
  // Class 6 (Charupath is the Bangla 1st Paper book with Anandapath).
  { grade: 6, q: "গ্রাফিতি কাকে বলে?", subject: "bangla-1st", expect: "চারুপাঠ" },
  { grade: 6, q: "আলাউদ্দিনের চেরাগ গল্পটি কে লিখেছেন?", subject: "bangla-1st", expect: "আনন্দপাঠ" },
  { grade: 6, q: "কোষ কাকে বলে?", subject: "science", expect: "বিজ্ঞান" },
  { grade: 6, q: "সমাজ কাকে বলে?", subject: "bgs", expect: "বাংলাদেশ ও বিশ্বপরিচয়" },
  { grade: 6, q: "আঞ্চলিক ভাষা কাকে বলে?", subject: "bangla-2nd", expect: "বাংলা ব্যাকরণ ও নির্মিতি" },
  { grade: 6, q: "What are countable nouns?", subject: "english-2nd", expect: "English Grammar and Composition" },
  { grade: 6, q: "ইনফরমেশন বা তথ্য কাকে বলে?", subject: null, expect: "তথ্য ও যোগাযোগ প্রযুক্তি" },
  { grade: 6, q: "quantum chromodynamics gluon", subject: null, expect: "" },
];
let ok = 0;
for (const c of CASES) {
  const r = await retrieve(DB, { grade: c.grade ?? 7, medium: "bangla", subjectKey: c.subject, textbookId: null, chapterId: null }, queryTerms(c.q));
  const top = r.excerpts[0]?.source;
  const pass = c.expect ? top?.title === c.expect : r.excerpts.length === 0;
  ok += pass ? 1 : 0;
  console.log(`${pass ? "PASS" : "FAIL"} [${c.grade ?? 7}] ${c.q} -> ${top ? `${top.title} · ch ${top.chapter?.position ?? "?"} ${top.chapter?.title ?? ""} · pdf p.${top.pdfPage} (printed ${top.printedPage ?? "?"}) · coverage ${r.bestCoverage.toFixed(2)}` : "no passage"}`);
  if (top) console.log(`     "${r.excerpts[0].text.slice(0, 160).replace(/\s+/g, " ")}"`);
}
console.log(`SUMMARY ${ok}/${CASES.length}`);
process.exit(0);
