import { useEffect, useState } from "react";

import { importOpenDataset, openDatasetStatus, type OpenDatasetStatus } from "../../lib/api/open-dataset.functions";
import { call } from "../auth/messages";

type Done = { added: number; planned: number; alreadyThere: number; rows: number; held: Record<string, number>; unreadable: number };
const fmt = (n: number) => n.toLocaleString("en");

/** Content Studio: import the credited open-dataset questions as drafts, and see where they are in review. */
export function OpenDatasets({ onReview }: { onReview?: () => void }) {
  const [s, setS] = useState<OpenDatasetStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = () => void call(openDatasetStatus()).then((r) => r.ok && setS(r as unknown as OpenDatasetStatus));
  useEffect(load, []);

  async function run() {
    setBusy(true); setErr(null); setDone(null);
    const r = (await call(importOpenDataset())) as { ok: boolean; code?: string; detail?: string } & Partial<Done>;
    setBusy(false);
    if (!r.ok) {
      setErr(
        r.code === "licence_changed" ? "The dataset's licence is no longer CC BY 4.0, so nothing was imported."
        : r.code === "checksum_mismatch" ? "The downloaded file doesn't match the published one, so nothing was imported."
        : r.code === "rate_limited" ? "Imported recently. Wait an hour before running it again."
        : r.code === "no_download" || r.code === "download_failed" ? "Mendeley Data didn't send the file. Try again in a few minutes."
        : `Import failed: ${r.detail ?? r.code ?? "unknown error"}`,
      );
      return;
    }
    setDone(r as Done);
    load();
  }

  return (
    <div className="space-y-5" data-testid="open-datasets">
      <div>
        <h2 className="font-display text-xl font-bold">Open-dataset questions</h2>
        <p className="mt-1 max-w-[70ch] text-[15px] leading-relaxed text-ink-mid">
          Class 9 Physics, Chemistry and Biology multiple-choice questions from{" "}
          <a href={s?.dataset.url ?? "https://data.mendeley.com/datasets/krn9bzypsn/2"} target="_blank" rel="noreferrer" className="font-semibold text-brand underline">
            SSC-BanglaTutor
          </a>{" "}
          (Mendeley Data, CC BY 4.0). They are not NCTB questions. Each one arrives as a draft and reaches students only after
          you review and publish it in Question review. Students see the source and licence on every one.
        </p>
      </div>

      {s && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="open-dataset-counts">
          {([["In the bank", s.total], ["Waiting for review", s.draft], ["Reviewed", s.reviewed], ["Published", s.published]] as const).map(([l, n]) => (
            <div key={l} className="rounded-[14px] border border-line bg-sheet p-3">
              <dt className="text-[13px] text-ink-mid">{l}</dt>
              <dd className="font-display text-2xl font-bold tabular-nums">{fmt(n)}</dd>
            </div>
          ))}
        </dl>
      )}
      {s && s.bySubject.length > 0 && (
        <p className="text-[14px] text-ink-mid">{s.bySubject.map((x) => `${x.subject[0].toUpperCase()}${x.subject.slice(1)}: ${fmt(x.n)}`).join(" · ")}</p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={run} disabled={busy} data-testid="import-open-dataset" className="ih-cta h-11 rounded-xl px-5 text-[15px] font-semibold disabled:opacity-60">
          {busy ? "Importing… (about a minute)" : s && s.total > 0 ? "Check for new questions" : "Import as drafts"}
        </button>
        {onReview && s && s.draft > 0 && (
          <button type="button" onClick={onReview} className="h-11 rounded-xl border border-line px-4 font-semibold">
            Open Question review
          </button>
        )}
      </div>

      {err && <p role="alert" className="text-[15px] font-semibold text-again">{err}</p>}
      {done && (
        <div role="status" data-testid="open-dataset-result" className="rounded-[14px] border border-line bg-sheet p-4 text-[15px] leading-relaxed">
          <p className="font-semibold">
            Imported {fmt(done.added)} new draft{done.added === 1 ? "" : "s"}
            {done.alreadyThere > 0 ? `; ${fmt(done.alreadyThere)} were already in the bank` : ""}.
          </p>
          <p className="mt-1 text-ink-mid">
            Read {fmt(done.rows)} dataset rows; {fmt(done.planned)} passed the checks.
            {done.unreadable > 0 ? ` ${fmt(done.unreadable)} lines were unreadable.` : ""}
          </p>
          <details className="mt-2">
            <summary className="cursor-pointer font-semibold">Why some were held back</summary>
            <ul className="mt-1 list-disc pl-5 text-ink-mid">
              {Object.entries(done.held).sort((a, b) => b[1] - a[1]).map(([k, n]) => <li key={k}>{k}: {fmt(n)}</li>)}
            </ul>
          </details>
        </div>
      )}
    </div>
  );
}
