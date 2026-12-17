import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
import { origin as canonicalOrigin, routes } from '../../../geo/routes.mjs'
import { measure } from './performance.mjs'
import { serve } from './server.mjs'

const executablePath = [process.env.CHROME_PATH, process.env.PUPPETEER_EXECUTABLE_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find(path => path && existsSync(path))
assert.ok(executablePath, 'Set CHROME_PATH to the system Chrome executable')
const published = routes.filter(route => route.published)
const desktop = { width: 1440, height: 900 }
const pages = new Map()
for (const { path, key } of published) {
  pages.set(path, (await import(`../../../geo/content/en/${key}.mjs`)).default)
}
const browser = await puppeteer.launch({ executablePath, headless: true, args: [
  '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
] })
const errors = []
let server

async function open(viewport = desktop) {
  const page = await browser.newPage()
  page.setDefaultTimeout(10000)
  await page.setViewport(viewport)
  await page.setRequestInterception(true)
  page.on('request', request => {
    const url = new URL(request.url())
    if (url.origin === server.origin || url.protocol === 'data:' || url.protocol === 'blob:') {
      return request.continue()
    }
    errors.push(`Blocked off-server ${request.resourceType()}`)
    return request.abort()
  })
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if (response.status() >= 400 && !new URL(response.url()).pathname.startsWith('/api/')) {
      errors.push(`${response.status()} loading ${response.request().resourceType()}`)
    }
  })
  return page
}

async function visit(page, path) {
  const response = await page.goto(server.origin + path)
  assert.equal(response.status(), 200, path)
  assert.match(response.headers()['content-type'], /^text\/html/)
}

async function shell(page, path = '/') {
  const content = pages.get(path)
  const result = await page.evaluate(() => {
    const all = selector => Array.from(document.querySelectorAll(selector))
    return {
      titleCount: all('head title').length,
      canonical: all('link[rel=canonical]').map(link => link.href),
      descriptions: all('meta[name=description]').map(meta => meta.content),
      main: all('main,[role=main]').length,
      contentTargets: all('#content').length,
      positiveTabindex: all('[tabindex]').filter(el => el.tabIndex > 0).length,
      headings: all('h1,h2,h3,h4,h5,h6').map(h => h.tagName),
      h1: all('h1').map(h => h.innerText.trim()),
      copy: document.body.innerText.replace(/\s+/g, ' '),
      links: all('a[href]').filter(a => a.getClientRects().length).map(a => a.href),
      overflow: document.documentElement.scrollWidth - innerWidth,
      missingAlt: all('img:not([alt])').length,
      language: document.documentElement.lang,
    }
  })
  assert.equal(result.titleCount, 1, path)
  assert.deepEqual(result.canonical, [canonicalOrigin + path])
  assert.deepEqual(result.descriptions, [content.description])
  assert.equal(result.main, 1)
  assert.equal(result.positiveTabindex, 0, 'Do not override natural tab order')
  assert.equal(result.headings[0], 'H1')
  const normalize = text => text.replace(/\s+/g, ' ').trim().toLowerCase()
  const copy = normalize(result.copy)
  assert.deepEqual(result.h1.map(normalize), [normalize(content.h1)])
  assert.ok(copy.includes(normalize(content.h1)), `${path} hidden H1`)
  assert.equal(copy.split(normalize(content.summary)).length, 2, `${path} answer missing or duplicated`)
  for (const section of content.sections) assert.ok(copy.includes(normalize(section.heading)), `${path} ${section.id}`)
  for (const source of content.sources) assert.ok(result.links.includes(new URL(source.url, page.url()).href), source.url)
  assert.ok(result.overflow <= 1, `${path} overflow by ${result.overflow}px`)
  assert.equal(result.missingAlt, 0)
  assert.equal(result.language, 'en')
  if (path === '/') {
    assert.equal(result.contentTargets, 1)
    assert.match(copy, /why is the sky blue\?/)
    for (const guide of pages.keys()) {
      if (guide !== '/') assert.ok(result.links.includes(server.origin + guide), guide)
    }
  }
}

// Match controls by their accessible labels or button text rather than CSS classes/layout.
async function control(page, name, selected = false) {
  const match = await page.waitForFunction((pattern, selected) => {
    const matches = new RegExp(pattern, 'i')
    return [...document.querySelectorAll('#root button,#root a')].find(el => {
      const label = (el.getAttribute('aria-label') || el.textContent).trim().replace(/^\d+\s*/, '')
      const active = el.getAttribute('aria-pressed') === 'true' || el.hasAttribute('aria-current')
      return matches.test(label) && el.getClientRects().length && !el.disabled && (!selected || active)
    })
  }, {}, name.source, selected).catch(error => {
    throw new Error(`Missing ${selected ? 'selected ' : ''}control ${name}`, { cause: error })
  })
  return match
}

async function press(page, name) {
  const button = await control(page, name)
  await button.focus()
  await page.keyboard.press('Enter')
  return button
}

const modes = {
  pretrain: /^pre[- ]?training$/i, finetune: /^fine[- ]?tuning$/i,
  inference: /^inference$/i, full: /^full training$/i,
}
async function mode(page, expected, checkURL = true) {
  await control(page, modes[expected], true)
  if (checkURL) assert.equal(new URL(page.url()).search, '?mode=' + expected)
  const guide = { pretrain: 'training', finetune: 'training', inference: 'inference', full: 'full-training' }[expected]
  await page.waitForFunction(path => [...document.querySelectorAll('#root a[href]')]
    .some(a => a.pathname === path && a.getClientRects().length), {}, `/${guide}/`)
  await shell(page)
}

async function keyboardJump(page) {
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press('Tab')
    if (await page.evaluate(() => document.activeElement.matches('a[href="#content"],a[href="/#content"]'))) {
      await Promise.all([page.waitForNavigation(), page.keyboard.press('Enter')])
      assert.equal(new URL(page.url()).hash, '#content')
      return
    }
  }
  assert.fail('No early keyboard jump to #content')
}

async function modal(page, name, paper = false) {
  const opener = await press(page, name)
  await page.waitForSelector('dialog:modal', { visible: true })
  if (paper) await page.waitForSelector('dialog:modal a[href*="/methodology/"]', { visible: true })
  await page.keyboard.press('Escape')
  await page.waitForFunction(button => !document.querySelector('dialog:modal') && document.activeElement === button, {}, opener)
}

async function staticPages(viewport) {
  const page = await open(viewport)
  await page.setJavaScriptEnabled(false)
  for (const path of pages.keys()) {
    await visit(page, path)
    await shell(page, path)
    if (path === '/') {
      assert.equal(await page.$eval('#content > #root', root => root.childElementCount), 0)
      await keyboardJump(page)
    }
  }
  await page.close()
}

async function failedBundle() {
  const page = await open()
  const session = await page.createCDPSession()
  await session.send('Network.enable')
  await session.send('Network.setBlockedURLs', { urls: ['*/assets/*.js'] })
  await visit(page, '/')
  await shell(page)
  assert.equal(await page.$('#root > *'), null)
  await page.waitForSelector('.guide-fallback a[href="#worked-example"]', { visible: true })
  await page.close()
}

async function guides() {
  const page = await open()
  const launches = []
  for (const path of pages.keys()) {
    if (path === '/') continue
    await visit(page, path)
    await shell(page, path)
    assert.equal(await page.$('#root'), null)
    const links = await page.$$eval('a[href]', anchors => anchors.filter(a =>
      a.pathname === '/' && a.hash === '#content' && a.getClientRects().length).map(a => a.href))
    if (path !== '/methodology/') assert.ok(links.length, path)
    for (const url of new Set(links)) launches.push([path, url])
  }
  assert.deepEqual(server.state.requests, [], 'Static pages must not initialize the API')
  for (const [path, url] of launches) {
    const expected = new URL(url).searchParams.get('mode')
    if (!expected) continue
    await visit(page, path)
    const link = await page.waitForFunction(url => [...document.links].find(a => a.href === url), {}, url)
    await Promise.all([page.waitForNavigation(), link.click()])
    await mode(page, expected)
    await page.goBack()
    assert.equal(page.url(), server.origin + path)
  }
  await page.close()
}

async function unavailable() {
  const page = await open()
  server.state.unavailable = true
  await visit(page, '/')
  await page.waitForSelector('#root [role="alert"]', { visible: true })
  await mode(page, 'pretrain', false)
  await keyboardJump(page)
  await modal(page, /^help$/)
  await modal(page, /technical report|^paper$/, true)
  server.state.unavailable = false
  await press(page, /retry/)
  await control(page, /^next pair$/)
  assert.equal(await page.$('#root [role="alert"]'), null)
  await modal(page, /learn more|step details/)
  await modal(page, /^focus mode$/)
  await press(page, /auto[- ]?play/)
  await press(page, /^pause$/)
  const before = page.url()
  await page.keyboard.press('ArrowRight')
  await page.waitForSelector('#root [aria-current="step"]', { visible: true })
  await page.waitForFunction(() => !document.querySelector('#root [aria-label="Next Pair" i]'))
  assert.equal(page.url(), before)
  await press(page, /restart walkthrough|reset/)
  await control(page, /^next pair$/)
  await press(page, modes.finetune)
  await mode(page, 'finetune')
  await control(page, /^next pair$/)
  await press(page, modes.inference)
  await mode(page, 'inference')
  const copied = page.url()
  await page.goBack()
  await mode(page, 'finetune')
  await page.goForward()
  await mode(page, 'inference')
  await page.reload()
  await mode(page, 'inference')
  await page.close()
  return copied
}

async function interactive(copied) {
  const page = await open()
  await page.goto(copied)
  await mode(page, 'inference')
  await page.waitForSelector('#root textarea', { visible: true })
  const local = server.state.requests.includes('GET /api/full/models')
  if (process.env.GEO_EXPECT_BUILD) assert.equal(local ? 'local' : 'hosted', process.env.GEO_EXPECT_BUILD)
  const model = '#root select[aria-label="Inference model" i]'
  if (local) {
    await page.waitForSelector(model, { visible: true })
    assert.deepEqual(await page.select(model, 'fixture'), ['fixture'])
  } else {
    assert.equal(await page.$(model), null)
    assert.match(await page.$eval('#root', el => el.innerText), /sensitive|private|personal/i)
  }
  await page.type('#root textarea', 'test')
  assert.equal(page.url(), copied, 'Inputs must never enter the URL')
  const edited = await page.$eval('#root textarea', el => el.value)
  let warned = false
  page.once('dialog', async dialog => {
    warned = dialog.type() === 'confirm'
    await dialog.dismiss()
  })
  await press(page, modes.full)
  assert.ok(warned, 'Switching modes must confirm before discarding edited text')
  assert.equal(page.url(), copied)
  assert.equal(await page.$eval('#root textarea', el => el.value), edited)
  assert.deepEqual(server.state.unexpected, [], 'Automatic POST or unrecognized API')
  server.state.allowInference = true
  await press(page, /run inference/)
  await page.waitForSelector('#root [aria-label="Text to inspect" i]', { visible: true })
  assert.equal(server.state.allowInference, false)
  assert.equal(page.url(), copied)
  await page.close()

  const full = await open()
  await visit(full, '/?mode=bogus#content')
  await mode(full, 'pretrain', false)
  await press(full, modes.full)
  await mode(full, 'full')
  if (local) {
    await modal(full, /saved models/)
    await control(full, /initialize model/)
    await full.click('#root input[type=checkbox]')
    assert.equal(await full.$eval('#root input[type=checkbox]', box => box.checked), false)
  } else {
    await control(full, /train.*batch/)
    await press(full, /^next pair$/)
    assert.equal(await full.$('#root input[type=checkbox]'), null)
  }
  await full.close()
  console.log(`PASS ${local ? 'local' : 'hosted'} controls, launch, history, keyboard, dialogs, 503/retry`)
}

async function mobile(viewport) {
  const page = await open(viewport)
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' },
    { name: 'prefers-color-scheme', value: 'light' }])
  const firstRequest = server.state.requests.length
  await visit(page, '/?mode=pretrain#content')
  await control(page, /^next pair$/)
  assert.deepEqual(server.state.requests.slice(firstRequest), ['GET /api/training/pretrain'])
  await mode(page, 'pretrain')
  for (const theme of ['light', 'dark', 'system']) {
    await page.click(`#root input[type=radio][value="${theme}"]`)
    await page.waitForFunction(theme => document.documentElement.dataset.theme === theme,
      {}, theme === 'system' ? 'light' : theme)
  }
  for (const next of ['finetune', 'inference', 'full']) {
    const button = await control(page, modes[next])
    const box = await button.boundingBox()
    assert.ok(box.width >= 24 && box.height >= 24, `Small mode touch target: ${next}`)
    await button.tap()
    await mode(page, next)
  }
  await page.close()
}

try {
  server = await serve()
  const phones = [390, 320].map(width => ({ width, height: 844, isMobile: true, hasTouch: true }))
  for (const size of [desktop, ...phones]) await staticPages(size)
  await failedBundle()
  await guides()
  console.log('PASS static pages without JS, standalone guides and launches')
  await interactive(await unavailable())
  for (const size of phones) await mobile(size)
  console.log('PASS mobile 390/320 and themes')
  if (process.env.GEO_PERF === '1') await measure(browser, open, server.origin)
  assert.deepEqual(server.state.unexpected, [], 'Automatic POST or unrecognized API')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server?.close()
}
