import json, uuid
NS = uuid.UUID("6ba7b811-9dad-11d1-80b4-00c04fd430c8")  # RFC 4122 URL namespace
uid = lambda name: str(uuid.uuid5(NS, f"https://intellihorizon.app/nctb-2026/grade-8/{name}"))
ORD = ["প্রথম","দ্বিতীয়","তৃতীয়","চতুর্থ","পঞ্চম","ষষ্ঠ","সপ্তম","অষ্টম","নবম","দশম","একাদশ","দ্বাদশ","ত্রয়োদশ","চতুর্দশ"]
BN = str.maketrans("0123456789","০১২৩৪৫৬৭৮৯")
EDITION = "২০২৬ শিক্ষাবর্ষ"
def book(key, subject, title, latin, lang, pdf, aliases, chapters, last_end=None):
    off = 5
    end_default = pdf - off - 1
    ch = []
    for i, (label, t, start, end) in enumerate(chapters):
        if end is None:
            end = chapters[i + 1][2] - 1 if i + 1 < len(chapters) else (last_end or end_default)
        ch.append({"id": uid(f"{key}/chapter/{i+1}"), "position": i + 1, "label": label, "title": t, "printedStart": start, "printedEnd": end})
    return {"id": uid(f"{key}/book"), "key": key, "subjectId": subject, "grade": 8, "medium": "bangla", "title": title, "titleLatin": latin, "language": lang,
            "pdfPages": pdf, "pageOffset": off, "edition": EDITION, "aliases": aliases, "chapters": ch}
gadya = [("অতিথির স্মৃতি (শরৎচন্দ্র চট্টোপাধ্যায়)",1),("পড়ে পাওয়া (বিভূতিভূষণ বন্দ্যোপাধ্যায়)",7),("ভাব ও কাজ (কাজী নজরুল ইসলাম)",16),("লাইব্রেরি (মোতাহের হোসেন চৌধুরী)",22),
 ("তৈলচিত্রের ভূত (মানিক বন্দ্যোপাধ্যায়)",27),("সুখী মানুষ (মমতাজউদদীন আহমদ)",36),("শিল্পকলার নানা দিক (মুস্তাফা মনোয়ার)",43),("মংডুর পথে (বিপ্রদাশ বড়ুয়া)",48),
 ("বাংলা নববর্ষ (শামসুজ্জামান খান)",55),("বাংলা ভাষার জন্মকথা (হুমায়ুন আজাদ)",62),("গণঅভ্যুত্থানের কথা (সংকলিত)",67)]
kobita = [("মানবধর্ম (লালন শাহ্)",74),("বঙ্গভূমির প্রতি (মাইকেল মধুসূদন দত্ত)",78),("প্রার্থনা (কায়কোবাদ)",82),("দুই বিঘা জমি (রবীন্দ্রনাথ ঠাকুর)",85),("পাছে লোকে কিছু বলে (কামিনী রায়)",92),
 ("বাবুরের মহত্ত্ব (কালিদাস রায়)",96),("নারী (কাজী নজরুল ইসলাম)",102),("আবার আসিব ফিরে (জীবনানন্দ দাশ)",107),("রূপাই (জসীমউদ্দীন)",111),("নদীর স্বপ্ন (বুদ্ধদেব বসু)",115),
 ("জাগো তবে অরণ্য কন্যারা (সুফিয়া কামাল)",119),("প্রার্থী (সুকান্ত ভট্টাচার্য)",123),("একুশের গান (আবদুল গাফ্ফার চৌধুরী)",127)]
books = []
books.append(book("sahittokonika", "bangla-1st", "সাহিত্য-কণিকা", "Sahitya Kanika", "bn", 138, ["সাহিত্য-কণিকা","সাহিত্য কণিকা","sahitya kanika","sahitto konika","sahityo konika","shahitto konika"],
  [(f"গদ্য {str(i+1).translate(BN)}", t, s, None) for i, (t, s) in enumerate(gadya)] + [(f"কবিতা {str(i+1).translate(BN)}", t, s, None) for i, (t, s) in enumerate(kobita)]))
books.append(book("anandapath8", "bangla-1st", "আনন্দপাঠ", "Anandapath", "bn", 66, ["আনন্দপাঠ","anandapath","anondopath","ananda path","anandopath"], [
  (None,"কাকতাড়ুয়া (সত্যজিৎ রায়)",1,7),(None,"নয়া পত্তন (জহির রায়হান)",8,14),(None,"হেমোপ্যাথি, এ্যালোপ্যাথি (হাসান আজিজুল হক)",15,22),
  (None,"ডেভিড কপারফিল্ড (চার্লস ডিকেন্স; রূপান্তর: আখতারুজ্জামান ইলিয়াস)",23,31),(None,"মুক্তি (অ্যালেক্স হ্যালি; অনুবাদ: গীতি সেন)",32,38),
  (None,"ফিলিস্তিনের চিঠি (ঘাসান কানাফানি; অনুবাদ: মানবেন্দ্র বন্দ্যোপাধ্যায়)",39,44),(None,"তিরন্দাজ (যোগীন্দ্রনাথ সরকার)",45,50),
  ("নাটক","মানসিংহ ও ঈসা খাঁ (ইব্রাহীম খাঁ)",51,55),("ভ্রমণ-কাহিনি","কাবুলের শেষ প্রহরে (সৈয়দ মুজতবা আলী)",56,60)]))
gram = [("ভাষা",1),("ধ্বনি ও বর্ণ",9),("সন্ধি",16),("শব্দ ও পদ",25),("শব্দগঠন",48),("বাক্য",55),("বিরামচিহ্ন",61),("বানান",66),("অভিধান",71),("শব্দার্থ",74)]
nirm = [("অনুধাবন শক্তি",92),("সারাংশ ও সারমর্ম",93),("ভাব-সম্প্রসারণ",97),("পত্র রচনা",102),("প্রবন্ধ রচনা",112)]
books.append(book("bangla2-8", "bangla-2nd", "বাংলা ব্যাকরণ ও নির্মিতি", "Bangla Byakaran o Nirmiti", "bn", 142, ["বাংলা ব্যাকরণ ও নির্মিতি","ব্যাকরণ ও নির্মিতি","byakaran o nirmiti"],
  [(str(i+1).translate(BN), t, s, None) for i, (t, s) in enumerate(gram)] + [(f"নির্মিতি {str(i+1).translate(BN)}", t, s, None) for i, (t, s) in enumerate(nirm)]))
eft = [("A Glimpse of Our Culture",1,12),("Food and Nutrition",13,19),("Health and Hygiene",20,33),("Check Your References",34,43),("Humans and Environment",44,61),("Going on a Trip",62,79),
 ("Occupations at Risk",80,93),("News! News! News!",94,112),("Things that Have Changed Our Lives",113,131),("Fables",132,140),("Women's Role in Uprisings",141,144)]
books.append(book("english1-8", "english-1st", "English For Today", "English For Today", "en", 162, ["english for today"],
  [(f"Unit {i+1}", t, s, e) for i, (t, s, e) in enumerate(eft)] + [(None, "Sample Question", 145, 156)]))
egc = [("Parts of Speech",1),("Modals",53),("Articles, linking words and Possessives",70),("Degrees of Adjectives",90),("Tenses",99),("Infinitive, Gerund and Participle",125),("Sentences",136),
 ("Voice",150),("Direct and Indirect Speech",163),("Suffixes and Prefixes",176),("Capitalisation and Punctuation",180)]
comp = [("Writing process",188),("Letter writing",195),("Writing email",204),("Developing Composition",209)]
books.append(book("english2-8", "english-2nd", "English Grammar and Composition", "English Grammar and Composition", "en", 250, ["english grammar and composition","grammar and composition"],
  [(f"Unit {i+1}", t, s, None) for i, (t, s) in enumerate(egc)] + [("Composition", t, s, None) for (t, s) in comp]))
math = [("প্যাটার্ন",1,11),("মুনাফা",12,27),("পরিমাপ",28,46),("বীজগণিতীয় সূত্রাবলি ও প্রয়োগ",47,74),("বীজগণিতীয় ভগ্নাংশ",75,96),("সরল সহসমীকরণ",97,114),("সেট",115,124),("চতুর্ভুজ",125,140),
 ("পিথাগোরাসের উপপাদ্য",141,147),("বৃত্ত",148,158),("তথ্য ও উপাত্ত",159,174)]
books.append(book("math8", "mathematics", "গণিত", "Ganit", "bn", 190, [], [(f"{ORD[i]} অধ্যায়", t, s, e) for i, (t, s, e) in enumerate(math)] + [(None, "উত্তরমালা", 175, 184)]))
sci = [("প্রাণিজগতের শ্রেণিবিন্যাস",1,12),("জীবের বৃদ্ধি ও বংশগতি",13,23),("ব্যাপন, অভিস্রবণ ও প্রস্বেদন",24,33),("উদ্ভিদের বংশ বৃদ্ধি",34,44),("সমন্বয় ও নিঃসরণ",45,54),("পরমাণুর গঠন",55,64),
 ("পৃথিবী ও মহাকর্ষ",65,74),("রাসায়নিক বিক্রিয়া",75,88),("বর্তনী ও চলবিদ্যুৎ",89,97),("অম্ল, ক্ষারক ও লবণ",98,107),("আলো",108,118),("মহাকাশ ও উপগ্রহ",119,128),("খাদ্য ও পুষ্টি",129,146),("পরিবেশ এবং বাস্তুতন্ত্র",147,156)]
books.append(book("science8", "science", "বিজ্ঞান", "Bigyan", "bn", 162, [], [(f"{ORD[i]} অধ্যায়", t, s, e) for i, (t, s, e) in enumerate(sci)]))
bgs = [("ঔপনিবেশিক যুগ ও বাংলার স্বাধীনতা সংগ্রাম",1,12),("ঔপনিবেশিক যুগের প্রত্নতাত্ত্বিক ঐতিহ্য",13,18),("বাংলাদেশের মুক্তিযুদ্ধ ও গণতান্ত্রিক সংগ্রাম",19,38),("বাংলাদেশের অর্থনীতি",39,48),
 ("বাংলাদেশ : রাষ্ট্র ও সরকার ব্যবস্থা",49,62),("বাংলাদেশের সাংস্কৃতিক পরিবর্তন",63,74),("সামাজিকীকরণ",75,83),("বাংলাদেশের বিভিন্ন নৃগোষ্ঠী",84,96),("বাংলাদেশের সামাজিক সমস্যা",97,103),
 ("বাংলাদেশের জনসংখ্যা ও উন্নয়ন",104,108),("বাংলাদেশে জলবায়ু ও দুর্যোগ মোকাবিলা",109,125),("বাংলাদেশের প্রাকৃতিক সম্পদ",126,135),("বাংলাদেশ এবং বিভিন্ন আঞ্চলিক ও আন্তর্জাতিক সহযোগী সংস্থা",136,143)]
books.append(book("bgs8", "bgs", "বাংলাদেশ ও বিশ্বপরিচয়", "Bangladesh o Bishwaparichay", "bn", 149, [], [(f"{ORD[i]} অধ্যায়", t, s, e) for i, (t, s, e) in enumerate(bgs)]))
ict = [("তথ্য ও যোগাযোগ প্রযুক্তির গুরুত্ব",1,19),("কম্পিউটার নেটওয়ার্ক",20,36),("তথ্য ও যোগাযোগ প্রযুক্তির নিরাপদ ও নৈতিক ব্যবহার",37,52),("স্প্রেডশিটের ব্যবহার",53,63),("শিক্ষা ও দৈনন্দিন জীবনে ইন্টারনেটের ব্যবহার",64,78)]
books.append(book("ict8", "ict", "তথ্য ও যোগাযোগ প্রযুক্তি", "Tathya o Jogajog Projukti", "bn", 85, [], [(f"{ORD[i]} অধ্যায়", t, s, e) for i, (t, s, e) in enumerate(ict)]))
for b in books:
    for c in b["chapters"]:
        assert 1 <= c["printedStart"] <= c["printedEnd"] <= b["pdfPages"] - b["pageOffset"], (b["key"], c)
json.dump(books, open("/home/user/ih/app/src/lib/curriculum/data/grade8-books.json", "w"), ensure_ascii=False, indent=2)
print(len(books), "books,", sum(len(b["chapters"]) for b in books), "chapters,", sum(b["pdfPages"] for b in books), "pdf pages")
for b in books: print(b["key"], b["id"], len(b["chapters"]), b["chapters"][-1]["printedEnd"])
