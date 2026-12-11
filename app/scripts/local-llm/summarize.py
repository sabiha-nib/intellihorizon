#!/usr/bin/env python3
# Summarises benchmark JSONL files into a Markdown table (pass rate per category, latency, tokens/s, memory, errors).
import json, sys, glob, os, statistics
rows = []
for f in sorted(glob.glob(os.path.join(sys.argv[1], "*.jsonl"))):
    recs = [json.loads(l) for l in open(f)]
    label = os.path.basename(f)[:-6]
    cats = {}
    for r in recs: cats.setdefault(r["cat"], []).append(r["ok"])
    ms = [r["ms"] for r in recs if not r["error"]]
    tps = [r["tok_per_s"] for r in recs if r.get("tok_per_s")]
    rss = [r["rss_mb"] for r in recs if r.get("rss_mb")]
    rows.append((label, len(recs), sum(r["ok"] for r in recs), {c: f"{sum(v)}/{len(v)}" for c, v in cats.items()}, int(statistics.median(ms)) if ms else None, round(statistics.median(tps), 1) if tps else None, int(max(rss)) if rss else None, sum(1 for r in recs if r["error"])))
cats = ["bangla", "banglish", "english", "math", "json"]
print("| Model | Items | Passed | " + " | ".join(cats) + " | Median ms | Tokens/s | Peak RSS MB | Errors |")
print("|" + "---|" * (8 + len(cats) - 1))
for l, n, p, c, ms, tps, rss, e in rows: print(f"| {l} | {n} | {p} | " + " | ".join(c.get(k, "-") for k in cats) + f" | {ms} | {tps} | {rss} | {e} |")
