# Compresix implementation plan

Preserve the existing Python environment and Promptix history. Expand the placeholder README. No repository agent instructions found.

1. Install local toolchains, pin dependencies, typecheck and test a shared tokenizer contract.
2. Segment by line and block, protect uncertain scopes, compare verified rewrite candidates and round-trip structured data. Test adversarial literals and budgets.
3. Bundle Chromium MV3 entry points with esbuild for explicit local assets. Test adapters, cancellation, replay, preview and local reports with isolated browser fixtures.
4. Build authenticated FastAPI endpoints and optional local inference. Test denial, offline behavior and limits.
5. Extract scoped source clauses, detect mutations, repair by source alignment and retest. Keep uncertain language verbatim.
6. Add desktop controls and opt-in startup, document installation and validate on available OS.
7. Generate grouped synthetic cases, run paired baselines, record observed metrics, missing evidence and release blockers.

## Implementation record • 2026-12-26

The initial repository contained README.md with a Promptix heading and a local virtual environment. The README now documents the build, pairing, settings, dependencies, trust assumptions and testing. No tracked source files were deleted.

| Area | Files and delivered behavior | Verification |
|---|---|---|
| Foundation | package.json and lock, tsconfig.json, build.mjs, pyproject.toml, requirements.txt, .gitignore, AGENTS.md, MIT LICENSE | Node 24.19.0, Python 3.14.10 on Linux. Strict build, pip check and Ruff passed. |
| Basic | extensions/browser/src/{segments,basic,tokens,config}.ts and extensions/browser/tests | Six Vitest tests passed. Scope protection, token thresholds, number spellings, fences, log counts and TOON round trips covered. |
| Extension | extensions/browser/src/{content,adapters,worker,ui}.ts and public/index.html | tests/browser.mjs passed on four routed Chromium fixtures. Includes plain Enter or click, Shift+Enter, IME, edit cancellation, repeated clicks, preview cancellation and failed-send restoration across the suite. |
| Engine | engine/{constraints,pipeline,runtime,structured}.py, server/app.py | Ten pytest tests across tests/test_engine.py and tests/test_dataset.py passed with the model installed. tests/integration.mjs passed through a loaded MV3 extension and loopback FastAPI with CPU NLI. |
| Research | datasets/generate.py, benchmarks/basic.mjs and benchmarks/run.py | 110 controlled examples across 10 topic groups. The test split contained 22 examples, 22 correct verifier decisions and 20 exact repairs of 20 mutations. Shared templates make these regression checks only. |
| Distribution | launcher/{control,model,package}.py | Linux pair, start, status, restart and stop exercised. Optional weights installed locally and checksums verified. No startup entries enabled. |

## Observations

The first observed cold neural compression of two repeated requests took about 606 ms, exceeding the default 500 ms budget. Warm runs exclude browser startup, IPC, server transport and host submission. The Basic benchmark enables optional compact representations and the Python benchmark operates independently of the browser's candidate selection. Their input formats and available transformations differ. The unchanged baseline has zero compression work by definition. CPU and RSS fields sample the Python process only. No measured peak memory or GPU utilization is available.

# Synthetic local smoke test

10 cases × 5 warm runs. Basic enables compact representations. CI resamples paired token differences versus unchanged input. No downstream accuracy or billing measurements.

Model installed True. Session initialization 166.3 ms. Held-out mutation counts {'cases': 22, 'correct': 22, 'negative': 20, 'gold_repairs': 20}.

| Method | Input reduction % | Mean tokens saved 95% CI | p50 ms | p95 ms | Unchanged / 50 |
|---|---:|---:|---:|---:|---:|
| original | 0.0 | [0, 0] | 0.0 | 0 | 50 |
| Basic | 39.61 | [2.8, 55.6] | 0.02 | 0.323 | 20 |
| rules | 31.71 | [0, 48.7] | 0.06 | 2.701 | 35 |
| no_verification | 32.17 | [0.5, 49.2] | 0.08 | 7.717 | 30 |
| no_repair | 13.2 | [0, 24.8] | 0.154 | 17.351 | 35 |
| no_selection | 13.2 | [0, 24.8] | 0.151 | 17.706 | 35 |
| full | 13.2 | [0, 24.8] | 0.197 | 19.623 | 35 |

## Known limitations and release blockers

- Browser compatibility is fixture-only. Real ChatGPT, Gemini, Claude, DeepSeek, Chrome, Edge, Brave and Firefox sessions remain unverified. Only a Chromium MV3 build is included. Site selectors may change. Rich multiline contenteditable, ambiguous buttons, modifiers and complex markup use native behavior. Site-specific keyboard preferences, attachments, generation indicators, SPA transitions and atypical host state managers need more coverage. A composer clear is only a success proxy. Host delivery and exactly-once behavior cannot be guaranteed. Replaced or detached editors can prevent restoration and accounting.
- Inline placement uses periodic detection. Savings appear in preview. Aggregate reports do not observe every timeout, cancellation or failed host send. Processing time measures optimization. There is no browser management panel for CPU or GPU limits. Launcher environment variables control resources.
- English rules and constraint tags are heuristic. Graph subject, action, modality, polarity and previous-clause dependencies are coarse. Unrecognized language and code generally pass through. There is no learned graph parser, syntax-tree optimizer, Bengali rewriting or translation. Repeated lines may be intentional. TOON is restricted to round-trippable record arrays containing strings, booleans, nulls and safe integers and compact mode. Proxy token counts may disagree with a provider. API verification checks source alignment, with bidirectional neural inference applied in compression. Semantic equivalence and downstream performance remain unproven.
- Neural extraction is limited to adjacent similar prose lines, followed by conservative verification. Repaired candidates compete with simpler rewrites. The present ablations did not show an advantage from repair or selection. Thresholds and Automatic mode are heuristics. NLI can reject harmless paraphrases. Wall-clock checks cannot interrupt a running ONNX operation. The HTTP client can abandon it.
- The launcher is a Python source distribution. Windows, login persistence, crash recovery and NVIDIA dispatch need platform tests. No signed native installers, native messaging, TLS, independent security audit or 8 GB hardware validation. Keep pairing credentials private.
- No LLMLingua-2 baseline, human-labeled constraint precision/recall, independent test templates, real-provider benchmark, billing integration, executable downstream task runner, peak VRAM, or validated cost/quality predictor. Provider calls are disabled by omission. No claims about credit savings, novelty, publishability or performance targets.

## Next development step

Exercise each adapter in an authorized live session with disposable drafts and preview enabled. Prioritize original restoration, attachments and delayed host acknowledgments before broader deployment. Expand independently labeled test families and measure downstream task compliance before tuning extraction thresholds.

## Basic follow-up • 2026-12-26

Updated basic.ts, segments.ts and basic.test.ts. Added English courtesy frames, explicit list and summary requests, and optional round-tripped TOON tables with nulls and safe integers. A first test exposed the courtesy “if” being classified as a technical condition. The classifier now strips that specific prefix for classification only and still recognizes a second conditional in the body. No threshold was lowered.

The same ten synthetic prompts improved from 261 to 268 tokens saved out of 659 (39.61% to 40.67%). Only the extended courtesy frame improved. A separate 50-row integer table went from 852 to 461 tokens in compact mode. This illustration was excluded from the original benchmark.

On Databricks Dolly 15k, aggregate instruction-only savings went from 12 to 959 tokens out of 225,959 (0.0053% to 0.4244%). 244 instructions improved and none increased in token count versus the old build. Both compact settings yielded the same result. The first 1,000 rows were for exploration. The remaining 14,011 were reserved for comparison. No context or responses were included. This is a token measurement, with no evaluation of semantic accuracy or answer quality.

Nine Vitest tests, ten pytest tests, the strict build, four Chromium fixtures and the local extension integration passed. Refreshed results and packages. Next evaluate instruction compliance on independently labeled examples and longer documents before broadening the rules.

## Extension icons • 2026-12-26

Added original mint and white inward chevron artwork under extensions/browser/artwork and eight PNG sizes in public/icons. Updated the popup header, manifest generation in build.mjs and ZIP packaging in launcher/package.py. Strict build and four Chromium fixtures passed. Checked the 16 px and 128 px renderings and verified packaged icon dimensions.

## Promotional assets

Added a self-contained assets/ kit with original logo, extension icons, transparent wordmarks, motion SVGs, generated backdrop, browser fixture captures and a 30-second Hyperframes brief, narration and draft captions. Rebuilt the extension and measured the meal-plan example at 13 to 8 visible o200k_base tokens. UI screenshots are local fixture captures. No live submission or billed usage was measured.

## Repository documentation and manual installation

Reworked README.md around store-free installation, per-site opt-in, screenshots, settings, updates, removal, troubleshooting and optional engine setup. Used the original light and dark brand artwork and local fixture captures. A clean Linux build using the source files, Node 24 and the locked dependencies produced dist/manifest.json and passed nine Vitest tests. No live chat site or Windows browser testing was performed in this documentation pass.

## Native and userscript distribution

Extracted the browser compression algorithms into the framework-independent TypeScript workspace at packages/core. Chromium, Firefox and the standalone userscript share the site adapters, submission controller and optimization service. Added userscript metadata, manager storage, inline controls and authenticated loopback pairing. Added the tag-driven build, release and Pages workflow and the installation site in docs/index.html. Engine packaging currently produces a source ZIP.

Verified nine extension unit tests, eleven Python tests, four native Chromium chat fixtures and the standalone Basic workflow with a simulated GM API. Checked both packaged manifests and the userscript match list. Real Chrome, Brave, Firefox and manager compatibility remain unverified. Firefox distribution requires signing for persistent installation. GitHub Pages deployment and release publishing require repository configuration and a release tag.

## Store submission preparation

Built and checked native ZIPs for Firefox Add-ons and Microsoft Edge Add-ons, a Firefox reviewer source archive, and draft listing text in results/store. Local test coverage remains Chromium fixtures. Submission requires publisher access to the respective store accounts.

Updated Distribution workflow dependencies to releases using Node 24, including the upload action nested inside the Pages composite action. Tag-based publishing remains in place.
