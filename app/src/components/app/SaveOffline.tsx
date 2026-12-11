import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call } from "../auth/messages";
import { offlineChapter } from "../../lib/api/learning.functions";
import {
  getPack,
  offlineSupported,
  packState,
  removePack,
  savePack,
  type OfflinePack,
} from "../../lib/offline-library";
import { useLearner } from "../../lib/store";

/** "Save for offline" on a chapter page. Downloads only when pressed; shows whether the saved copy is current. */
export function SaveOffline({ chapterId, className }: { chapterId: string; className: string }) {
  const { tx } = useLearner();
  const [state, setState] = useState<
    "unsupported" | "none" | "saved" | "stale" | "expired" | "busy" | "error"
  >("none");
  // True when the saved copy has no book text (licence not recorded as permitted): said plainly, not "saved".
  const [outline, setOutline] = useState(false);
  const refresh = async () => {
    if (!offlineSupported()) return setState("unsupported");
    const p = await getPack(chapterId).catch(() => null);
    if (!p) return setState("none");
    setOutline(!p.textIncluded);
    if (packState(p) === "expired") return setState("expired");
    setState("saved");
    // When online, compare with the server's current version so an outdated copy is flagged, never silently kept.
    if (navigator.onLine) {
      const r = await call(offlineChapter({ data: { chapterId } }));
      if (r.ok && (r as { pack: OfflinePack }).pack.version !== p.version) setState("stale");
    }
  };
  useEffect(() => {
    void refresh();
  }, [chapterId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (state === "unsupported") return null;
  const save = async () => {
    setState("busy");
    const r = await call(offlineChapter({ data: { chapterId } }));
    if (!r.ok) return setState("error");
    try {
      const saved = await savePack((r as { pack: OfflinePack }).pack);
      setOutline(!saved.textIncluded);
      setState("saved");
    } catch {
      setState("error");
    }
  };
  const label =
    state === "busy"
      ? tx("Saving…", "সংরক্ষণ হচ্ছে…")
      : state === "saved"
        ? outline
          ? tx("Outline saved for offline", "অফলাইনের জন্য রূপরেখা সংরক্ষিত")
          : tx("Saved for offline", "অফলাইনের জন্য সংরক্ষিত")
        : state === "stale"
          ? tx("Update the offline copy", "অফলাইন কপি হালনাগাদ করো")
          : state === "expired"
            ? tx("Offline copy expired. Save again", "অফলাইন কপির মেয়াদ শেষ। আবার সংরক্ষণ করো")
            : state === "error"
              ? tx("Couldn't save. Try again", "সংরক্ষণ হয়নি। আবার চেষ্টা করো")
              : tx("Save for offline", "অফলাইনের জন্য সংরক্ষণ করো");
  return (
    <div className="space-y-1" data-testid="save-offline" data-state={state}>
      <button
        type="button"
        className={`${className} w-full border border-ink-low/35 bg-sheet disabled:opacity-70`}
        disabled={state === "busy" || state === "saved"}
        onClick={() => void save()}
      >
        {label}
      </button>
      {(state === "saved" || state === "stale") && outline && (
        <p className="text-xs text-ink-mid" data-testid="outline-note">
          {tx(
            "Learning outcomes, checked topics and formulas only: the book's text can't be saved until NCTB permission is recorded.",
            "শুধু শিখনফল, যাচাই করা টপিক ও সূত্র: এনসিটিবির অনুমতি নথিভুক্ত না হওয়া পর্যন্ত বইয়ের লেখা সংরক্ষণ করা যায় না।",
          )}
        </p>
      )}
      {(state === "saved" || state === "stale") && (
        <p className="text-xs text-ink-mid">
          <Link to="/offline" className="underline">
            {tx("Open the offline library", "অফলাইন লাইব্রেরি খোলো")}
          </Link>
          {" · "}
          <button
            type="button"
            className="underline"
            onClick={async () => {
              await removePack(chapterId);
              setState("none");
            }}
          >
            {tx("Remove", "মুছে ফেলো")}
          </button>
        </p>
      )}
    </div>
  );
}
