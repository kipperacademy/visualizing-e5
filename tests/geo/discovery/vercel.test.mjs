import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const config = JSON.parse(readFileSync(new URL('../../../vercel.json', import.meta.url), 'utf8'))
const headers = Object.fromEntries(config.headers.map(({ source, headers }) => [
  source, Object.fromEntries(headers.map(({ key, value }) => [key.toLowerCase(), value])),
]))

test('hosted model build and API routing stay independent of static directory URLs', () => {
  assert.equal(config.installCommand, 'npm ci --no-audit --no-fund && python3 download_model.py')
  assert.equal(config.buildCommand, 'npm run build -- --mode hosted')
  assert.equal(config.outputDirectory, 'dist')
  assert.deepEqual(config.functions['api/index.py'], {
    includeFiles: '{engine.py,full_training.py,corpora.py,examples.json,teacher.json,web-model/**}',
    maxDuration: 60,
  })
  assert.deepEqual(config.rewrites, [{ source: '/api/:path*', destination: '/api/index' }])
  assert.equal(config.trailingSlash, undefined)
  assert.equal(config.redirects, undefined)
})

test('discovery MIME types match the generated files and only API responses get noindex', () => {
  assert.equal(headers['/robots.txt']['content-type'], 'text/plain; charset=utf-8')
  assert.equal(headers['/sitemap.xml']['content-type'], 'application/xml; charset=utf-8')
  assert.equal(headers['/api/:path*']['x-robots-tag'], 'noindex')
  for (const [source, values] of Object.entries(headers)) {
    if (source !== '/api/:path*') assert.equal(values['x-robots-tag'], undefined)
  }
})

test('hardening leaves framing undecided and CSP report-only without remote collection', () => {
  const common = headers['/(.*)']
  assert.equal(common['x-content-type-options'], 'nosniff')
  assert.equal(common['referrer-policy'], 'strict-origin-when-cross-origin')
  assert.equal(common['permissions-policy'], 'camera=(), geolocation=(), microphone=()')
  // Review the inline theme bootstrap and React diagram styles before enforcement.
  assert.match(common['content-security-policy-report-only'], /default-src 'self'/)
  for (const values of Object.values(headers)) {
    assert.equal(values['content-security-policy'], undefined)
    assert.equal(values['x-frame-options'], undefined)
    assert.doesNotMatch(values['content-security-policy-report-only'] ?? '', /frame-ancestors|report-uri|report-to/)
  }
})
