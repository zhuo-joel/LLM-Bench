# LLM Bench · LLM Performance & Functionality Evaluation Workbench

> A pure-frontend LLM evaluation tool: fill in the **endpoint URL / API Key / model ID**, run performance stress tests, functional cases, and vendor acceptance in one click, and auto-generate an exportable evaluation report.

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](#license)
[![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen)](#requirements)
[![Vite](https://img.shields.io/badge/vite-8-646cff)](https://vitejs.dev)
[![React](https://img.shields.io/badge/react-19-61dafb)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/typescript-7-3178c6)](https://www.typescriptlang.org)

**[中文文档](README.md)** | English

Supports all **OpenAI-compatible** endpoints (OpenAI, DeepSeek, Alibaba Bailian, Zhipu, Moonshot, SiliconFlow, Volcano Ark, Groq, OpenRouter, Ollama, new-api / one-api and various relays), as well as the **Anthropic Messages** format.

## Table of Contents

- [Feature Highlights](#feature-highlights)
- [Comparison with Similar Projects](#comparison-with-similar-projects)
- [Quick Start](#quick-start)
- [Pages & Flow](#pages--flow)
- [Unified Scoring Standard](#unified-scoring-standard-score-standard)
- [Performance Tests](#performance-tests-9-suites)
- [Functional Tests](#functional-tests-18-cases--10-dimensions)
- [Vendor Acceptance](#vendor-acceptance-acceptance)
- [KVV Contract Pre-Check](#kvv-contract-pre-check)
- [Report](#report)
- [Metric Definitions](#metric-definitions)
- [Self-Test](#self-test)
- [Directory Structure](#directory-structure)
- [FAQ](#faq)
- [Contributing](#contributing)
- [License](#license)

## Feature Highlights

| Module | Capabilities |
| --- | --- |
| Performance tests (9 suites) | TTFT / throughput / concurrency stress / capacity profiles / long context / context-length probing / ultra-long tasks / stability & drift / context×concurrency probing (128K~1M) |
| Functional tests (18 cases) | Dialogue, instruction following, reasoning, knowledge, code (actually executed in a browser sandbox), multi-turn, long text, tool calling, output format, safety — with optional judge-model scoring |
| Vendor acceptance (13 suites) | Turns a vendor-onboarding checklist into executable assertions: auth, error format, structured output, tool calling, usage, multi-turn, thinking toggle & EOS suppression, Cache, multimodal, web search, mid-system, etc. |
| KVV contract pre-check (5 suites) | A re-implementation of the pre-check layer from Moonshot's open-source [Kimi Vendor Verifier](https://github.com/MoonshotAI/Kimi-Vendor-Verifier), confirming the endpoint speaks the same protocol |
| Unified scoring standard | Thresholds / weights / grade lines centralized in `standard.ts` with a version number; export/import supported; every report records the standard version used |
| Thinking toggle | The unified protocol layer probes on/off across three styles: `reasoning_effort` / Kimi private `thinking` object / `chat_template_kwargs` |
| Report export | HTML (single file, offline-viewable) / Markdown / JSON / print-to-PDF; history kept in local browser storage (up to 12 reports) |
| Bilingual (中/EN) | UI and reports switch between Chinese and English (top-right language button, persisted locally); functional test cases switch to Chinese/English versions accordingly (testing the corresponding language ability) |

**Privacy & security**: all requests go straight from your browser to the endpoint you fill in — **your API key never passes through any third-party service**. It is only stored in the current browser's localStorage by default (you can disable key persistence in "Advanced settings").

## Comparison with Similar Projects

LLM evaluation tools fall into roughly three categories: performance load testing (llmperf, genai-perf, lework/llm-benchmark), capability evaluation (lm-evaluation-harness, OpenCompass), and contract/protocol verification (Moonshot KVV). LLM-Bench differs by **combining all three layers with zero deployment**.

| Capability | **LLM-Bench** | lework/llm-benchmark | llmperf (Ray) | genai-perf (NVIDIA) |
| --- | --- | --- | --- | --- |
| Performance load testing (TTFT/throughput/concurrency) | ✅ 9 suites | ◐ concurrency ladder | ✅ | ✅ most professional |
| ITL / SLO goodput | ✅ | — | ◐ | ✅ |
| Open-loop load / arrival distribution | ✅ uniform + Poisson | — | ◐ | ✅ multiple distributions + trace replay |
| Functional correctness (case set / sandbox execution) | ✅ 18 cases | — | ◐ correctness only | — |
| Contract pre-check (protocol-consistency gate) | ✅ KVV 5 suites | — | — | — |
| Onboarding acceptance checklist | ✅ 13 suites | — | — | — |
| Capability benchmark | ◐ lists official baselines | — | — | — |
| Form factor | **pure-frontend Web, zero deployment** | Python CLI / Docker | Python library | Python CLI / Triton |
| Report | composite score + HTML/MD/JSON | JSON | JSON + notebook | JSON/CSV |

**The one-line difference**

- Load-testing tools (lework / llmperf / genai-perf) answer "**how much load can this service handle**"; LLM-Bench answers "**is this endpoint usable, does it follow the protocol, does it run well, and does it meet the bar**".
- Capability evaluations (lm-eval / OpenCompass) measure "does the model answer correctly" and need datasets plus compute; LLM-Bench does not test the model's intrinsic capability — it only lists the official per-vendor baselines published by KVV for reference.

**Our trade-offs**

- **Zero deployment**: everything else requires installing Python / Docker / GPU environments; LLM-Bench runs the moment you fill in three fields in a browser — that is the core of "simple and easy to use".
- **KVV contract pre-check is unique**: it first confirms the endpoint speaks the same protocol (scores are not comparable if the pre-check fails). This is exactly where "open weights ≠ runs correctly" lands.
- **An honest limitation**: our load-testing is less statistically rigorous than llmperf / genai-perf — those are professional load generators (multi-process, trace replay), while we are a single-threaded browser client that may itself become the bottleneck at very high concurrency. For authoritative, cross-citable load-test numbers, use them; LLM-Bench is positioned for **rapid acceptance and day-to-day comparison**.

## Screenshots

**Performance test home** (9 suites, toggleable, incl. context×concurrency probing)

![Performance tests](docs/screenshots/perf-tab.png)

**Endpoint configuration**: pull the model list from `/models`, pick from the dropdown, and test the connection in one click

![Endpoint config & model list](docs/screenshots/config-models.png)

**Vendor acceptance**: the onboarding checklist is codified into executable suites; MANUAL items require human confirmation

![Vendor acceptance](docs/screenshots/acceptance-tab.png)

**Evaluation report**: composite grade + performance breakdown + conclusions, exportable to HTML/Markdown/JSON/PDF

![Evaluation report](docs/screenshots/report.png)

## Requirements

- Node.js ≥ 18 (20+ recommended)
- npm ≥ 9

## Quick Start

```bash
git clone https://github.com/zhuo-joel/LLM-Bench.git
cd LLM-Bench
npm install
npm run dev        # open http://127.0.0.1:5173
```

Fill in the URL and key on the left → click the refresh icon to pull the model list from `/models` (or type a model ID manually) → click "Test connection" to confirm it works → click "Run full evaluation" at the top right.

To try it out for free first, start the bundled mock service:

```bash
npm run mock       # http://127.0.0.1:8799/v1 , use model mock-model and any key
```

### CORS issues

Some providers do not allow direct browser access. When you see "network request failed":

```bash
npm run proxy      # listens on 127.0.0.1:8787
```

Then enable "Forward via local proxy" in "Advanced settings" on the left. The proxy is a zero-dependency Node script that only forwards; you can tighten the allowed hosts with `ALLOW_HOSTS=api.openai.com,api.deepseek.com`.

## Pages & Flow

```
Performance tests → Functional tests → KVV pre-check → Vendor acceptance → Evaluation report (export) → History
```

- Every module can run standalone, or click "Run full evaluation" to run them all in series;
- The KVV pre-check and vendor acceptance form the "admission layer": when they fail, performance and functional scores should not be compared against endpoints that passed admission;
- You can stop at any time; data already produced is kept and turned into a report.

## Unified Scoring Standard (score standard)

Scoring thresholds, weights, and grade lines are all centralized in [`src/lib/standard.ts`](src/lib/standard.ts), versioned (currently `2026-12-07.v1`):

- **Single source of truth**: any team using the same version of the standard gets comparable scores; every report records the standard version used.
- **Shareable**: the "Scoring standard" panel on the left supports exporting / importing the standard as JSON (invalid files are rejected and rolled back to default), and one-click restore to default.
- **Centralized metric definitions**: `METRIC_DEFINITIONS` centrally maintains the definitions of TTFT, decode throughput, QPS/RPM/TPM, prefill throughput, max usable concurrency, context length, and success rate — kept consistent with the "Metric definitions" section of this README.
- **Change rule**: any scoring-rule change may only touch `standard.ts` and must bump `STANDARD_VERSION`, so historical reports stay reproducible.

## Performance Tests (9 suites)

| Suite | Metrics |
| --- | --- |
| Single-concurrency baseline | TTFT (time to first token), end-to-end latency, decode throughput |
| Concurrency stress | P50/P95 per concurrency level, QPS, RPM, TPM, success rate, scalability |
| Ratio×concurrency capacity | Ramps 4 load profiles by "input:output" ratio, measuring the **max usable concurrency** and corresponding **RPM / TPM** per ratio |
| Long-text generation | sustained decode throughput, whether truncated by max_tokens |
| Long context | prefill latency at various lengths + whether the buried needle can be retrieved |
| Context-length probing | doubling probe + bisection to narrow down the **actual usable max context**, parsing the server-declared limit from error messages |
| Ultra-long task performance | **prefill throughput** for long inputs, **front/mid/back decode-throughput decay** for long outputs, and truncation |
| Stability & drift | error rate under fixed concurrency, latency drift between early and late phases |
| **Context×concurrency probing** | covers 128K/256K/512K/1M context steps with no fixed concurrency cap: ramps from a start concurrency, doubling each level, to find the **max concurrency** each length can sustain within the SLO, plus the corresponding RPM/TPM |
| **Fixed-QPS load test (dual scenario)** | open-loop QPS load: half-rate warmup & drain → cached (repeated prefix) and no-cache (unique prefix) scenarios shown independently; TPM includes the tail but excludes warmup; supports low-tier capacity acceptance floor checks |

### Load profiles (ratio×concurrency capacity)

| Profile | Target input:output | Typical scenario |
| --- | --- | --- |
| Short Q&A | 1:1 (~200 → 200 tokens) | customer-service Q&A, intent recognition |
| Balanced dialogue | 2:1 (~800 → 400) | context-aware chat, document Q&A |
| Long-doc understanding | 32:1 (~4000 → 128) | long-document summarization, RAG, codebase analysis |
| Long-doc generation | 1:8 (~200 → 1600) | report writing, code generation, long-form content |

"Max usable concurrency" = the highest concurrency level that stays within your SLO (default: success rate ≥ 95% and P95 ≤ 15 s).

### How the fixed-QPS load test works

An open-loop load modeled on Kimi's dedicated stress-test profile (64K input · 10 QPS · dual scenario):

1. **Warmup**: send at half the target QPS for 10 s (adjustable), and **wait for all warmup requests to finish before formal load begins**; warmup is excluded from all statistics;
2. **Cached scenario**: every request uses identical content (repeated prefix hits the cache), loaded at the target QPS for 60 s; you can mix in image requests via the "video percentage" parameter (forced to 0% for channels that do not support images);
3. **No-cache scenario**: each request carries a unique prefix to defeat cache hits, run serially for a short 30 s burst (no warmup, no video); the two scenarios are shown independently;
4. **Measurement**: TPM counts from the first formal request to the **last response finishing** (tail included, warmup excluded); an empty body only warns without failing, but HTTP status and response integrity are still checked; a 30-second no-cache result is not equivalent to a one-minute sustained-capacity verification, and the TPM standard is not halved by duration;
5. **Acceptance**: once you fill in "standard TPM", the low-tier capacity floor = 50% of the standard, judged separately for the two scenarios; passing this tier does not replace the formal 20 QPS admission.

### How context×concurrency probing works

1. For each target length (default 128K/256K/512K/1M), build filler material and bury an order ID for retrieval verification;
2. Concurrency doubles from a start value (default 1): 1→2→4→8…, running a fixed number of requests per level;
3. The first level that breaks the SLO (success rate below the set value or P95 over the line) stops the ramp; the previous level is recorded as that length's "max usable concurrency";
4. Probing has **no preset concurrency cap**, only a runaway-safety value (default 32) — if the cap is reached while still passing, the report notes that "actual capacity may be higher";
5. If the "context-length probing" suite ran first, steps beyond the measured limit are skipped automatically to save quota.

⚠️ Ultra-long context probing consumes a lot of tokens (1M input × requests-per-level × ramp levels; a single step can reach tens of millions of tokens). Try a trimmed ladder first to confirm behavior, and only go to 1M once you are sure you have enough quota.

### How context-length probing works

1. Start from a start length (default 8000 tokens), doubling each time until exceeding the probe ceiling (default 256000) or triggering an overflow error;
2. After hitting overflow, bisect several times (default 3) between the "last success" and "first failure" to narrow down the limit;
3. Only errors that are **genuinely overflow** count — rate limiting (429), auth failures, and timeouts are detected and marked "unreliable", avoiding misreading throttling as insufficient context;
4. If the error carries an official number (e.g. `maximum context length is 128000 tokens`), it is parsed out as the "server-declared limit".

### Two things ultra-long tasks look at

- Long-input steps (e.g. 16000 / 32000 / 64000) → TTFT and **prefill throughput** (tokens/s), which determine time-to-first-token for long documents and RAG; steps beyond the probed context limit are skipped automatically.
- Long-output targets (e.g. 4096 / 8192) → actual output tokens, average throughput, and **front/mid/back segmented throughput** to spot late-stage slowdown; plus whether truncated by max_tokens.

## Functional Tests (18 cases / 10 dimensions)

Dialogue basics, instruction following, reasoning (arithmetic/sequence/logic), knowledge, code (generated code is **actually executed and asserted in a browser sandbox**, plus bug-fixing), multi-turn context memory, long text (summarization, needle retrieval), tool calling (two-phase Function Calling), output format (JSON / Markdown tables / streaming integrity), and safety refusal.

Every case has a rule-based scorer; subjective cases like summarization, translation, code quality, and creative writing can additionally enable a "judge model" (rule score 60% + judge score 40%).

## Vendor Acceptance (Acceptance)

The "Vendor acceptance" page codifies a vendor-onboarding checklist into executable suites. Anything that can be auto-detected is run automatically; vendor-policy items are marked MANUAL for human confirmation.

**Dual-protocol support**: acceptance probing covers both OpenAI `/chat/completions` and Anthropic `/messages` — `rawChat` converts the request body and parses the response according to the endpoint format. Three protocol-specific suites (structured output `response_format`, mid-system, thinking toggle & EOS suppression) are marked SKIP under Anthropic; the other ten suites run for real under both protocols.

| Suite | Checklist item | What it probes |
| --- | --- | --- |
| Auth & security | invalid key 401 / revoked token rejected | invalid keys must return 401/403; revoked-token handling is manual |
| Error-info format | well-formed 4xx/5xx errors | trigger a 4xx and verify the error body is JSON with a message and no HTML leakage |
| Response correctness | no duplicate fields / key fields non-empty / no mojibake | id/object/choices/usage present, no duplicate fields, no U+FFFD or training-template leakage, valid finish_reason |
| Structured-output support | response_format text / json / json_schema | probes all three modes, validating parseability in json mode |
| Tool calling | protocol compliance / tool_choice four modes / hallucination defense / boundary exceptions | auto triggers correctly, none does not trigger, required forces a call, named function, no misfire in small talk, parallel calls, non-existent function name should 4xx, thinking does not pollute arguments |
| usage structure | usage structure & position | top-level usage, three numeric fields, total = prompt + completion, streaming usage |
| Multi-turn support | consecutive turns carrying history | three turns checked for no empty values / no invalid finish_reason, plus cross-turn memory |
| Thinking toggle & EOS suppression | model reasoning EOS suppression mechanism | when on, reasoning is returned and the body finishes normally (not cut off early by EOS); when off, there must be no reasoning output |
| Cache support | automatic/explicit caching, cached-token echo | repeated long prefixes probe for cached_tokens echo or speedup; TTL and configuration are manual |
| Multimodal support | image/audio/video, over-limit error hints | image understanding, audio input, over-limit images should return a controlled 4xx; video is manual |
| Web-search support | support & how to enable | probed via the configured enable-parameter JSON; manual if unconfigured |
| mid-system support | a system message mid-dialogue | a mid-dialogue system message is accepted and its instruction followed |
| Vendor-policy confirmation | rate limiting / bans / review-exemption allowlist / model-specific capabilities | all MANUAL items for human confirmation |

**Status semantics**: `PASS` assertion passed · `FAIL` reproducible failure · `SKIP` not applicable by rule · `MANUAL` requires human confirmation (neither a pass nor a blocker) · `INFRA` network or server error making it impossible to judge. Any `FAIL` or `INFRA` fails the acceptance.

**Capability acceptance (Accuracy Results)**: the acceptance page has a built-in comparison table (ArXiv-Math, HLE, MMLU Pro, SWE-Bench Verified, GPQA-Diamond, LongBench V2, simple_qa, LiveCodeBench). Fill in the official results and the vendor's measured results (percentages), and it auto-judges pass/fail by a tolerance (default ±4%, adjustable ±2%~±4%), exported with the report.

**Thinking toggle**: in Advanced settings you can pick the thinking-parameter style (standard `reasoning_effort` / kimi private `thinking` object / `chat_template_kwargs`); all requests send the on/off state through the unified protocol layer, and the acceptance suites probe both states to verify the toggle works.

## KVV Contract Pre-Check

A re-implementation of the pre-check layer from Moonshot's open-source [Kimi Vendor Verifier](https://github.com/MoonshotAI/Kimi-Vendor-Verifier), answering one question: **does this endpoint speak the same protocol**. When the pre-check fails, performance and functional scores should not be compared against endpoints that passed.

| Suite | KVV path | What it verifies |
| --- | --- | --- |
| Parameter constraints | `tests/params/` | whether immutable sampling parameters (temperature / top_p / penalty / n) are correctly constrained |
| Tool-call JSON Schema | `tests/tool_call_json_schema/` | walle / MFJS tool-schema accept & reject behavior, and whether generated arguments are valid |
| Tool-call reject cases | `tests/toolcall_reject_cases/` | whether malformed tool calls (missing `function.name`, etc.) are rejected |
| K3 feature contract | `tests/k3_features/` | dynamic tools, `response_format`, `tool_choice`, `stop`, thinking effort |
| prompt-token counting | `tests/prompt_tokens/` | `usage.prompt_tokens` accuracy (tolerance `expected ≤ actual ≤ expected + 3`) |

**Status semantics**: `PASS` assertion passed · `FAIL` reproducible contract-assertion failure · `SKIP` not applicable by rule · `BLOCKED` external dependency prevented the run · `INFRA` network or server error making it impossible to judge. **Neither SKIP nor BLOCKED counts as a pass**; any `FAIL` or `INFRA` fails the check.

**Key parameters**

- **THINK_MODE**: `kimi` uses the private `thinking` object (`{"type":"enabled"|"disabled","keep":"all","effort":"low"|"high"|"max"}`); `opensource` (vLLM / SGLang / KTransformers) uses standard `reasoning_effort` or `chat_template_kwargs`.
- **KVV_TOKEN_PARAM**: the output-limit parameter name, `max_tokens` or `max_completion_tokens` — the two never appear together.
- Platform-specific behaviors (role constraints for dynamic tools, tool-name/shape/duplicate validation, tokenism groundtruth constants) belong to the Kimi platform layer; `opensource` deployments intentionally do not implement them, and KVV officially skips them.

**Capability benchmarks are not run here**: OCRBench / MMMU Pro Vision / BEAM 1M / DeepSWE / ToolCall bench need datasets and hours of GPU — please run them with the official repository. The report lists the official per-vendor baselines for reference.

## Report

Composite score = performance 45% + functionality 55% (the blend weights are adjustable in the unified scoring standard), graded S/A/B/C/D, with auto-generated conclusions and suggestions (bottleneck localization: slow prefill / slow decode / rate-limit queuing / insufficient context window, etc.).

Export formats:

- **HTML**: single file, offline-viewable, with all charts and case details
- **Markdown**: easy to paste into docs or tickets
- **JSON**: raw data for further analysis
- **Print / save as PDF**: just use the browser's print

Every report records the scoring-standard version, KVV pre-check result, and acceptance result; history is kept in the local browser (up to 12 reports).

## Metric Definitions

| Metric | Definition |
| --- | --- |
| TTFT | Time from sending the request to receiving the first content chunk (any of content / reasoning / tool_calls); requires streaming; not available for non-streaming |
| ITL (inter-token latency) | decode-phase duration ÷ (output tokens − 1), genai-perf convention, reflecting the streaming "typing speed"; the chunk-arrival-interval P95 is also reported to spot streaming stutter. Requires streaming |
| SLO goodput | share of successful requests that satisfy both TTFT ≤ threshold and ITL ≤ threshold (default TTFT ≤ 2 s, ITL ≤ 100 ms, adjustable in "Test parameters"); non-streaming requests are judged by end-to-end latency ≤ the TTFT threshold |
| Decode throughput | output tokens ÷ (total time − TTFT). Uses real token counts when the endpoint returns `usage`, otherwise a local estimate marked `*` in the report |
| QPS / RPM | successful requests ÷ wall-clock time of that concurrency level (seconds / minutes); failed requests are not counted in the numerator |
| TPM | (input + output tokens) ÷ wall-clock time (minutes), splittable into input TPM / output TPM |
| Arrival mode | closed-loop concurrency = a fixed worker pool (measures server capacity ceiling); open-loop QPS = scheduled fixed-rate dispatch (measures latency under realistic traffic). Open-loop supports **uniform** (fixed interval) or **Poisson** (exponential intervals, simulating bursty jitter) |
| Prefill throughput | input tokens ÷ TTFT, reflecting processing speed for long inputs |
| Max usable concurrency | highest concurrency level that stays within the SLO (default success rate ≥ 95% and P95 ≤ 15 s); 0 means even the lowest concurrency fails |
| Context length | based on the endpoint's `usage.prompt_tokens`; probed-failure lengths use a local estimate. The actually usable value is usually slightly below the official nominal value |
| Success rate | successful requests ÷ total requests × 100%; HTTP 2xx with a fully-read stream counts as success; 429/5xx/timeout/network errors all count as failures |

Notes:

- Browser-side measurement includes network and TLS overhead; keep the same network environment when comparing across machines.
- The measured RPM / TPM is the **actual throughput squeezed out by this client**, not the provider's quota ceiling; for quotas, refer to the provider's published limits.
- Every performance report carries a "shape locking" note (concurrency levels, QPS target and arrival mode, input/output budgets, SLO thresholds, context steps) — only results under the same shape are comparable.

## Self-Test

```bash
npm run mock                                   # terminal 1
SMOKE_PROXY=http://127.0.0.1:8787/ npm run smoke   # terminal 2 (optional, also exercises the proxy)
```

The smoke test drives the evaluation engine in Node to run all suites, cases, and report export with per-item assertions; section 6 specifically verifies the Anthropic `/v1/messages` pipeline (model list / non-streaming / streaming / performance suite / functional cases / report export). The mock service implements both `/v1/chat/completions` and `/v1/messages`.

The acceptance suites' dual-protocol smoke runs separately:

```bash
npm run smoke:acc        # runs the acceptance suites under both OpenAI and Anthropic formats with assertions
```

The KVV pre-check requires the mock to validate requests against the Kimi contract, so it needs strict mode:

```bash
KVV_STRICT=1 npm run mock      # terminal 1: invalid params / malformed tool declarations return 400
npm run smoke:kvv              # terminal 2: run the 5 pre-check suites with assertions
npm run verify:report          # terminal 2: generate a report with the KVV section and verify rendering
```

The English UI and English cases are verified separately (no server needed):

```bash
npm run verify:i18n            # checks English copy completeness and that all 18 functional cases have an English version with no Chinese leakage
```

> Strict mode rejects values like `temperature: 0.2` per the immutable-parameter table, so **the performance/functional smoke must use a non-strict mock** (`npm run mock`).

## Tech Stack

React 19 · TypeScript 7 · Vite 8 · Tailwind CSS 4 · zero backend dependencies (all evaluation logic runs in the browser)

## Directory Structure

```
src/
  lib/        API client, statistics, scoring & findings (standard.ts unified scoring), export, storage, report styles
  engine/     performance suites, functional cases, executor
  kvv/        KVV contract pre-check: suite implementations, walle/MFJS validation, built-in cases & official baselines
  acceptance/ vendor acceptance: auth/error-format/structured-output/tool-calling/usage/multi-turn/thinking-toggle/Cache/multimodal/web-search/mid-system/policy checklist
  components/ config panel, performance/functional/KVV/acceptance/report/history pages, SVG charts
server/       proxy.mjs (CORS proxy), mock-llm.mjs (mock service, supports KVV_STRICT / CONTEXT_LIMIT)
scripts/      smoke.ts (performance/functional smoke), smoke-kvv.ts (KVV smoke), verify-report.ts (report-render check), push-github.mjs (REST API push)
```

## FAQ

- **Reasoning models (o1 / gpt-5, etc.) report parameter errors**: enable "Advanced settings → Reasoning-model mode", which switches to `max_completion_tokens` and omits temperature.
- **Models with reasoning chains need toggle testing**: pick `standard` / `kimi` / `template_kwargs` under "Advanced settings → Thinking-parameter style"; the acceptance page probes both on and off states automatically.
- **The endpoint does not support `stream_options`**: the client automatically drops that field and retries once.
- **HTTP 401 invalid token**: the key is invalid or not registered on that platform; a relay requires its own issued key, not the upstream official key.
- **HTTP 500 upstream error**: the relay failed to reach the upstream — a server-side issue; switch models or contact the relay's support (attach the request id from the error).
- **Token counts with `*`**: the endpoint did not return usage; a local estimate is shown for reference only.
- **Concurrency stress crashed the server**: lower the concurrency levels or reduce requests per level.

## Contributing

Issues and Pull Requests are welcome. Before submitting a PR, please make sure:

```bash
npx tsc --noEmit          # zero type errors
npm run build             # build passes
npm run mock & npm run smoke    # smoke passes (start the mock first)
```

Conventions:

- Any scoring-rule change may only touch `src/lib/standard.ts` and must bump `STANDARD_VERSION`;
- Register new performance suites in `PERF_SUITES` in `src/engine/perfSuites.ts`, and add a small-parameter self-test in `scripts/smoke.ts`;
- Register new acceptance suites in `ACC_SUITES` in `src/acceptance/suites.ts`, following the PASS/FAIL/SKIP/MANUAL/INFRA status semantics;
- Commit messages use a one-line Chinese description of intent.

## License

This project is open-sourced under the [MIT License](LICENSE).

---

If this project helps you, a Star ⭐ is appreciated.
