// FormulaVault: curated standard formulas mapped to real NCTB chapters (Bangla Medium, 2026 books).
//
// Provenance, stated plainly (see docs/FORMULA-VAULT-COVERAGE.md):
// - Every chapter id and title below is the registry record imported from the owner-supplied NCTB PDFs
//   (supabase/migrations/*seed*.sql). tests/formulas.unit.test.ts checks each one against those files.
// - The formulas are standard, textbook-level statements written by IntelliHorizon. Their mathematical form was
//   checked by hand (and the identities numerically, in the unit test). They were NOT matched against the printed
//   page, because no textbook text is available in this repository: status "chapter_mapped" says exactly that, and
//   the page shows "page not yet verified". No page numbers are given for these entries, on purpose.
// - Symbols follow common NCTB usage, but a book may use a different letter (for example s or c for specific heat).
// - Formulas a reviewer checks against a passage live in the database (admin Content Studio) and are shown as
//   "verified against the book", with the printed page.
// Biology is not listed: the Class 9-10 Biology chapters imported so far contain no quantitative formulas.

import type { L } from "./types";

export type FormulaSubject = "mathematics" | "science" | "physics" | "chemistry" | "higher-math";
export type CuratedFormula = {
  id: string;
  subject: FormulaSubject;
  /** Book grade: 6, 7, 8, or 9 for the shared Class 9-10 books. */
  grade: 6 | 7 | 8 | 9;
  chapterId: string;
  chapterTitle: string;
  name: L;
  /** MathText markup: $...$ with ^{}, _{}, \frac{}{}, \sqrt{} and symbol commands. */
  expr: string;
  symbols?: { s: string; m: L }[];
  units?: string;
  condition?: L;
  note?: L;
  example?: L;
  status: "chapter_mapped";
};

const l = (en: string, bn: string): L => ({ en, bn });
const sym = (s: string, en: string, bn: string) => ({ s, m: l(en, bn) });

/** Real chapter records (id, title, book grade, subject) from the seed migrations. */
export const FORMULA_CHAPTERS = {
  m6_ratio: ["f3c9b2ae-219d-5865-a5b3-5b3d22ed4336", "অনুপাত ও শতকরা", 6, "mathematics"],
  s6_motion: ["dc976c23-b002-525c-ba4e-241757a44a28", "গতি", 6, "science"],
  m7_prop: ["f9c3f216-a09e-5c02-979e-497b60f8333a", "সমানুপাত ও লাভ-ক্ষতি", 7, "mathematics"],
  m7_measure: ["d0e93ec4-5ba4-5742-8090-09113e839bfb", "পরিমাপ", 7, "mathematics"],
  m7_alg: ["ecdf9583-675d-5996-81d9-299355bcc374", "বীজগণিতীয় সূত্রাবলি ও প্রয়োগ", 7, "mathematics"],
  m7_data: ["285feb4a-cff9-5aad-9de1-d0a142e4bb82", "তথ্য ও উপাত্ত", 7, "mathematics"],
  s7_heat: ["b82109cc-bb24-57c6-88c6-80247e48a4d9", "তাপ ও তাপমাত্রা", 7, "science"],
  m8_profit: ["84bb9fd6-229c-57b7-9ac8-ac93bcb1b3d9", "মুনাফা", 8, "mathematics"],
  m8_alg: ["0294c356-44cd-525f-b1ff-1a6dce051566", "বীজগণিতীয় সূত্রাবলি ও প্রয়োগ", 8, "mathematics"],
  m8_pyth: ["3fdd9cfe-9329-5abd-aad0-832bfc3937b4", "পিথাগোরাসের উপপাদ্য", 8, "mathematics"],
  s8_grav: ["cad1459b-acff-5d3b-a9d8-55697ff6f047", "পৃথিবী ও মহাকর্ষ", 8, "science"],
  s8_circuit: ["b4fc0ab6-3d14-5596-b2f6-f32bf9a2366f", "বর্তনী ও চলবিদ্যুৎ", 8, "science"],
  m9_alg: ["6df3b4a8-1fb5-5d2c-808a-15599a30c05d", "বীজগাণিতিক রাশি", 9, "mathematics"],
  m9_index: ["1409b77e-c2e9-5e9a-806b-a58ae474b97c", "সূচক ও লগারিদম", 9, "mathematics"],
  m9_trig: ["a63e1584-fd50-5145-af37-ee36fd90e0fd", "ত্রিকোণমিতিক অনুপাত", 9, "mathematics"],
  m9_height: ["507ae367-36fd-54f9-b305-2db49d6b8b64", "দূরত্ব ও উচ্চতা", 9, "mathematics"],
  m9_series: ["cb4d168e-ef59-5edf-a655-24b9505e2b1f", "সসীম ধারা", 9, "mathematics"],
  m9_mensur: ["ca49128c-d501-5358-a041-189f6ce0e36e", "পরিমিতি", 9, "mathematics"],
  m9_stats: ["77fd8ce6-bf4f-5249-950b-2a2a1b5f8246", "পরিসংখ্যান", 9, "mathematics"],
  h9_eq: ["76da58ec-eb28-5d66-a2c6-42386afe63c4", "সমীকরণ", 9, "higher-math"],
  h9_inf: ["79e6ea7c-c147-5221-aa63-e4eb3a3f2dd8", "অসীম ধারা", 9, "higher-math"],
  h9_trig: ["e9cb3051-0a90-5a81-a70b-c7ad3363d991", "ত্রিকোণমিতি", 9, "higher-math"],
  h9_binom: ["d5c93474-7e61-51aa-a2a0-9680524235d3", "দ্বিপদী বিস্তৃতি", 9, "higher-math"],
  h9_coord: ["24cfdf52-d9dc-5919-ac41-f1098a4b7c1c", "স্থানাঙ্ক জ্যামিতি", 9, "higher-math"],
  h9_prob: ["74eb319e-18c2-5c95-912e-8adc73c6c1ad", "সম্ভাবনা", 9, "higher-math"],
  p9_motion: ["bbabe8a9-00a9-57a2-889c-3da051ccb263", "গতি", 9, "physics"],
  p9_force: ["514f0151-3e44-54f8-95b9-36bd61cb72d1", "বল", 9, "physics"],
  p9_work: ["ccfdd911-6454-5004-92c6-6faff732f33c", "কাজ, ক্ষমতা ও শক্তি", 9, "physics"],
  p9_press: ["8c545c22-62c5-5033-a423-10d74463b231", "পদার্থের অবস্থা ও চাপ", 9, "physics"],
  p9_heat: ["b533e694-2584-5aca-9aac-bee1ff9a29b1", "বস্তুর ওপর তাপের প্রভাব", 9, "physics"],
  p9_wave: ["acd86aa9-6a5d-573f-832f-afeba4d5c256", "তরঙ্গ ও শব্দ", 9, "physics"],
  p9_reflect: ["00a3d118-a773-5e5e-80b7-1b1efc1e7486", "আলোর প্রতিফলন", 9, "physics"],
  p9_refract: ["a2fd7f18-1e80-53d8-989b-f5ce54c9c1f7", "আলোর প্রতিসরণ", 9, "physics"],
  p9_static: ["1b0b6688-8e7f-5284-b227-b8e87a27768b", "স্থির বিদ্যুৎ", 9, "physics"],
  p9_current: ["30462bd2-1b40-5417-a0d1-e596846d0e4f", "চল বিদ্যুৎ", 9, "physics"],
  c9_struct: ["edcfc1b6-6111-5c57-ad5e-643088a67fab", "পদার্থের গঠন", 9, "chemistry"],
  c9_mole: ["f39781f6-8b6a-5a79-b3ea-12bab25776ce", "মোলের ধারণা ও রাসায়নিক গণনা", 9, "chemistry"],
  c9_acid: ["6489ddaf-5aab-5725-8916-31c2d910995e", "এসিড-ক্ষারক সমতা", 9, "chemistry"],
} as const satisfies Record<string, readonly [string, string, 6 | 7 | 8 | 9, FormulaSubject]>;

type ChKey = keyof typeof FORMULA_CHAPTERS;
let seq = 0;
function f(ch: ChKey, name: L, expr: string, more: Partial<Omit<CuratedFormula, "id" | "subject" | "grade" | "chapterId" | "chapterTitle" | "name" | "expr" | "status">> = {}): CuratedFormula {
  const [chapterId, chapterTitle, grade, subject] = FORMULA_CHAPTERS[ch];
  return { id: `${ch}-${++seq}`, subject, grade, chapterId, chapterTitle, name, expr, status: "chapter_mapped", ...more };
}

const V = sym("v", "final velocity", "শেষ বেগ"), U = sym("u", "initial velocity", "আদিবেগ"), A = sym("a", "acceleration", "ত্বরণ"), T = sym("t", "time", "সময়"), S = sym("s", "distance (displacement)", "দূরত্ব (সরণ)"), M = sym("m", "mass", "ভর");

export const CURATED_FORMULAS: CuratedFormula[] = [
  // ── Class 6 ──
  f("m6_ratio", l("Percentage of a quantity", "রাশির শতকরা অংশ"), "$\\text{part} = \\frac{p}{100} \\times \\text{whole}$", { symbols: [sym("p", "the percentage", "শতকরা হার")], example: l("20% of 150 = 20/100 × 150 = 30", "১৫০ এর ২০% = ২০/১০০ × ১৫০ = ৩০") }),
  f("m6_ratio", l("Percentage from a part", "অংশ থেকে শতকরা"), "$p = \\frac{\\text{part}}{\\text{whole}} \\times 100$"),
  f("s6_motion", l("Speed", "দ্রুতি"), "$\\text{speed} = \\frac{\\text{distance}}{\\text{time}}$", { units: "m/s", example: l("120 m in 40 s → 3 m/s", "৪০ সেকেন্ডে ১২০ মিটার → ৩ মি/সে") }),

  // ── Class 7 ──
  f("m7_prop", l("Proportion (product of extremes = product of means)", "সমানুপাত (প্রান্তীয় রাশির গুণফল = মধ্য রাশির গুণফল)"), "$a : b = c : d \\Rightarrow ad = bc$"),
  f("m7_prop", l("Profit and loss", "লাভ ও ক্ষতি"), "$\\text{profit} = \\text{SP} - \\text{CP}, \\quad \\text{loss} = \\text{CP} - \\text{SP}$", { symbols: [sym("SP", "selling price", "বিক্রয়মূল্য"), sym("CP", "cost price", "ক্রয়মূল্য")] }),
  f("m7_prop", l("Profit percentage", "শতকরা লাভ"), "$\\text{profit}\\% = \\frac{\\text{profit}}{\\text{CP}} \\times 100$", { condition: l("Profit and loss percentages are always on the cost price.", "শতকরা লাভ-ক্ষতি সবসময় ক্রয়মূল্যের ওপর।") }),
  f("m7_measure", l("Area of a rectangle", "আয়তক্ষেত্রের ক্ষেত্রফল"), "$A = l \\times b$", { symbols: [sym("l", "length", "দৈর্ঘ্য"), sym("b", "breadth", "প্রস্থ")], units: "m²" }),
  f("m7_measure", l("Area of a triangle", "ত্রিভুজের ক্ষেত্রফল"), "$A = \\frac{1}{2} \\times \\text{base} \\times \\text{height}$", { units: "m²" }),
  f("m7_alg", l("Square of a sum", "যোগফলের বর্গ"), "$(a + b)^{2} = a^{2} + 2ab + b^{2}$"),
  f("m7_alg", l("Square of a difference", "বিয়োগফলের বর্গ"), "$(a - b)^{2} = a^{2} - 2ab + b^{2}$"),
  f("m7_alg", l("Difference of two squares", "দুটি বর্গের অন্তর"), "$a^{2} - b^{2} = (a + b)(a - b)$"),
  f("m7_alg", l("Product of two binomials with a common term", "একই পদবিশিষ্ট দুটি দ্বিপদীর গুণফল"), "$(x + a)(x + b) = x^{2} + (a + b)x + ab$"),
  f("m7_data", l("Arithmetic mean", "গাণিতিক গড়"), "$x̄ = \\frac{x_{1} + x_{2} + \\cdots + x_{n}}{n}$", { symbols: [sym("n", "number of data", "উপাত্তের সংখ্যা")] }),
  f("s7_heat", l("Celsius–Fahrenheit conversion", "সেলসিয়াস–ফারেনহাইট রূপান্তর"), "$\\frac{C}{5} = \\frac{F - 32}{9}$", { example: l("100 °C = 212 °F; 37 °C = 98.6 °F", "১০০ °সে = ২১২ °ফা; ৩৭ °সে = ৯৮.৬ °ফা") }),

  // ── Class 8 ──
  f("m8_profit", l("Simple interest", "সরল মুনাফা"), "$I = Pnr$", { symbols: [sym("P", "principal", "আসল"), sym("n", "time in years", "সময় (বছর)"), sym("r", "rate per year (as a fraction)", "বার্ষিক হার (ভগ্নাংশে)")] }),
  f("m8_profit", l("Amount with simple interest", "সরল মুনাফায় মুনাফা-আসল"), "$A = P(1 + nr)$"),
  f("m8_profit", l("Amount with compound interest", "চক্রবৃদ্ধি মূলধন"), "$C = P(1 + r)^{n}$", { condition: l("Interest added once per period; r and n use the same period.", "প্রতি মেয়াদে একবার মুনাফা যুক্ত হয়; r ও n একই মেয়াদের।") }),
  f("m8_alg", l("Cube of a sum", "যোগফলের ঘন"), "$(a + b)^{3} = a^{3} + 3a^{2}b + 3ab^{2} + b^{3}$"),
  f("m8_alg", l("Cube of a difference", "বিয়োগফলের ঘন"), "$(a - b)^{3} = a^{3} - 3a^{2}b + 3ab^{2} - b^{3}$"),
  f("m8_alg", l("Sum of two cubes", "দুটি ঘনের যোগফল"), "$a^{3} + b^{3} = (a + b)(a^{2} - ab + b^{2})$"),
  f("m8_alg", l("Difference of two cubes", "দুটি ঘনের বিয়োগফল"), "$a^{3} - b^{3} = (a - b)(a^{2} + ab + b^{2})$"),
  f("m8_pyth", l("Pythagoras' theorem", "পিথাগোরাসের উপপাদ্য"), "$c^{2} = a^{2} + b^{2}$", { symbols: [sym("c", "hypotenuse", "অতিভুজ"), sym("a, b", "the other two sides", "অপর দুই বাহু")], condition: l("Right-angled triangles only.", "শুধু সমকোণী ত্রিভুজে।"), example: l("3, 4 → 5", "৩, ৪ → ৫") }),
  f("s8_grav", l("Weight", "ওজন"), "$W = mg$", { symbols: [M, sym("g", "acceleration due to gravity (≈ 9.8 m/s²)", "অভিকর্ষজ ত্বরণ (≈ ৯.৮ মি/সে²)")], units: "N" }),
  f("s8_grav", l("Newton's law of gravitation", "নিউটনের মহাকর্ষ সূত্র"), "$F = G\\frac{m_{1}m_{2}}{d^{2}}$", { symbols: [sym("G", "gravitational constant, 6.67 × 10⁻¹¹ N m² kg⁻²", "মহাকর্ষীয় ধ্রুবক, ৬.৬৭ × ১০⁻¹¹ N m² kg⁻²"), sym("d", "distance between the centres", "কেন্দ্রদ্বয়ের দূরত্ব")], units: "N" }),
  f("s8_circuit", l("Ohm's law", "ও'মের সূত্র"), "$V = IR$", { symbols: [sym("V", "potential difference", "বিভব পার্থক্য"), sym("I", "current", "তড়িৎ প্রবাহ"), sym("R", "resistance", "রোধ")], units: "V, A, Ω", condition: l("At constant temperature.", "তাপমাত্রা স্থির থাকলে।") }),

  // ── Class 9-10 Mathematics ──
  f("m9_alg", l("Square of a trinomial", "ত্রিপদীর বর্গ"), "$(a + b + c)^{2} = a^{2} + b^{2} + c^{2} + 2ab + 2bc + 2ca$"),
  f("m9_alg", l("Sum and difference squares", "বর্গের যোগ-বিয়োগের সম্পর্ক"), "$(a + b)^{2} - (a - b)^{2} = 4ab$"),
  f("m9_alg", l("Cube of a sum (short form)", "যোগফলের ঘন (সংক্ষিপ্ত রূপ)"), "$(a + b)^{3} = a^{3} + b^{3} + 3ab(a + b)$"),
  f("m9_index", l("Product of powers", "সূচকের গুণন"), "$a^{m} \\times a^{n} = a^{m + n}$", { condition: l("a ≠ 0 when exponents may be zero or negative.", "সূচক শূন্য বা ঋণাত্মক হলে a ≠ ০।") }),
  f("m9_index", l("Quotient of powers", "সূচকের ভাগ"), "$\\frac{a^{m}}{a^{n}} = a^{m - n}$", { condition: l("a ≠ 0", "a ≠ ০") }),
  f("m9_index", l("Power of a power", "ঘাতের ঘাত"), "$(a^{m})^{n} = a^{mn}$"),
  f("m9_index", l("Zero and negative exponents", "শূন্য ও ঋণাত্মক সূচক"), "$a^{0} = 1, \\quad a^{-n} = \\frac{1}{a^{n}}$", { condition: l("a ≠ 0", "a ≠ ০") }),
  f("m9_index", l("Logarithm of a product", "গুণফলের লগারিদম"), "$\\log_{a}(MN) = \\log_{a}M + \\log_{a}N$", { condition: l("a > 0, a ≠ 1, M > 0, N > 0", "a > ০, a ≠ ১, M > ০, N > ০") }),
  f("m9_index", l("Logarithm of a quotient", "ভাগফলের লগারিদম"), "$\\log_{a}\\frac{M}{N} = \\log_{a}M - \\log_{a}N$"),
  f("m9_index", l("Logarithm of a power", "ঘাতের লগারিদম"), "$\\log_{a}M^{r} = r\\log_{a}M$"),
  f("m9_index", l("Change of base", "ভিত্তি পরিবর্তন"), "$\\log_{a}M = \\log_{b}M \\times \\log_{a}b$"),
  f("m9_trig", l("Trigonometric ratios", "ত্রিকোণমিতিক অনুপাত"), "$\\sin\\theta = \\frac{\\text{opposite}}{\\text{hypotenuse}}, \\quad \\cos\\theta = \\frac{\\text{adjacent}}{\\text{hypotenuse}}, \\quad \\tan\\theta = \\frac{\\text{opposite}}{\\text{adjacent}}$", { note: l("In Bangla: লম্ব (opposite), ভূমি (adjacent), অতিভুজ (hypotenuse).", "লম্ব, ভূমি ও অতিভুজ দিয়ে।") }),
  f("m9_trig", l("Reciprocal ratios", "বিপরীত অনুপাত"), "$\\csc\\theta = \\frac{1}{\\sin\\theta}, \\quad \\sec\\theta = \\frac{1}{\\cos\\theta}, \\quad \\cot\\theta = \\frac{1}{\\tan\\theta}$"),
  f("m9_trig", l("Pythagorean identity", "মৌলিক অভেদ"), "$\\sin^{2}\\theta + \\cos^{2}\\theta = 1$"),
  f("m9_trig", l("Identities with sec and cosec", "sec ও cosec এর অভেদ"), "$\\sec^{2}\\theta - \\tan^{2}\\theta = 1, \\quad \\csc^{2}\\theta - \\cot^{2}\\theta = 1$"),
  f("m9_height", l("Height from the angle of elevation", "উন্নতি কোণ থেকে উচ্চতা"), "$\\tan\\theta = \\frac{h}{d} \\Rightarrow h = d\\tan\\theta$", { symbols: [sym("h", "height", "উচ্চতা"), sym("d", "horizontal distance", "অনুভূমিক দূরত্ব"), sym("θ", "angle of elevation", "উন্নতি কোণ")] }),
  f("m9_series", l("n-th term of an arithmetic series", "সমান্তর ধারার n-তম পদ"), "$a_{n} = a + (n - 1)d$", { symbols: [sym("a", "first term", "প্রথম পদ"), sym("d", "common difference", "সাধারণ অন্তর")] }),
  f("m9_series", l("Sum of an arithmetic series", "সমান্তর ধারার সমষ্টি"), "$S_{n} = \\frac{n}{2}\\{2a + (n - 1)d\\}$"),
  f("m9_series", l("Sum of the first n natural numbers", "প্রথম n স্বাভাবিক সংখ্যার যোগফল"), "$1 + 2 + \\cdots + n = \\frac{n(n + 1)}{2}$"),
  f("m9_series", l("Sum of the first n squares", "প্রথম n স্বাভাবিক সংখ্যার বর্গের যোগফল"), "$1^{2} + 2^{2} + \\cdots + n^{2} = \\frac{n(n + 1)(2n + 1)}{6}$"),
  f("m9_series", l("n-th term of a geometric series", "গুণোত্তর ধারার n-তম পদ"), "$a_{n} = ar^{n - 1}$", { symbols: [sym("r", "common ratio", "সাধারণ অনুপাত")] }),
  f("m9_series", l("Sum of a geometric series", "গুণোত্তর ধারার সমষ্টি"), "$S_{n} = \\frac{a(r^{n} - 1)}{r - 1}$", { condition: l("r ≠ 1 (for r < 1 the form a(1 − rⁿ)/(1 − r) is easier).", "r ≠ ১ (r < ১ হলে a(১ − rⁿ)/(১ − r) রূপটি সুবিধাজনক)।") }),
  f("m9_mensur", l("Area of a triangle from its sides (Heron)", "তিন বাহু থেকে ত্রিভুজের ক্ষেত্রফল (হেরনের সূত্র)"), "$A = \\sqrt{s(s - a)(s - b)(s - c)}, \\quad s = \\frac{a + b + c}{2}$", { units: "unit²" }),
  f("m9_mensur", l("Area of an equilateral triangle", "সমবাহু ত্রিভুজের ক্ষেত্রফল"), "$A = \\frac{\\sqrt{3}}{4}a^{2}$"),
  f("m9_mensur", l("Circle: circumference and area", "বৃত্তের পরিধি ও ক্ষেত্রফল"), "$C = 2\\pi r, \\quad A = \\pi r^{2}$"),
  f("m9_mensur", l("Cuboid: volume and diagonal", "আয়তাকার ঘনবস্তুর আয়তন ও কর্ণ"), "$V = abc, \\quad \\text{diagonal} = \\sqrt{a^{2} + b^{2} + c^{2}}$"),
  f("m9_mensur", l("Cuboid: total surface area", "আয়তাকার ঘনবস্তুর সমগ্রতলের ক্ষেত্রফল"), "$2(ab + bc + ca)$"),
  f("m9_mensur", l("Cylinder: volume and curved surface", "বেলনের আয়তন ও বক্রতলের ক্ষেত্রফল"), "$V = \\pi r^{2}h, \\quad \\text{curved surface} = 2\\pi rh$"),
  f("m9_mensur", l("Sphere: volume and surface", "গোলকের আয়তন ও পৃষ্ঠতল"), "$V = \\frac{4}{3}\\pi r^{3}, \\quad \\text{surface} = 4\\pi r^{2}$"),
  f("m9_stats", l("Mean of grouped data", "শ্রেণিবিন্যস্ত উপাত্তের গড়"), "$x̄ = \\frac{\\sum f_{i}x_{i}}{n}$", { symbols: [sym("x_i", "class mid-value", "শ্রেণি মধ্যমান"), sym("f_i", "frequency", "গণসংখ্যা"), sym("n", "total frequency", "মোট গণসংখ্যা")] }),
  f("m9_stats", l("Median of grouped data", "শ্রেণিবিন্যস্ত উপাত্তের মধ্যক"), "$\\text{Median} = L + (\\frac{n}{2} - F_{c}) \\times \\frac{h}{f_{m}}$", { symbols: [sym("L", "lower limit of the median class", "মধ্যক শ্রেণির নিম্নসীমা"), sym("F_c", "cumulative frequency before the median class", "মধ্যক শ্রেণির পূর্বের ক্রমযোজিত গণসংখ্যা"), sym("f_m", "frequency of the median class", "মধ্যক শ্রেণির গণসংখ্যা"), sym("h", "class width", "শ্রেণিব্যাপ্তি")] }),

  // ── Class 9-10 Higher Mathematics ──
  f("h9_eq", l("Quadratic formula", "দ্বিঘাত সমীকরণের সমাধানের সূত্র"), "$ax^{2} + bx + c = 0 \\Rightarrow x = \\frac{-b \\pm \\sqrt{b^{2} - 4ac}}{2a}$", { condition: l("a ≠ 0. Real roots when b² − 4ac ≥ 0.", "a ≠ ০। b² − 4ac ≥ ০ হলে মূল বাস্তব।") }),
  f("h9_inf", l("Sum of an infinite geometric series", "অসীম গুণোত্তর ধারার সমষ্টি"), "$S_{\\infty} = \\frac{a}{1 - r}$", { condition: l("Only when |r| < 1.", "শুধু |r| < ১ হলে।") }),
  f("h9_trig", l("Arc length and radian measure", "বৃত্তচাপ ও রেডিয়ান পরিমাপ"), "$s = r\\theta, \\quad \\pi \\text{ rad} = 180^{\\circ}$", { condition: l("θ in radians.", "θ রেডিয়ানে।") }),
  f("h9_binom", l("Binomial expansion", "দ্বিপদী বিস্তৃতি"), "$(a + x)^{n} = a^{n} + ^{n}C_{1}a^{n-1}x + ^{n}C_{2}a^{n-2}x^{2} + \\cdots + x^{n}$", { condition: l("n a positive whole number.", "n ধনাত্মক পূর্ণসংখ্যা।") }),
  f("h9_binom", l("Combinations", "সমাবেশ"), "$^{n}C_{r} = \\frac{n!}{r!(n - r)!}$"),
  f("h9_coord", l("Distance between two points", "দুই বিন্দুর মধ্যবর্তী দূরত্ব"), "$d = \\sqrt{(x_{2} - x_{1})^{2} + (y_{2} - y_{1})^{2}}$"),
  f("h9_coord", l("Slope of a line", "রেখার ঢাল"), "$m = \\frac{y_{2} - y_{1}}{x_{2} - x_{1}}$", { condition: l("x₁ ≠ x₂", "x₁ ≠ x₂") }),
  f("h9_coord", l("Equation of a line (slope–intercept)", "সরলরেখার সমীকরণ (ঢাল–ছেদক)"), "$y = mx + c$"),
  f("h9_coord", l("Area of a triangle from vertices", "শীর্ষবিন্দু থেকে ত্রিভুজের ক্ষেত্রফল"), "$A = \\frac{1}{2}|x_{1}(y_{2} - y_{3}) + x_{2}(y_{3} - y_{1}) + x_{3}(y_{1} - y_{2})|$"),
  f("h9_prob", l("Probability of an event", "ঘটনার সম্ভাবনা"), "$P(E) = \\frac{\\text{favourable outcomes}}{\\text{all equally likely outcomes}}$", { condition: l("0 ≤ P(E) ≤ 1", "০ ≤ P(E) ≤ ১") }),

  // ── Class 9-10 Physics ──
  f("p9_motion", l("Average speed", "গড় দ্রুতি"), "$v = \\frac{s}{t}$", { symbols: [S, T], units: "m/s" }),
  f("p9_motion", l("Acceleration", "ত্বরণ"), "$a = \\frac{v - u}{t}$", { symbols: [V, U, T], units: "m/s²" }),
  f("p9_motion", l("First equation of motion", "গতির প্রথম সমীকরণ"), "$v = u + at$", { symbols: [V, U, A, T], condition: l("Constant acceleration in a straight line.", "সরলরেখায় সুষম ত্বরণে।") }),
  f("p9_motion", l("Second equation of motion", "গতির দ্বিতীয় সমীকরণ"), "$s = ut + \\frac{1}{2}at^{2}$", { symbols: [S, U, A, T], condition: l("Constant acceleration in a straight line.", "সরলরেখায় সুষম ত্বরণে।") }),
  f("p9_motion", l("Third equation of motion", "গতির তৃতীয় সমীকরণ"), "$v^{2} = u^{2} + 2as$", { symbols: [V, U, A, S], condition: l("Constant acceleration in a straight line.", "সরলরেখায় সুষম ত্বরণে।") }),
  f("p9_force", l("Newton's second law", "নিউটনের গতির দ্বিতীয় সূত্র"), "$F = ma$", { symbols: [sym("F", "net force", "লব্ধি বল"), M, A], units: "N = kg m s⁻²" }),
  f("p9_force", l("Momentum", "ভরবেগ"), "$p = mv$", { units: "kg m/s" }),
  f("p9_force", l("Conservation of momentum", "ভরবেগের সংরক্ষণ"), "$m_{1}u_{1} + m_{2}u_{2} = m_{1}v_{1} + m_{2}v_{2}$", { condition: l("No external force on the system.", "ব্যবস্থার ওপর কোনো বাহ্যিক বল না থাকলে।") }),
  f("p9_work", l("Work", "কাজ"), "$W = Fs$", { condition: l("Force along the displacement.", "বল সরণের দিকে হলে।"), units: "J" }),
  f("p9_work", l("Power", "ক্ষমতা"), "$P = \\frac{W}{t}$", { units: "W (J/s)" }),
  f("p9_work", l("Kinetic energy", "গতিশক্তি"), "$E_{k} = \\frac{1}{2}mv^{2}$", { units: "J" }),
  f("p9_work", l("Gravitational potential energy", "বিভবশক্তি"), "$E_{p} = mgh$", { units: "J" }),
  f("p9_work", l("Efficiency", "কর্মদক্ষতা"), "$\\eta = \\frac{\\text{useful output energy}}{\\text{input energy}} \\times 100\\%$"),
  f("p9_press", l("Density", "ঘনত্ব"), "$\\rho = \\frac{m}{V}$", { units: "kg/m³" }),
  f("p9_press", l("Pressure", "চাপ"), "$P = \\frac{F}{A}$", { units: "Pa (N/m²)" }),
  f("p9_press", l("Pressure in a liquid", "তরলের চাপ"), "$P = h\\rho g$", { symbols: [sym("h", "depth", "গভীরতা"), sym("ρ", "density of the liquid", "তরলের ঘনত্ব")], units: "Pa" }),
  f("p9_heat", l("Heat needed to change temperature", "তাপমাত্রা পরিবর্তনে প্রয়োজনীয় তাপ"), "$Q = mc\\Delta\\theta$", { symbols: [sym("c", "specific heat capacity", "আপেক্ষিক তাপ"), sym("Δθ", "temperature change", "তাপমাত্রার পরিবর্তন")], units: "J", note: l("Your book may write specific heat as s: Q = msΔθ.", "তোমার বইয়ে আপেক্ষিক তাপ s দিয়ে লেখা থাকতে পারে: Q = msΔθ।") }),
  f("p9_heat", l("Latent heat", "সুপ্ত তাপ"), "$Q = mL$", { condition: l("During a change of state, at constant temperature.", "অবস্থার পরিবর্তনের সময়, তাপমাত্রা স্থির থাকে।") }),
  f("p9_wave", l("Wave speed", "তরঙ্গবেগ"), "$v = f\\lambda$", { symbols: [sym("f", "frequency", "কম্পাঙ্ক"), sym("λ", "wavelength", "তরঙ্গদৈর্ঘ্য")], units: "m/s" }),
  f("p9_wave", l("Period and frequency", "পর্যায়কাল ও কম্পাঙ্ক"), "$T = \\frac{1}{f}$", { units: "s" }),
  f("p9_reflect", l("Mirror formula", "দর্পণের সূত্র"), "$\\frac{1}{u} + \\frac{1}{v} = \\frac{1}{f}$", { symbols: [sym("u", "object distance", "বস্তুর দূরত্ব"), sym("v", "image distance", "প্রতিবিম্বের দূরত্ব"), sym("f", "focal length", "ফোকাস দূরত্ব")], note: l("Use the sign convention your book gives.", "তোমার বইয়ের চিহ্ন-প্রথা মেনে চলো।") }),
  f("p9_reflect", l("Focal length and radius of curvature", "ফোকাস দূরত্ব ও বক্রতার ব্যাসার্ধ"), "$f = \\frac{r}{2}$"),
  f("p9_reflect", l("Magnification", "বিবর্ধন"), "$m = \\frac{\\text{image height}}{\\text{object height}} = \\frac{v}{u}$", { note: l("Sign depends on the convention used.", "চিহ্ন ব্যবহৃত প্রথার ওপর নির্ভর করে।") }),
  f("p9_refract", l("Refractive index (Snell's law)", "প্রতিসরাঙ্ক (স্নেলের সূত্র)"), "$n = \\frac{\\sin i}{\\sin r}$", { symbols: [sym("i", "angle of incidence", "আপতন কোণ"), sym("r", "angle of refraction", "প্রতিসরণ কোণ")] }),
  f("p9_refract", l("Power of a lens", "লেন্সের ক্ষমতা"), "$P = \\frac{1}{f}$", { condition: l("f in metres; P in dioptres (D).", "f মিটারে; P ডায়প্টারে (D)।") }),
  f("p9_static", l("Coulomb's law", "কুলম্বের সূত্র"), "$F = k\\frac{q_{1}q_{2}}{r^{2}}$", { symbols: [sym("k", "≈ 9 × 10⁹ N m² C⁻² (in air or vacuum)", "≈ ৯ × ১০⁹ N m² C⁻² (বায়ু বা শূন্যস্থানে)")], units: "N" }),
  f("p9_current", l("Current", "তড়িৎ প্রবাহ"), "$I = \\frac{Q}{t}$", { units: "A (C/s)" }),
  f("p9_current", l("Ohm's law", "ও'মের সূত্র"), "$V = IR$", { units: "V, A, Ω" }),
  f("p9_current", l("Resistances in series", "শ্রেণি সমবায়ে রোধ"), "$R_{s} = R_{1} + R_{2} + R_{3} + \\cdots$"),
  f("p9_current", l("Resistances in parallel", "সমান্তরাল সমবায়ে রোধ"), "$\\frac{1}{R_{p}} = \\frac{1}{R_{1}} + \\frac{1}{R_{2}} + \\frac{1}{R_{3}} + \\cdots$"),
  f("p9_current", l("Electrical power and energy", "তড়িৎ ক্ষমতা ও শক্তি"), "$P = VI = I^{2}R, \\quad W = VIt$", { units: "W, J" }),

  // ── Class 9-10 Chemistry ──
  f("c9_struct", l("Mass number", "ভরসংখ্যা"), "$A = Z + N$", { symbols: [sym("Z", "atomic number (protons)", "পারমাণবিক সংখ্যা (প্রোটন)"), sym("N", "number of neutrons", "নিউট্রন সংখ্যা")] }),
  f("c9_mole", l("Number of moles", "মোল সংখ্যা"), "$n = \\frac{m}{M}$", { symbols: [sym("m", "mass in grams", "গ্রামে ভর"), sym("M", "molar mass (g/mol)", "মোলার ভর (g/mol)")] }),
  f("c9_mole", l("Number of particles", "কণার সংখ্যা"), "$N = n \\times N_{A}, \\quad N_{A} = 6.022 \\times 10^{23}\\text{ mol}^{-1}$"),
  f("c9_mole", l("Molar volume of a gas at STP", "আদর্শ তাপমাত্রা ও চাপে গ্যাসের মোলার আয়তন"), "$V = n \\times 22.4\\text{ L}$", { condition: l("STP: 0 °C and 1 atm.", "STP: ০ °সে ও ১ atm।") }),
  f("c9_mole", l("Molarity", "মোলারিটি"), "$S = \\frac{n}{V}$", { symbols: [sym("n", "moles of solute", "দ্রবের মোল সংখ্যা"), sym("V", "volume of solution in litres", "দ্রবণের আয়তন (লিটার)")], units: "mol/L (M)" }),
  f("c9_acid", l("pH", "pH"), "$\\text{pH} = -\\log[\\text{H}^{+}]$", { condition: l("At 25 °C: pH < 7 acidic, 7 neutral, > 7 basic.", "২৫ °সে-এ: pH < ৭ অম্লীয়, ৭ নিরপেক্ষ, > ৭ ক্ষারীয়।") }),
];

export const FORMULA_SUBJECT_LABEL: Record<FormulaSubject, L> = {
  mathematics: l("Mathematics", "গণিত"),
  science: l("Science", "বিজ্ঞান"),
  physics: l("Physics", "পদার্থবিজ্ঞান"),
  chemistry: l("Chemistry", "রসায়ন"),
  "higher-math": l("Higher Mathematics", "উচ্চতর গণিত"),
};
