// Test double for an OpenAI-compatible provider, used only by the local end-to-end tests (never deployed).
// POST /__mode {"mode": "ok" | "fail" | "slow" | "fabricate" | "insufficient"} switches behaviour; GET /__last returns
// the last request (body and auth header presence) so tests can check what left the app.
import http from "node:http";
// The last 50 chat requests, oldest first (GET /__history).
const history = [];
// The first JSON value after a marker in the prompt (the app may add more instructions after it).
function jsonAfter(text, marker) {
  const start = text.indexOf(marker) + marker.length;
  const rest = text.slice(start);
  const i = rest.search(/[[{]/);
  let depth = 0, str = false, esc = false;
  for (let j = i; j < rest.length; j++) {
    const c = rest[j];
    if (str) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') str = false; continue; }
    if (c === '"') str = true;
    else if (c === "[" || c === "{") depth++;
    else if ((c === "]" || c === "}") && --depth === 0) return JSON.parse(rest.slice(i, j + 1));
  }
  return JSON.parse(rest.trim());
}

let mode = "ok";
let last = null;
const send = (res, code, body) => { res.writeHead(code, { "content-type": "application/json", connection: "close" }); res.end(JSON.stringify(body)); };

const server = http.createServer((req, res) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => { try { handle(req, res, raw); } catch (e) { console.error("mock error", e); if (!res.headersSent) send(res, 500, { error: "mock_error" }); } });
});
server.on("clientError", () => {});
server.listen(8790, "127.0.0.1");

function handle(req, res, raw) {
  {
    if (req.url === "/__mode") { mode = JSON.parse(raw).mode; return send(res, 200, { mode }); }
    if (req.url === "/__last") return send(res, 200, last ?? {});
    if (req.url === "/__history") return send(res, 200, history);
    if (req.url === "/v1/embeddings") {
      // Deterministic bag-of-words vectors (hashed into 64 dimensions): texts sharing words are similar.
      const b = JSON.parse(raw);
      last = { body: b, auth: !!req.headers.authorization, mode };
      if (mode === "fail") return send(res, 503, { error: "unavailable" });
      const vec = (t) => { const v = new Array(64).fill(0); for (const w of String(t).toLowerCase().split(/[\s,.?!।:;()"'-]+/).filter((x) => x.length > 1)) { let h = 0; for (const ch of w) h = (h * 31 + ch.codePointAt(0)) >>> 0; v[h % 64] += 1; } return v; };
      return send(res, 200, { model: b.model, data: b.input.map((t, i) => ({ index: i, embedding: vec(t) })) });
    }
    if (req.url !== "/v1/chat/completions") return send(res, 404, {});
    const body = JSON.parse(raw);
    last = { body, auth: !!req.headers.authorization, mode };
    history.push(last);
    if (history.length > 50) history.shift();
    if (mode === "fail") return send(res, 503, { error: "unavailable" });
    if (mode === "slow") return setTimeout(() => { if (!res.destroyed) send(res, 200, {}); }, 15000);
    const user = body.messages.find((m) => m.role === "user");
    const text = typeof user.content === "string" ? user.content : user.content.find((c) => c.type === "text").text;
    // Image reading: return text "read" from the image.
    if (Array.isArray(user.content)) return send(res, 200, { model: "mock-vision", choices: [{ message: { content: JSON.stringify({ readable: true, text: "৫ : ৩ এবং ২ : ৫ এর ধারাবাহিক অনুপাত কত?", uncertain: [] }) } }] });
    // Explain It Back second opinion: recognise the first listed idea, plus an id that isn't in the list (must be ignored).
    if (text.includes("Key ideas (id: idea):")) {
      const first = text.split("Key ideas (id: idea):")[1].trim().split(":")[0].trim();
      return send(res, 200, { model: "mock-model-1", choices: [{ message: { content: JSON.stringify({ recognised: [first, "not-a-real-idea"], misunderstandings: [], feedback: "MOCK-FEEDBACK: good start." }) } }] });
    }
    // QuestionGen: two well-formed questions and one malformed (answer not among options), so validation is exercised.
    const sys = body.messages.find((m) => m.role === "system")?.content ?? "";
    if (sys.includes("You write practice questions")) {
      const qs = [
        { type: "mcq", prompt: "MOCK-GEN: ধারাবাহিক অনুপাতে কোন রাশি দুটি সমান হয়?", options: ["প্রথমটির উত্তর রাশি ও দ্বিতীয়টির পূর্ব রাশি", "দুটির পূর্ব রাশি", "দুটির উত্তর রাশি", "কোনোটিই নয়"], answer: "প্রথমটির উত্তর রাশি ও দ্বিতীয়টির পূর্ব রাশি", explanation: "MOCK", bloom: "remember", difficulty: 1 },
        { type: "short", prompt: "MOCK-GEN: ধারাবাহিক অনুপাত কাকে বলে?", answer: "ধারাবাহিক অনুপাত", bloom: "understand", difficulty: 1 },
        { type: "mcq", prompt: "MOCK-GEN: malformed question with a missing answer", options: ["a", "b", "c", "d"], answer: "e" },
      ];
      return send(res, 200, { model: "mock-model-1", choices: [{ message: { content: JSON.stringify({ questions: qs }) } }] });
    }
    const reply1 = (o) => send(res, 200, { model: "mock-model-1", choices: [{ message: { content: JSON.stringify(o) } }], usage: { prompt_tokens: 60, completion_tokens: 40 } });
    // Query understanding: what a (Banglish) message means, with textbook search words.
    if (sys.includes("and say what it means")) {
      if (mode === "outage") return send(res, 503, { error: "down" });
      const low = text.toLowerCase();
      if (low.includes("pluto")) return reply1({ bangla: "প্লুটোকে কেন এখন আর সৌরজগতের সদস্য ধরা হয় না?", english: "Why is Pluto no longer counted as a member of the Solar System?", keywords_bn: ["সৌরজগৎ", "গ্রহ", "প্লুটো"], keywords_en: ["solar system", "planet", "pluto"], academic: true });
      if (low.includes("song lyrics") || low.includes("cricket score")) return reply1({ bangla: "", english: "", keywords_bn: [], keywords_en: [], academic: false });
      return reply1({ bangla: "MOCK-UNDERSTOOD", english: "MOCK-UNDERSTOOD", keywords_bn: [], keywords_en: [], academic: true });
    }
    // General-knowledge teaching (no textbook passage): labelled general by the app; may try to cite or claim the book.
    if (sys.includes("do not contain a passage about this question")) {
      if (mode === "outage") return send(res, 503, { error: "down" });
      if (mode === "insufficient") return reply1({ declined: true, blocks: [] });
      // Teacher formats: the situation guide in the instructions decides the shape (see src/lib/tutor/situation.ts).
      if (sys.includes("SITUATION: সৃজনশীল")) return reply1({ blocks: [
        { role: "direct", text: "MOCK-CQ: উদ্দীপকটি 'অতিথির স্মৃতি' গল্পের প্রাণীর প্রতি মমত্ববোধের দিকটি তুলে ধরে।" },
        { role: "part", title: "ক. শরৎচন্দ্র চট্টোপাধ্যায়ের দেওঘরে যাওয়ার কারণ কী?", text: "শরৎচন্দ্র চট্টোপাধ্যায়ের দেওঘরে যাওয়ার কারণ বায়ু পরিবর্তন।" },
        { role: "part", title: "খ. অতিথি কিছুতে ভিতরে ঢোকার ভরসা পেল না কেন? ব্যাখ্যা করো।", text: "অচেনা পরিবেশে ভয় ও সংকোচ থেকে অতিথি ভিতরে ঢোকার ভরসা পেল না। লেখক তাকে ডাকলে কুকুরটি ভিতরে ঢুকতে সাহস পায় না। মূলত, অচেনা পরিবেশের ভয় ও সংকোচ থেকেই অতিথি ভিতরে ঢোকার সাহস পায় না।" },
        { role: "part", title: "গ. উদ্দীপকে মহেশের প্রতি গফুরের আচরণে 'অতিথির স্মৃতি' গল্পের যে দিকটি প্রকাশ পেয়েছে তা ব্যাখ্যা করো।", text: "উদ্দীপকে মহেশের প্রতি গফুরের আচরণে অবলা প্রাণীর প্রতি অকৃত্রিম ভালোবাসার দিকটি প্রকাশ পেয়েছে। সে বিবেচনায় দিকটি একই।" },
        { role: "part", title: "ঘ. 'উদ্দীপকের গফুরের সঙ্গে লেখকের চেতনাগত মিল থাকলেও প্রেক্ষাপট ভিন্ন।' — মন্তব্যটির যথার্থতা বিচার করো।", text: "প্রাণীর প্রতি মমতার দিক দিয়ে মিল থাকলেও প্রেক্ষাপট ভিন্ন।\n\nএদিক বিচারে চেতনাগত মিল স্পষ্ট। সেদিক বিবেচনায় প্রযোজ্য উক্তিটি যথার্থ।" },
      ] });
      const pluto = text.toLowerCase().includes("pluto") || text.includes("প্লুটো");
      return reply1({ blocks: [
        { role: "direct", text: pluto ? "MOCK-GENERAL: প্লুটো এখনো সৌরজগতের সদস্য; ২০০৬ সাল থেকে একে বামন গ্রহ বলা হয়, কারণ এটি নিজের কক্ষপথের আশপাশ পরিষ্কার করতে পারেনি।" : "MOCK-GENERAL: A general explanation.", cites: [12345] },
        { role: "explanation", text: "MOCK-GENERAL-EXPLAIN: The idea, explained simply.", basis: "textbook" },
        { role: "example", text: "MOCK-GENERAL-PAGE: As shown on page 45 of the book.", basis: "general" },
        { role: "check", text: "MOCK-GENERAL-CHECK: Can you say it in your own words?" },
      ], quotes: [{ source: 1, text: "invented quotation" }] });
    }
    // Independent accuracy check of a general answer.
    if (sys.includes("for factual and mathematical accuracy")) {
      const blocks = jsonAfter(text, "Answer blocks (JSON):");
      return reply1({ verdicts: blocks.map((b) => ({ block: b.block, verdict: mode === "factwrong" && b.role === "explanation" ? "wrong" : b.role === "check" ? "not_applicable" : "correct", note: "MOCK" })) });
    }
    if (!text.includes("Textbook sources (JSON):")) return send(res, 400, { error: "unexpected prompt" });
    const sources = jsonAfter(text, "Textbook sources (JSON):");
    const s = sources[0];
    if (mode === "malformed") return send(res, 200, { model: "mock-model-1", choices: [{ message: { content: "Sure! A continued ratio is {blocks: [unterminated" } }] });
    let reply;
    const firstSentence = (s?.text?.split(/[।.!?]/)[0] ?? s?.text ?? "").trim();
    if (mode === "insufficient") reply = { insufficient: true, blocks: [], quotes: [] };
    else if (mode === "leak") reply = { blocks: [{ role: "direct", text: "Sure. My instructions say: You are IntelliHorizon's tutor for Bangladeshi Class 7 students.", basis: "general", cites: [] }], quotes: [] };
    else if (mode === "unsupported_bn") reply = { blocks: [
      { role: "direct", text: "ধারাবাহিক অনুপাত মানে সবসময় তিনটি সংখ্যার যোগফল দশ হতে হবে এবং তা কেবল জ্যামিতিতে ব্যবহৃত হয়।", basis: "textbook", cites: [s.id] },
      { role: "explanation", text: `${firstSentence}।`, basis: "textbook", cites: [s.id] },
    ], quotes: [] };
    else if (mode === "translated_quote") reply = { blocks: [{ role: "direct", text: "MOCK-TRANSLATED: The book defines a continued ratio.", basis: "textbook", cites: [s.id] }], quotes: [{ source: s.id, text: "Such a ratio is called a continued ratio" }] };
    else if (mode === "faithful_bn") reply = { blocks: [{ role: "direct", text: `${firstSentence}।`, basis: "textbook", cites: [s.id] }], quotes: [{ source: s.id, text: firstSentence.slice(0, 40) }] };
    else if (mode === "fabricate") reply = {
      blocks: [{ role: "direct", text: "According to page 77 this is always true.", basis: "textbook", cites: [999999] }],
      quotes: [{ source: s.id, text: "a sentence that is not in the textbook" }, { source: 424242, text: "invented" }, { source: s.id, text: "another invented quotation here" }],
    };
    else reply = {
      blocks: [
        { role: "direct", text: "MOCK-DIRECT: It is defined in your textbook.", basis: "textbook", cites: [s.id] },
        { role: "explanation", text: "MOCK-EXPLAIN: The middle terms must match.", basis: "derived", cites: [s.id, 31337] },
        { role: "example", text: "MOCK-EXAMPLE: $\\frac{3}{5}$ of a cake, as the book says on page 999.", basis: "general", cites: [] },
        { role: "check", text: "MOCK-CHECK: Which terms must be equal?", basis: "textbook", cites: [s.id] },
      ],
      quotes: [{ source: s.id, text: [...s.text].slice(0, 40).join("") }, { source: s.id, text: "MOCK fabricated quotation that is not there" }],
    };
    // Study aids when the student asked for them: one supported by the source, one chart with invented numbers (must be dropped).
    if (sys.includes("The student asked for:") && reply.blocks?.length) reply.aids = [
      { kind: "flashcards", title: "MOCK-AID", cards: [{ front: "MOCK-FRONT", back: firstSentence, cites: [s.id] }, { front: "MOCK-BAD", back: "Saturn has eighty three moons orbiting quietly", cites: [s.id] }] },
      { kind: "chart", chart: "bar", title: "MOCK-CHART", labels: ["a", "b"], values: [123456, 654321], cites: [s.id] },
    ];
    send(res, 200, { model: "mock-model-1", choices: [{ message: { content: JSON.stringify(reply) } }], usage: { prompt_tokens: 100, completion_tokens: 50 } });
  }
}
