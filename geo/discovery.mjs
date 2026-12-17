function sitemapEntry(path, origin) {
  const url = new URL(path, origin)
  if (
    url.origin !== origin ||
    !path.startsWith('/') ||
    !path.endsWith('/') ||
    /[?#\\]|\/\//.test(path) ||
    url.pathname.startsWith('/api/')
  ) {
    throw new Error(`Expected a canonical document path: ${path}`)
  }

  // URL serialization already percent-encodes <, > and double quotes in the path.
  const loc = url.href.replaceAll('&', '&amp;').replaceAll("'", '&apos;')
  return `  <url><loc>${loc}</loc></url>`
}

export function discoveryFiles({ pages, origin }) {
  const base = new URL(origin)
  if (base.protocol !== 'https:' || base.origin !== origin) throw new Error('Expected an HTTPS origin')

  const entries = pages
    .filter(page => page.published === true)
    .map(page => sitemapEntry(page.path, origin))
  return {
    'robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`,
    'sitemap.xml': [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...entries,
      '</urlset>',
      '',
    ].join('\n'),
  }
}
