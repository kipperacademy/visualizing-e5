# E5 Lab · local implementation record, 17 December 2026

**Not release approval.** The implementation swarm worked from an isolated copy of the working source (HEAD `6f99b82f2f88d002b99f538ef2de3f311eae1600` plus existing uncommitted changes, including hosted mode). This is not a deployment ref. No remote publication, webmaster submission, account change, production experiment or live re-score. Use the [verification runbook](../README.md) and [plan](../../GEO-FIX-PLAN.md) for release gates. Keep the [production baseline](../../production-baseline.json) separate.

## Local evidence

The static inventory is `/`, `/training/`, `/inference/`, `/full-training/` and `/methodology/`. Four addressable guides replace click-only explanations; the React app remains on the home page. One canonical, H1, primary landmark and four linked graph nodes per raw document. Query launches canonicalize to `/`. No Portuguese page, alternate or draft links. No `llms.txt` or sitemap index: neither is required for this inventory.

**Editorial review, not citation measurements.** Applied the original 30/25/20/15/10% weighting to the contributor’s ratings of each page’s explanatory material. The old 50.75 average came from two rendered blocks, not five comparable pages. Do not treat the new 88.2 mean as an updated site GEO score.

| Page | Directness | Self-contained | Structure | Specificity | Originality | Weighted |
|---|---:|---:|---:|---:|---:|---:|
| Home | 90 | 85 | 85 | 90 | 80 | 86.75 |
| Training | 85 | 85 | 90 | 95 | 90 | 88 |
| Inference | 90 | 90 | 95 | 90 | 80 | 90 |
| Full training | 90 | 85 | 85 | 95 | 85 | 88 |
| Methodology | 90 | 85 | 95 | 90 | 75 | 88.25 |

Checked [the paper](https://arxiv.org/html/2402.05672v1) §2, Table 2 and Appendix A: ~1B pairs, 32K × 30K steps, ~1.6M supervised samples, multilingual MiniLM initialization. [Model card](https://huggingface.co/intfloat/multilingual-e5-small) and its raw README confirm prefixes, 12 layers, 384 dimensions, 100 languages with caveats, 512-token truncation vs the lab’s rejection above 64. The [teacher](https://huggingface.co/cross-encoder/mmarco-mMiniLMv2-L12-H384-v1), [checkpoint](https://huggingface.co/intfloat/multilingual-e5-small/tree/614241f622f53c4eeff9890bdc4f31cfecc418b3), [publisher](https://www.kipperacademy.com.br/) and [repository](https://github.com/kipperacademy/visualizing-e5) resolved. This does not verify inbound links to the new guides.

**Model and payload.** [Offline replay](../../../../geo/example/README.md): matched all four cosine values within absolute 1e-5 and exact order. The intended Spanish passage rose from 0.820616 to 0.827195 but remained third of four. No general-quality claim. Hosted training GETs negotiate float32 for hidden states and attention only. These traces are needed later in the walkthrough; keeping all pairs in one response avoids a second fetch on pair switch. Local traffic and default JSON still use the original format. No model math changes for this optimization.

| Controlled G comparison | Plain | Compact |
|---|---:|---:|
| Gzip bytes, pre-training update 0 | 843,552 | 402,194 (−52.3%) |
| Decoded JSON bytes | 1,769,304 | 559,920 |
| Cold usable example | 2,401 ms | 1,522 ms |
| Warm usable example, zero API transfer | 125 ms | 120 ms |
| Pair switch | 2.6 ms | 2.5 ms |

G reported three-run medians with cached public fixtures, Chrome 159, 1440×900, 4 Mbps / 80 ms; no CDN or model startup. These are not H's synthetic browser timings or a comparison with the baseline production transfer. Exact matrix parity checked for both stages at updates 0, 1 and 12. Verify field performance after release.

## Verification results

Coordinator integration, completed ~12:04 UTC. Node 26.8.1, npm 11.19.0, Vite 7.3.8, Python 3.12.13, pytest 9.2.0, Chrome 159.0.8154.59. Nine isolated contributors (B–J); coordinator ran the integrated checks, not an independent release reviewer. Build fingerprints: [local](local.sha256), [hosted](hosted.sha256), [preview simulation](preview.sha256). Local build restored.

| Checks (see runbook for environment variables) | Final result, exit 0 |
|---|---|
| `npm run build`, `npm run build -- --mode hosted`, hosted with `VERCEL_ENV=preview` | 19 files each. Only hosted production HTML eligible for indexing. |
| `GEO_EXPECT_BUILD=<variant> npm run test:geo` | 32/32 per build, including raw HTML, links/fragments, sitemap, graph, social image, Vite dev, negative and transport tests. |
| `GEO_EXPECT_BUILD=<variant> GEO_PERF=1 npm run test:geo:browser` | Passed local and hosted. Loopback synthetic API only. Desktop, 390 and 320 px, JS disabled, bundle failure, guides, mode links, API failure/retry, navigation, keyboard, dialogs and themes. |
| `node tests/geo/ui/lab.mjs` and same with `hosted` | Both passed with separate Playwright 1.66.0 install and system Chrome. Includes edited-input discard, checkpoint selection, no unsolicited POST, failed update retry and reduced motion. |
| `HF_HUB_OFFLINE=1 OMP_NUM_THREADS=2 TOKENIZERS_PARALLELISM=false .venv/bin/python -m pytest -v -o faulthandler_timeout=45` | 10/10 in 38 s including cached model, example, API workflows, FastAPI static paths, redirects and 404s. An earlier unconstrained run timed out after 90 s. |
| `git diff --check` | Passed for tracked edits. |

[Browser samples](browser.json) · three cold, cache-disabled runs per profile. Median milliseconds from navigation. “Ready” means an enabled next-pair button; a click must change the example. All median CLS values were 0. Requests and bytes are snapshots, not complete loads. No field INP data.

| Profile | Local LCP / ready | Hosted LCP / ready |
|---|---:|---:|
| 1440×900 | 32 / 45 | 36 / 48 |
| 390×844 | 40 / 46 | 32 / 52 |
| 390×844, 4× CPU slowdown, 200 kB/s down, 93.75 kB/s up, 150 ms latency | 1,100 / 2,891 | 1,080 / 2,715 |

Chrome did not support `Audits.checkContrast`. Replaced it with axe-core 4.14.1. Initial checks caught low contrast during the scene fade; removed the opacity change and checked settled states. No final contrast flags in the sampled profiles. An additional local axe scan reported no automated WCAG A/AA violations across the five initial pages in light and dark themes with reduced motion. This does not cover every interaction, screen readers, zoom or real devices. Throttled readiness exceeds 2.5 s even with a synthetic API; measure real cold starts before considering more optimization. Readiness is not LCP.

## Task register

Verified = scoped **local** evidence only. Blocked = a decision or check is outstanding, even if code is present. Deferred = scheduled later, not an approved exception. The plan remains unchanged.

| ID | Status | Owner and evidence / next action |
|---|---|---|
| A0 | Verified | A isolated the working source including hosted changes, froze contracts and ran a baseline hosted build. K owns the release ref. |
| A1 | Verified | A: manifest, Vite output, dev routes, redirects and 404 checks. |
| A2 | Verified | A: responsive shell, one H1/main, skip target and JS-free fallback. |
| A3 | Verified | A: identity, example, metadata and discovery integrated; both modes and FastAPI mount tested. |
| A4 | Verified | A: package commands, artifact inventory and build hashes checked. |
| B1 | Verified | B: bilingual answer and scope in initial home HTML. |
| B2 | Verified | B: both eight-step sequences checked against lessons. |
| B3 | Verified | B: six steps, limits, practical failure and processing location. |
| B4 | Verified | B: hosted replay vs local training and persistence. |
| B5 | Verified | B/J: comparison table, primary sources and measured result. |
| B6 | Verified | B: distinct intents and weighted editorial ratings above. |
| C1 | Blocked | C/K: publisher verified; supply reviewer, credentials, dates and contact. |
| C2 | Blocked | C/K: hosted warning present; confirm processors, policy, terms, logging and retention. |
| C3 | Blocked | C/K: reconcile PT-BR draft with English and approve before enabling route and alternates. |
| C4 | Blocked | C/I: app, publisher and graph aligned; recheck profiles and policy URLs after owner input. |
| D1 | Verified | D: landmarks, heading order, jump, reset and dialog focus tested. |
| D2 | Verified | D: mode links, reload, history, discard, saved selection and invalid mode tested. |
| D3 | Verified | D: brand, language caveats, prefixes, limits and shared warning tested. Policy link depends on C2. |
| D4 | Blocked | D/H: language, keyboard, diagrams, themes, contrast and responsive checks pass; finish manual review. |
| D5 | Verified | D/G: explanation before delayed response, single request, retry and stale response checks. |
| E1 | Verified | E: per-page head, canonical and locale; no unpublished alternates. |
| E2 | Verified | E: local image delivery, crop and tags checked; H4 covers real previews. |
| E3 | Verified | E: graph IDs, relationships and visible-source parity tested. |
| E4 | Verified | E: serialization, injection tests and validator instructions ready; H4 covers external validation. |
| F1 | Verified | F: published-only sitemap, robots and local MIME tests. |
| F2 | Blocked | K/F: allow-all preserves access; confirm crawler policies. Optional llms.txt omitted. |
| F3 | Blocked | F/H: config and noindex simulation passed; verify protection, redirects and API headers on host. |
| F4 | Blocked | F/K: confirm iframe origins and review report-only CSP before enforcement. |
| G1 | Verified | G: controlled cold/warm timings and bytes above. |
| G2 | Verified | G: lossless opt-in avoids extra round trips; default API unchanged. |
| G3 | Verified | G: matrix parity, retry, ordering and Python behavior tested; field effect under K4. |
| H1 | Verified | H/A: static gates passed; builds fingerprinted separately. |
| H2 | Verified | H/A: integrated browser matrix on fixtures; real deployment workflows remain H4. |
| H3 | Blocked | H: finish manual zoom, assistive technology, focus order and touch review. |
| H4 | Blocked | H/K: need authorized protected preview, then separately authorized production checks. |
| H5 | Blocked | H/K: independent final sign-off and deployed re-audits outstanding. |
| I1 | Blocked | I/K: README prepared; publish after guide URLs resolve and verify default branch and website field. |
| I2 | Blocked | I/K: [Academy copy](../../outreach/README.md) awaits approval, placement and link verification. |
| I3 | Deferred | I/K: script, chapters, captions and exercise drafted; record and distribute after review and launch. |
| J1 | Verified | J: public example, checkpoint, settings and code fingerprint recorded. |
| J2 | Verified | J/A: offline regeneration and tolerance/order assertions passed. |
| K0 | Blocked | K: supply approvals and environment details below. |
| K1 | Blocked | K: need approved access, metrics, prompt panel, preview acceptance and rollback operator. |
| K2 | Blocked | K: deployment not authorized; require release review first. |
| K3 | Deferred | K: submit and inspect only after production verification. |
| K4 | Deferred | K/H: schedule follow-up relative to actual deployment. |

## Owner decisions and rollback

1. **K / site owner:** confirm a release ref, authority, reviewer/profile/credentials and actual dates, corrections contact, privacy and terms URLs, processors, logging, retention and deletion, analytics, embedding origins, search/user-fetch/training rules and a PT-BR reviewer. The code describes what it sends, not how long an operator retains it. Supply no secrets in the repository.
2. **H + K:** review a protected preview after authorization. Verify trailing slash handling, missing pages, response headers, API cache isolation, social crop, schema validators, mobile usability and full model workflows per runbook. CSP is report-only; expect inline theme and style findings. Do not enforce or restrict framing until owners review. Keep a known-good deployment and name a rollback operator before launch.
3. **K:** capture webmaster/referral baseline, then authorize or reject production separately. Restore the prior deployment on missing HTML, broken workflows, privacy regression or widespread failures. Header-only issues can be reverted separately. Remove `encoding=f32le` negotiation in `src/api.ts` for a compact-data regression; the default API remains compatible. Never deploy a local or preview build to production.
4. **K + I:** only after URLs work, publish and verify the README and Academy references. Submit the sitemap in Google and Bing. Record coverage, field CWV, mentions and prompt-panel citations at 24–48 h, day 7 and day 30. Repeat the same six-category audit after deployment and day 30. Unavailable observations are not zeros.
