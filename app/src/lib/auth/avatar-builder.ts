// Built avatars: an original cartoon face assembled from a few choices, stored in profiles.avatar_preset as
// "b-" followed by seven digits (background, skin, hair style, hair colour, eyes, mouth, accessory), e.g. "b-0-2-1-0-0-1-0".
export const AVATAR_PARTS = {
  bg: ["#ffc94d", "#ff8b6b", "#6cb4ff", "#a693f6", "#52c79b", "#f9a8d4"],
  skin: ["#f6d3b5", "#e9b48e", "#c98c62", "#9c6644", "#6e4630"],
  hair: ["short", "long", "bun", "curly", "scarf", "none"],
  hairColor: ["#191d23", "#3b2a20", "#6b4226", "#57707a"],
  eyes: ["round", "happy", "wink", "glasses"],
  mouth: ["smile", "grin", "small"],
  extra: ["none", "star", "cap", "headphones"],
} as const;
export const PART_KEYS = ["bg", "skin", "hair", "hairColor", "eyes", "mouth", "extra"] as const;
export type PartKey = (typeof PART_KEYS)[number];
export type Built = Record<PartKey, number>;

export const DEFAULT_BUILT: Built = { bg: 0, skin: 1, hair: 0, hairColor: 0, eyes: 0, mouth: 0, extra: 0 };

export function encodeBuilt(b: Built): string {
  return `b-${PART_KEYS.map((k) => b[k]).join("-")}`;
}

export function decodeBuilt(id: string): Built | null {
  const m = /^b((?:-\d){7})$/.exec(id);
  if (!m) return null;
  const n = m[1].slice(1).split("-").map(Number);
  const out = {} as Built;
  for (let i = 0; i < PART_KEYS.length; i++) {
    const k = PART_KEYS[i];
    if (n[i] >= AVATAR_PARTS[k].length) return null;
    out[k] = n[i];
  }
  return out;
}

export const isBuiltAvatar = (v: unknown): v is string => typeof v === "string" && decodeBuilt(v) !== null;
