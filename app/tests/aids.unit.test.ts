import { describe, expect, test } from "bun:test";

import { numbersIn, validateAids, validateExplanation } from "../src/lib/ai/grounding";
import { requestedAids } from "../src/lib/ai/explain.server";

const src = [
  { id: 1, printedPage: 12, text: "Photosynthesis needs sunlight, water and carbon dioxide. Plants make glucose and release oxygen. Chlorophyll is the green pigment in leaves." },
  { id: 2, printedPage: 40, text: "বাংলাদেশের জনসংখ্যা ১৯৭৪ সালে ৭ কোটি ৬৪ লক্ষ, ১৯৯১ সালে ১১ কোটি ১৪ লক্ষ এবং ২০১১ সালে ১৪ কোটি ৯৮ লক্ষ।" },
];

describe("study aids are kept only when the sources support them", () => {
  test("a table built from the source is kept and labelled", () => {
    const r = validateAids([{ kind: "table", title: "Photosynthesis", columns: ["Needs", "Makes"], rows: [["sunlight, water, carbon dioxide", "glucose, oxygen"]], cites: [1] }], src);
    expect(r.aids).toHaveLength(1);
    expect(r.aids[0].kind).toBe("table");
    expect(["textbook", "derived"]).toContain((r.aids[0] as { basis: string }).basis);
  });
  test("a table of facts the source doesn't contain, or with no citation, is dropped", () => {
    expect(validateAids([{ kind: "table", title: "x", columns: ["Planet", "Moons"], rows: [["Jupiter", "ninety five moons orbit"]], cites: [1] }], src).aids).toHaveLength(0);
    expect(validateAids([{ kind: "table", title: "x", columns: ["Needs", "Makes"], rows: [["sunlight", "glucose"]], cites: [] }], src).aids).toHaveLength(0);
    expect(validateAids([{ kind: "table", title: "x", columns: ["Needs", "Makes"], rows: [["sunlight", "glucose"]], cites: [99] }], src).aids).toHaveLength(0);
  });
  test("flashcards: unsupported cards are removed, supported ones kept", () => {
    const r = validateAids([{ kind: "flashcards", title: "Key words", cards: [
      { front: "What is chlorophyll?", back: "Chlorophyll is the green pigment in leaves.", cites: [1] },
      { front: "Who discovered it?", back: "Jan Ingenhousz discovered it in 1779 in Holland.", cites: [1] },
    ] }], src);
    expect(r.aids).toHaveLength(1);
    const a = r.aids[0] as { cards: unknown[] };
    expect(a.cards).toHaveLength(1);
    expect(r.dropped).toBe(1);
  });
  test("a chart keeps only numbers printed in the cited source (Bangla digits too); any invented value drops it", () => {
    const ok = validateAids([{ kind: "chart", chart: "bar", title: "জনসংখ্যা", unit: "কোটি", labels: ["১৯৭৪ সালে", "১৯৯১ সালে", "২০১১ সালে"], values: [7, 11, 14], cites: [2] }], src);
    expect(ok.aids).toHaveLength(1);
    const bad = validateAids([{ kind: "chart", chart: "bar", title: "জনসংখ্যা", unit: "কোটি", labels: ["১৯৭৪ সালে", "২০২৪ সালে"], values: [7, 17.5], cites: [2] }], src);
    expect(bad.aids).toHaveLength(0);
    expect(validateAids([{ kind: "chart", chart: "pie", title: "x", labels: ["a", "b"], values: [1, 2], cites: [] }], src).aids).toHaveLength(0);
    expect(numbersIn("১৪ কোটি ৯৮ লক্ষ, 1,250 and 2.5")).toEqual([14, 98, 1250, 2.5]);
  });
  test("a mnemonic is a general memory trick, but what it helps remember must be in the source", () => {
    const ok = validateAids([{ kind: "mnemonic", title: "Needs", text: "SWC: Sun, Water, Carbon dioxide", items: ["sunlight", "water", "carbon dioxide"], cites: [1] }], src);
    expect(ok.aids).toHaveLength(1);
    expect((ok.aids[0] as { basis: string }).basis).toBe("general");
    expect(validateAids([{ kind: "mnemonic", title: "x", text: "MVEMJ", items: ["Mercury", "Venus"], cites: [1] }], src).aids).toHaveLength(0);
  });
  test("a flow of the source's process is kept; page numbers in an aid drop it", () => {
    expect(validateAids([{ kind: "flow", title: "Photosynthesis", steps: ["Leaves take in sunlight, water and carbon dioxide", "Plants make glucose and release oxygen"], cites: [1] }], src).aids).toHaveLength(1);
    expect(validateAids([{ kind: "flow", title: "x", steps: ["Plants make glucose (page 99)", "release oxygen"], cites: [1] }], src).aids).toHaveLength(0);
  });
  test("aids ride along with a valid explanation and never rescue an invalid one", () => {
    const ok = validateExplanation({ blocks: [{ role: "direct", text: "Plants make glucose and release oxygen using sunlight.", basis: "textbook", cites: [1] }], quotes: [], aids: [{ kind: "flow", title: "", steps: ["Plants take in sunlight, water and carbon dioxide", "make glucose and release oxygen"], cites: [1] }] }, src);
    expect(ok.status).toBe("ok");
    expect(ok.aids).toHaveLength(1);
    const no = validateExplanation({ blocks: [], quotes: [], aids: [{ kind: "flow", title: "", steps: ["a b", "c d"], cites: [1] }] }, src);
    expect(no.status).toBe("rejected");
    expect(no.aids).toBeUndefined();
  });
  test("at most three aids are shown", () => {
    const f = { kind: "flow", title: "", steps: ["Plants make glucose", "release oxygen"], cites: [1] };
    expect(validateAids([f, f, f, f], src).aids).toHaveLength(3);
  });
});

describe("what the student asks for", () => {
  test("study aids named in English or Bangla", () => {
    expect(requestedAids("Make flashcards on photosynthesis")).toEqual(["flashcards"]);
    expect(requestedAids("সালোকসংশ্লেষণ নিয়ে ফ্ল্যাশকার্ড বানাও")).toEqual(["flashcards"]);
    expect(requestedAids("difference between plant and animal cell")).toEqual(["table"]);
    expect(requestedAids("জনসংখ্যার লেখচিত্র দেখাও")).toEqual(["chart"]);
    expect(requestedAids("give me a mnemonic for the planets")).toEqual(["mnemonic"]);
    expect(requestedAids("What is photosynthesis?")).toEqual([]);
  });
});

describe("aids across languages", () => {
  const bn = [{ id: 5, printedPage: 3, text: "জীবদেহের গঠন ও কাজের একক হলো কোষ। কোষের ভিতরে নিউক্লিয়াস থাকে।" }];
  test("an English card from a Bangla page needs the book's own term; without it, it is dropped", () => {
    const r = validateAids([{ kind: "flashcards", title: "", cards: [
      { front: "What is a cell (কোষ)?", back: "The unit of structure and function of living bodies (কোষ).", cites: [5] },
      { front: "Saturn?", back: "Saturn has eighty three moons orbiting quietly", cites: [5] },
    ] }], bn);
    expect((r.aids[0] as { cards: { front: string }[] }).cards.map((c) => c.front)).toEqual(["What is a cell (কোষ)?"]);
  });
});

import { queryTerms } from "../src/lib/curriculum/text";
describe("asking for a study aid doesn't change what is searched", () => {
  test("format words are not search words", () => {
    expect(queryTerms("সালোকসংশ্লেষণ নিয়ে ফ্ল্যাশকার্ড বানাও")).toEqual(queryTerms("সালোকসংশ্লেষণ"));
    expect(queryTerms("Make a table of the parts of a cell")).toEqual(["part", "cell"]);
  });
});
