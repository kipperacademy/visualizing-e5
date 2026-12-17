import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { renderHead } from '../../../geo/head.mjs'

const origin = 'https://labs.e5.kipperacademy.com.br'
const identity = {
  publisher: { name: 'Kipper Academy', url: 'https://www.kipperacademy.com.br/', id: `${origin}/#publisher` },
}
const home = {
  key: 'home', path: '/', lang: 'en', published: true,
  title: 'E5 Lab', description: 'Explore multilingual embeddings.', h1: 'How does E5 work?',
  sources: [{ label: 'Technical report', url: 'https://arxiv.org/html/2402.05672v1' }],
}
const guide = {
  ...home, key: 'inference', path: '/inference/', title: 'Inference in E5 Lab',
  description: 'Rank passages without changing weights.', h1: 'How are passages ranked?',
  sources: [{ label: 'Model card', url: 'https://huggingface.co/intfloat/multilingual-e5-small' }],
}
const translation = {
  ...home, key: 'home-pt', path: '/pt-br/', lang: 'pt-BR', title: 'E5 Lab em português',
  description: 'Explore embeddings multilíngues.', h1: 'Como funciona o E5?',
}
const pages = [home, guide, translation]

function graph(html) {
  const scripts = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
  assert.equal(scripts.length, 1)
  const data = JSON.parse(scripts[0][1])
  assert.equal(data['@context'], 'https://schema.org')
  return data['@graph']
}

function meta(html) {
  const tags = [...html.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]*)">/g)]
  const fields = Object.fromEntries(tags.map(([, key, value]) => [key, value]))
  assert.equal(Object.keys(fields).length, tags.length, 'duplicate metadata')
  return fields
}

test('each route has one title, canonical, description and matching localized social tags', () => {
  for (const page of pages) {
    const html = renderHead({ page, pages, identity, origin })
    const url = origin + page.path
    assert.deepEqual(html.match(/<title>.*?<\/title>/g), [`<title>${page.title}</title>`])
    assert.deepEqual(html.match(/<link rel="canonical"[^>]*>/g), [`<link rel="canonical" href="${url}">`])
    const tags = meta(html)
    assert.equal(tags.description, page.description)
    assert.equal(tags['og:url'], url)
    assert.equal(tags['og:type'], 'website')
    assert.equal(tags['og:site_name'], 'E5 Lab')
    assert.equal(tags['og:locale'], page.lang === 'en' ? 'en_US' : 'pt_BR')
    assert.equal(tags['twitter:card'], 'summary_large_image')
    for (const family of ['og', 'twitter']) {
      assert.equal(tags[`${family}:title`], page.title)
      assert.equal(tags[`${family}:description`], page.description)
      assert.equal(tags[`${family}:image`], `${origin}/social/e5-lab.png`)
      assert.match(tags[`${family}:image:alt`], /Why is the sky blue\?.*La atmósfera/)
    }
  }
})

test('only published equivalent homes have reciprocal, self-inclusive hreflang', () => {
  for (const page of [home, guide]) {
    const html = renderHead({ page, pages: [home, guide], identity, origin })
    assert.doesNotMatch(html, /hreflang|pt-br|pt_BR/i)
  }
  for (const page of pages) {
    const html = renderHead({ page, pages, identity, origin })
    const links = html.match(/<link rel="alternate"[^>]*>/g) ?? []
    assert.deepEqual(links, page === guide ? [] : [
      `<link rel="alternate" hreflang="en" href="${origin}/">`,
      `<link rel="alternate" hreflang="pt-BR" href="${origin}/pt-br/">`,
    ])
  }
})

test('graph resolves stable entity IDs and describes only the current page and its visible sources', () => {
  for (const page of pages) {
    const nodes = graph(renderHead({ page, pages, identity, origin }))
    const byId = new Map(nodes.map(node => [node['@id'], node]))
    assert.equal(byId.size, nodes.length)
    JSON.stringify(nodes, (key, value) => {
      if (key === '@id') assert.ok(byId.has(value), `unresolved ${value}`)
      return value
    })
    const publisher = byId.get(identity.publisher.id)
    assert.equal(publisher.name, identity.publisher.name)
    assert.equal(publisher.url, identity.publisher.url)
    const app = byId.get(`${origin}/#app`)
    const site = byId.get(`${origin}/#site`)
    const doc = byId.get(`${origin}${page.path}#page`)
    assert.deepEqual(app['@type'], ['WebApplication', 'LearningResource'])
    assert.equal(app.inLanguage, 'en')
    for (const node of [site, app, doc]) assert.equal(node.publisher['@id'], publisher['@id'])
    assert.equal(doc.isPartOf['@id'], site['@id'])
    assert.equal((page === home ? doc.mainEntity : doc.about)['@id'], app['@id'])
    if (page !== home) assert.deepEqual(doc['@type'], ['WebPage', 'LearningResource'])
    assert.equal(doc.name, page.h1)
    assert.equal(doc.description, page.description)
    assert.equal(doc.inLanguage, page.lang)
    assert.equal(doc.url, origin + page.path)
    assert.deepEqual(doc.citation, page.sources.map(source => source.url))
    assert.doesNotMatch(JSON.stringify(nodes), /Person|author|reviewedBy|lastReviewed|datePublished|sameAs|offers|aggregateRating/)
  }
})

test('HTML escapes tags and attributes; JSON-LD round-trips script endings and comments', () => {
  const hostile = `</title>"'&<!--</ScRiPt><script>bad()</script>`
  const page = { ...home, title: hostile, description: hostile, h1: hostile }
  const html = renderHead({ page, pages: [page], origin, identity })
  const safe = '&lt;/title&gt;&quot;&#39;&amp;&lt;!--&lt;/ScRiPt&gt;&lt;script&gt;bad()&lt;/script&gt;'
  assert.ok(html.includes(`<title>${safe}</title>`))
  assert.equal(meta(html).description, safe)
  assert.equal(meta(html)['twitter:title'], safe)
  assert.equal(meta(html)['og:description'], safe)
  assert.equal(html.match(/<\/?script/gi).length, 2)
  assert.ok(!html.includes('<!--'))
  const doc = graph(html).find(node => node.url === origin + '/' && node.mainEntity)
  assert.equal(doc.name, hostile)
  assert.equal(doc.description, hostile)
})

test('the social image is a 1200 × 630 PNG matching the declared size', () => {
  const tags = meta(renderHead({ page: home, pages, identity, origin }))
  const bytes = readFileSync(new URL('../../../public/social/e5-lab.png', import.meta.url))
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(tags['og:image:type'], 'image/png')
  assert.equal(bytes.readUInt32BE(16), 1200)
  assert.equal(bytes.readUInt32BE(20), 630)
  assert.equal(tags['og:image:width'], '1200')
  assert.equal(tags['og:image:height'], '630')
  assert.ok(bytes.length < 1_000_000)
})
