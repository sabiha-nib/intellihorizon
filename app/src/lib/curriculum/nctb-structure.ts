// NCTB Class 9-10 (2026) chapter structure from the open nctb-mcp dataset, matched to IntelliHorizon chapter ids.
// Source: github.com/Imnasir-X/nctb-mcp (metadata CC BY 4.0, code MIT). Headings and page numbers point to the
// official NCTB book (c NCTB, all rights reserved); no textbook body text is included. Machine-extracted by the
// source (verified=false there); IntelliHorizon matched each chapter by title and by PDF start page, see
// docs/NCTB-DATASET-INTEGRATION.md. Regenerate with scripts/nctb-structure.py.
import data from "../../content/nctb-structure-9-10.json";

export type StructureTopic = { n: string; t: string; en: string | null; p: number; lv: string };
export type ChapterStructure = {
  src: string;
  printed: [number, number];
  pdf: [number, number];
  pdfAgrees: boolean;
  counts: Record<string, number>;
  topics: StructureTopic[];
};

const chapters = (data as unknown as { chapters: Record<string, ChapterStructure> }).chapters;

export const STRUCTURE_SOURCE = {
  name: "nctb-mcp",
  url: "https://github.com/Imnasir-X/nctb-mcp",
  license: "CC BY 4.0 (metadata compilation)",
};

/** Printed page range and topic headings for one of our chapters, or null when the dataset has no match. */
export function structureForChapter(chapterId: string): ChapterStructure | null {
  return chapters[chapterId] ?? null;
}

export function structureStats() {
  const all = Object.values(chapters);
  return { chapters: all.length, topics: all.reduce((n, c) => n + c.topics.length, 0) };
}
