const siteName = 'E5 Lab'
const imageAlt = {
  en: 'E5 Lab: “Why is the sky blue?” paired with “La atmósfera dispersa más la luz azul que la roja.” beside a stack of encoder layers.',
  'pt-BR': 'E5 Lab: a pergunta “Why is the sky blue?” e a resposta “La atmósfera dispersa más la luz azul que la roja.” ao lado das camadas do codificador.',
}

function escapeHtml(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

function structuredData(page, pages, identity, root, canonical) {
  const { publisher, reviewer, publishedOn, reviewedOn } = identity
  const siteId = `${root}#site`
  const appId = `${root}#app`
  const publisherRef = { '@id': publisher.id }
  const siteRef = { '@id': siteId }
  const appRef = { '@id': appId }
  const isLab = page.key === 'home'

  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': publisher.id, name: publisher.name, url: publisher.url },
      {
        '@type': 'WebSite', '@id': siteId, name: siteName, url: root,
        publisher: publisherRef, inLanguage: [...new Set(pages.map(({ lang }) => lang))],
      },
      {
        '@type': ['WebApplication', 'LearningResource'], '@id': appId,
        name: siteName, url: root, inLanguage: 'en', applicationCategory: 'EducationalApplication',
        teaches: 'Multilingual E5 embeddings: pre-training, fine-tuning and inference',
        isPartOf: siteRef, publisher: publisherRef,
      },
      {
        '@type': isLab ? 'WebPage' : ['WebPage', 'LearningResource'], '@id': `${canonical}#page`,
        url: canonical, name: page.h1, description: page.description, inLanguage: page.lang,
        isPartOf: siteRef, publisher: publisherRef,
        ...(isLab ? { mainEntity: appRef } : { about: appRef }),
        citation: page.sources.map(({ url }) => url),
        datePublished: publishedOn, lastReviewed: reviewedOn,
        reviewedBy: reviewer && { '@type': 'Person', name: reviewer.name, url: reviewer.profile },
      },
    ],
  }
}

export function renderHead({ page, pages, identity, origin }) {
  const root = `${origin}/`
  const canonical = origin + page.path
  const image = `${root}social/e5-lab.png`
  const alt = imageAlt[page.lang]
  const homes = pages.filter(({ key }) => key === 'home' || key === 'home-pt')
  const alternates = homes.length === 2 && homes.some(({ key }) => key === page.key)
    ? homes.map(({ lang, path }) => `<link rel="alternate" hreflang="${escapeHtml(lang)}" href="${escapeHtml(origin + path)}">`)
    : []
  const openGraph = {
    type: 'website', title: page.title, description: page.description, url: canonical,
    site_name: siteName, locale: page.lang === 'pt-BR' ? 'pt_BR' : 'en_US',
    image, 'image:type': 'image/png', 'image:width': '1200', 'image:height': '630', 'image:alt': alt,
  }
  const twitter = {
    card: 'summary_large_image', title: page.title, description: page.description, image, 'image:alt': alt,
  }
  // Script contents are raw text: prevent both closing tags and HTML comment openings.
  const json = JSON.stringify(structuredData(page, pages, identity, root, canonical)).replaceAll('<', '\\u003c')
  return [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}">`,
    `<link rel="canonical" href="${escapeHtml(canonical)}">`,
    ...alternates,
    ...Object.entries(openGraph).map(([key, value]) => `<meta property="og:${key}" content="${escapeHtml(value)}">`),
    ...Object.entries(twitter).map(([key, value]) => `<meta name="twitter:${key}" content="${escapeHtml(value)}">`),
    `<script type="application/ld+json">${json}</script>`,
  ].join('\n')
}
