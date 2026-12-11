// Live check of the app's local gateway (src/lib/ai/local.server.ts) against a running local model server:
// health check -> local inference -> schema validation -> result. Usage (from app/):
//   LOCAL_LLM_BASE_URL=http://127.0.0.1:8080/v1 LOCAL_LLM_MODEL=<name> bun scripts/local-llm/gateway_demo.ts
import { localConfig, localHealth, localUnderstand } from "../../src/lib/ai/local.server";

const c = localConfig(process.env as Record<string, string | undefined>);
if (!c) { console.log(JSON.stringify({ ok: false, reason: "LOCAL_LLM_BASE_URL (loopback) and LOCAL_LLM_MODEL are required" })); process.exit(1); }
const health = await localHealth(c);
const qs = ["salokshongshleshon ki?", "pluto keno ar groho na?", "newton er prothom sutro ki?", "What is the unit of force?"];
const out = [];
for (const q of qs) {
  const t = Date.now();
  const u = await localUnderstand(c, { question: q, grade: 8, subject: null });
  out.push({ question: q, valid: !!u, ms: Date.now() - t, bangla: u?.bangla ?? null, keywordsBn: u?.keywordsBn ?? null });
}
console.log(JSON.stringify({ health, results: out }, null, 1));
