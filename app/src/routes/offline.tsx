import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Frame } from "../components/universe/Shell";
import { PageTitle, Panel } from "../components/universe/ui";
import {
  OFFLINE_DAYS,
  clearPacks,
  formatBytes,
  lastScope,
  listPacks,
  offlineSupported,
  packState,
  rememberScope,
  removePack,
  scopeMismatch,
  storageInfo,
  type OfflineScope,
  type SavedPack,
} from "../lib/offline-library";
import { ACTIVE_VERSION, mediumForCurriculum } from "../lib/curriculum/config";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/offline")({
  head: () => ({ meta: [{ title: "Offline library | IntelliHorizon" }] }),
  component: OfflineLibrary,
});

/** Chapters saved on this device. Works with no network: the page is precached and the content is in IndexedDB. */
function OfflineLibrary() {
  const { tx, account } = useLearner();
  const [packs, setPacks] = useState<SavedPack[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [usage, setUsage] = useState<{ used: number | null; quota: number | null }>({
    used: null,
    quota: null,
  });
  const [online, setOnline] = useState(true);
  const [supported, setSupported] = useState(true);
  const load = async () => {
    if (!offlineSupported()) {
      setSupported(false);
      setPacks([]);
      return;
    }
    setPacks(await listPacks().catch(() => []));
    setUsage(await storageInfo());
  };
  useEffect(() => {
    void load();
    const on = () => setOnline(navigator.onLine);
    on();
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);
  const total = (packs ?? []).reduce((n, p) => n + p.bytes, 0);
  // Signed in (online): the account's class, medium and curriculum, remembered for offline use. Offline the cached
  // page is the signed-out version, so the last remembered scope is used instead.
  const [scope, setScope] = useState<OfflineScope | null>(null);
  useEffect(() => {
    if (account) {
      const s = {
        grade: account.grade,
        medium: mediumForCurriculum(account.curriculum),
        version: ACTIVE_VERSION,
      };
      rememberScope(s);
      setScope(s);
    } else setScope(lastScope());
  }, [account]);
  return (
    <Frame>
      <main className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-16 pt-6 md:px-6">
        <PageTitle
          title={tx("Offline library", "অফলাইন লাইব্রেরি")}
          sub={tx(
            "Chapters you saved on this device. They open without internet.",
            "এই ডিভাইসে সংরক্ষণ করা অধ্যায়। ইন্টারনেট ছাড়াই খোলে।",
          )}
        />
        <p
          role="status"
          data-testid="net-state"
          className={`text-sm font-semibold ${online ? "text-mint" : "text-again"}`}
        >
          {online
            ? tx("You're online.", "তুমি অনলাইনে আছ।")
            : tx(
                "You're offline. Saved chapters still open.",
                "তুমি অফলাইনে। সংরক্ষিত অধ্যায় তবুও খোলে।",
              )}
        </p>
        <Panel className="space-y-2 p-5 text-sm text-ink-mid">
          <p data-testid="offline-storage">
            {tx(
              `Saved chapters use ${formatBytes(total)}.`,
              `সংরক্ষিত অধ্যায়গুলো ${formatBytes(total)} জায়গা নিয়েছে।`,
            )}
            {usage.used !== null && usage.quota !== null
              ? " " +
                tx(
                  `This site uses ${formatBytes(usage.used)} of about ${formatBytes(usage.quota)} available on this device.`,
                  `এই ডিভাইসে প্রায় ${formatBytes(usage.quota)}-এর মধ্যে ${formatBytes(usage.used)} ব্যবহৃত।`,
                )
              : ""}
          </p>
          <p>
            {tx(
              `Only the chapter's textbook content is saved, nothing about you. A saved copy expires after ${OFFLINE_DAYS} days; open the chapter online to save it again. Signing out removes saved chapters from this device.`,
              `শুধু অধ্যায়ের পাঠ্যবইয়ের বিষয়বস্তু সংরক্ষিত হয়, তোমার কোনো তথ্য নয়। সংরক্ষিত কপির মেয়াদ ${OFFLINE_DAYS} দিন; আবার সংরক্ষণ করতে অনলাইনে অধ্যায়টি খোলো। সাইন আউট করলে এই ডিভাইস থেকে সংরক্ষিত অধ্যায় মুছে যায়।`,
            )}
          </p>
        </Panel>
        {!supported && (
          <Panel className="p-5">
            <p>
              {tx(
                "This browser can't save chapters for offline reading.",
                "এই ব্রাউজারে অফলাইনে পড়ার জন্য অধ্যায় সংরক্ষণ করা যায় না।",
              )}
            </p>
          </Panel>
        )}
        {packs && packs.length === 0 && supported && (
          <Panel className="p-5" data-testid="offline-empty">
            <p>
              {tx(
                'Nothing saved yet. Open a chapter and press "Save for offline".',
                'এখনো কিছু সংরক্ষণ করা হয়নি। কোনো অধ্যায় খুলে "অফলাইনের জন্য সংরক্ষণ করো" চাপো।',
              )}
            </p>
            <Link to="/learn" className="mt-2 inline-block font-semibold underline">
              {tx("Go to your books", "তোমার বইয়ে যাও")}
            </Link>
          </Panel>
        )}
        <ul className="space-y-3">
          {(packs ?? []).map((p) => {
            const expired = packState(p) === "expired";
            const mismatch = scopeMismatch(p, scope);
            return (
              <li key={p.chapterId}>
                <Panel
                  className="space-y-3 p-5"
                  data-testid="offline-pack"
                  data-expired={expired ? "1" : "0"}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm text-ink-mid" lang={p.language}>
                        {p.book} · {tx(`Class ${p.grade}`, `${p.grade}ম শ্রেণি`)} ·{" "}
                        {tx("Bangla medium", "বাংলা মাধ্যম")}{" "}
                        ·{" "}
                        {tx(
                          `curriculum ${p.curriculumVersion}`,
                          `শিক্ষাক্রম ${p.curriculumVersion}`,
                        )}
                      </p>
                      <h2 className="font-display text-lg font-bold" lang={p.language}>
                        {p.position}. {p.title}
                      </h2>
                      <p className="text-xs text-ink-low">
                        {tx(
                          `Saved ${p.savedAt.slice(0, 10)} · ${formatBytes(p.bytes)} · `,
                          `সংরক্ষণ ${p.savedAt.slice(0, 10)} · ${formatBytes(p.bytes)} · `,
                        )}
                        {expired ? (
                          <strong className="text-again">{tx("expired", "মেয়াদ শেষ")}</strong>
                        ) : (
                          tx(
                            `expires ${p.expiresAt.slice(0, 10)}`,
                            `মেয়াদ ${p.expiresAt.slice(0, 10)} পর্যন্ত`,
                          )
                        )}
                      </p>
                      {mismatch.length > 0 && (
                        <p
                          className="text-xs font-semibold text-again"
                          data-testid="scope-mismatch"
                        >
                          {tx(
                            `Doesn't match your current ${mismatch.map((m) => (m === "grade" ? "class" : m === "medium" ? "medium" : "curriculum version")).join(" and ")}. Remove it, or save the right chapter online.`,
                            `তোমার বর্তমান ${mismatch.map((m) => (m === "grade" ? "শ্রেণি" : m === "medium" ? "মাধ্যম" : "শিক্ষাক্রম")).join(" ও ")}-এর সঙ্গে মেলে না। মুছে ফেলো, অথবা অনলাইনে ঠিক অধ্যায়টি সংরক্ষণ করো।`,
                          )}
                        </p>
                      )}
                      {!p.textIncluded && (
                        <p className="text-xs text-ink-mid" data-testid="outline-only">
                          {tx(
                            "Outline only: learning outcomes, checked topics and formulas. The book's text isn't included until NCTB permission is recorded.",
                            "শুধু রূপরেখা: শিখনফল, যাচাই করা টপিক ও সূত্র। এনসিটিবির অনুমতি নথিভুক্ত না হওয়া পর্যন্ত বইয়ের লেখা যুক্ত নয়।",
                          )}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      {!expired && (
                        <button
                          type="button"
                          className="rounded-[10px] border border-line px-3 py-2 text-sm font-semibold"
                          aria-expanded={open === p.chapterId}
                          onClick={() => setOpen(open === p.chapterId ? null : p.chapterId)}
                        >
                          {open === p.chapterId ? tx("Close", "বন্ধ করো") : tx("Read", "পড়ো")}
                        </button>
                      )}
                      <button
                        type="button"
                        className="rounded-[10px] border border-line px-3 py-2 text-sm font-semibold"
                        aria-label={tx(
                          `Remove ${p.title} from this device`,
                          `${p.title} এই ডিভাইস থেকে মুছে ফেলো`,
                        )}
                        onClick={async () => {
                          await removePack(p.chapterId);
                          await load();
                        }}
                      >
                        {tx("Remove", "মুছে ফেলো")}
                      </button>
                    </div>
                  </div>
                  {expired && (
                    <p className="text-sm">
                      {online ? (
                        <Link
                          to="/chapters/$chapterId"
                          params={{ chapterId: p.chapterId }}
                          className="font-semibold underline"
                        >
                          {tx(
                            "Open the chapter to save it again",
                            "আবার সংরক্ষণ করতে অধ্যায়টি খোলো",
                          )}
                        </Link>
                      ) : (
                        tx(
                          "Connect to the internet to save it again.",
                          "আবার সংরক্ষণ করতে ইন্টারনেটে যুক্ত হও।",
                        )
                      )}
                    </p>
                  )}
                  {open === p.chapterId && !expired && <PackReader p={p} />}
                </Panel>
              </li>
            );
          })}
        </ul>
        {packs && packs.length > 0 && (
          <button
            type="button"
            className="rounded-[10px] border border-line px-3 py-2 text-sm font-semibold"
            onClick={async () => {
              await clearPacks();
              await load();
            }}
          >
            {tx("Remove all saved chapters", "সব সংরক্ষিত অধ্যায় মুছে ফেলো")}
          </button>
        )}
      </main>
    </Frame>
  );
}

function PackReader({ p }: { p: SavedPack }) {
  const { tx } = useLearner();
  return (
    <article className="space-y-4" data-testid="offline-reader" lang={p.language}>
      {p.objectives.length > 0 && (
        <section>
          <h3 className="font-semibold">{tx("Learning outcomes", "শিখনফল")}</h3>
          <ol className="ml-5 list-decimal space-y-1">
            {p.objectives.map((o) => (
              <li key={o.position}>{o.text}</li>
            ))}
          </ol>
        </section>
      )}
      {p.topics.length > 0 && (
        <section>
          <h3 className="font-semibold">{tx("Topics", "বিষয়")}</h3>
          <ul className="ml-5 list-disc">
            {p.topics.map((t) => (
              <li key={t.title}>{t.title}</li>
            ))}
          </ul>
        </section>
      )}
      {p.formulas.length > 0 && (
        <section>
          <h3 className="font-semibold">{tx("Formulas", "সূত্র")}</h3>
          <ul className="space-y-1">
            {p.formulas.map((f) => (
              <li key={f.name}>
                <span className="font-semibold">{f.name}:</span> <code>{f.expression}</code>
                {f.printed_page
                  ? tx(` (page ${f.printed_page})`, ` (পৃষ্ঠা ${f.printed_page})`)
                  : ""}
              </li>
            ))}
          </ul>
        </section>
      )}
      {p.textIncluded ? (
        <section className="space-y-3">
          <h3 className="font-semibold">{tx("Textbook text", "পাঠ্যবইয়ের লেখা")}</h3>
          {p.text.length === 0 && (
            <p className="text-sm text-ink-mid">
              {tx("This chapter's text isn't available yet.", "এই অধ্যায়ের লেখা এখনো নেই।")}
            </p>
          )}
          {p.text.map((x, i) => (
            <div key={i} className="border-l-2 border-line pl-3">
              <p className="text-xs text-ink-low">
                {x.printedPage
                  ? tx(`Page ${x.printedPage}`, `পৃষ্ঠা ${x.printedPage}`)
                  : tx(`PDF page ${x.page}`, `পিডিএফ পৃষ্ঠা ${x.page}`)}{" "}
                ·{" "}
                {x.reviewed
                  ? tx("checked by a person", "একজন যাচাই করেছেন")
                  : tx("scanned text, not yet reviewed", "স্ক্যান করা লেখা, এখনো যাচাই হয়নি")}
              </p>
              <p className="whitespace-pre-line">{x.text}</p>
            </div>
          ))}
        </section>
      ) : (
        <p className="text-sm text-ink-mid">
          {tx(
            "The book's own text isn't included because its licence for reuse isn't confirmed. Read it in the official NCTB book.",
            "বইয়ের নিজের লেখা যুক্ত করা হয়নি, কারণ পুনর্ব্যবহারের অনুমতি নিশ্চিত নয়। মূল এনসিটিবি বইয়ে পড়ো।",
          )}
        </p>
      )}
    </article>
  );
}
