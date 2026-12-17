import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { publishedPages, validateLinks } from '../../../geo/build/plugin.mjs'
import home from '../../../geo/content/en/home.mjs'
import { routes } from '../../../geo/routes.mjs'

const root = routes.find(({ path }) => path === '/')

test('manifest rejects collisions and incomplete copy and never requires unpublished copy', () => {
  const content = { home }
  assert.throws(() => publishedPages([root, { ...root, key: 'extra' }], content), /Duplicate/)
  assert.throws(() => publishedPages([root, { ...root, path: '/extra/' }], content), /Duplicate/)
  assert.throws(() => publishedPages([root], {}), /Incomplete/)
  assert.throws(() => publishedPages([root], { home: { ...home, sections: [] } }), /Incomplete/)
  assert.equal(publishedPages([{ ...root, published: false }], {}).length, 0)
})

test('broken paths, fragments and duplicate anchors fail the build', () => {
  for (const html of ['<a href="/unlisted/">', '<a href="/#missing">', '<a href="#missing">', '<p id="a"><p id="a">']) {
    assert.throws(() => validateLinks(new Map([['/', html]])), /Broken|Duplicate/)
  }
})

test('dev server handles guides, redirects and missing pages without SPA fallback', async () => {
  const server = await createServer({
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { host: '127.0.0.1', hmr: false, watch: null },
  })
  try {
    await server.listen()
    const base = server.resolvedUrls.local[0]
    const get = path => fetch(new URL(path, base), { headers: { Accept: 'text/html' }, redirect: 'manual', signal: AbortSignal.timeout(4000) })
    for (const { path, published } of routes) {
      const response = await get(path)
      assert.equal(response.status, published ? 200 : 404, path)
      if (!published) continue
      const html = await response.text()
      assert.match(html, /<h1>/)
      assert.match(html, /content="noindex"/)
      assert.equal(html.includes('/src/main.tsx'), path === '/')
    }
    assert.equal((await get('/training?q=1')).headers.get('location'), '/training/?q=1')
    assert.equal((await get('/missing-document/')).status, 404)
    assert.match(await (await get('/robots.txt')).text(), /Sitemap:/)
    assert.match(await (await get('/sitemap.xml')).text(), /<urlset/)
    assert.match((await get('/guides.css')).headers.get('content-type'), /text\/css/)
  } finally {
    await server.close()
  }
})
