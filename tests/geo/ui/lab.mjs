// Run after npm run build [-- --mode hosted]: node tests/geo/ui/lab.mjs [hosted]
// Requires Playwright and Chromium. All API calls stay inside the browser fixture.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { preview } from 'vite'

const { chromium } = createRequire(import.meta.url)('playwright')
const hosted = process.argv[2] === 'hosted'
const vector = Array(384).fill(0.125)
const trace = {
  text: 'Bonjour',
  language: 'FR',
  tokens: ['a', 'b'],
  ids: [0, 1],
  vector,
  hidden: [vector, vector],
  mean: vector,
  attention: Array(12).fill([
    [0.5, 0.5],
    [0.25, 0.75],
  ]),
}
const run = {
  traces: Array(8).fill(trace),
  scores: Array(4).fill([0.5, 0.3, 0.1, 0]),
  training: {
    mining: [],
    history: [1],
    loss: 1,
    limit: 12,
    trainable: 384,
    lr: 0.01,
    sample: { weight: 0.1, grad: 0.05, index: [1] },
    positiveHistory: [0.5],
    probabilities: Array(4).fill([0.25, 0.25, 0.25, 0.25]),
    temperature: 0.01,
  },
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const origin = `http://127.0.0.1:${server.httpServer.address().port}`
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', colorScheme: 'light' })
  page.setDefaultTimeout(4000)
  const errors = [],
    requests = [],
    posts = []
  page.on('pageerror', (e) => errors.push(e.message))
  const guide = page.locator('.mode-heading a')
  const mode = (name) => page.locator('nav[aria-label="Mode"]').getByText(name, { exact: true })
  const fits = async () =>
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), page.viewportSize().width)
  let release,
    updateAttempts = 0
  const gate = new Promise((resolve) => {
    release = resolve
  })
  await page.route('**/api/**', async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    requests.push(path)
    if (req.method() === 'POST') posts.push(req.postDataJSON())
    if (requests.length === 1) {
      await gate
      return route.fulfill({ status: 503, json: { detail: 'Try again' } })
    }
    if (new URL(req.url()).searchParams.get('updates') === '1') {
      if (++updateAttempts === 1) return route.fulfill({ status: 503, json: { detail: 'Retry update' } })
      return route.fulfill({
        json: { ...run, training: { ...run.training, history: [1, 0.9], positiveHistory: [0.5, 0.6] } },
      })
    }
    if (path === '/api/full/models') return route.fulfill({ json: ['saved'] })
    if (path === '/api/full')
      return route.fulfill({
        json: {
          run: null,
          models: ['saved'],
          datasets: [{ name: 'Test', size: 1, pairs: 4, ready: true, id: 'test' }],
        },
      })
    await route.fulfill({ json: run })
  })
  await page.goto(`${origin}/?mode=invalid#content`)
  await page.locator('.explanation h3').waitFor()
  await page.locator('.scene [role=status]').waitFor()
  assert.equal(await page.locator('h1').count(), 1)
  assert.equal(await page.locator('main').count(), 1)
  assert.equal(await guide.getAttribute('href'), '/training/')
  release()
  await page.getByText('Retry', { exact: true }).click()
  await page.locator('.overview').waitFor()
  assert.deepEqual(requests, ['/api/training/pretrain', '/api/training/pretrain'])
  await page.locator('.report').click()
  await page.locator('.reading-dialog a[href="/methodology/"]').waitFor()
  await page.locator('.reading-dialog .icon').click()
  assert(await page.locator('.report:focus').count())
  await page.locator('.enlarge').click()
  await page.keyboard.press('Escape')
  await page.locator('.enlarge:focus').waitFor()
  const slider = page.locator('.heatmap').first()
  await slider.press('End')
  assert.match(await slider.getAttribute('aria-valuetext'), /Dimension 384 of 384/)
  assert.equal(
    await page
      .locator('.wire circle')
      .first()
      .evaluate((e) => getComputedStyle(e).display),
    'none',
  )
  for (const theme of ['light', 'dark', 'system']) {
    await page.locator(`input[value="${theme}"]`).check()
    await page.locator(`html[data-theme="${theme === 'dark' ? 'dark' : 'light'}"]`).waitFor()
  }
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 720 })
    await fits()
    await page.locator('.stages button').nth(1).click()
    await page.locator('#content:focus').waitFor()
    assert(page.url().endsWith('/?mode=finetune#content'))
    assert(Math.abs((await page.locator('#content').boundingBox()).y) <= 1)
    await page.locator('.overview').waitFor()
    await fits()
    await mode('Full training').click()
    await page.locator('.full-intro').waitFor()
    assert.equal(await guide.getAttribute('href'), '/full-training/')
    await fits()
    if (!hosted && width === 320) {
      await page.getByText('Saved models (1)').click()
      await page.locator('.model-file').getByText('Inference').click()
      assert.equal(await page.locator('[aria-label="Inference model"]').inputValue(), 'saved')
    } else await mode('Inference').click()
    await page.locator('#query').waitFor()
    assert.equal(await guide.getAttribute('href'), '/inference/')
    assert.equal(await page.locator('#input-notice a[href$="#readme"]').count(), Number(hosted))
    assert.equal((await page.locator('#input-notice').innerText()).includes('Do not submit sensitive data'), hosted)
    assert.equal(await page.locator('textarea').nth(1).getAttribute('lang'), 'fr')
    await fits()
    await mode('Training').click()
    await page.locator('.overview').waitFor()
  }
  await page.goBack()
  await page.locator('#query').fill('private query')
  assert.equal(await page.locator('#query').getAttribute('lang'), null)
  await page.keyboard.press('ArrowRight')
  page.once('dialog', (d) => d.dismiss())
  await page.goForward()
  await page.waitForURL('**/?mode=inference#content')
  assert.equal(await page.locator('#query').inputValue(), 'private query')
  assert.deepEqual(posts, [])
  if (!hosted) assert.equal(await page.locator('[aria-label="Inference model"]').inputValue(), 'saved')
  await page.locator('.arrows .primary').click()
  await page.locator('.token-grid').waitFor()
  assert.equal(posts.length, 1)
  assert.equal(posts[0].query, 'private query')
  if (!hosted) assert.equal(posts[0].checkpoint, 'saved')
  assert.deepEqual(
    Object.keys(posts[0]).sort(),
    hosted ? ['passages', 'query'] : ['checkpoint', 'passages', 'query'],
  )
  assert(!page.url().includes('private'))
  page.once('dialog', (d) => d.accept())
  await page.goForward()
  await page.locator('.overview').waitFor()
  await page.reload()
  await page.locator('.overview').waitFor()
  for (let i = 1; i < 8; i++) {
    await page.locator('.step-menu').selectOption(String(i))
    await fits()
  }
  await page.getByText('Apply update').click()
  await page.getByText('Retry', { exact: true }).click()
  await page.getByText('Update 1 / 12').waitFor()
  assert.equal(updateAttempts, 2)
  await page.locator('[aria-label="Restart walkthrough"]').click()
  await page.locator('.reading-dialog .primary').click()
  await page.locator('.overview').waitFor()
  assert.equal(posts.length, 1)
  assert.deepEqual(errors, [])
  console.log(hosted ? 'hosted' : 'local', 'UI checks passed')
} finally {
  await browser.close()
  await server.close()
}
