# Local LLM benchmark (9 Dec 2026)

**Machine:** a cloud sandbox with 4 x86 CPU cores and 16 GB RAM, no GPU. This is **not** the owner's Apple M4 Mac:
answer quality carries over (same model files, temperature 0), latency and speed do not (the M4 runs llama.cpp on
Metal and is expected to be faster; not measured). Rerun on the Mac with the commands at the end.

**Runtime:** llama.cpp `llama-server` b13083 (OpenAI-compatible API, loopback only). Ollama was evaluated on paper: it
wraps llama.cpp, is the easier install on a Mac (Metal, model pulls), and would add a background service; either works
with the app's gateway, which only needs an OpenAI-compatible URL on 127.0.0.1.

**Dataset:** `scripts/local-llm/dataset.json`, 24 team-written items on NCTB Class 6-10 topics (not copied from the
books): 5 Bangla, 5 Banglish, 4 English, 5 maths, 5 structured-output (classify a question into JSON). Each item has
keyed, deterministic checks (required terms, numeric answer, valid JSON with the right fields, answer in Bangla script
when asked). Temperature 0, max 220 tokens, same system prompt for all; Qwen3 with thinking switched off.

## Results (live local inference, every item run in this session)

| Model (GGUF) | Licence | Passed /24 | Bangla /5 | Banglish /5 | English /4 | Maths /5 | JSON /5 | Median ms | Tokens/s | Peak RSS MB |
|---|---|---|---|---|---|---|---|---|---|---|
| Gemma 3 4B it Q4_K_M | Gemma terms | **14** | **4** | 1 | 4 | 4 | 1 | 1923 | 28.8 | 4522 |
| Qwen2.5 1.5B Instruct Q4_K_M | Apache-2.0 | 11 | 1 | 1 | 4 | 4 | 1 | 927 | 68.2 | 1931 |
| Qwen3 1.7B Q8_0 (no thinking) | Apache-2.0 | 11 | 1 | 1 | 1 | **5** | 3 | 2566 | 34.2 | 2511 |
| Llama 3.2 3B Instruct Q4_K_M | Llama 3.2 Community | 10 | 2 | 0 | 1 | 4 | 3 | 2592 | 39.2 | 3991 |
| Gemma 3 1B it Q4_K_M | Gemma terms | 7 | 1 | 0 | 3 | 2 | 1 | 1229 | 58.7 | 1107 |
| Llama 3.2 1B Instruct Q4_K_M | Llama 3.2 Community | 5 | 1 | 1 | 1 | 2 | 0 | 1442 | 84.8 | 1523 |

No errors or crashes in 144 requests. Raw outputs: `docs/local-llm-results/*.jsonl`.

## What the raw outputs show (read by hand, not only scored)

- **Banglish is the gap for every model (best 1/5).** Most answered in Latin letters or misunderstood the question
  (Qwen3 echoed "পলু কেনো আর গ্রোহো না?"; Qwen2.5 answered the triangle-angle question with "Bachelor of Arts").
- **Bangla:** only Gemma 3 4B was usable (4/5). The 1-2B models produced fluent-looking but wrong Bangla (invented river
  names; circular definitions).
- **A passing score is not a correct answer.** Gemma 3 4B's Pluto answer passed the keyword check ("বামন গ্রহ") but said
  Pluto is in an "Atlantic asteroid belt". Keyword checks find failures; they don't certify answers.
- **Maths:** Qwen3 1.7B got 5/5 short calculations; others slipped on fractions in Bangla digits (Qwen2.5: "১২/৮ = ১.২").
- **Structured output:** wrapping JSON in code fences and adding extra fields was common; with the 220-token cap this
  often truncated the JSON. Gemma 3 4B labelled a Bangla question as English.

## Live gateway check (app code -> local model)

`scripts/local-llm/gateway_demo.ts` ran the app's own `local.server.ts` against Gemma 3 4B: health check ok (2 ms);
4 Banglish/English questions through query understanding with schema validation; 3 valid, 1 rejected by validation;
5-10 s each on this CPU. One valid result was a mistranslation ("pluto keno ar groho na?" -> "...গ্রহের আলো?"), and
keywords came back with Latin glosses ("খাদ্য (Khaddo)"), now stripped by the gateway (unit-tested).
Output: `docs/local-llm-results/gateway-demo.json`.

## Decision

**No model is selected for production use.** The one task the gateway allows by default, Banglish query understanding,
is exactly where every candidate failed. Gemma 3 4B is the best candidate for Bangla-script drafts (flashcards, note
summaries) that a person reviews, and needs about 4.5 GB RAM, which fits a 16 GB Mac. The local gateway stays off
unless configured, is loopback-only, and never handles grading, maths checking or textbook-grounded answers.

Next: rerun on the M4 Mac (Metal), and add larger models that fit 16 GB (for example Gemma 3 12B Q4, about 7 GB), before
choosing.

## Rerun on the Mac

```
# llama.cpp (Metal build): brew install llama.cpp   (or the macOS release from github.com/ggml-org/llama.cpp)
# models: download the GGUF files named above from Hugging Face (bartowski/..., Qwen/...)
cd app/scripts/local-llm
./run_one.sh "$(dirname "$(which llama-server)")" ~/models/google_gemma-3-4b-it-Q4_K_M.gguf gemma-3-4b-mac ./results-mac 8
python3 summarize.py ./results-mac
```
(`run_one.sh` refuses to start if port 8080 is busy and checks the server reports the expected model.)
