// Built avatars: an original cartoon character assembled from soft, pastel choices. Stored in
// profiles.avatar_preset as "c-" followed by one number per part, in PART_KEYS order, e.g. "c-0-0-2-0-1-…".
// Older avatars were saved as "b-" and seven digits; they still decode (see LEGACY below), so nobody's
// avatar changes shape when this list grows. New options must only ever be APPENDED to a list.
export const AVATAR_PARTS = {
  bg: ["#fbd5e6", "#ffe9b3", "#d4ecdf", "#d6e8f7", "#e4dbf7", "#ffe0cc", "#e8f0e9", "#fff4d6", "#f0e6ff", "#dff4f2", "#f9dcd7", "#eef0f3", "#e6f2c9", "#d8e2ff", "#f5e1c8", "#fde2f3"],
  bgPattern: ["none", "dots", "stars", "hearts", "clouds", "sparkles", "confetti", "rainbow", "bubbles", "flowers"],
  skin: ["#fde4cf", "#f6d3b5", "#e9b48e", "#d9a07a", "#c98c62", "#9c6644", "#7d4f35", "#6e4630"],
  hair: ["short", "long", "bun", "curly", "scarf", "none", "pigtails", "ponytail", "bob", "spiky", "sidepart", "braid", "afro", "spacebuns", "wavy", "tuft"],
  hairColor: ["#191d23", "#3b2a20", "#6b4226", "#a8744f", "#e8c07a", "#f6e3a1", "#f9b8d4", "#c9b8f0", "#a8d8c8", "#a9cdee", "#f2a7a0", "#d9d9de"],
  brows: ["none", "soft", "straight", "raised", "determined"],
  eyes: ["round", "happy", "wink", "sparkle", "sleepy", "star", "heart", "lashes", "dot", "wide", "relaxed", "squint"],
  glasses: ["none", "round", "square", "heart", "star", "sunnies"],
  cheeks: ["none", "blush", "peach", "freckles", "hearts", "sparkles", "shy"],
  mouth: ["smile", "grin", "small", "open", "tongue", "cat", "toothy", "smirk", "laugh", "wavy"],
  outfit: ["tee", "hoodie", "collar", "overalls", "striped", "frock", "sporty", "cardigan", "turtleneck"],
  outfitColor: ["#f9c6dc", "#fbe0a6", "#bfe3cf", "#bcd9f2", "#d7c9f3", "#ffd3b8", "#cddfd0", "#f6efe6", "#e3e6ea", "#f7b9b0", "#b9e4e6", "#3f4a5a"],
  hat: ["none", "cap", "beanie", "bunny", "cat", "bear", "flowers", "crown", "party", "bow", "headband", "grad"],
  extra: ["none", "star", "headphones", "sparkles", "heart", "butterfly", "notes", "pencil", "book", "balloon", "bubbletea", "kitten", "sprout", "rainbow"],
} as const;

export const PART_KEYS = ["bg", "bgPattern", "skin", "hair", "hairColor", "brows", "eyes", "glasses", "cheeks", "mouth", "outfit", "outfitColor", "hat", "extra"] as const;
export type PartKey = (typeof PART_KEYS)[number];
export type Built = Record<PartKey, number>;

/** Parts that are plain colours: the picker shows a swatch instead of a whole character. */
export const COLOR_PARTS: ReadonlySet<PartKey> = new Set(["bg", "skin", "hairColor", "outfitColor"]);

export const DEFAULT_BUILT: Built = { bg: 0, bgPattern: 0, skin: 2, hair: 0, hairColor: 1, brows: 1, eyes: 3, glasses: 0, cheeks: 1, mouth: 0, outfit: 0, outfitColor: 0, hat: 0, extra: 0 };

export function encodeBuilt(b: Built): string {
  return `c-${PART_KEYS.map((k) => b[k]).join("-")}`;
}

// The first version had seven parts (bg, skin, hair, hairColor, eyes, mouth, extra). Each old index maps
// to the closest new choice; "glasses" was an eye option and "cap" an extra, so they move to their parts.
const LEGACY = {
  bg: [1, 5, 3, 4, 2, 0],
  skin: [1, 2, 4, 5, 7],
  hairColor: [0, 1, 2, 11],
  eyes: [0, 1, 2, 0],
  glassesFromEyes: [0, 0, 0, 1],
  extra: [0, 1, 0, 2],
  hatFromExtra: [0, 0, 1, 0],
};

function decodeLegacy(n: number[]): Built | null {
  const [bg, skin, hair, hairColor, eyes, mouth, extra] = n;
  if (bg >= 6 || skin >= 5 || hair >= 6 || hairColor >= 4 || eyes >= 4 || mouth >= 3 || extra >= 4) return null;
  return {
    bg: LEGACY.bg[bg], bgPattern: 0, skin: LEGACY.skin[skin], hair, hairColor: LEGACY.hairColor[hairColor], brows: 0,
    eyes: LEGACY.eyes[eyes], glasses: LEGACY.glassesFromEyes[eyes], cheeks: 1, mouth, outfit: 0, outfitColor: 11,
    hat: LEGACY.hatFromExtra[extra], extra: LEGACY.extra[extra],
  };
}

export function decodeBuilt(id: string): Built | null {
  const legacy = /^b((?:-\d){7})$/.exec(id);
  if (legacy) return decodeLegacy(legacy[1].slice(1).split("-").map(Number));
  const m = new RegExp(`^c((?:-\\d{1,2}){${PART_KEYS.length}})$`).exec(id);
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

/** How many different avatars can be made (shown on the builder as a fun fact). */
export const AVATAR_COMBINATIONS = PART_KEYS.reduce((n, k) => n * AVATAR_PARTS[k].length, 1);
