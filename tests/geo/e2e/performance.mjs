import assert from 'node:assert/strict'
import axe from 'axe-core'

// Opt in: local rendering diagnostics. Fixture sizes do not measure API improvements or field CWV.
export async function measure(browser, open, origin) {
  const mobile = { width: 390, height: 844, isMobile: true, hasTouch: true }
  const network = { download: 200000, upload: 93750, latency: 150 }
  for (const [viewport, cpu, connection] of [
    [{ width: 1440, height: 900 }, 1, null], [mobile, 1, null], [mobile, 4, network],
  ]) {
    const samples = []
    let contrastFlags = []
    for (let i = 0; i < 3; i++) {
      const page = await open(viewport)
      await page.setCacheEnabled(false)
      await page.emulateCPUThrottling(cpu)
      await page.emulateNetworkConditions(connection)
      await page.evaluateOnNewDocument(() => {
        window.metrics = { lcp: null, cls: 0 }
        let start = 0, last = 0, sum = 0
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) window.metrics.lcp = entry.startTime
        }).observe({ type: 'largest-contentful-paint', buffered: true })
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            if (entry.hadRecentInput) continue
            if (!last || entry.startTime - last >= 1000 || entry.startTime - start >= 5000) {
              start = entry.startTime
              sum = 0
            }
            sum += entry.value
            last = entry.startTime
            window.metrics.cls = Math.max(window.metrics.cls, sum)
          }
        }).observe({ type: 'layout-shift', buffered: true })
      })
      await page.goto(origin)
      const next = '#root button[aria-label="Next Pair" i]:enabled'
      await page.waitForSelector(next, { visible: true })
      const ready = await page.evaluate(() => performance.now())
      await page.evaluate(() => document.fonts.ready.then(() => true))
      await page.waitForFunction(() => window.metrics.lcp !== null)
      const before = await page.$eval('#root', root => root.innerText)
      const initial = await page.evaluate(() => {
        const resources = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
        return {
          ...window.metrics,
          requests: resources.length,
          transfer: resources.reduce((n, r) => n + r.transferSize, 0),
          decoded: resources.reduce((n, r) => n + r.decodedBodySize, 0),
        }
      })
      await page.click(next)
      await page.waitForFunction(previous => document.querySelector('#root').innerText !== previous, {}, before)
      assert.ok(initial.lcp > 0)
      samples.push({ ...initial, pairControlReadyMs: ready })
      if (i === 0) {
        // Ignore looping signal animations; sample the settled state after the pair change.
        await page.evaluate(() => Promise.allSettled(document.getAnimations()
          .filter(animation => Number.isFinite(animation.effect?.getComputedTiming().endTime))
          .map(animation => animation.finished)).then(() => true))
        await page.addScriptTag({ content: axe.source })
        contrastFlags = await page.evaluate(async () => {
          const result = await window.axe.run(document, { runOnly: ['color-contrast'] })
          return result.violations.flatMap(rule => rule.nodes.map(node => node.target))
        })
      }
      await page.close()
    }
    const median = Object.fromEntries(Object.keys(samples[0]).map(key => [key,
      samples.map(sample => sample[key]).sort((a, b) => a - b)[1],
    ]))
    console.log(JSON.stringify({ browser: await browser.version(), viewport, cpu, connection, cache: false,
      api: 'synthetic', samples, median, contrastFlags }))
  }
}
