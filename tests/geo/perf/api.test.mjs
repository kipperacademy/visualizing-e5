import assert from 'node:assert/strict'
import test from 'node:test'
import { build } from 'vite'

async function client(mode) {
  const [bundle] = await build({
    configFile: false,
    mode,
    logLevel: 'silent',
    build: { write: false, lib: { entry: 'src/api.ts', formats: ['es'] } },
  })
  return import('data:text/javascript;base64,' + Buffer.from(bundle.output[0].code).toString('base64'))
}

const hosted = await client('hosted')
const local = await client('production')
const path = 'training/pretrain?updates=1'
const trace = {
  tokens: ['a', 'b'],
  vector: [1, 0, 0],
  hidden: [[-0, 2 ** -149, -3.5], [1, Math.fround(0.1), 3]],
  attention: [[[0, 1], [0.25, 0.75]], [[1, 0], [0.5, 0.5]]],
}

function pack(matrix) {
  const values = matrix.flat()
  const bytes = Buffer.alloc(values.length * 4)
  values.forEach((value, i) => bytes.writeFloatLE(value, 4 * i))
  return bytes.toString('base64')
}

const packed = { ...trace, hidden: pack(trace.hidden), attention: trace.attention.map(pack) }

test('hosted GET preserves every row, layer and pair even with reversed completion order', async (t) => {
  const pending = []
  t.mock.method(globalThis, 'fetch', (url, options) => new Promise((resolve) => {
    pending.push({ url, options, resolve })
  }))
  const controller = new AbortController()
  const first = hosted.request(path, controller.signal)
  const second = hosted.request('training/finetune')
  assert.equal(pending.length, 2)
  assert.equal(pending[0].url, '/api/' + path + '&encoding=f32le')
  assert.equal(pending[0].options.signal, controller.signal)
  assert.equal(pending[1].url, '/api/training/finetune?encoding=f32le')
  const scores = [[1, 0]]
  pending[1].resolve(Response.json({ encoding: 'f32le', scores, traces: [packed, { ...packed, text: 'b' }] }))
  assert.deepEqual(await second, { scores, traces: [trace, { ...trace, text: 'b' }] })
  pending[0].resolve(Response.json({ encoding: 'f32le', traces: [packed] }))
  assert.deepEqual(await first, { traces: [trace] })
})

test('failed or truncated responses can be retried against an older plain-JSON server', async (t) => {
  const plain = { traces: [{ hidden: [[1]], attention: [[[1]]] }] }
  const replies = [
    Response.json({ detail: 'Unavailable' }, { status: 503 }),
    Response.json({ encoding: 'f32le', traces: [{ ...packed, hidden: '' }] }),
    Response.json(plain),
  ]
  t.mock.method(globalThis, 'fetch', async () => replies.shift())
  await assert.rejects(hosted.request(path), /Unavailable/)
  await assert.rejects(hosted.request(path), /Incomplete training data/)
  assert.deepEqual(await hosted.request(path), plain)
})

test('local training and hosted POSTs do not negotiate compact data', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ scores: [[1]] }))
  await local.request(path)
  assert.equal(fetch.mock.calls[0].arguments[0], '/api/' + path)
  const body = { query: 'Example', passages: ['Answer'] }
  assert.deepEqual(await hosted.request('inference', undefined, body), { scores: [[1]] })
  const [url, options] = fetch.mock.calls[1].arguments
  assert.equal(url, '/api/inference')
  assert.equal(options.method, 'POST')
  assert.deepEqual(JSON.parse(options.body), body)
})
