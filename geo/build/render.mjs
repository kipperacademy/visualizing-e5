import { identity } from '../identity.mjs'
import example from '../example/result.json' with { type: 'json' }
import { origin } from '../routes.mjs'
import { renderHead } from '../head.mjs'

const labels = {
  home: 'E5 Lab', training: 'Training', inference: 'Inference',
  'full-training': 'Full training', methodology: 'Methodology', 'home-pt': 'Português',
}
const launches = {
  home: [['#content', 'Open interactive lab']],
  training: [['pretrain', 'Try pre-training'], ['finetune', 'Try fine-tuning']],
  inference: [['inference', 'Rank your own passages']],
  'full-training': [['full', 'Open full training']],
  'home-pt': [['pretrain', 'Abrir laboratório em inglês']],
}

function escape(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

function link(url, text) {
  return `<a href="${escape(url)}">${escape(text)}</a>`
}

function navigation(page, pages) {
  const links = pages.map(({ key, path, lang }) => {
    const active = key === page.key ? ' aria-current="page"' : ''
    return `<a href="${path}" lang="${lang}"${active}>${labels[key]}</a>`
  })
  return `<nav class="guide-nav" aria-label="${page.lang === 'en' ? 'Lab guides' : 'Guias'}">${links.join('')}</nav>`
}

// The example is captured offline. Never run the model or fetch weights during a web build.
function measuredExample() {
  const { before, after, pairs, revision, learningRate, temperature, trainableLayer } = example
  const rows = pairs.map(({ passage: [lang, text] }, i) => `<tr>
    <th scope="row" lang="${lang.toLowerCase()}">${escape(text)}</th>
    <td>${before.scores[i].toFixed(4)}</td><td>${after.scores[i].toFixed(4)}</td></tr>`)
  return `<section id="experiment">
    <h2>Does one update change the ranking?</h2>
    <p>For “${escape(pairs[0].query[1])}”, the matching Spanish passage ranked ${before.rank} of ${pairs.length} before the update and ${after.rank} of ${pairs.length} afterwards. Its score rose, but it still trailed two other passages. Scores are similarities, not probabilities.</p>
    <div class="guide-table" role="region" aria-label="Similarity scores" tabindex="0"><table>
      <caption>Cosine similarity to the English question, rounded to four decimals</caption>
      <thead><tr><th scope="col">Candidate passage</th><th scope="col">Before</th><th scope="col">After</th></tr></thead>
      <tbody>${rows.join('')}</tbody>
    </table></div>
    <p>To repeat the example, ${link('/?mode=pretrain#content', 'open pre-training')} with the original four pairs. Compare the first query’s scores, apply one SGD update to layer ${trainableLayer} (learning rate ${learningRate}, temperature ${temperature}), then compare again. We used ${link(`https://huggingface.co/intfloat/multilingual-e5-small/tree/${revision}`, `checkpoint ${revision.slice(0, 8)}`)}. This is one training batch, not a test of general retrieval quality.</p>
  </section>`
}

function credits(pt) {
  const { publisher, reviewer, publishedOn, reviewedOn, correctionsUrl, privacyUrl, termsUrl } = identity
  return [link(publisher.url, publisher.name),
    reviewer && `${pt ? 'Revisão' : 'Reviewed by'}: ${link(reviewer.profile, reviewer.name)} — ${escape(reviewer.credentials)}`,
    publishedOn && `${pt ? 'Publicado' : 'Published'}: ${escape(publishedOn)}`,
    reviewedOn && `${pt ? 'Revisado' : 'Reviewed'}: ${escape(reviewedOn)}`,
    correctionsUrl && link(correctionsUrl, pt ? 'Correções' : 'Corrections'),
    privacyUrl && link(privacyUrl, pt ? 'Privacidade' : 'Privacy'),
    termsUrl && link(termsUrl, pt ? 'Termos' : 'Terms'),
  ].filter(Boolean).join(' · ')
}

function body(page, pages) {
  const home = page.key === 'home'
  const pt = page.lang === 'pt-BR'
  const actions = (launches[page.key] ?? []).map(([target, text]) =>
    link(home ? target : `/?mode=${target}#content`, text))
  const sections = page.sections.map(({ id, heading, html }) =>
    `<section id="${escape(id)}"><h2>${escape(heading)}</h2>${
      html.startsWith('<table>') ? `<div class="guide-table" tabindex="0" role="region" aria-label="${escape(heading)}">${html}</div>` : html
    }</section>`)
  if (page.key === 'methodology') sections.push(measuredExample())
  const sources = page.sources.map(({ url, label }) => `<li>${link(url, label)}</li>`)
  return `
    <a class="guide-skip" href="#content">${home ? 'Skip to lab' : pt ? 'Ir para o conteúdo' : 'Skip to content'}</a>
    <main class="${home ? 'lab-document' : 'guide-document'}">
      <div class="guide-intro guide-text">
        ${navigation(page, pages)}
        <h1>${escape(page.h1)}</h1>
        <p>${escape(page.summary)}</p>
        ${actions.length ? `<div class="guide-actions">${actions.join('')}</div>` : ''}
      </div>
      ${home ? `<div id="content" tabindex="-1">
        <div id="root"></div>
        <p class="guide-text guide-fallback">The interactive lab needs JavaScript. You can also <a href="#worked-example">read the worked example</a> or follow the guides above.</p>
      </div>` : ''}
      <article class="guide-text guide-article"${home ? '' : ' id="content" tabindex="-1"'}>
        ${sections.join('\n')}
        <section id="references"><h2>${pt ? 'Fontes' : 'Sources'}</h2><ul>${sources.join('')}</ul></section>
        <div class="guide-credits">${credits(pt)}</div>
      </article>
    </main>`
}

export function renderDocument(template, page, pages, noindex) {
  const metadata = renderHead({ page, pages, identity, origin })
  const head = noindex ? `${metadata}\n<meta name="robots" content="noindex">` : metadata
  return template.replace('lang="en"', `lang="${page.lang}"`)
    .replace('<!-- e5:head -->', () => head)
    .replace('<!-- e5:body -->', () => body(page, pages))
}
