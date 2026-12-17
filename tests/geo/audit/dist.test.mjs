import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { identity } from '../../../geo/identity.mjs'
import { origin, routes } from '../../../geo/routes.mjs'

test('delivered HTML, links, assets and discovery agree with the publication contract', async () => {
  assert.equal(origin, 'https://labs.e5.kipperacademy.com.br')
  const published = routes.filter(route => route.published)
  assert.deepEqual(published.map(route => route.path).sort(), [
    '/', '/full-training/', '/inference/', '/methodology/', '/training/',
  ])
  const pages = []
  for (const { path, key, lang } of published) {
    assert.equal(lang, 'en')
    const { default: content } = await import(`../../../geo/content/en/${key}.mjs`)
    pages.push({ ...content, path, lang })
  }
  // Use the project's Python standard library rather than approximating HTML/XML with regexes.
  const audit = spawnSync('python3', ['-I', fileURLToPath(new URL('dist.py', import.meta.url))], {
    input: JSON.stringify({ origin, pages, identity }), encoding: 'utf8',
  })
  if (audit.error) throw audit.error
  assert.equal(audit.status, 0, audit.stderr)
  console.log(audit.stdout.trim())
})
