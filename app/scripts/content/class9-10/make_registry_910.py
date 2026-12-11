# Writes grade9-books.json for the twelve Class 9-10 (Bangla version) NCTB books the owner supplied on 8 Dec 2026.
# One book set serves both Class 9 and Class 10; it is stored once at grade 9 (the app maps Class 10 to it).
# Chapter titles and printed start pages were read from each book's printed contents page (সূচিপত্র / Contents).
import json, uuid, sys
exec(open("reg_sahitto.py").read()); exec(open("reg_bangla2.py").read()); exec(open("reg_misc.py").read()); exec(open("reg_rest.py").read())
NS = uuid.UUID("6ba7b811-9dad-11d1-80b4-00c04fd430c8")
uid = lambda name: str(uuid.uuid5(NS, f"https://intellihorizon.app/nctb-2026/grade-9-10/{name}"))
ORD = ["প্রথম","দ্বিতীয়","তৃতীয়","চতুর্থ","পঞ্চম","ষষ্ঠ","সপ্তম","অষ্টম","নবম","দশম","একাদশ","দ্বাদশ","ত্রয়োদশ","চতুর্দশ","পঞ্চদশ","ষোড়শ","সপ্তদশ"]
BN = str.maketrans("0123456789","০১২৩৪৫৬৭৮৯")
EDITION = "২০২৬ শিক্ষাবর্ষ"
OFF = 5
def book(key, subject, title, latin, lang, pdf, aliases, chapters, last_end=None):
    end_default = pdf - OFF - 1
    ch = []
    for i, (label, t, start, end) in enumerate(chapters):
        if end is None:
            end = chapters[i + 1][2] - 1 if i + 1 < len(chapters) else (last_end or end_default)
        ch.append({"id": uid(f"{key}/chapter/{i+1}"), "position": i + 1, "label": label, "title": t, "printedStart": start, "printedEnd": end})
    return {"id": uid(f"{key}/book"), "key": key, "subjectId": subject, "grade": 9, "medium": "bangla", "title": title, "titleLatin": latin, "language": lang,
            "pdfPages": pdf, "pageOffset": OFF, "edition": EDITION, "aliases": aliases, "chapters": ch}
adh = lambda lst: [(f"{ORD[i]} অধ্যায়", x[0], x[1], x[2] if len(x) > 2 else None) for i, x in enumerate(lst)]
books = [
 book("sahitto-910", "bangla-1st", "বাংলা সাহিত্য", "Bangla Sahitya", "bn", 262, ["বাংলা সাহিত্য","bangla sahitya","bangla sahitto","sahitto"],
   [(f"গদ্য {str(i+1).translate(BN)}", f"{t} ({a})", s, None) for i, (a, t, s) in enumerate(SAHITTO_GADYA)] + [(f"কবিতা {str(i+1).translate(BN)}", f"{t} ({a})", s, None) for i, (a, t, s) in enumerate(SAHITTO_KOBITA)]),
 book("sohopath-910", "bangla-1st", "বাংলা সহপাঠ", "Bangla Sahapath", "bn", 102, ["বাংলা সহপাঠ","sohopath","sahapath","বহিপীর"], [(l, t, s, e) for (l, t, s, e) in SOHOPATH]),
 book("bangla2-910", "bangla-2nd", "বাংলা ভাষার ব্যাকরণ ও নির্মিতি", "Bangla Bhashar Byakaran o Nirmiti", "bn", 218, ["বাংলা ভাষার ব্যাকরণ ও নির্মিতি","বাংলা ব্যাকরণ","ব্যাকরণ ও নির্মিতি","byakaran"],
   [(f"পরিচ্ছেদ {str(i+1).translate(BN)}", t, s, None) for i, (t, s) in enumerate(BANGLA2)]),
 book("english1-910", "english-1st", "English For Today", "English For Today", "en", 214, ["english for today"],
   [(f"Unit {i+1}", t, s, e) for i, (t, s, e) in enumerate(EFT)] + EFT_EXTRA),
 book("english2-910", "english-2nd", "English Grammar and Composition", "English Grammar and Composition", "en", 338, ["english grammar and composition","grammar and composition"],
   [(f"Unit {i+1}", t, s, None) for i, (t, s) in enumerate(EGC)] + [(l, t, s, None) for (l, t, s) in EGC_EXTRA], last_end=316),
 book("math-910", "mathematics", "গণিত", "Ganit", "bn", 362, [], adh(MATH) + MATH_EXTRA),
 book("highermath-910", "higher-math", "উচ্চতর গণিত", "Uchchatar Ganit", "bn", 342, ["উচ্চতর গণিত","higher math","higher mathematics"], adh(HIGHERMATH), last_end=HIGHERMATH_LAST_END),
 book("physics-910", "physics", "পদার্থবিজ্ঞান", "Padarthabigyan", "bn", 366, ["পদার্থবিজ্ঞান","physics"], adh(PHYSICS)),
 book("chemistry-910", "chemistry", "রসায়ন", "Rasayan", "bn", 310, ["রসায়ন","chemistry"], adh(CHEMISTRY)),
 book("biology-910", "biology", "জীববিজ্ঞান", "Jibabigyan", "bn", 326, ["জীববিজ্ঞান","biology"], adh(BIOLOGY)),
 book("bgs-910", "bgs", "বাংলাদেশ ও বিশ্বপরিচয়", "Bangladesh o Bishwaparichay", "bn", 206, [], adh(BGS)),
 book("ict-910", "ict", "তথ্য ও যোগাযোগ প্রযুক্তি", "Tathya o Jogajog Projukti", "bn", 140, [], adh(ICT)),
]
for b in books:
    for c in b["chapters"]:
        assert 1 <= c["printedStart"] <= c["printedEnd"] <= b["pdfPages"] - b["pageOffset"], (b["key"], c)
    for a, c2 in zip(b["chapters"], b["chapters"][1:]):
        assert a["printedEnd"] < c2["printedStart"], (b["key"], a["title"])
json.dump(books, open(sys.argv[1], "w"), ensure_ascii=False, indent=2)
print(len(books), "books,", sum(len(b["chapters"]) for b in books), "chapters,", sum(b["pdfPages"] for b in books), "pdf pages")
