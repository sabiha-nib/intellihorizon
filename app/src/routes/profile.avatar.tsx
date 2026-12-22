import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { BuiltAvatar } from "../components/auth/BuiltAvatar";
import { call, msg } from "../components/auth/messages";
import { Frame } from "../components/universe/Shell";
import { Button } from "../components/universe/ui";
import { setAvatarPreset } from "../lib/api/auth.functions";
import { AVATAR_COMBINATIONS, AVATAR_PARTS, COLOR_PARTS, DEFAULT_BUILT, PART_KEYS, decodeBuilt, encodeBuilt, type Built, type PartKey } from "../lib/auth/avatar-builder";
import { requireAccount } from "../lib/guard";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/profile/avatar")({
  beforeLoad: () => requireAccount("/profile/avatar"),
  head: () => ({ meta: [{ title: "Make your avatar | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: AvatarBuilder,
});

const PART: Record<PartKey, { en: string; bn: string }> = {
  bg: { en: "Background colour", bn: "পটভূমির রং" },
  bgPattern: { en: "Pattern", bn: "নকশা" },
  skin: { en: "Skin", bn: "ত্বক" },
  hair: { en: "Hairstyle", bn: "চুলের ধরন" },
  hairColor: { en: "Hair colour", bn: "চুলের রং" },
  brows: { en: "Brows", bn: "ভ্রু" },
  eyes: { en: "Eyes", bn: "চোখ" },
  glasses: { en: "Glasses", bn: "চশমা" },
  cheeks: { en: "Cheeks", bn: "গাল" },
  mouth: { en: "Mouth", bn: "মুখ" },
  outfit: { en: "Outfit", bn: "পোশাক" },
  outfitColor: { en: "Outfit colour", bn: "পোশাকের রং" },
  hat: { en: "Hats and ears", bn: "টুপি ও কান" },
  extra: { en: "Fun extras", bn: "মজার জিনিস" },
};

type Group = "face" | "hair" | "outfit" | "fun" | "background";
const GROUPS: { id: Group; label: { en: string; bn: string }; parts: PartKey[] }[] = [
  { id: "face", label: { en: "Face", bn: "মুখমণ্ডল" }, parts: ["skin", "eyes", "mouth", "cheeks", "brows"] },
  { id: "hair", label: { en: "Hair", bn: "চুল" }, parts: ["hair", "hairColor"] },
  { id: "outfit", label: { en: "Outfit", bn: "পোশাক" }, parts: ["outfit", "outfitColor"] },
  { id: "fun", label: { en: "Fun stuff", bn: "মজার সাজ" }, parts: ["hat", "glasses", "extra"] },
  { id: "background", label: { en: "Background", bn: "পটভূমি" }, parts: ["bg", "bgPattern"] },
];

function random(): Built {
  const out = {} as Built;
  for (const k of PART_KEYS) out[k] = Math.floor(Math.random() * AVATAR_PARTS[k].length);
  return out;
}

function AvatarBuilder() {
  const { tx, t, lang, account, refresh } = useLearner();
  const nav = useNavigate();
  const [b, setB] = useState<Built>(DEFAULT_BUILT);
  const [tab, setTab] = useState<Group>("face");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const cur = account?.avatar?.type === "preset" ? decodeBuilt(account.avatar.id) : null;
    if (cur) setB(cur);
  }, [account?.avatar]);
  const save = async () => {
    setBusy(true);
    setErr(null);
    const r = await call(setAvatarPreset({ data: { preset: encodeBuilt(b) } }));
    setBusy(false);
    if (!r.ok) return setErr(r.code);
    await refresh();
    void nav({ to: "/profile" });
  };
  const N = (n: number) => (lang === "bn" ? n.toLocaleString("bn-BD") : String(n));
  return (
    <Frame>
      <div className="mx-auto max-w-[960px] space-y-5">
        <div className="flex items-center gap-3">
          <Link to="/profile" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-lilac" aria-label={tx("Back to profile", "প্রোফাইলে ফেরো")}>←</Link>
          <h1 className="font-display text-[28px] font-extrabold">{tx("Make your avatar", "তোমার অ্যাভাটার বানাও")}</h1>
        </div>
        <div className="grid gap-6 md:grid-cols-[300px_minmax(0,1fr)]">
          <div className="space-y-3 md:sticky md:top-20 md:self-start">
            <div className="ih-avatar-stage" data-testid="avatar-preview">
              <BuiltAvatar b={b} size={220} />
            </div>
            <Button variant="secondary" className="w-full" onClick={() => setB(random())} data-testid="avatar-random">
              {tx("Surprise me", "এলোমেলো বানাও")}
            </Button>
            <p className="text-center text-[13px] text-ink-low" data-testid="avatar-count">
              {tx(`${AVATAR_COMBINATIONS.toLocaleString("en-US")} possible avatars`, `${AVATAR_COMBINATIONS.toLocaleString("bn-BD")}টি সম্ভাব্য অ্যাভাটার`)}
            </p>
          </div>
          <div className="space-y-4">
            <div role="tablist" aria-label={tx("Parts", "অংশ")} className="ih-tabs flex-wrap">
              {GROUPS.map((g) => (
                <button key={g.id} type="button" role="tab" aria-selected={tab === g.id} aria-controls="avatar-options" onClick={() => setTab(g.id)} data-testid={`avatar-tab-${g.id}`}>
                  {t(g.label)}
                </button>
              ))}
            </div>
            <div id="avatar-options" role="tabpanel" className="ih-avatar-sections">
              {GROUPS.find((g) => g.id === tab)!.parts.map((part) => (
                <section key={part} aria-label={t(PART[part])}>
                  <h2 className="ih-avatar-h">{t(PART[part])} <span>{N(AVATAR_PARTS[part].length)}</span></h2>
                  <div role="radiogroup" aria-label={t(PART[part])} className={COLOR_PARTS.has(part) ? "ih-avatar-swatches" : "ih-avatar-grid"}>
                    {AVATAR_PARTS[part].map((value, i) => {
                      const on = b[part] === i;
                      const label = tx(`${PART[part].en} option ${i + 1}`, `${PART[part].bn} বিকল্প ${N(i + 1)}`);
                      return COLOR_PARTS.has(part) ? (
                        <button key={i} type="button" role="radio" aria-checked={on} aria-label={label} onClick={() => setB({ ...b, [part]: i })}
                          className="ih-avatar-swatch" style={{ backgroundColor: value }} data-testid={`avatar-opt-${part}-${i}`} />
                      ) : (
                        <button key={i} type="button" role="radio" aria-checked={on} aria-label={label} onClick={() => setB({ ...b, [part]: i })}
                          className="ih-avatar-opt" data-testid={`avatar-opt-${part}-${i}`}>
                          <BuiltAvatar b={{ ...b, [part]: i }} size={72} />
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
            {err && <p role="alert" className="text-again">{t(msg(err) ?? msg("unknown")!)}</p>}
            <div className="flex flex-wrap gap-2">
              <Button onClick={save} disabled={busy} data-testid="avatar-save">
                {busy ? tx("Saving…", "সংরক্ষণ হচ্ছে…") : tx("Save avatar", "অ্যাভাটার সংরক্ষণ করো")}
              </Button>
              <Link to="/profile" className="inline-flex h-11 items-center rounded-[14px] px-4 text-[15px] font-semibold hover:bg-lilac">{tx("Cancel", "বাতিল")}</Link>
            </div>
          </div>
        </div>
      </div>
    </Frame>
  );
}
