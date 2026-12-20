import { describe, expect, test } from "bun:test";
import { detectSituation, situationGuide, SITUATION_IDS, SITUATION_LABEL, situationBudget } from "../src/lib/tutor/situation";
import { SCENARIOS, normalizeShape, shapeChecks, shapeProblems } from "../src/lib/tutor/situation-eval";
import { EXEMPLARS } from "../src/lib/tutor/exemplars";
import { validateExplanation, validateGeneral } from "../src/lib/ai/grounding";

describe("situation detection", () => {
  for (const s of SCENARIOS) {
    test(`${s.id} -> ${s.situation}`, () => {
      expect(detectSituation(s.question, s.previous ?? null)).toBe(s.situation);
    });
  }
  test("'I didn't understand' without an earlier turn is not a re-explanation", () => {
    expect(detectSituation("বুঝলাম না", null)).not.toBe("reexplain");
  });
  test("an MCQ with options is not mistaken for a creative question", () => {
    expect(detectSituation("কোনটি সঠিক? (ক) ১ (খ) ২")).toBe("mcq");
  });
  test("every situation has a label in both languages, a guide and a budget", () => {
    for (const id of SITUATION_IDS) {
      expect(SITUATION_LABEL[id].bn.length).toBeGreaterThan(1);
      expect(SITUATION_LABEL[id].en.length).toBeGreaterThan(1);
      expect(situationGuide(id).startsWith("SITUATION")).toBe(true);
      expect(situationBudget(id)).toBeGreaterThanOrEqual(1200);
    }
  });
  test("the creative-question guide fixes the board format", () => {
    const g = situationGuide("creative");
    for (const k of ["ক (জ্ঞান", "খ (অনুধাবন", "গ (প্রয়োগ", "ঘ (উচ্চতর দক্ষতা", "মূলত,", "এদিক বিচারে", "role \"part\""]) expect(g).toContain(k);
  });
});

const cq = {
  blocks: [
    { role: "part", title: "ক. শরৎচন্দ্র চট্টোপাধ্যায়ের দেওঘরে যাওয়ার কারণ কী?", text: "শরৎচন্দ্র চট্টোপাধ্যায়ের দেওঘরে যাওয়ার কারণ বায়ু পরিবর্তন।" },
    { role: "part", title: "খ. অতিথি কিছুতে ভিতরে ঢোকার ভরসা পেল না কেন? ব্যাখ্যা করো।", text: "অচেনা পরিবেশে ভয় ও সংকোচ থেকে অতিথি ভিতরে ঢোকার ভরসা পেল না। লেখক তাকে ডাকলে কুকুরটি সাহস পায় না। মূলত, অচেনা পরিবেশের ভয় ও সংকোচ থেকেই অতিথি ভিতরে ঢোকার সাহস পায় না।" },
    { role: "part", title: "গ. উদ্দীপকে … ব্যাখ্যা করো।", text: "উদ্দীপকে মহেশের প্রতি গফুরের আচরণে প্রাণীর প্রতি ভালোবাসার দিকটি প্রকাশ পেয়েছে। সে বিবেচনায় দিকটি একই।" },
    { role: "part", title: "ঘ. 'উদ্দীপকের গফুরের …' মন্তব্যটির যথার্থতা বিচার করো।", text: "প্রথম অনুচ্ছেদ।\n\nএদিক বিচারে চেতনাগত মিল স্পষ্ট। সেদিক বিবেচনায় প্রযোজ্য উক্তিটি যথার্থ।" },
  ],
};

describe("teacher-style answers survive validation", () => {
  test("general answers keep block titles and the CQ part role", () => {
    const ai = validateGeneral(cq);
    expect(ai.status).toBe("ok");
    expect(ai.blocks.filter((b) => b.role === "part").length).toBe(4);
    expect(ai.blocks[0].title).toBe("ক. শরৎচন্দ্র চট্টোপাধ্যায়ের দেওঘরে যাওয়ার কারণ কী?");
    expect(shapeChecks("creative", ai.blocks).every((c) => c.ok)).toBe(true);
  });
  test("a CQ answer in the wrong order or with bullets fails the shape checks", () => {
    const bad = validateGeneral({ blocks: [cq.blocks[1], cq.blocks[0], { role: "part", title: "গ. x", text: "- বুলেট" }] });
    const failed = shapeChecks("creative", bad.blocks).filter((c) => !c.ok).map((c) => c.name);
    expect(failed).toContain("four parts in order ক খ গ ঘ");
    expect(failed).toContain("no bullet points in part answers");
  });
  test("titles lose internal source ids and a page number in a title is caught", () => {
    const g = validateGeneral({ blocks: [{ role: "direct", title: "উত্তর: ২৩ (source 3065)", text: "মান ২৩।" }, { role: "explanation", title: "পৃষ্ঠা ৭৭ থেকে", text: "x" }] });
    expect(g.blocks[0].title).toBe("উত্তর: ২৩");
    expect(g.blocks.length).toBe(1);
    expect(g.checks?.pageMentions).toBe(1);
    const t = validateExplanation({ blocks: [{ role: "direct", title: "পৃষ্ঠা ৯৯", text: "ধারাবাহিক অনুপাত", basis: "textbook", cites: [1] }] }, [{ id: 1, text: "ধারাবাহিক অনুপাত হলো", printedPage: 12 }]);
    expect(t.checks?.pageMentions).toBe(1);
  });
  test("maths answers are checked for given, to-find, steps and the final answer", () => {
    const blocks = validateGeneral({ blocks: [
      { role: "explanation", title: "প্রদত্ত:", text: "$x+\\frac{1}{x}=5$" },
      { role: "explanation", title: "নির্ণেয়:", text: "$x^2+\\frac{1}{x^2}=?$" },
      { role: "step", title: "ধাপ ১: উভয় পাশে বর্গ করি।", text: "$(x+\\frac{1}{x})^2=5^2$" },
      { role: "step", title: "ধাপ ২: সূত্র প্রয়োগ করি।", text: "$x^2+2+\\frac{1}{x^2}=25$" },
      { role: "direct", title: "উত্তর: ২৩", text: "" },
      { role: "explanation", title: "কেন ২ বিয়োগ করলাম?", text: "কারণ $2ab=2$।" },
      { role: "check", title: "এবার তুমি চেষ্টা করো:", text: "যদি $x-\\frac{1}{x}=3$ হয়, তাহলে $x^2+\\frac{1}{x^2}$ কত?" },
    ] }).blocks;
    expect(shapeChecks("math", blocks).every((c) => c.ok)).toBe(true);
  });
});

import { EVAL_CASES } from "../src/lib/ai/eval-cases";
describe("teaching cases in the provider evaluation", () => {
  test("each teaching case is detected as the situation it is graded on", () => {
    for (const c of EVAL_CASES.filter((x) => x.situation)) expect(`${c.id}:${detectSituation(c.question, c.previous ?? null)}`).toBe(`${c.id}:${c.situation}`);
  });
});

describe("the owner's reference answers are the standard", () => {
  for (const [id, ex] of Object.entries(EXEMPLARS)) {
    test(`reference answer for ${id} passes every format check and survives validation`, () => {
      const v = validateGeneral({ blocks: ex!.blocks });
      expect(v.status).toBe("ok");
      expect(v.blocks.length).toBe(ex!.blocks.length);
      expect(shapeProblems(id as never, v.blocks)).toEqual([]);
    });
  }
  test("every situation's guide carries its reference answer", () => {
    for (const id of Object.keys(EXEMPLARS)) expect(situationGuide(id as never)).toContain("REFERENCE ANSWER");
  });
  test("a creative answer loses an added introduction and gets board-style titles", () => {
    const raw = validateGeneral({ blocks: [{ role: "direct", text: "ভূমিকা বাক্য।" }, ...EXEMPLARS.creative!.blocks.map((b, i) => (i === 0 ? { ...b, title: "(ক) শরৎচন্দ্র চট্টোপাধ্যায়ের দেওঘরে যাওয়ার কারণ কী?", text: "উত্তর: শরৎচন্দ্র চট্টোপাধ্যায়ের দেওঘরে যাওয়ার কারণ বায়ু পরিবর্তন।" } : b)), { role: "check", text: "প্রশ্ন?" }] });
    expect(shapeProblems("creative", raw.blocks).length).toBeGreaterThan(0);
    const fixed = normalizeShape("creative", raw.blocks);
    expect(fixed.length).toBe(4);
    expect(fixed[0].title).toBe("ক. শরৎচন্দ্র চট্টোপাধ্যায়ের দেওঘরে যাওয়ার কারণ কী?");
    expect(shapeProblems("creative", fixed)).toEqual([]);
  });
  test("answer headings use Bangla digits", () => {
    const fixed = normalizeShape("math", [{ role: "direct", title: "উত্তর: 23", text: "", basis: "general", cites: [] }]);
    expect(fixed[0].title).toBe("উত্তর: ২৩");
  });
  test("a concept answer without the reference's closing check is flagged", () => {
    const v = validateGeneral({ blocks: EXEMPLARS.concept!.blocks.filter((b) => b.role !== "check") });
    expect(shapeProblems("concept", v.blocks)).toContain("ends with a self-check question");
  });
});
