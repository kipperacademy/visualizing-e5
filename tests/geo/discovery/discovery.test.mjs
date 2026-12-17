import assert from 'node:assert/strict'
import test from 'node:test'
import { discoveryFiles } from '../../../geo/discovery.mjs'

const origin = 'https://lab.example'
const pages = [
  { key: 'home', path: '/', lang: 'en', published: true, title: 'Lab' },
  { key: 'home-pt', path: '/pt-br/', lang: 'pt-BR', published: false, title: 'Rascunho' },
  { key: 'guide', path: '/ranking/', lang: 'en', published: true, title: 'Ranking' },
]

test('robots allows every crawler and points to the absolute sitemap', () => {
  const files = discoveryFiles({ pages, origin })
  assert.equal(files['robots.txt'], `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`)
})

test('sitemap follows the published manifest in order, without dates or content fields', () => {
  const files = discoveryFiles({ pages, origin })
  assert.equal(files['sitemap.xml'], `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://lab.example/</loc></url>
  <url><loc>https://lab.example/ranking/</loc></url>
</urlset>
`)
})

test('URL encoding precedes XML escaping', () => {
  const pages = [{ path: "/café&tea's/", published: true }]
  const files = discoveryFiles({ pages, origin })
  assert.ok(files['sitemap.xml'].includes(`<loc>${origin}/caf%C3%A9&amp;tea&apos;s/</loc>`))
})

test('requires a bare HTTPS origin for both discovery files', () => {
  for (const origin of ['http://lab.example', 'https://lab.example/subpath']) {
    assert.throws(() => discoveryFiles({ pages, origin }), /HTTPS origin/)
  }
})

test('rejects launch, API, file and external URLs instead of publishing them', () => {
  for (const path of ['/?mode=full#content', '/api/training/', '/model.safetensors', '//preview.example/']) {
    const pages = [{ path, published: true }]
    assert.throws(() => discoveryFiles({ pages, origin }), /canonical document path/)
  }
})
