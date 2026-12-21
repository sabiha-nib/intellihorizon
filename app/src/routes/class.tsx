import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

import { call } from "../components/auth/messages";
import { card } from "../components/app/kit";
import { ErrorLine, StudioPage, btn, btnGhost, input } from "../components/app/studio-kit";
import { ProgressBar } from "../components/universe/ui";
import { viewClass } from "../lib/api/studio.functions";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/class")({
  head: () => ({ meta: [{ title: "Class view | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: ClassView,
});

/** The class lives only on this device: the teacher's own names for students and the codes students gave them. */
type Member = { code: string; name: string };
const KEY = "ih-class-v1";
const loadMembers = (): Member[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((m) => m && typeof m.code === "string" && typeof m.name === "string").slice(0, 40) : [];
  } catch { return []; }
};
const saveMembers = (m: Member[]) => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* storage full or blocked */ } };
const norm = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/(.{4})(?=.)/g, "$1-");

type Data = Extract<Awaited<ReturnType<typeof viewClass>>, { ok: true }>;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const DAY = 86_400_000;

function ClassView() {
  const { tx } = useLearner();
  const [members, setMembers] = useState<Member[]>([]);
  const [name, setName] = useState(""); const [code, setCode] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);

  useEffect(() => { setMembers(loadMembers()); }, []);
  const refresh = async (list = members) => {
    if (!list.length) { setData(null); return; }
    setBusy(true); setErr(null);
    const r = await call(viewClass({ data: { codes: list.map((m) => m.code) } }));
    setBusy(false);
    if (r.ok) setData(r); else setErr(r.code);
  };
  useEffect(() => { if (members.length) void refresh(members); }, [members.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (m: Member[]) => { setMembers(m); saveMembers(m); };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const c = norm(code);
    if (c.replace(/-/g, "").length < 10) { setErr("invalid_code"); return; }
    if (members.some((m) => m.code === c)) { setErr("already_added"); return; }
    if (members.length >= 40) { setErr("class_full"); return; }
    update([...members, { code: c, name: name.trim().slice(0, 40) || tx(`Student ${members.length + 1}`, `শিক্ষার্থী ${members.length + 1}`) }]);
    setName(""); setCode("");
  };

  const byCode = useMemo(() => new Map((data?.students ?? []).map((s) => [s.code, s])), [data]);
  const ok = members.map((m) => ({ m, s: byCode.get(m.code) })).filter((x) => x.s?.ok);
  const now = Date.now();

  // Where the class needs help: chapters by the class's recent accuracy (last 10 answers per student per chapter).
  const weakChapters = useMemo(() => {
    if (!data) return [];
    const agg = new Map<string, { students: number; correct: number; total: number; struggling: number }>();
    for (const { s } of ok) for (const c of s!.chapters ?? []) {
      const a = agg.get(c.id) ?? { students: 0, correct: 0, total: 0, struggling: 0 };
      a.students++; a.correct += c.recentCorrect; a.total += c.recentTotal;
      if (c.recentTotal >= 3 && c.recentCorrect / c.recentTotal < 0.6) a.struggling++;
      agg.set(c.id, a);
    }
    return data.chapters.map((c) => ({ ...c, ...(agg.get(c.id) ?? { students: 0, correct: 0, total: 0, struggling: 0 }) }))
      .filter((c) => c.total > 0).sort((a, b) => a.correct / a.total - b.correct / b.total || b.students - a.students).slice(0, 8);
  }, [data, ok]);

  const reviseTopics = useMemo(() => {
    const m = new Map<string, { title: string; chapterTitle: string; n: number }>();
    for (const { s } of ok) for (const t of s!.revise ?? []) {
      const k = `${t.chapterTitle}|${t.title}`;
      m.set(k, { ...t, n: (m.get(k)?.n ?? 0) + 1 });
    }
    return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 8);
  }, [ok]);

  const active7 = ok.filter(({ s }) => s!.lastActive && now - Date.parse(s!.lastActive) <= 7 * DAY).length;
  const answers = ok.reduce((n, { s }) => n + (s!.totalAttempts ?? 0), 0);
  const msg = (c: string | null) => c === "already_added" ? tx("That code is already in your class.", "এই কোডটি আগেই ক্লাসে আছে।") : c === "class_full" ? tx("A class view holds up to 40 students.", "একটি ক্লাস ভিউতে সর্বোচ্চ ৪০ জন শিক্ষার্থী রাখা যায়।") : null;

  return (
    <StudioPage needsAccount={false} next="/class" title={tx("Class view", "ক্লাস ভিউ")}
      subtitle={tx("See your whole class at once: who is practising, and which chapters and topics need more teaching.", "পুরো ক্লাস একসাথে দেখো: কে অনুশীলন করছে, আর কোন অধ্যায় ও টপিকে আরও পড়ানো দরকার।")}
      note={tx("Each student makes a teacher code on their Share page and gives it to you. The names you type and the codes are kept only on this device. You see practice evidence only, never students' accounts, tutor conversations, notes or uploads.", "প্রত্যেক শিক্ষার্থী তার শেয়ার পাতায় একটি শিক্ষক-কোড বানিয়ে তোমাকে দেবে। তুমি যে নাম লেখো আর কোডগুলো শুধু এই ডিভাইসে থাকে। তুমি শুধু অনুশীলনের প্রমাণ দেখবে, কখনো শিক্ষার্থীর অ্যাকাউন্ট, টিউটরের কথোপকথন, নোট বা আপলোড নয়।")}>
      <form className={`${card} grid gap-3 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end`} onSubmit={add} data-testid="class-add">
        <label className="block text-sm font-semibold">{tx("Student's name (only on this device)", "শিক্ষার্থীর নাম (শুধু এই ডিভাইসে)")}<input className={input} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></label>
        <label className="block text-sm font-semibold">{tx("Teacher code from the student", "শিক্ষার্থীর দেওয়া শিক্ষক-কোড")}<input className={`${input} font-mono uppercase`} value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX-XXXX" autoComplete="off" /></label>
        <button className={btn} type="submit">{tx("Add to class", "ক্লাসে যোগ করো")}</button>
        <div className="sm:col-span-3">{msg(err) ? <p className="text-sm font-semibold text-again" role="alert">{msg(err)}</p> : <ErrorLine code={err} />}</div>
      </form>

      {!members.length && <div className={`${card} p-6 text-[15px]`} data-testid="class-empty">
        <p className="font-semibold">{tx("Your class is empty.", "তোমার ক্লাস এখনো খালি।")}</p>
        <p className="mt-1 text-ink-mid">{tx("Ask each student to open ", "প্রত্যেক শিক্ষার্থীকে বলো ")}<Link to="/share" className="underline">{tx("Share", "শেয়ার")}</Link>{tx(", choose Teacher, make a code and give it to you. Then add it above.", " খুলে 'শিক্ষক' বেছে একটি কোড বানিয়ে তোমাকে দিতে। তারপর ওপরে যোগ করো।")}</p>
      </div>}

      {members.length > 0 && <>
        <div className="flex flex-wrap items-center gap-2">
          <button className={btnGhost} onClick={() => void refresh()} disabled={busy}>{busy ? tx("Loading…", "লোড হচ্ছে…") : tx("Refresh", "হালনাগাদ করো")}</button>
          <button className={btnGhost} onClick={() => { if (confirm(tx("Remove every student from this device's class view?", "এই ডিভাইসের ক্লাস ভিউ থেকে সব শিক্ষার্থী সরাবে?"))) { update([]); setData(null); } }}>{tx("Clear class", "ক্লাস মুছে ফেলো")}</button>
        </div>

        {data && <section className="grid gap-3 sm:grid-cols-3" data-testid="class-stats">
          <div className={`${card} p-5`}><p className="text-3xl font-bold">{ok.length}<span className="text-base font-semibold text-ink-mid">/{members.length}</span></p><p className="text-sm text-ink-mid">{tx("students with a working code", "শিক্ষার্থীর কোড কাজ করছে")}</p></div>
          <div className={`${card} p-5`}><p className="text-3xl font-bold">{active7}</p><p className="text-sm text-ink-mid">{tx("practised in the last 7 days", "গত ৭ দিনে অনুশীলন করেছে")}</p></div>
          <div className={`${card} p-5`}><p className="text-3xl font-bold">{answers}</p><p className="text-sm text-ink-mid">{tx("answers recorded in total", "মোট উত্তর")}</p></div>
        </section>}

        {data && <section className={`${card} p-5`} data-testid="class-weak">
          <h2 className="font-display text-lg font-bold">{tx("Chapters to reteach", "আবার পড়ানোর মতো অধ্যায়")}</h2>
          <p className="text-sm text-ink-mid">{tx("Lowest class accuracy first, from each student's last 10 answers in the chapter.", "সবচেয়ে কম নির্ভুলতা আগে, অধ্যায়ে প্রত্যেকের শেষ ১০টি উত্তর থেকে।")}</p>
          {weakChapters.length ? <ul className="mt-3 space-y-3">{weakChapters.map((c) => <li key={c.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-[15px]"><span lang="bn" className="font-semibold">{c.title}</span>
              <span className="text-sm text-ink-mid">{tx(`${pct(c.correct, c.total)}% right · ${c.students} practised${c.struggling ? ` · ${c.struggling} below 60%` : ""}`, `${pct(c.correct, c.total)}% ঠিক · ${c.students} জন অনুশীলন করেছে${c.struggling ? ` · ${c.struggling} জন ৬০%-এর নিচে` : ""}`)}</span></div>
            <ProgressBar value={c.correct} max={c.total} label={c.title} tone={pct(c.correct, c.total) >= 70 ? "mint" : pct(c.correct, c.total) >= 50 ? "amber" : "brand"} size="sm" />
          </li>)}</ul> : <p className="mt-2 text-[15px]">{tx("No practice recorded yet.", "এখনো কোনো অনুশীলন নেই।")}</p>}
        </section>}

        {data && reviseTopics.length > 0 && <section className={`${card} p-5`} data-testid="class-revise">
          <h2 className="font-display text-lg font-bold">{tx("Topics due for revision", "পুনরালোচনার সময় হয়েছে এমন টপিক")}</h2>
          <ul className="mt-2 space-y-1 text-[15px]">{reviseTopics.map((t) => <li key={`${t.chapterTitle}|${t.title}`}><span lang="bn">{t.title}</span> <span className="text-sm text-ink-mid">(<span lang="bn">{t.chapterTitle}</span>) · {tx(`${t.n} student${t.n === 1 ? "" : "s"}`, `${t.n} জন`)}</span></li>)}</ul>
        </section>}

        <section className={`${card} overflow-x-auto p-5`} data-testid="class-students">
          <h2 className="font-display text-lg font-bold">{tx("Students", "শিক্ষার্থী")}</h2>
          <table className="mt-3 w-full min-w-[560px] text-left text-[15px]">
            <thead className="text-sm text-ink-mid"><tr><th className="py-2 pr-3 font-semibold">{tx("Name", "নাম")}</th><th className="py-2 pr-3 font-semibold">{tx("Last practised", "শেষ অনুশীলন")}</th><th className="py-2 pr-3 font-semibold">{tx("Answers", "উত্তর")}</th><th className="py-2 pr-3 font-semibold">{tx("Recent accuracy", "সাম্প্রতিক নির্ভুলতা")}</th><th className="py-2 pr-3 font-semibold">{tx("To revise", "পুনরালোচনা")}</th><th /></tr></thead>
            <tbody>{members.map((m) => {
              const s = byCode.get(m.code);
              const rc = (s?.chapters ?? []).reduce((n, c) => n + c.recentCorrect, 0), rt = (s?.chapters ?? []).reduce((n, c) => n + c.recentTotal, 0);
              const days = s?.lastActive ? Math.floor((now - Date.parse(s.lastActive)) / DAY) : null;
              return <tr key={m.code} className="border-t border-line" data-testid="class-student">
                <td className="py-2 pr-3 font-semibold">{m.name}</td>
                {!s ? <td colSpan={4} className="py-2 pr-3 text-ink-mid">{busy ? tx("Loading…", "লোড হচ্ছে…") : "—"}</td>
                  : !s.ok ? <td colSpan={4} className="py-2 pr-3 text-again">{s.reason === "parent_code" ? tx("This is a parent code. Ask for a teacher code.", "এটি অভিভাবকের কোড। শিক্ষক-কোড চাও।") : tx("Code expired, withdrawn or wrong. Ask for a new one.", "কোডের মেয়াদ শেষ, বাতিল বা ভুল। নতুন কোড চাও।")}</td>
                  : <>
                    <td className="py-2 pr-3">{days === null ? tx("Not yet", "এখনো নয়") : days === 0 ? tx("Today", "আজ") : tx(`${days} day${days === 1 ? "" : "s"} ago`, `${days} দিন আগে`)}</td>
                    <td className="py-2 pr-3">{s.totalAttempts}</td>
                    <td className="py-2 pr-3">{rt ? `${pct(rc, rt)}%` : "—"}</td>
                    <td className="py-2 pr-3">{s.revise?.length ?? 0}</td>
                  </>}
                <td className="py-2 text-right"><button className="text-sm font-semibold underline" onClick={() => { const next = members.filter((x) => x.code !== m.code); update(next); setData((d) => d ? { ...d, students: d.students.filter((x) => x.code !== m.code) } : d); }} aria-label={tx(`Remove ${m.name}`, `${m.name} সরাও`)}>{tx("Remove", "সরাও")}</button></td>
              </tr>;
            })}</tbody>
          </table>
        </section>
      </>}
    </StudioPage>
  );
}
