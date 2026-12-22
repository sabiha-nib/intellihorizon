import { describe, expect, test } from "bun:test";

import { AVATAR_COMBINATIONS, AVATAR_PARTS, DEFAULT_BUILT, PART_KEYS, decodeBuilt, encodeBuilt, isBuiltAvatar } from "../src/lib/auth/avatar-builder";
import { isAvatarPreset } from "../src/lib/auth/validation";

describe("avatar builder", () => {
  test("lots of choices in every part", () => {
    expect(AVATAR_PARTS.hair.length).toBeGreaterThanOrEqual(16);
    expect(AVATAR_PARTS.eyes.length).toBeGreaterThanOrEqual(12);
    expect(AVATAR_PARTS.hat.length).toBeGreaterThanOrEqual(12);
    expect(AVATAR_PARTS.extra.length).toBeGreaterThanOrEqual(14);
    expect(AVATAR_COMBINATIONS).toBeGreaterThan(1e12);
  });
  test("every combination of last options round-trips and fits the server's 64-character limit", () => {
    const last = Object.fromEntries(PART_KEYS.map((k) => [k, AVATAR_PARTS[k].length - 1])) as typeof DEFAULT_BUILT;
    const code = encodeBuilt(last);
    expect(code.length).toBeLessThanOrEqual(64);
    expect(decodeBuilt(code)).toEqual(last);
    expect(decodeBuilt(encodeBuilt(DEFAULT_BUILT))).toEqual(DEFAULT_BUILT);
    expect(isAvatarPreset(code)).toBe(true);
  });
  test("out-of-range and malformed codes are refused", () => {
    expect(decodeBuilt(`c-${PART_KEYS.map(() => 99).join("-")}`)).toBeNull();
    expect(decodeBuilt("c-1-2-3")).toBeNull();
    expect(isBuiltAvatar("c-<script>")).toBe(false);
  });
  test("avatars saved in the old seven-digit form still open, mapped to the closest new parts", () => {
    const old = decodeBuilt("b-0-2-1-0-3-1-2")!; // yellow, mid skin, long hair, black, glasses, grin, cap
    expect(old).not.toBeNull();
    expect(AVATAR_PARTS.hair[old.hair]).toBe("long");
    expect(AVATAR_PARTS.glasses[old.glasses]).toBe("round");
    expect(AVATAR_PARTS.hat[old.hat]).toBe("cap");
    expect(AVATAR_PARTS.mouth[old.mouth]).toBe("grin");
    expect(decodeBuilt("b-9-0-0-0-0-0-0")).toBeNull();
  });
  test("colours stay soft: no fully saturated background or outfit colours", () => {
    const light = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) + ((n >> 8) & 255) + (n & 255)) / 3; };
    for (const c of AVATAR_PARTS.bg) expect(light(c)).toBeGreaterThan(200);
    expect(AVATAR_PARTS.outfitColor.filter((c) => light(c) < 170).length).toBeLessThanOrEqual(1);
  });
});
