# GEO audit: E5 Lab · Kipper Academy

**Audit date:** 17 December 2026 · **Production:** [labs.e5.kipperacademy.com.br](https://labs.e5.kipperacademy.com.br/) · **Type:** interactive education / developer tool<br>
**Coverage:** 1 discoverable HTML URL, 5 additional UI states, 4 discovery endpoints, desktop and mobile. [Production evidence and timings](./production-baseline.json)

## Executive summary

**Overall GEO score: 30/100 (Critical on the project rubric).** The lab explains multilingual embeddings through a working bilingual example, but its initial HTML contains no lesson text. Even after Chrome renders the page, a reader must click to see the research, the teaching simplifications and the sources. None of those views has its own URL.

**First change:** ship the explanation and sources as visible HTML alongside the interactive lab. Then give the most useful lessons permanent URLs and link to them from the Academy and GitHub. This matters more than adding crawler files, schema or more keywords to the current shell.

| Category | Score /100 | Weight | Points |
|---|---:|---:|---:|
| AI citability, rendered | 51 | 25% | 12.75 |
| Brand authority, exact lab | 6 | 20% | 1.20 |
| Content and E-E-A-T | 35 | 20% | 7.00 |
| Technical GEO | 51 | 15% | 7.65 |
| Schema and structured data | 5 | 10% | 0.50 |
| Platform readiness | 7.4 | 10% | 0.74 |
| **Total** | | **100%** | **29.84** |

Five parallel specialist reviews used the same production captures and the project's GEO skills. Scores are editorial diagnostics, **not measured AI citation rates, Google scores or proof of non-indexing**. Citability credits rendered copy; technical scoring separately accounts for the empty HTML. Brand and platform scores are conservative: unverified evidence earns no points. Confidence is highest for the HTML and UI findings, lowest for off-site visibility. Some rubric criteria fit publishers better than interactive tools.

## Priorities

| Severity | Production finding | Action and acceptance test |
|---|---|---|
| **Critical · now** | `/` responds 200, but the body is only `<div id="root"></div>`. A non-rendering reader receives no lesson, heading or links. | In `index.html:40` and `src/main.tsx:712`, deliver a visible static introduction outside the React mount, or prerender matching React markup and hydrate it. With JS off **and** with the API unavailable, the H1, explanation, worked example and source links must remain readable. Avoid duplicate copies after startup. |
| **High · week 1** | Training, inference, full training and the paper comparison are selected with buttons or dialogs. Sharing the URL loses the selection. | Start with `/methodology/` and `/inference/` as **proposed** static pages. Link with `<a href>` from `/`; direct loads and reloads must return distinct 200 HTML, titles and self-canonicals. Keep buttons for moving through steps. See `src/main.tsx:591–705`, `src/lessons.ts`, `vercel.json`. |
| **High · week 1** | Important scope limits, primary sources and publisher accountability are hard to find. | Surface the comparison below, a real educator/reviewer, profile, review date, corrections and applicable privacy links. Make the data-handling notice accessible before submitting text. |
| **High · week 1** | No machine-readable publisher or app identity. No hosted link found in the public README or sampled Academy lesson. | Add accurate JSON-LD alongside visible content and publish verified inbound links. Check deployed HTML and public pages, not just the working tree. |
| **Medium · month 1** | No canonical, sitemap or explicit crawler policy. Initial training data dominates transferred bytes. | Add canonicals, list real URLs in a sitemap and reference it in robots.txt. Measure a smaller initial API response or lazy-load detailed traces. |
| **Low · as practical** | No Open Graph or Twitter card tags; inconsistent Academy spelling; incomplete language tagging and response hardening. | Add a real preview image and descriptive metadata, align names, label Spanish examples, and review headers. Treat `llms.txt` as optional. |

## 1. AI citability · 51/100

The default page has two substantive blocks. Scoring uses directness / self-containment / structure / factual specificity / originality, weighted 30/25/20/15/10%. The diagram scored 20/25/45/55/85 → **38**; “One encoder, two texts” scored 80/55/50/65/60 → **63.5**. Mean 50.75; neither reached 70. The raw HTML body had **zero extractable passages**.

“E5 turns each text into a vector of 384 numbers” is clear, but 384 describes the **small** model, not the whole family. The “Why share an encoder?” explanation and “What runs here” comparison are stronger answers than the initial view. Move their essential points into the page itself.

### Suggested visible copy

> **How does Multilingual E5 Small match texts across languages?**
>
> Multilingual E5 Small uses the same 12-layer encoder to turn a question and each candidate passage into separate vectors of 384 numbers. It compares the vectors to rank the passages. For example, the English question “Why is the sky blue?” can match the Spanish answer “La atmósfera dispersa más la luz azul que la roja.” The texts do not need to share words.
>
> Kipper Academy’s E5 Lab shows how training changes these comparisons. Inference ranks passages without updating the model. The exercises illustrate the method; they do not reproduce the original training run.

| What is being demonstrated? | Starting point | Data and changes |
|---|---|---|
| [Wang et al., 2024, §2 and Appendix A](https://arxiv.org/html/2402.05672v1) | Multilingual MiniLM for the small variant | About 1 billion pre-training pairs, then 1.6 million supervised pairs |
| Guided Training | Released [multilingual-e5-small](https://huggingface.co/intfloat/multilingual-e5-small) checkpoint for each lesson | Four illustrative pairs; updates only layer 12 |
| Hosted Full training | Random weights | Eight pairs, 20 batches; updates all 12 layers and embedding tables |

Keep the paper and model card links next to their claims. Include a reproducible before/after ranking with the inputs, checkpoint and settings when available; don't invent benchmark results.

## 2. Brand authority · 6/100

The search sample verified a project identity on GitHub, but **no independent exact-lab mention**. The parent brand has a clearer presence. This does not establish total mention volume, sentiment or absence from any index.

| Surface | Evidence | Exact-lab score × weight |
|---|---|---:|
| YouTube | [Cortes da Kipper](https://www.youtube.com/channel/UC_I0IPVSh4uROuuJGPGIbxw) references the Academy; no verified lab walkthrough in sample | 0 × 25% |
| Reddit | No qualifying result in sampled searches | 0 × 25% |
| Wikipedia / Wikidata | No relevant exact Academy entity in sampled EN/PT lookups; some follow-ups rate-limited | 0 × 20% |
| LinkedIn | [Academy company page](https://br.linkedin.com/company/kipper-academy), not a lab citation | 0 × 15% |
| Other | [Official repository](https://github.com/kipperacademy/visualizing-e5) identifies the lab; first-party evidence only | 40 × 15% |

**Concrete opportunity:** the [public README](https://raw.githubusercontent.com/kipperacademy/visualizing-e5/HEAD/README.md) described local execution and did not contain the hosted domain. Local `README.md:7` already includes “Abrir o E5 Lab online”. Review and publish that change, set the repository website field, and verify the live link. The [Academy embeddings lesson](https://www.kipperacademy.com.br/cursos-de-programacao/llms-agentes/embeddings-atencao) also lacked the domain in fetched HTML. Add a contextual link such as “Experimente o E5 Lab: compare perguntas e respostas em idiomas diferentes.” Publish a captioned walkthrough and invite independent educators to try the example.

Search sample included `site:labs.e5.kipperacademy.com.br`, `"labs.e5.kipperacademy.com.br" -site:labs.e5.kipperacademy.com.br`, `"E5 Lab" "Kipper Academy" embeddings`, and searches restricted to the platforms above. The first two returned no results in the sampled OpenAI web search; the third surfaced the [Academy course](https://www.kipperacademy.com.br/cursos-de-programacao/llms-agentes). Direct GitHub verification found the project despite search omissions.

## 3. Content and E-E-A-T · 35/100

Experience 19/25 + expertise 16/25 + authority 1/25 + trust 4/25 − 5 for the lack of linked topic pages. The original examples, explicit teaching assumptions and paper references are strengths. No named lab author, review date, corrections channel or privacy link was visible in the sampled states. A paper citation identifies the researchers, not the lab's reviewer. HTTP `Last-Modified` is not an editorial date.

- Replace “Ask a question in any language” with “Try a question in a supported language.” The model card lists 100 languages and cautions that performance varies. Label **64 tokens** as a hosted lab cap, not the model's **512-token** truncation limit. Explain the `query:` and `passage:` retrieval prefixes and whether the interface adds them.
- Keep the existing server-processing warning. Explain actual logging, retention and deletion practices after confirming them; a `no-store` response is not a retention policy. Link to the local alternative.
- Keep `lang="en"` for English instruction and `pt-BR` on the existing Academy CTA. Mark the Spanish example `lang="es"`. If Brazilian learners are the priority, publish a genuine Portuguese guide with reciprocal language links rather than changing only the metadata.

## 4. Technical GEO · 51/100

Crawlability 7/15, indexability 6/12, security 5/10, URL structure 4/8, mobile 8/10, performance indicators 10/15, initial rendering 0/15, server/speed 11/15.

- **Access:** HTTP redirected 308 to HTTPS; HTTPS returned 200 with HSTS `max-age=63072000`. No robots meta restriction or `X-Robots-Tag` was observed. A [404 robots.txt is not a Google crawl block](https://developers.google.com/search/docs/crawling-indexing/robots/robots_txt). No file-level restrictions were published for Googlebot, Bingbot, OAI-SearchBot, GPTBot, ClaudeBot, Claude-SearchBot or PerplexityBot. Actual bot traffic and CDN treatment were not verified.
- **Rendering:** [Google can render JavaScript](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics); do not assume it will activate buttons. The two rendered `#content` links lead to the same document. Use [ordinary links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable) to distinct lessons. Keep `/api/` responses out of the sitemap. A [sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview) is helpful as routes grow, not mandatory for one page.
- **Performance:** cached Vercel HIT, ~65 ms first byte. Two cache-disabled, unthrottled Chrome 159 loads per viewport: desktop 1440×900 LCP 536/184 ms; mobile emulation 390×844 LCP 264/184 ms. Observed CLS 0 through capture and no document-width overflow. These are short lab observations, **not** field Core Web Vitals; INP and field p75 unknown.
- **Payload:** first desktop run transferred 1,062,558 bytes of subresources. `/api/training/pretrain?updates=0` contributed 844,488 bytes (79.5%; 1,769,701 decoded), versus 94,843 for JS. Consider loading only the selected pair first and fetching detailed layer traces on demand. See `src/main.tsx:187` and `api/index.py:33–37`. Test on a throttled connection before trading fewer bytes for more requests.
- **Headers:** CSP, `X-Content-Type-Options`, framing restrictions, `Referrer-Policy` and `Permissions-Policy` were absent on `/`. Review `vercel.json`; test CSP in report-only mode with the inline theme script and any intentional Academy embeds. These are hardening suggestions, not AI eligibility requirements.

## 5. Structured data · 5/100

No JSON-LD, Microdata or RDFa found in the raw page or nine rendered captures. The rubric's five points are for no deprecated markup, **not** positive schema coverage. There was nothing to validate. Proposed `application/ld+json` for the initial `index.html` head, aligned to visible content:

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {"@type":"Organization", "@id":"https://labs.e5.kipperacademy.com.br/#publisher", "name":"Kipper Academy", "url":"https://www.kipperacademy.com.br/"},
    {"@type":"WebSite", "@id":"https://labs.e5.kipperacademy.com.br/#site", "name":"E5 Lab", "url":"https://labs.e5.kipperacademy.com.br/", "publisher":{"@id":"https://labs.e5.kipperacademy.com.br/#publisher"}},
    {
      "@type":["WebApplication", "LearningResource"],
      "@id":"https://labs.e5.kipperacademy.com.br/#app",
      "name":"E5 Lab", "url":"https://labs.e5.kipperacademy.com.br/",
      "inLanguage":"en", "applicationCategory":"EducationalApplication",
      "teaches":"Multilingual E5 embeddings: pre-training, fine-tuning and inference",
      "isPartOf":{"@id":"https://labs.e5.kipperacademy.com.br/#site"},
      "publisher":{"@id":"https://labs.e5.kipperacademy.com.br/#publisher"}
    }
  ]
}
```

Reuse the Academy's canonical organization ID if available. Validate with [Schema.org Validator](https://validator.schema.org/) and separately check [Google rich-result eligibility](https://search.google.com/test/rich-results). Do not mark the research paper as `sameAs` or invent ratings, authors or offers. [Google requires neither special AI schema nor llms.txt](https://developers.google.com/search/docs/appearance/ai-features).

## 6. Platform readiness · 7.4/100

Equal mean of the five rubric scores below, excluding nonapplicable retail/local criteria. The rubric credits only verified signals and substantially undercounts unknown off-site factors, especially for ChatGPT. A zero means no credited criteria, **not** an access denial. No direct cross-platform answer benchmark was run.

| Platform | Score | Credited evidence and next test |
|---|---:|---|
| Google AI Overviews | 11 | Short explanation and partial step structure. Check Search Console URL Inspection, rendered HTML, indexed canonical and snippet eligibility. |
| Gemini | 8.4 | Visual/text pairing and logo attributes. Add diagram explanations and source links; review [Google-Extended](https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers#google-extended) separately from Search. |
| ChatGPT Search | 0 | Sparse landing copy; independent recognition not verified. Check [OAI-SearchBot](https://platform.openai.com/docs/bots) in logs; GPTBot controls training separately. |
| Perplexity | 2 | One short standalone explanation. Give the comparison a source-linked URL and verify [PerplexityBot](https://docs.perplexity.ai/guides/bots) access. |
| Bing Copilot | 15.8 | Good description, partial H1 alignment. Inspect indexing in Bing Webmaster Tools and submit the sitemap once published. |

## Quick wins and 30-day plan

**Week 1 — five quick wins**

- [ ] Engineering: serve the visible definition, comparison and source links without JavaScript. Keep one descriptive H1 before subordinate headings.
- [ ] Editorial: correct model scope and language claims, label lab limits and identify the reviewer.
- [ ] Engineering: add a self-canonical, social metadata and the verified publisher/app graph.
- [ ] Maintainer: publish and verify the hosted link in the GitHub README and repository website field.
- [ ] Academy: link from the embeddings lesson and record baseline search impressions and referrals.

**Week 2 — discovery.** Ship distinct methodology and inference guides; test direct navigation, reload, back/forward and no-JS content. Add robots.txt and a sitemap for published URLs. Verify URLs in Google and Bing webmaster tools.

**Week 3 — evidence and performance.** Publish a worked example with settings, captioned walkthrough and privacy information. Measure API payload changes on mobile, check crawler logs and collect field performance where traffic permits.

**Week 4 — remeasure.** Compare discoverable HTML URLs (baseline 1), raw lesson passages (0), independently linked lesson URLs (0), exact-lab external mentions and search impressions. Repeat these prompts across the five platforms, holding locale and session settings constant:

1. “Where can I visualize multilingual-e5-small training step by step?”
2. “How does Kipper Academy E5 Lab differ from Wang et al.’s training run?”
3. “Como visualizar embeddings multilíngues E5 e comparar perguntas e respostas?”

Record date, surface availability, answer accuracy, brand mentions and exact cited URLs separately. Report direct lab citations divided by eligible answers, with repetitions and sample size. Do not count an unavailable AI Overview as a negative. Analytics, verified bot logs, webmaster data and field CWV were not available in this audit.

## Appendix · production crawl record

Robots checked first. One unique HTML page discovered via sitemap checks and raw/rendered links; no second internal page to follow. Browser repeats and five clicked states are not additional URLs. No inference submission or training job was initiated. Production is authoritative; local files are implementation pointers, not proof of deployment.

| URL or UI state | Result | Main finding |
|---|---|---|
| [Homepage](https://labs.e5.kipperacademy.com.br/) | 200, 1,961 bytes | Title: “E5 Lab · Multilingual embeddings · Kipper Academy”. Description: “Explore multilingual E5 embeddings, from pre-training and fine-tuning to inference, in Kipper Academy’s interactive E5 Lab.” No raw headings, body words, links or images. |
| `/` after JS | Desktop/mobile 138/143 body words; 86 main words each | H2 Walkthrough → H1 Training pipeline → H2 One encoder, two texts. Two same-page links, one external; both logo images have alt text. No canonical, OG or Twitter card. |
| `/` → Technical report, Help, Learn more | Same URL, 337/257/235 total body words respectively | Paper, model and teacher links, privacy warning and shared-encoder explanation appear after interaction. Counts include underlying page. |
| `/` → Inference, Full training | Same URL, 79/115 main words | H1 changes; address does not. Full training adds GitHub link. |
| [/robots.txt](https://labs.e5.kipperacademy.com.br/robots.txt), [/sitemap.xml](https://labs.e5.kipperacademy.com.br/sitemap.xml), [/sitemap_index.xml](https://labs.e5.kipperacademy.com.br/sitemap_index.xml), [/llms.txt](https://labs.e5.kipperacademy.com.br/llms.txt) | All 404, text/plain | No discovery files at these paths. Not evidence of crawler blocking. |
