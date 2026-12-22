/**
 * Mishti's Wardrobe: outfits that unlock as the student's level rises (levels come from the published XP table).
 * The choice is cosmetic and kept on this device only.
 */
export const OUTFITS = [
  { id: "none", level: 1, name: { en: "Just Mishti", bn: "শুধু মিষ্টি" } },
  { id: "bow", level: 1, name: { en: "Candy bow", bn: "ক্যান্ডি ফিতা" } },
  { id: "flower", level: 2, name: { en: "Daisy clip", bn: "ডেইজি ক্লিপ" } },
  { id: "glasses", level: 2, name: { en: "Study glasses", bn: "পড়ার চশমা" } },
  { id: "scarf", level: 3, name: { en: "Cosy scarf", bn: "উষ্ণ মাফলার" } },
  { id: "cap", level: 4, name: { en: "Graduation cap", bn: "গ্র্যাজুয়েশন টুপি" } },
  { id: "crown", level: 5, name: { en: "Sugar crown", bn: "চিনির মুকুট" } },
  { id: "wizard", level: 6, name: { en: "Wizard hat", bn: "জাদুকরের টুপি" } },
] as const;
export type OutfitId = (typeof OUTFITS)[number]["id"];

export const isOutfit = (v: unknown): v is OutfitId => OUTFITS.some((o) => o.id === v);
export const unlockedAt = (level: number) => OUTFITS.filter((o) => o.level <= level).map((o) => o.id);
/** Hats sit where the lollipop antenna is, so the antenna steps aside for them. */
export const isHat = (id: OutfitId) => id === "cap" || id === "crown" || id === "wizard";

/** Outfits newly unlocked when going from one level to another (for the level-up pop-up). */
export function newlyUnlocked(from: number, to: number) {
  return OUTFITS.filter((o) => o.level > from && o.level <= to);
}

/* ─── Device store: one choice per account, shared by every Mishti on the page ─── */
const KEY = (uid: string) => `ih-mishti-outfit-v1:${uid}`;
const EVENT = "ih-outfit-change";

export function readOutfit(uid: string | undefined): OutfitId {
  if (!uid || typeof localStorage === "undefined") return "none";
  try {
    const v = localStorage.getItem(KEY(uid));
    return isOutfit(v) ? v : "none";
  } catch {
    return "none";
  }
}
export function saveOutfit(uid: string, id: OutfitId) {
  try {
    localStorage.setItem(KEY(uid), id);
  } catch {
    /* storage blocked: the choice lasts this page only */
  }
  window.dispatchEvent(new Event(EVENT));
}
export function onOutfitChange(fn: () => void) {
  window.addEventListener(EVENT, fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener("storage", fn);
  };
}
