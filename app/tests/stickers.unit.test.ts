import { describe, expect, test } from "bun:test";
import { FLAVOURS, SHAPES, stickerBook, stickerFor } from "../src/lib/learning/stickers";

describe("sticker book", () => {
  test("a day always gives the same sticker, from the known shapes and flavours", () => {
    const a = stickerFor("2026-12-22");
    expect(stickerFor("2026-12-22")).toEqual(a);
    expect(SHAPES).toContain(a.shape);
    expect(FLAVOURS).toContain(a.flavour);
  });

  test("days vary: a month of days uses several shapes", () => {
    const shapes = new Set(Array.from({ length: 30 }, (_, i) => stickerFor(`2026-11-${String(i + 1).padStart(2, "0")}`).shape));
    expect(shapes.size).toBeGreaterThanOrEqual(5);
  });

  test("one sticker per learning day, duplicates ignored", () => {
    const b = stickerBook(["2026-12-01", "2026-12-01", "2026-12-05"]);
    expect(b.stickers.map((s) => s.day)).toEqual(["2026-12-01", "2026-12-05"]);
    expect(b.best).toBe(1);
    expect(b.next).toBe(3);
  });

  test("milestones come from consecutive days, with the day they were reached", () => {
    const days = ["2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-10"];
    const b = stickerBook(days);
    expect(b.best).toBe(7);
    expect(b.milestones.find((m) => m.n === 3)?.day).toBe("2026-11-30");
    expect(b.milestones.find((m) => m.n === 7)?.day).toBe("2026-12-04");
    expect(b.milestones.find((m) => m.n === 14)?.day).toBeNull();
    expect(b.next).toBe(14);
    expect(b.collected).toBe(8 + 2);
  });
});
