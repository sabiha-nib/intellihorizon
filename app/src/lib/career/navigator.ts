// Career Navigator: exploratory pathways for Classes 6-10. Deterministic and curated: no model writes career facts.
// Rules: suggestions are starting points for a conversation, never a decision; no salaries, no job-count forecasts;
// every labour-market statement carries its source and date; each pathway links to real chapters in the student's own
// books (found in the registry by title), so curiosity turns into something to study this week.
import { BOOKS, bookGrade } from "../curriculum/registry";

export type Source = { title: string; publisher: string; url: string; date: string };
export const SOURCES: Record<string, Source> = {
  lfs2022: { title: "An overview of the Labour Force Survey 2022 (employment shares: agriculture 45.3%, industry 17%, services 37.7%)", publisher: "The Daily Star, reporting BBS Labour Force Survey 2022", url: "https://www.thedailystar.net/opinion/views/news/overview-the-labour-force-survey-2022-3346116", date: "2023-06-14" },
  iloSkills: { title: "ILO and Bangladesh Bureau of Statistics partner to strengthen labour market insights", publisher: "International Labour Organization", url: "https://www.ilo.org/resource/news/ilo-and-bangladesh-bureau-statistics-partner-strengthen-labour-market", date: "checked 2026-12-09" },
};

type Domain = {
  id: string;
  label: { en: string; bn: string };
  interests: string[]; // words a student might type (en / bn / Banglish), lower-case
  skills: { en: string; bn: string }[];
  roles: { en: string; bn: string }[]; // examples to explore, not recommendations
  subjects: string[]; // registry subject ids
  chapterWords: string[]; // words in chapter titles of the student's books that connect to this domain
  route: { en: string; bn: string }; // Bangladesh study route after SSC, stated generally
  sources: string[];
  minGrade: number;
};

export const DOMAINS: Domain[] = [
  { id: "computing", label: { en: "Computing and software", bn: "কম্পিউটিং ও সফটওয়্যার" }, interests: ["computer", "coding", "programming", "app", "game", "software", "ai", "robot", "কম্পিউটার", "প্রোগ্রামিং", "কোডিং", "গেম", "রোবট"],
    skills: [{ en: "Breaking a problem into steps", bn: "সমস্যাকে ধাপে ভাগ করা" }, { en: "Logical thinking with conditions and loops", bn: "শর্ত ও পুনরাবৃত্তি দিয়ে যুক্তি" }, { en: "Working with data", bn: "তথ্য নিয়ে কাজ" }],
    roles: [{ en: "Software developer", bn: "সফটওয়্যার ডেভেলপার" }, { en: "Data analyst", bn: "ডেটা অ্যানালিস্ট" }, { en: "Network and cyber-security technician", bn: "নেটওয়ার্ক ও সাইবার নিরাপত্তা টেকনিশিয়ান" }],
    subjects: ["ict", "mathematics", "higher-math"], chapterWords: ["প্রোগ্রাম", "সাইবার", "ইন্টারনেট", "অ্যালগরিদম", "মাল্টিমিডিয়া", "সেট", "লগারিদম"],
    route: { en: "Science or any group with ICT; HSC ICT; diploma in computer technology or a university CSE degree.", bn: "যেকোনো শাখায় আইসিটি; এইচএসসি আইসিটি; কম্পিউটার টেকনোলজিতে ডিপ্লোমা বা বিশ্ববিদ্যালয়ে সিএসই।" }, sources: ["lfs2022"], minGrade: 6 },
  { id: "health", label: { en: "Health and medicine", bn: "স্বাস্থ্য ও চিকিৎসা" }, interests: ["doctor", "medicine", "nurse", "health", "biology", "body", "ডাক্তার", "চিকিৎসা", "নার্স", "স্বাস্থ্য", "জীববিজ্ঞান"],
    skills: [{ en: "Understanding how the body works", bn: "শরীর কীভাবে কাজ করে বোঝা" }, { en: "Careful observation and record-keeping", bn: "যত্নসহ পর্যবেক্ষণ ও লিপিবদ্ধ করা" }, { en: "Caring communication", bn: "সহমর্মী যোগাযোগ" }],
    roles: [{ en: "Doctor", bn: "চিকিৎসক" }, { en: "Nurse or midwife", bn: "নার্স বা মিডওয়াইফ" }, { en: "Medical technologist", bn: "মেডিক্যাল টেকনোলজিস্ট" }],
    subjects: ["biology", "chemistry", "science"], chapterWords: ["কোষ", "পরিপাক", "শ্বসন", "রেচন", "জীবনীশক্তি", "সমন্বয়", "পুষ্টি", "গ্যাসীয় বিনিময়"],
    route: { en: "Science group (Biology, Chemistry); HSC science; MBBS, nursing or medical technology.", bn: "বিজ্ঞান শাখা (জীববিজ্ঞান, রসায়ন); এইচএসসি বিজ্ঞান; এমবিবিএস, নার্সিং বা মেডিক্যাল টেকনোলজি।" }, sources: ["lfs2022"], minGrade: 6 },
  { id: "engineering", label: { en: "Engineering and building things", bn: "প্রকৌশল ও নির্মাণ" }, interests: ["engineer", "build", "machine", "electric", "physics", "bridge", "car", "ইঞ্জিনিয়ার", "প্রকৌশল", "যন্ত্র", "বিদ্যুৎ", "পদার্থবিজ্ঞান"],
    skills: [{ en: "Measuring and calculating", bn: "পরিমাপ ও হিসাব" }, { en: "Forces, energy and circuits", bn: "বল, শক্তি ও বর্তনী" }, { en: "Drawing and geometry", bn: "অঙ্কন ও জ্যামিতি" }],
    roles: [{ en: "Civil or electrical engineer", bn: "সিভিল বা ইলেকট্রিক্যাল প্রকৌশলী" }, { en: "Electrician or technician", bn: "ইলেকট্রিশিয়ান বা টেকনিশিয়ান" }, { en: "Architect", bn: "স্থপতি" }],
    subjects: ["physics", "higher-math", "mathematics", "science"], chapterWords: ["বল", "গতি", "বিদ্যুৎ", "কাজ, ক্ষমতা", "জ্যামিতি", "পরিমিতি", "ভেক্টর", "চাপ"],
    route: { en: "Science group with Higher Mathematics; HSC science; polytechnic diploma or a university engineering degree.", bn: "উচ্চতর গণিতসহ বিজ্ঞান শাখা; এইচএসসি বিজ্ঞান; পলিটেকনিক ডিপ্লোমা বা বিশ্ববিদ্যালয়ে প্রকৌশল।" }, sources: ["lfs2022", "iloSkills"], minGrade: 6 },
  { id: "agriculture", label: { en: "Agriculture, food and environment", bn: "কৃষি, খাদ্য ও পরিবেশ" }, interests: ["farm", "plant", "agriculture", "environment", "climate", "food", "কৃষি", "চাষ", "পরিবেশ", "জলবায়ু", "খাদ্য", "গাছ"],
    skills: [{ en: "How plants grow and soils work", bn: "গাছের বৃদ্ধি ও মাটি" }, { en: "Reading weather and climate", bn: "আবহাওয়া ও জলবায়ু বোঝা" }, { en: "Sustainable use of resources", bn: "সম্পদের টেকসই ব্যবহার" }],
    roles: [{ en: "Agricultural officer or agronomist", bn: "কৃষি কর্মকর্তা বা কৃষিবিদ" }, { en: "Environmental scientist", bn: "পরিবেশ বিজ্ঞানী" }, { en: "Food technologist", bn: "খাদ্য প্রযুক্তিবিদ" }],
    subjects: ["biology", "bgs", "science", "chemistry"], chapterWords: ["পরিবেশ", "জলবায়ু", "প্রাকৃতিক সম্পদ", "জীবপ্রযুক্তি", "নদ-নদী", "খাদ্য"],
    route: { en: "Science group; HSC science; agriculture university or diploma in agriculture.", bn: "বিজ্ঞান শাখা; এইচএসসি বিজ্ঞান; কৃষি বিশ্ববিদ্যালয় বা কৃষি ডিপ্লোমা।" }, sources: ["lfs2022"], minGrade: 6 },
  { id: "business", label: { en: "Business, money and enterprise", bn: "ব্যবসা, অর্থ ও উদ্যোগ" }, interests: ["business", "money", "bank", "shop", "entrepreneur", "economics", "ব্যবসা", "টাকা", "ব্যাংক", "অর্থনীতি", "উদ্যোক্তা"],
    skills: [{ en: "Percentages, ratios and interest", bn: "শতকরা, অনুপাত ও মুনাফা" }, { en: "Reading charts and data", bn: "চার্ট ও তথ্য পড়া" }, { en: "Planning and communication", bn: "পরিকল্পনা ও যোগাযোগ" }],
    roles: [{ en: "Accountant", bn: "হিসাবরক্ষক" }, { en: "Banker", bn: "ব্যাংকার" }, { en: "Small-business owner", bn: "ক্ষুদ্র ব্যবসার মালিক" }],
    subjects: ["mathematics", "bgs"], chapterWords: ["অনুপাত", "অর্থ", "ব্যাংক", "অর্থনৈতিক", "পরিসংখ্যান", "মুনাফা"],
    route: { en: "Business Studies or any group; HSC business studies; BBA, accounting or banking diploma.", bn: "ব্যবসায় শিক্ষা বা যেকোনো শাখা; এইচএসসি ব্যবসায় শিক্ষা; বিবিএ, হিসাববিজ্ঞান বা ব্যাংকিং।" }, sources: ["lfs2022"], minGrade: 6 },
  { id: "language", label: { en: "Language, media and teaching", bn: "ভাষা, গণমাধ্যম ও শিক্ষকতা" }, interests: ["writing", "story", "poem", "journalism", "teacher", "english", "media", "লেখা", "গল্প", "কবিতা", "সাংবাদিক", "শিক্ষক"],
    skills: [{ en: "Clear writing in Bangla and English", bn: "বাংলা ও ইংরেজিতে স্পষ্ট লেখা" }, { en: "Summarising and explaining", bn: "সারাংশ ও ব্যাখ্যা" }, { en: "Presenting to others", bn: "অন্যদের সামনে উপস্থাপন" }],
    roles: [{ en: "Teacher", bn: "শিক্ষক" }, { en: "Journalist or content writer", bn: "সাংবাদিক বা কনটেন্ট লেখক" }, { en: "Translator", bn: "অনুবাদক" }],
    subjects: ["bangla-1st", "bangla-2nd", "english-1st", "english-2nd"], chapterWords: ["প্রবন্ধ", "ভাব-সম্প্রসারণ", "সারাংশ", "সংবাদ", "চিঠি", "Writing", "Summar", "Letter", "Paragraph"],
    route: { en: "Any group; HSC humanities or any group; university language, journalism or education degrees.", bn: "যেকোনো শাখা; এইচএসসি মানবিক বা যেকোনো শাখা; বিশ্ববিদ্যালয়ে ভাষা, সাংবাদিকতা বা শিক্ষা।" }, sources: ["lfs2022"], minGrade: 6 },
];

const norm = (s: string) => s.normalize("NFC").toLowerCase().trim();

export type Pathway = {
  domain: string; label: { en: string; bn: string }; matchedOn: string[]; skills: Domain["skills"]; roles: Domain["roles"]; route: Domain["route"];
  chapters: { bookTitle: string; chapter: string; subjectId: string }[]; sources: Source[]; exploratory: true;
};

/** Pathways that match the stated interests, with real chapters from the student's own books to start with. */
export function careerPathways(interests: string[], grade: number): Pathway[] {
  const words = interests.map(norm).filter(Boolean);
  const books = BOOKS.filter((b) => b.grade === bookGrade(grade) && b.medium === "bangla");
  return DOMAINS.filter((d) => grade >= d.minGrade).map((d) => ({ d, hits: d.interests.filter((k) => words.some((w) => w.includes(k) || k.includes(w))) }))
    .filter((x) => x.hits.length > 0).sort((a, b) => b.hits.length - a.hits.length).slice(0, 3)
    .map(({ d, hits }) => ({
      domain: d.id, label: d.label, matchedOn: hits, skills: d.skills, roles: d.roles, route: d.route, exploratory: true as const,
      sources: d.sources.map((s) => SOURCES[s]),
      chapters: books.filter((b) => d.subjects.includes(b.subjectId)).flatMap((b) => b.chapters.filter((c) => d.chapterWords.some((w) => c.title.includes(w))).map((c) => ({ bookTitle: b.title, chapter: c.title, subjectId: b.subjectId }))).slice(0, 6),
    }));
}
