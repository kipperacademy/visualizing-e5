# GEO release verification (H1–H5)

This is a runbook, not sign-off. Keep [the measured baseline](../production-baseline.json) unchanged. Record each run under `docs/geo/verification/<YYYY-MM-DD>-<environment>/`: UTC timestamp, source and deployment refs, operator, tool versions, commands/exit codes, concise observations, evidence paths, exceptions, owners and rollback target. Redact credentials, cookies, private hosts, text inputs and identifiers. Don't commit raw HARs, traces, profiles or model artifacts.

## H1–H2 · Offline release gate

Use a clean integration checkout, supported Node/npm, `python3` (stdlib only), and system Chrome. Set `CHROME_PATH` to its executable if not autodetected. After the authorized dependency install (`npm ci`), run from the repo root, **stopping at each failure**. Save each build's test output and hashes before replacing `dist/`. The QA commands themselves need neither internet nor model files.

```sh
git rev-parse HEAD
node -v; npm -v; python3 --version
npm run build
GEO_EXPECT_BUILD=local npm run test:geo
GEO_EXPECT_BUILD=local GEO_PERF=1 npm run test:geo:browser
find dist -type f -exec shasum -a 256 {} + | sort
# Retain the above results separately before continuing.
npm run build -- --mode hosted
GEO_EXPECT_BUILD=hosted npm run test:geo
GEO_EXPECT_BUILD=hosted GEO_PERF=1 npm run test:geo:browser
find dist -type f -exec shasum -a 256 {} + | sort
```

For a separate preview simulation run `VERCEL_ENV=preview npm run build -- --mode hosted` and `GEO_EXPECT_BUILD=preview npm run test:geo`. This checks noindex in the built HTML, not access protection or the provider's headers. Restore the local build before starting the local server.

Direct runners: `node --test tests/geo/*/*.test.mjs` and `node tests/geo/e2e/browser.mjs`. The audit compares the actual static tree with the five published English pages, content, identity, links, assets and discovery. No Portuguese route, links or alternates until review and an explicit change to the expected inventory. The browser runs against a temporary loopback server, blocks off-server requests, tries 503/retry and uses synthetic responses based on public examples. One explicit local mock inference is permitted; unsolicited mutations fail. No production URLs as test targets. Check that the printed build variant matches the build command.

Optional additional UI coverage: with Playwright 1.66.0 available via Node's module lookup (e.g. set `NODE_PATH` to an isolated install's `node_modules`) and `CHROMIUM_PATH` pointing to Chrome, run `node tests/geo/ui/lab.mjs` for local or `node tests/geo/ui/lab.mjs hosted` for hosted before overwriting that build. This covers saved-model selection, history cancellation, request bodies, keyboard chart values and retry after a failed update. The default suites do not require Playwright.

These checks do **not** validate the model, real API parity, compression, persistence or hosting. Separately check direct URLs and nested assets via Vite dev, `./start` and the hosted preview. With authorized cached assets in an isolated local environment, run `uv run --offline pytest -q`, reproduce J per its README, and compare G's cold/warm bytes, first usable example, scores, tokens, ranks and out-of-order/error cases. Use disposable local storage and public test examples only. Check edited-input discard/cancel, saved checkpoint selection, training, pause/replay/save/resume, and local vs hosted warnings there or on approved staging. Record missing prerequisites as blocked, not passed.

## H3 · Rendering and accessibility

`GEO_PERF=1` adds three cache-disabled runs per profile (1440×900 and touch 390×844 unthrottled; 390×844 with 4× CPU slowdown, 200,000/93,750 bytes/s down/up, 150 ms latency). Save the JSON lines including browser, samples and medians. LCP and session-window CLS are pre-interaction snapshots. The interaction proxy is time from navigation to visible enabled next-pair control; the test then clicks it and checks for a change. Transfer and decoded bytes include HTML. Review `contrastFlags` from axe-core (affected selectors on the first run per profile, after switching pair); an empty array does not mean all states pass. Compare the same machine, Chrome, build mode, settings and fixtures across revisions; document deltas and investigate regressions. Synthetic timings are **not** real model or field results. The production baseline (LCP 184–536 ms, observed CLS 0, field INP unknown) is context only.

On desktop, 320 and 390 px, check every page with JS off/on, slow or failing API, reduced motion, light/dark/system, and 200% zoom (also reflow at 320 CSS px). Record screenshots and findings. Manually verify:

- The answer, bilingual example, references and guide links survive startup and errors; only one main/H1, logical headings, correct language changes, no clipped text or page-level scroll. Tables/diagrams can scroll internally.
- Tab order and focus indicators, jump destination, reachable mode and step controls, arrow keys, modal trapping/Escape/return, reset and history. Verify labels, alt text and diagram values with a screen reader. Check mobile targets (24 CSS px minimum or documented spacing exception), color-independent cues and contrast (4.5:1 text, 3:1 large text/UI) with DevTools. Automated overflow, label, target and keyboard checks are not an accessibility certification.

## H4 · Authorized preview and production only

K must approve the exact environment and read-only checks first. No production training, inference, user-data replay, automatic external validators or model submissions. Check robots **first**; honor applicable rules, restrict to the approved host, deduplicate canonicals, cap at 50 pages, 30 s per fetch and at least 1 s between document requests. No recursive crawl. Use individual anonymous GETs with redirects disabled; inspect each `Location` before following it. Example for a single approved URL:

```sh
curl --proto '=https' --max-time 30 --max-redirs 0 -sS -D - "$APPROVED_URL"
```

- Compare robots groups and precedence against K's search/user-fetch/training approvals. Check sitemap URL, XML and optional llms listing; verify status, MIME, canonical set and no query/API/preview entries. Absence of an optional listing is not a failure.
- Check slash normalization (≤1 hop), HTTPS, 200 raw lesson HTML and JS-off links, mode canonical to `/`, unknown page 404, no asset/API catch-all. Verify CSS/fonts/scripts/images including social preview by status, MIME and content; inspect crop, alt and file size. Verify preview protection, no production `noindex`, cache policy, HSTS, nosniff, referrer/permissions policy and approved framing/CSP behavior. Use owner-provided sanitized API evidence for privacy/cache checks.
- With permission validate **public** pages via [Schema.org](https://validator.schema.org/) and [Rich Results](https://search.google.com/test/rich-results), inspect social previews and primary source destinations. Separate syntax, visible factual parity and eligibility. Do not disclose restricted preview URLs to third parties.

## H5 · Decision record

For **each** plan ID (A0–A4, B1–B6, C1–C4, D1–D5, E1–E4, F1–F4, G1–G3, H1–H5, I1–I3, J1–J2, K0–K4) record `ID | verified / failed / blocked / explicitly deferred | evidence | owner | next action/date | exception approver and rationale`. Unknown translation, credentials, privacy/policy, crawler access, deployment or citations stay open. Require independent review and K approval; no launch with unaddressed core failures. Name the last good release and rollback owner; revert on missing initial HTML, API/model, navigation or privacy regressions.

Repeat [the audit](../GEO-AUDIT-REPORT.md) after deployment and at day 30: citability 25%, exact-lab brand 20%, E-E-A-T 20%, technical 15%, schema 10%, platform 10%. Separate rubric judgments from measurements (baseline: 1 discoverable URL, 0 raw lesson passages, 0 addressable guides, 0 structured entities). At 24–48 h, day 7 and day 30 check canonical selection, indexing, crawler logs, referrals, exact-lab mentions and field p75 CWV where available. Repeat the [plan's exact queries and prompt panel](../GEO-FIX-PLAN.md#measurement-protocol-for-hk) manually under comparable settings, logging date, region, surface, availability, repetitions, accuracy and linked URLs. Report exact lab citations/eligible answers per platform, distinguishing Academy-only mentions, independent sources and unavailable results from zero citations.
