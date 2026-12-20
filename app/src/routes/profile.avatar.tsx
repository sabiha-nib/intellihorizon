import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { BuiltAvatar } from "../components/auth/BuiltAvatar";
import { call, msg } from "../components/auth/messages";
import { Frame } from "../components/universe/Shell";
import { Button } from "../components/universe/ui";
import { setAvatarPreset } from "../lib/api/auth.functions";
import { AVATAR_PARTS, DEFAULT_BUILT, PART_KEYS, decodeBuilt, encodeBuilt, type Built, type PartKey } from "../lib/auth/avatar-builder";
import { requireAccount } from "../lib/guard";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/profile/avatar")({
  beforeLoad: () => requireAccount("/profile/avatar"),
  head: () => ({ meta: [{ title: "Make your avatar | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: AvatarBuilder,
});

const TAB: Record<PartKey, { en: string; bn: string }> = {
  bg: { en: "Background", bn: "পটভূমি" },
  skin: { en: "Skin", bn: "ত্বক" },
  hair: { en: "Hair", bn: "চুল" },
  hairColor: { en: "Hair colour", bn: "চুলের রং" },
  eyes: { en: "Eyes", bn: "চোখ" },
  mouth: { en: "Mouth", bn: "মুখ" },
  extra: { en: "Extras", bn: "সাজ" },
};

function random(): Built {
  const out = {} as Built;
  for (const k of PART_KEYS) out[k] = Math.floor(Math.random() * AVATAR_PARTS[k].length);
  return out;
}

function AvatarBuilder() {
  const { tx, t, lang, account, refresh } = useLearner();
  const nav = useNavigate();
  const [b, setB] = useState<Built>(DEFAULT_BUILT);
  const [tab, setTab] = useState<PartKey>("hair");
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
          <div className="space-y-3">
            <div className="ih-banner flex items-center justify-center p-6 ih-t-violet" data-testid="avatar-preview">
              <BuiltAvatar b={b} size={220} />
            </div>
            <Button variant="secondary" className="w-full" onClick={() => setB(random())} data-testid="avatar-random">
              {tx("Surprise me", "এলোমেলো বানাও")}
            </Button>
          </div>
          <div className="space-y-4">
            <div role="tablist" aria-label={tx("Parts", "অংশ")} className="ih-tabs flex-wrap">
              {PART_KEYS.map((k) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} aria-controls="avatar-options" onClick={() => setTab(k)} data-testid={`avatar-tab-${k}`}>
                  {t(TAB[k])}
                </button>
              ))}
            </div>
            <div id="avatar-options" role="radiogroup" aria-label={t(TAB[tab])} className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {AVATAR_PARTS[tab].map((_, i) => {
                const on = b[tab] === i;
                return (
                  <button
                    key={i}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={tx(`${TAB[tab].en} option ${i + 1}`, `${TAB[tab].bn} বিকল্প ${N(i + 1)}`)}
                    onClick={() => setB({ ...b, [tab]: i })}
                    className={`flex items-center justify-center rounded-[18px] border-2 bg-sheet p-2 transition-transform hover:-translate-y-0.5 ${on ? "border-[#17694a] ih-t-mint" : "border-line"}`}
                    data-testid={`avatar-opt-${tab}-${i}`}
                  >
                    <BuiltAvatar b={{ ...b, [tab]: i }} size={84} />
                  </button>
                );
              })}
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
