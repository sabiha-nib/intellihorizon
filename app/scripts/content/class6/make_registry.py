# Class 6 (NCTB 2026, Bangla Version) registry, read from each book's printed contents page (PDF page 5).
# Every book's printed page 1 is PDF page 6 (offset 5), checked against running page numbers.
import json, uuid
NS = uuid.UUID("6ba7b811-9dad-11d1-80b4-00c04fd430c8")
uid = lambda name: str(uuid.uuid5(NS, f"https://intellihorizon.app/nctb-2026/grade-6/{name}"))
ORD = ["প্রথম","দ্বিতীয়","তৃতীয়","চতুর্থ","পঞ্চম","ষষ্ঠ","সপ্তম","অষ্টম","নবম","দশম","একাদশ","দ্বাদশ","ত্রয়োদশ","চতুর্দশ"]
BN = str.maketrans("0123456789","০১২৩৪৫৬৭৮৯")
EDITION = "২০২৬ শিক্ষাবর্ষ"
def book(key, subject, title, latin, lang, pdf, aliases, chapters):
    off = 5; ch = []
    for i, (label, t, start, end) in enumerate(chapters):
        if end is None: end = chapters[i + 1][2] - 1 if i + 1 < len(chapters) else pdf - off - 1
        ch.append({"id": uid(f"{key}/chapter/{i+1}"), "position": i + 1, "label": label, "title": t, "printedStart": start, "printedEnd": end})
    return {"id": uid(f"{key}/book"), "key": key, "subjectId": subject, "grade": 6, "medium": "bangla", "title": title, "titleLatin": latin, "language": lang,
            "pdfPages": pdf, "pageOffset": off, "edition": EDITION, "aliases": aliases, "chapters": ch}
B = []
gadya = [("সততার পুরস্কার (মুহম্মদ শহীদুল্লাহ)",1,6),("মিনু (বনফুল)",7,13),("নীল নদ আর পিরামিডের দেশ (সৈয়দ মুজতবা আলী)",14,22),("তোলপাড় (শওকত ওসমান)",23,30),
 ("আকাশ (আবদুল্লাহ আল-মুতী)",31,35),("মাদার তেরেসা (সন্‌জীদা খাতুন)",36,41),("আমাদের লোকশিল্প (কামরুল হাসান)",42,49),("কত কাল ধরে (আনিসুজ্জামান)",50,54),
 ("কার্টুন, ব্যঙ্গচিত্র ও পোস্টারের ভাষা (সংকলিত)",55,62)]
kobita = [("জন্মভূমি (রবীন্দ্রনাথ ঠাকুর)",63,66),("সুখ (কামিনী রায়)",67,70),("মানুষ জাতি (সত্যেন্দ্রনাথ দত্ত)",71,75),("ঝিঙে ফুল (কাজী নজরুল ইসলাম)",76,79),("আসমানি (জসীমউদ্‌দীন)",80,83),
 ("চিঠি বিলি (রোকনুজ্জামান খান)",84,87),("বাঁচতে দাও (শামসুর রাহমান)",88,91),("পাখির কাছে ফুলের কাছে (আল মাহমুদ)",92,95),("ফাগুন মাস (হুমায়ুন আজাদ)",96,100)]
B.append(book("charupath", "bangla-1st", "চারুপাঠ", "Charupath", "bn", 110, ["চারুপাঠ","charupath","charupat","charu path","charupaath"],
  [(f"গদ্য {str(i+1).translate(BN)}", t, s, e) for i, (t, s, e) in enumerate(gadya)] + [(f"কবিতা {str(i+1).translate(BN)}", t, s, e) for i, (t, s, e) in enumerate(kobita)]))
B.append(book("anandapath6", "bangla-1st", "আনন্দপাঠ", "Anandapath", "bn", 66, ["আনন্দপাঠ","anandapath","anondopath","ananda path","anandopath"], [
  (None,"সাত ভাই চম্পা (দক্ষিণারঞ্জন মিত্র মজুমদার)",1,5),(None,"আলাউদ্দিনের চেরাগ (হুমায়ূন আহমেদ)",6,13),(None,"আষাঢ়ের এক রাতে (হালিমা খাতুন)",14,18),
  (None,"মামার বিয়ের বরযাত্রী (খান মোহাম্মদ ফারাবী)",19,26),(None,"আদুভাই (আবুল মনসুর আহমদ)",27,35),(None,"হলুদ টিয়া সাদা টিয়া (মারমা রূপকথা; বাংলা-রূপ: মাউচিং)",36,40),
  (None,"একটি সুখী গাছের গল্প (শেল সিলভারস্টাইন; অনুবাদ: জি এইচ হাবীব)",41,43),(None,"অতিথি (হোমার; রূপান্তর: সিরাজুল ইসলাম চৌধুরী)",44,49),
  ("নাটিকা","অমল ও দইওয়ালা (রবীন্দ্রনাথ ঠাকুর)",50,53),("ভ্রমণ-কাহিনি","বিলাতের প্রকৃতি (মুহম্মদ আবদুল হাই)",54,60)]))
gram = [("ভাষা ও বাংলা ভাষা",2,10),("ধ্বনিতত্ত্ব",11,35),("রূপতত্ত্ব",36,43),("বাক্যতত্ত্ব",44,46),("বাগর্থ",47,52),("বানান",53,55),("বিরামচিহ্ন",56,59),("অভিধান",60,63)]
# The contents page gives অনুধাবন 65–66 and সারাংশ 66–71; page 66 is assigned to the chapter that starts on it.
nirm = [("অনুধাবন",65,65),("সারাংশ ও সারমর্ম রচনা",66,71),("ভাবসম্প্রসারণ",72,76),("পত্র রচনা",77,81),("অনুচ্ছেদ রচনা",82,83),("প্রবন্ধ রচনা",84,104)]
B.append(book("bangla2-6", "bangla-2nd", "বাংলা ব্যাকরণ ও নির্মিতি", "Bangla Byakaran o Nirmiti", "bn", 110, ["বাংলা ব্যাকরণ ও নির্মিতি","ব্যাকরণ ও নির্মিতি","byakaran o nirmiti"],
  [(str(i+1).translate(BN), t, s, e) for i, (t, s, e) in enumerate(gram)] + [(f"নির্মিতি {str(i+1).translate(BN)}", t, s, e) for i, (t, s, e) in enumerate(nirm)]))
eft = [("Going to a New School",1),("Congratulations! Well Done!",4),("At a Railway Station",7),("Where are You From?",9),("Thanks for Your Work",13),("It Smells Good!",17),("Holding Hands",19),
 ("Grocery Shopping",21),("Health is Wealth",28),("Remedies: Modern and Traditional",33),("Are You Listening?-1",37),("An Unseen Beauty of Bangladesh",39),("Our Pride",42),("The Lion's Mane",46),
 ("An Old People's Home",49),("Boats Sail on the Rivers",52),("Are You Listening?-2",53),("Make Your Snacks",56),("Stop, Look and Listen",60),("Hason Raja: The Mystic Bard of Bangladesh",61),
 ("Wonders of the World-1",63),("Wonders of the World-2",65),("We Live in a Global Village",68),("Our Wage Earners",71),("The Concert for Bangladesh",75),("Buying Clothes",78),("Andre",83),
 ("Are You Listening?-3",84),("Taking a Test",86),("What Should We do?",88),("Too Much or Too Little Water",90),("An Invitation for Robin",92),("The Garden",94)]
B.append(book("english1-6", "english-1st", "English For Today", "English For Today", "en", 115, ["english for today"],
  [(f"Lesson {i+1}", t, s, None) for i, (t, s) in enumerate(eft)] + [(None, "Sample Question", 101, None)]))
egc = [("Parts of Speech",1),("The Tenses",26),("Articles: a, an, the",40),("Possessives",46),("The -ing form of Verb: Gerund and Participle",50),("Sentences",57),("Introductory 'There' and 'It'",68),
 ("Punctuation and Capitalisation",72),("Letters and E-mails",83),("Writing Paragraphs",96)]
B.append(book("english2-6", "english-2nd", "English Grammar and Composition", "English Grammar and Composition", "en", 122, ["english grammar and composition","grammar and composition"],
  [(f"Unit {i+1}", t, s, None) for i, (t, s) in enumerate(egc)] + [(None, "Answer Key", 102, 102), (None, "Sample Question", 103, 106)]))
B[-1]["chapters"][9]["printedEnd"] = 101
math = [("স্বাভাবিক সংখ্যা ও ভগ্নাংশ",1),("অনুপাত ও শতকরা",38),("পূর্ণসংখ্যা",59),("বীজগণিতীয় রাশি",76),("সরল সমীকরণ",95),("জ্যামিতির মৌলিক ধারণা",106),("ব্যবহারিক জ্যামিতি",124),("তথ্য ও উপাত্ত",137)]
B.append(book("math6", "mathematics", "গণিত", "Ganit", "bn", 161, [], [(f"{ORD[i]} অধ্যায়", t, s, None) for i, (t, s) in enumerate(math)] + [(None, "উত্তরমালা", 150, None)]))
sci = [("বৈজ্ঞানিক প্রক্রিয়া ও পরিমাপ",1),("জীবজগৎ",11),("উদ্ভিদ ও প্রাণীর কোষীয় সংগঠন",21),("উদ্ভিদের বাহ্যিক বৈশিষ্ট্য",28),("সালোকসংশ্লেষণ",38),("সংবেদী অঙ্গ",42),("পদার্থের বৈশিষ্ট্য এবং বাহ্যিক প্রভাব",50),
 ("মিশ্রণ",60),("আলোর ঘটনা",73),("গতি",82),("বল এবং সরল যন্ত্র",93),("পৃথিবীর উৎপত্তি ও গঠন",103),("খাদ্য ও পুষ্টি",113),("পরিবেশের ভারসাম্য এবং আমাদের জীবন",124)]
B.append(book("science6", "science", "বিজ্ঞান", "Bigyan", "bn", 139, [], [(f"{ORD[i]} অধ্যায়", t, s, None) for i, (t, s) in enumerate(sci)]))
bgs = [("সমাজ বিবর্তনের ইতিহাস",1,9),("বাংলাদেশের ইতিহাস",10,18),("বাংলাদেশের সংস্কৃতি ও সমাজ",19,23),("বাংলাদেশের অর্থনীতি",24,33),("বাংলাদেশ ও বাংলাদেশের নাগরিক",34,42),("বাংলাদেশের পরিবেশ",43,48),
 ("শিশুর বেড়ে ওঠা ও প্রতিবন্ধকতা: সামাজিকীকরণ",49,55),("বাংলাদেশ ও আঞ্চলিক সহযোগিতা",56,64)]
B.append(book("bgs6", "bgs", "বাংলাদেশ ও বিশ্বপরিচয়", "Bangladesh o Bishwaparichay", "bn", 70, [], [(f"{ORD[i]} অধ্যায়", t, s, e) for i, (t, s, e) in enumerate(bgs)]))
ict = [("তথ্য ও যোগাযোগ প্রযুক্তি পরিচিতি",1),("তথ্য ও যোগাযোগ প্রযুক্তি সংশ্লিষ্ট যন্ত্রপাতি",17),("তথ্য ও যোগাযোগ প্রযুক্তির নিরাপদ ব্যবহার",37),("ওয়ার্ড প্রসেসিং",47),("ইন্টারনেট পরিচিতি",57)]
B.append(book("ict6", "ict", "তথ্য ও যোগাযোগ প্রযুক্তি", "Tathya o Jogajog Projukti", "bn", 74, [], [(f"{ORD[i]} অধ্যায়", t, s, None) for i, (t, s) in enumerate(ict)]))
for b in B:
    prev = 0
    for c in b["chapters"]:
        assert prev < c["printedStart"] <= c["printedEnd"] <= b["pdfPages"] - b["pageOffset"], (b["key"], c); prev = c["printedEnd"]
json.dump(B, open("/home/user/ih/app/src/lib/curriculum/data/grade6-books.json", "w"), ensure_ascii=False, indent=2)
print(len(B), "books,", sum(len(b["chapters"]) for b in B), "chapters,", sum(b["pdfPages"] for b in B), "pdf pages")
for b in B: print(b["key"], b["id"], len(b["chapters"]), b["chapters"][-1]["printedEnd"])
