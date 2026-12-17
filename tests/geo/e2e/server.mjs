import { once } from 'node:events'
import { readFile, realpath } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2', '.txt': 'text/plain', '.xml': 'application/xml',
}

// Only the fields consumed by Overview, Batch and Tokens. Not a model or a numeric oracle.
function run(pairs, inference = false) {
  const trace = ([language, text]) => ({
    language, text, vector: Array(384).fill(0), tokens: ['<s>', 'test', '</s>'], ids: [0, 1, 2],
  })
  const queries = pairs.map(pair => trace(pair.query))
  const passages = pairs.map(pair => trace(pair.passage))
  return {
    traces: [...(inference ? queries.slice(0, 1) : queries), ...passages],
    scores: Array(inference ? 1 : pairs.length).fill(Array(pairs.length).fill(0)),
    training: inference ? undefined : { history: [0], mining: [] },
  }
}

export async function serve() {
  const dist = await realpath('dist')
  const examples = JSON.parse(await readFile('examples.json', 'utf8'))
  const models = ['fixture']
  const state = { unavailable: false, requests: [], allowInference: false, unexpected: [] }
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1')
    const path = url.pathname
    if (path.startsWith('/api/')) {
      const send = (data, status = 200) => res.writeHead(status, {
        'Content-Type': 'application/json', 'Cache-Control': 'no-store',
      }).end(JSON.stringify(data))
      state.requests.push(`${req.method} ${path}`)
      if (req.method === 'POST' && path === '/api/inference' && state.allowInference) {
        state.allowInference = false
        return send(run(examples.pretrain.slice(0, 3), true))
      }
      if (req.method === 'GET') {
        if (state.unavailable) return send({ detail: 'API unavailable' }, 503)
        const stage = /^\/api\/training\/(pretrain|finetune)$/.exec(path)?.[1]
        if (stage && url.searchParams.get('updates') === '0') return send(run(examples[stage]))
        if (path === '/api/full/models') return send(models)
        if (path === '/api/full') return send({
          models, run: null, datasets: [{
            id: 'fixture', name: 'Fixture', ready: true, pairs: 8, size: 0, task: 'QA', source: '/',
          }],
        })
      }
      state.unexpected.push(req.method)
      return send({}, 503)
    }
    try {
      const file = await realpath(resolve(dist, '.' + decodeURIComponent(path), path.endsWith('/') ? 'index.html' : ''))
      if (!file.startsWith(dist + sep)) throw new Error('Not a dist file')
      const data = await readFile(file)
      res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(data)
    } catch {
      res.writeHead(404).end()
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return { state, origin: `http://127.0.0.1:${server.address().port}`, close: () => server.close() }
}
