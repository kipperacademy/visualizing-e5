import { readFileSync } from 'node:fs'
import { origin, routes } from '../routes.mjs'
import { discoveryFiles } from '../discovery.mjs'
import { renderDocument } from './render.mjs'
import home from '../content/en/home.mjs'
import training from '../content/en/training.mjs'
import inference from '../content/en/inference.mjs'
import fullTraining from '../content/en/full-training.mjs'
import methodology from '../content/en/methodology.mjs'
import portuguese from '../content/pt-BR/home-pt.mjs'

const content = { home, training, inference, 'full-training': fullTraining, methodology, 'home-pt': portuguese }

export function publishedPages(manifest, copy) {
  const seen = new Set()
  return manifest.filter(route => route.published).map(route => {
    const { key, path } = route
    if (!/^\/(?:[a-z0-9-]+\/)?$/.test(path)) throw new Error(`Invalid guide path: ${path}`)
    if (seen.has(key) || seen.has(path)) throw new Error(`Duplicate guide: ${key} ${path}`)
    seen.add(key).add(path)
    const page = copy[key]
    if (!page?.title || !page.description || !page.h1 || !page.summary || !page.sections?.length || !page.sources?.length) {
      throw new Error(`Incomplete guide: ${key}`)
    }
    for (const { id, heading, html } of page.sections) {
      if (!/^[a-z][a-z0-9-]*$/.test(id) || !heading || !html || /<(script|iframe|h[12])\b/i.test(html)) {
        throw new Error(`Invalid section: ${key} ${id}`)
      }
    }
    return { ...page, ...route }
  })
}

// Reviewed fragments use quoted attributes. H also checks the parsed, built DOM independently.
export function validateLinks(documents) {
  const anchors = new Map()
  for (const [path, html] of documents) {
    const ids = [...html.matchAll(/\sid=["']([^"']+)["']/g)].map(match => match[1])
    if (new Set(ids).size !== ids.length) throw new Error(`Duplicate ID on ${path}`)
    anchors.set(path, new Set(ids))
  }
  for (const [path, html] of documents) {
    for (const [, href] of html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/gi)) {
      const url = new URL(href, origin + path)
      if (url.origin !== origin) continue
      const ids = anchors.get(url.pathname)
      if (!ids || (url.hash && !ids.has(url.hash.slice(1)))) throw new Error(`Broken link ${href} on ${path}`)
    }
  }
}

// Use one template and one route inventory for dev, the hosted build and Python StaticFiles.
// Only the root goes through Vite's React entry transformation.
export function guides() {
  const pages = publishedPages(routes, content)
  const files = discoveryFiles({ pages, origin })
  const documents = new Map()
  const style = '<link rel="stylesheet" href="/guides.css">'
  let noindex = true
  return {
    name: 'e5-guides',
    configResolved(config) {
      noindex = config.command === 'serve' || config.mode !== 'hosted' || process.env.VERCEL_ENV === 'preview'
      const template = readFileSync('index.html', 'utf8')
      for (const page of pages) {
        const html = renderDocument(template, page, pages, noindex)
        documents.set(page.path, html.replace('</head>', `${style}</head>`))
      }
      validateLinks(documents)
      documents.delete('/') // Vite owns the interactive entry point.
    },
    transformIndexHtml: {
      order: 'pre',
      handler(template) {
        const home = pages.find(page => page.path === '/')
        return renderDocument(template, home, pages, noindex)
          .replace('</head>', `${style}</head>`)
          .replace('</body>', '<script type="module" src="/src/main.tsx"></script></body>')
      },
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!['GET', 'HEAD'].includes(req.method)) return next()
        const [path, search] = req.url.split(/\?(.*)/s)
        if (documents.has(`${path}/`)) {
          res.writeHead(308, { Location: `${path}/${search ? `?${search}` : ''}` }).end()
          return
        }
        const file = path.slice(1)
        const guide = documents.get(path)
        if (!guide && !Object.hasOwn(files, file)) return next()
        const mime = guide ? 'text/html' : file.endsWith('.xml') ? 'application/xml' : 'text/plain'
        res.setHeader('Content-Type', `${mime}; charset=utf-8`)
        res.end(guide ?? files[file])
      })
    },
    generateBundle() {
      for (const [path, source] of documents) {
        this.emitFile({ type: 'asset', fileName: `${path.slice(1)}index.html`, source })
      }
      for (const [fileName, source] of Object.entries(files)) this.emitFile({ type: 'asset', fileName, source })
    },
  }
}
