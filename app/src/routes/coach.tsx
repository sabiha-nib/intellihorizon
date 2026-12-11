import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { call } from "../components/auth/messages";
import { Frame } from "../components/universe/Shell";
import { Badge, Button, Empty, Loading, PageTitle, Panel, SectionTitle } from "../components/universe/ui";
import { analyzeWorking, coachOverview, dismissOutput, exploreCareers, markChapterDone } from "../lib/api/coach.functions";
import { requireAccount } from "../lib/guard";
import { useLearner } from "../lib/store";

export const Route = createFileRoute("/coach")({
  beforeLoad: () => requireAccount("/coach"),
  head: () => ({ meta: [{ title: "Learning Coach | IntelliHorizon" }, { name: "robots", content: "noindex" }] }),
  component: Coach,
});

type Overview = Extract<Awaited<ReturnType<typeof coachOverview>>, { ok: true }>;
type Topic = { topic: string; evidence: number; estimate: number; confidence: string; status: string; trend: string; recurringMisconceptions: { code: string; times: number }[] };
type Rec = { topic: string; difficulty: number; reason: string; bloom: string; activity: { kind: string; feature: string; prompt: { en: string; bn: string } } };
type L2 = { en: string; bn: string };

const STATUS: Record<string, L2> = { no_evidence: { en: "No answers yet", bn: "এখনো উত্তর নেই" }, emerging: { en: "Getting started", bn: "শুরু হচ্ছে" }, developing: { en: "Developing", bn: "উন্নতি হচ্ছে" }, secure: { en: "Secure", bn: "দৃঢ়" } };
const CONF: Record<string, L2> = { insufficient: { en: "not enough answers to judge", bn: "বিচার করার মতো যথেষ্ট উত্তর নেই" }, low: { en: "low confidence", bn: "নিশ্চয়তা কম" }, moderate: { en: "moderate confidence", bn: "মাঝারি নিশ্চয়তা" }, good: { en: "good confidence", bn: "ভালো নিশ্চয়তা" } };
const REASON: Record<string, L2> = { sustained_success: { en: "steady success: one step harder", bn: "টানা সাফল্য: এক ধাপ কঠিন" }, struggling: { en: "a step easier to rebuild confidence", bn: "আত্মবিশ্বাস ফেরাতে এক ধাপ সহজ" }, repeated_mistake: { en: "the same mistake twice: a step easier", bn: "একই ভুল দুবার: এক ধাপ সহজ" }, not_enough_evidence: { en: "same level until there are more answers", bn: "আরও উত্তর না আসা পর্যন্ত একই স্তর" }, steady: { en: "same level", bn: "একই স্তর" }, hold_slow_and_wrong: { en: "same level for now", bn: "আপাতত একই স্তর" } };
const LEVEL: Record<number, L2> = { 1: { en: "Foundation", bn: "ভিত্তি" }, 2: { en: "Developing", bn: "মাঝারি" }, 3: { en: "Challenging", bn: "চ্যালেঞ্জিং" } };
const BLOOM: Record<string, L2> = { remember: { en: "Remember", bn: "মনে রাখা" }, understand: { en: "Understand", bn: "বোঝা" }, apply: { en: "Apply", bn: "প্রয়োগ" }, analyze: { en: "Analyse", bn: "বিশ্লেষণ" }, evaluate: { en: "Evaluate", bn: "মূল্যায়ন" }, create: { en: "Create", bn: "সৃষ্টি" } };

function Coach() {
  const { tx, t } = useLearner();
  const [d, setD] = useState<Overview | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = () => void call(coachOverview()).then((r) => (r.ok ? setD(r as Overview) : setErr(r.code)));
  useEffect(load, []);
  const title = (id: string) => d?.titles[id] ?? tx("a chapter", "একটি অধ্যায়");
  const topics = ((d?.profile as { topics?: Topic[] } | null)?.topics ?? []).sort((a, b) => a.estimate - b.estimate);
  const recs = (d?.recommendations ?? []) as unknown as Rec[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- workflow output bodies are JSON written by the server
  const outs = (kind: string) => (d?.outputs ?? []).filter((o) => o.kind === kind) as unknown as { id: string; body: Record<string, any>; due_at: string | null }[];
  const done = (id: string) => void call(dismissOutput({ data: { id } })).then(load);

  return (
    <Frame>
      <div className="mx-auto max-w-4xl space-y-8">
        <PageTitle icon="spark" title={tx("Learning Coach", "লার্নিং কোচ")} sub={tx("Built only from answers you have given. Reading an explanation doesn't count as knowing it; answering does.", "শুধু তোমার দেওয়া উত্তর থেকে তৈরি। ব্যাখ্যা পড়লেই জানা হয় না; উত্তর দিলে বোঝা যায়।")} />
        {err ? <p role="alert" className="text-again">{err}</p> : !d ? <Loading label={tx("Loading", "লোড হচ্ছে")} /> : (
          <>
            <Panel aria-labelledby="next-h" data-testid="coach-next">
              <SectionTitle id="next-h" title={tx("Your next steps", "তোমার পরের ধাপ")} sub={tx("Difficulty changes one step at a time. Time spent never counts against you.", "কাঠিন্য এক ধাপ করে বদলায়। কত সময় লাগল তা কখনো তোমার বিরুদ্ধে যায় না।")} />
              {!recs.length ? <Empty icon="practice" title={tx("Answer a few questions first", "আগে কয়েকটি প্রশ্নের উত্তর দাও")} body={tx("After three or more answers in a chapter, your next steps appear here.", "একটি অধ্যায়ে তিন বা তার বেশি উত্তর দিলে পরের ধাপ এখানে আসবে।")} /> : (
                <ul className="mt-4 space-y-3">{recs.map((r) => (
                  <li key={r.topic} className="rounded-[14px] border border-line p-4">
                    <p className="font-semibold" lang="bn">{title(r.topic)}</p>
                    <p className="mt-1 text-sm text-ink-mid">{t(LEVEL[r.difficulty] ?? LEVEL[2])} · {t(REASON[r.reason] ?? REASON.steady)} · {tx("Suggested next Bloom level", "প্রস্তাবিত পরের ব্লুম স্তর")}: {t(BLOOM[r.bloom] ?? BLOOM.remember)}</p>
                    <p className="mt-2">{t(r.activity.prompt)} <span className="text-sm text-ink-low">({r.activity.feature})</span></p>
                    <div className="mt-2 flex flex-wrap items-center gap-3"><Link to="/practice/$chapterId" params={{ chapterId: r.topic }} className="text-sm font-semibold underline">{tx("Practise this chapter", "এই অধ্যায় অনুশীলন করো")}</Link><ChapterDone chapterId={r.topic} /></div>
                  </li>))}</ul>)}
            </Panel>

            <Panel aria-labelledby="profile-h" data-testid="coach-profile">
              <SectionTitle id="profile-h" title={tx("What your answers show", "তোমার উত্তর কী দেখায়")} sub={t({ en: "Estimates use your last 20 answers per chapter and change as you answer more.", bn: "প্রতি অধ্যায়ে শেষ ২০টি উত্তর থেকে হিসাব; আরও উত্তর দিলে বদলায়।" })} />
              {!topics.length ? <p className="mt-3 text-ink-mid">{tx("No graded answers yet.", "এখনো কোনো উত্তর যাচাই হয়নি।")}</p> : (
                <ul className="mt-4 divide-y divide-line">{topics.map((p) => (
                  <li key={p.topic} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <span lang="bn">{title(p.topic)}</span>
                    <span className="flex flex-wrap gap-2 text-sm">
                      <Badge tone={p.status === "secure" ? "mint" : p.status === "developing" ? "brand" : "neutral"}>{t(STATUS[p.status] ?? STATUS.emerging)}</Badge>
                      <Badge tone="neutral">{p.evidence} {tx("answers", "উত্তর")} · {t(CONF[p.confidence] ?? CONF.low)}</Badge>
                      {p.recurringMisconceptions.length > 0 && <Badge tone="amber">{tx("repeated mistake", "বারবার ভুল")}</Badge>}
                    </span>
                  </li>))}</ul>)}
            </Panel>

            {outs("mistake_replay").length > 0 && (
              <Panel aria-labelledby="replay-h" data-testid="coach-replay">
                <SectionTitle id="replay-h" title={tx("Mistake Replay", "ভুলের পুনরাবৃত্তি")} sub={tx("Questions you got wrong, with the checked answer. Try each again when it's due.", "যেগুলো ভুল হয়েছিল, যাচাই করা উত্তরসহ। সময় হলে আবার চেষ্টা করো।")} />
                <ul className="mt-4 space-y-3">{outs("mistake_replay").map((o) => (
                  <li key={o.id} className="rounded-[14px] border border-line p-4">
                    <p lang="bn">{String(o.body.prompt ?? "")}</p>
                    <p className="mt-1 text-sm">{tx("Your answer", "তোমার উত্তর")}: <span className="text-again">{String(o.body.yourAnswer ?? "")}</span> · {tx("Checked answer", "যাচাই করা উত্তর")}: <span className="font-semibold">{String(o.body.correctAnswer ?? "")}</span></p>
                    <div className="mt-2 flex gap-2"><Link to="/practice/$chapterId" params={{ chapterId: String(o.body.chapterId) }} className="text-sm font-semibold underline">{tx("Practise again", "আবার অনুশীলন")}</Link><Button size="sm" variant="quiet" onClick={() => done(o.id)}>{tx("Done", "হয়ে গেছে")}</Button></div>
                  </li>))}</ul>
              </Panel>)}

            {(outs("intervention").length > 0 || outs("revision_session").length > 0 || outs("session_summary").length > 0) && (
              <Panel aria-labelledby="flow-h" data-testid="coach-flows">
                <SectionTitle id="flow-h" title={tx("Help prepared for you", "তোমার জন্য তৈরি সাহায্য")} />
                <ul className="mt-4 space-y-3">
                  {outs("intervention").map((o) => <li key={o.id} className="rounded-[14px] border border-line p-4"><p className="font-semibold" lang="bn">{String(o.body.chapterTitle ?? "")}</p><p className="text-sm text-ink-mid">{tx("Your answers here are below where they should be. Reread the textbook section, then try easier questions first.", "এখানে তোমার উত্তর এখনো প্রত্যাশিত স্তরে নেই। বইয়ের অংশটি আবার পড়ো, তারপর সহজ প্রশ্ন দিয়ে শুরু করো।")}</p><div className="mt-2 flex gap-2"><Link to="/chapters/$chapterId" params={{ chapterId: String(o.body.chapterId) }} className="text-sm font-semibold underline">{tx("Open the chapter", "অধ্যায় খোলো")}</Link><Button size="sm" variant="quiet" onClick={() => done(o.id)}>{tx("Done", "হয়ে গেছে")}</Button></div></li>)}
                  {outs("revision_session").map((o) => <li key={o.id} className="rounded-[14px] border border-line p-4"><p className="font-semibold">{tx("Today's revision", "আজকের পুনরালোচনা")}: {(o.body.questions as string[] | undefined)?.length ?? 0} {tx("questions, weakest chapters first", "প্রশ্ন, দুর্বল অধ্যায় আগে")}</p><Link to="/revision" className="text-sm font-semibold underline">{tx("Start revision", "পুনরালোচনা শুরু করো")}</Link></li>)}
                  {outs("session_summary").map((o) => <li key={o.id} className="rounded-[14px] border border-line p-4"><p className="font-semibold">{tx("From your last tutor conversation", "তোমার শেষ টিউটর আলাপ থেকে")}</p><p className="text-sm text-ink-mid">{tx(`${o.body.questions} questions asked`, `${o.body.questions}টি প্রশ্ন করেছ`)}{(o.body.unresolved as string[] | undefined)?.length ? tx(`; still open: ${(o.body.unresolved as string[]).join("; ")}`, `; এখনো খোলা: ${(o.body.unresolved as string[]).join("; ")}`) : ""}</p><div className="mt-2 flex gap-2"><Link to="/tutor/$threadId" params={{ threadId: String(o.body.threadId) }} className="text-sm font-semibold underline">{tx("Continue", "চালিয়ে যাও")}</Link><Button size="sm" variant="quiet" onClick={() => done(o.id)}>{tx("Done", "হয়ে গেছে")}</Button></div></li>)}
                </ul>
              </Panel>)}

            <WorkingChecker />
            <CareerNavigator />
            <p className="text-xs text-ink-low">{tx("How this page was made", "এই পাতা কীভাবে তৈরি")}: {d.trace.agents.join(" → ")} · {d.trace.modelCalls} {tx("AI calls", "এআই কল")} · {d.trace.ms} ms</p>
          </>)}
      </div>
    </Frame>
  );
}

/** Workflow C: the student says a chapter is finished; the server checks the criteria from their answers. */
function ChapterDone({ chapterId }: { chapterId: string }) {
  const { tx } = useLearner();
  const [msg, setMsg] = useState<string | null>(null);
  const go = async () => {
    const r = await call(markChapterDone({ data: { chapterId } }));
    const v = r.ok ? ((r as { verified: { complete?: boolean; evidence?: number } | null }).verified ?? null) : null;
    setMsg(!r.ok ? r.code : v?.complete ? tx("Recorded as finished. A mastery check and a revision date are set.", "শেষ হিসেবে রাখা হলো। মাস্টারি যাচাই আর পুনরালোচনার তারিখ ঠিক হয়েছে।") : tx(`Not yet: at least 5 answers and a steady score are needed (you have ${v?.evidence ?? 0}).`, `এখনো নয়: অন্তত ৫টি উত্তর আর স্থির স্কোর দরকার (তোমার ${v?.evidence ?? 0}টি)।`));
  };
  return msg ? <span className="text-sm text-ink-mid" role="status">{msg}</span> : <Button size="sm" variant="quiet" onClick={() => void go()}>{tx("I've finished this chapter", "অধ্যায়টি শেষ করেছি")}</Button>;
}

function WorkingChecker() {
  const { tx, t, lang } = useLearner();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Extract<Awaited<ReturnType<typeof analyzeWorking>>, { ok: true }> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const run = async (image: { mime: "image/jpeg" | "image/png" | "image/webp"; base64: string } | null) => {
    setBusy(true); setErr(null); setRes(null);
    const r = await call(analyzeWorking({ data: { transcript: image ? null : text, image, lang: lang === "en" ? "en" : "bn" } }));
    setBusy(false);
    if (r.ok) setRes(r as never); else setErr(r.code === "photo_reading_off" ? tx("Photo reading isn't switched on yet. Type your steps instead.", "ছবি পড়া এখনো চালু হয়নি। ধাপগুলো লিখে দাও।") : r.code);
  };
  const onFile = (f: File | null) => {
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type) || f.size > 3 * 1024 * 1024) return setErr(tx("Use a JPG, PNG or WebP photo under 3 MB.", "৩ MB-এর কম JPG, PNG বা WebP ছবি দাও।"));
    const rd = new FileReader();
    rd.onload = () => void run({ mime: f.type as "image/jpeg", base64: String(rd.result).split(",")[1] ?? "" });
    rd.readAsDataURL(f);
  };
  return (
    <Panel aria-labelledby="work-h" data-testid="coach-working">
      <SectionTitle id="work-h" title={tx("Check my working", "আমার সমাধান যাচাই")} sub={tx("Each line with = is checked exactly. A photo is read first and shown back; unclear symbols are marked, never guessed.", "= আছে এমন প্রতিটি লাইন হুবহু যাচাই হয়। ছবি আগে পড়ে তোমাকে দেখানো হয়; অস্পষ্ট চিহ্ন চিহ্নিত হয়, আন্দাজ করা হয় না।")} />
      <label className="mt-4 block text-sm font-semibold" htmlFor="work-text">{tx("Your steps, one per line", "তোমার ধাপ, প্রতি লাইনে একটি")}</label>
      <textarea id="work-text" value={text} onChange={(e) => setText(e.target.value)} rows={5} className="mt-1 w-full rounded-[12px] border border-line bg-sheet p-3 font-mono text-[15px]" placeholder={"2x + 3 = 11\n2x = 8\nx = 4"} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button onClick={() => void run(null)} disabled={busy || !text.trim()}>{busy ? tx("Checking…", "যাচাই হচ্ছে…") : tx("Check steps", "ধাপ যাচাই করো")}</Button>
        <label className="text-sm font-semibold underline">{tx("or upload a photo", "অথবা ছবি দাও")}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onFile(e.target.files?.[0] ?? null)} /></label>
      </div>
      {err && <p role="alert" className="mt-3 text-again">{err}</p>}
      {res && (
        <div className="mt-4 space-y-2" data-testid="working-result">
          {res.needsConfirmation && <p className="rounded-[12px] bg-amber-500/10 p-3 text-sm">{tx("Check that this is what you wrote before trusting the result:", "ফল বিশ্বাস করার আগে মিলিয়ে নাও এটাই তুমি লিখেছিলে কিনা:")} {res.uncertain.join(", ")}</p>}
          <ol className="space-y-1 font-mono text-[15px]">{res.steps.map((s, k) => <li key={k} className={s.status === "wrong" ? "text-again" : s.status === "ok" ? "" : "text-ink-low"}>{k + 1}. {s.line} <span className="font-sans text-xs">{s.status === "ok" ? "✓" : s.status === "wrong" ? tx("does not follow", "আগের লাইন থেকে আসে না") : tx("not checked", "যাচাই হয়নি")}</span></li>)}</ol>
          <p className="font-semibold">{res.firstWrong === null ? tx("Every checked step holds.", "যাচাই করা সব ধাপ ঠিক আছে।") : tx(`The first step that doesn't hold is step ${res.firstWrong + 1}.`, `প্রথম যে ধাপ মেলে না সেটি ${res.firstWrong + 1} নম্বর।`)}</p>
          <p className="text-xs text-ink-low">{res.trace.agents.join(" → ")} · {res.trace.ms} ms</p>
        </div>)}
    </Panel>
  );
}

function CareerNavigator() {
  const { tx, t } = useLearner();
  const [text, setText] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- career pathways are JSON from the server function
  const [res, setRes] = useState<{ pathways: any[]; note: string } | null>(null);
  const go = async () => {
    const interests = text.split(/[,،\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 6);
    if (!interests.length) return;
    const r = await call(exploreCareers({ data: { interests } }));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- same as above
    if (r.ok) setRes((r as unknown as { career: { pathways: any[]; note: string } }).career);
  };
  return (
    <Panel aria-labelledby="career-h" data-testid="coach-career">
      <SectionTitle id="career-h" title={tx("Career Navigator", "ক্যারিয়ার নেভিগেটর")} sub={tx("Ideas to explore, not a decision. Interests change, and that's fine.", "খুঁজে দেখার ধারণা, সিদ্ধান্ত নয়। আগ্রহ বদলায়, তাতে সমস্যা নেই।")} />
      <label className="mt-4 block text-sm font-semibold" htmlFor="career-in">{tx("What do you enjoy? (comma-separated)", "তুমি কী করতে ভালোবাসো? (কমা দিয়ে লেখো)")}</label>
      <div className="mt-1 flex gap-2"><input id="career-in" value={text} onChange={(e) => setText(e.target.value)} className="h-12 flex-1 rounded-[12px] border border-line bg-sheet px-3" placeholder={tx("computers, plants, writing", "কম্পিউটার, গাছ, লেখা")} /><Button onClick={() => void go()}>{tx("Explore", "খুঁজে দেখো")}</Button></div>
      {res && (
        <div className="mt-4 space-y-4" data-testid="career-result">
          {!res.pathways.length && <p className="text-ink-mid">{tx("No match yet. Try words like computers, health, building, plants, business or writing.", "এখনো মিল নেই। কম্পিউটার, স্বাস্থ্য, নির্মাণ, গাছ, ব্যবসা বা লেখা লিখে দেখো।")}</p>}
          {res.pathways.map((p) => (
            <article key={p.domain} className="rounded-[14px] border border-line p-4">
              <h3 className="font-semibold">{t(p.label)}</h3>
              <p className="mt-1 text-sm">{tx("Skills", "দক্ষতা")}: {p.skills.map((s: L2) => t(s)).join(" · ")}</p>
              <p className="mt-1 text-sm">{tx("Roles to look into", "যে কাজগুলো খুঁজে দেখতে পারো")}: {p.roles.map((s: L2) => t(s)).join(" · ")}</p>
              <p className="mt-1 text-sm text-ink-mid">{t(p.route)}</p>
              {p.chapters.length > 0 && <p className="mt-2 text-sm">{tx("Start in your books", "তোমার বইয়ে শুরু করো")}: <span lang="bn">{p.chapters.map((c: { chapter: string; bookTitle: string }) => `${c.chapter} (${c.bookTitle})`).join("; ")}</span></p>}
              <p className="mt-2 text-xs text-ink-low">{tx("Sources", "উৎস")}: {p.sources.map((s: { title: string; url: string; date: string }) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="underline">{s.title} ({s.date})</a>)}</p>
            </article>))}
          <p className="text-sm text-ink-mid">{res.note}</p>
        </div>)}
    </Panel>
  );
}
