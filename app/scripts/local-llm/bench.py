#!/usr/bin/env python3
# Local-model benchmark for IntelliHorizon. Talks to any OpenAI-compatible local server (llama.cpp llama-server,
# Ollama). Resumable: results go to <out>/<label>.jsonl one item at a time; finished items are skipped on re-run.
# Usage: python3 bench.py --server http://127.0.0.1:8080 --label qwen2.5-1.5b-q4 --out results [--pid <server pid>]
import argparse, json, os, re, time, urllib.request

ap = argparse.ArgumentParser()
ap.add_argument("--server", required=True); ap.add_argument("--label", required=True); ap.add_argument("--out", required=True)
ap.add_argument("--pid", type=int, default=0); ap.add_argument("--dataset", default=os.path.join(os.path.dirname(__file__), "dataset.json"))
ap.add_argument("--max-tokens", type=int, default=220); ap.add_argument("--no-think", action="store_true"); ap.add_argument("--timeout", type=int, default=240); ap.add_argument("--budget", type=int, default=820)
a = ap.parse_args()
T0 = time.time()
SYSTEM = "You are a helpful tutor for Bangladeshi school students (Classes 6-10, NCTB curriculum). Answer correctly and briefly. When asked to answer in Bangla, answer in Bangla script."
BN_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")

def rss_mb(pid):
    try:
        for line in open(f"/proc/{pid}/status"):
            if line.startswith("VmRSS:"): return int(line.split()[1]) / 1024
    except OSError: return None

def bangla_share(t):
    letters = [c for c in t if c.isalpha()]
    return sum(1 for c in letters if "ঀ" <= c <= "৿") / max(1, len(letters))

def score(item, text):
    t = text.lower()
    checks = {}
    if "all" in item: checks["keywords"] = all(any(k.lower() in t for k in group) for group in item["all"])
    if "num" in item:
        nums = [float(x) for x in re.findall(r"-?\d+(?:\.\d+)?", text.translate(BN_DIGITS).replace(",", ""))]
        checks["number"] = any(abs(n - item["num"]) < 1e-6 for n in nums[-3:]) if nums else False
    if "json" in item:
        m = re.search(r"\{[\s\S]*?\}", text)
        try: j = json.loads(m.group(0)) if m else None
        except Exception: j = None
        checks["json_valid"] = isinstance(j, dict)
        checks["json_fields"] = isinstance(j, dict) and all(str(j.get(k, "")).lower() == v for k, v in item["json"].items())
    if item.get("lang") == "bn": checks["answered_in_bangla"] = bangla_share(text) >= 0.5
    return checks, all(checks.values())

items = json.load(open(a.dataset))["items"]
os.makedirs(a.out, exist_ok=True)
path = os.path.join(a.out, f"{a.label}.jsonl")
done = {json.loads(l)["id"] for l in open(path)} if os.path.exists(path) else set()
for it in items:
    if it["id"] in done: continue
    if time.time() - T0 > a.budget: print("budget reached; re-run to continue", flush=True); break
    body = json.dumps({"messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": it["q"]}], "temperature": 0, "max_tokens": a.max_tokens, "cache_prompt": False, **({"chat_template_kwargs": {"enable_thinking": False}} if a.no_think else {})}).encode()
    t = time.time(); err = None; text = ""; usage = {}; timings = {}
    try:
        req = urllib.request.Request(f"{a.server}/v1/chat/completions", data=body, headers={"Content-Type": "application/json"})
        r = json.load(urllib.request.urlopen(req, timeout=a.timeout))
        text = r["choices"][0]["message"].get("content") or ""; usage = r.get("usage", {}); timings = r.get("timings", {})
    except Exception as e: err = str(e)[:200]
    ms = int((time.time() - t) * 1000)
    checks, ok = score(it, text) if not err else ({}, False)
    rec = {"id": it["id"], "cat": it["cat"], "ok": ok, "checks": checks, "ms": ms, "completion_tokens": usage.get("completion_tokens"), "prompt_tokens": usage.get("prompt_tokens"),
           "tok_per_s": timings.get("predicted_per_second"), "rss_mb": rss_mb(a.pid) if a.pid else None, "error": err, "output": text[:1200]}
    open(path, "a").write(json.dumps(rec, ensure_ascii=False) + "\n")
    print(it["id"], "ok" if ok else "FAIL", ms, "ms", flush=True)
