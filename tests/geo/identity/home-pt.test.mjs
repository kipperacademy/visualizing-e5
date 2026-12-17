import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import page from '../../../geo/content/pt-BR/home-pt.mjs'

const html = page.sections.map(section => section.html).join('\n')

test('the Portuguese home draft provides plain metadata and standalone sections for the renderer', () => {
  const ids = new Set()
  for (const { id, heading, html } of page.sections) {
    assert.match(id, /^[a-z][a-z0-9-]*$/)
    assert.ok(!ids.has(id), `duplicate section: ${id}`)
    ids.add(id)
    assert.ok(heading.trim() && html.trim())
    assert.doesNotMatch(html, /<(?:h[12]|main|script|iframe|form|img|style)\b|\son\w+\s*=/i)
  }
  for (const field of [page.title, page.description, page.h1, page.summary]) {
    assert.ok(field.trim())
    assert.doesNotMatch(field, /[<>]/)
  }
  assert.match(page.summary, /E5 Lab da Kipper Academy.*12 camadas.*384 números/)
})

test('the worked example matches the first training pair and marks each language', () => {
  const examples = JSON.parse(readFileSync(new URL('../../../examples.json', import.meta.url), 'utf8'))
  const { query, passage } = examples.pretrain[0]
  for (const [language, text] of [query, passage]) {
    assert.ok(html.includes(`<span lang="${language.toLowerCase()}">${text}</span>`))
  }
  assert.match(html, /interface.*em inglês/)
  assert.match(html, /Não envie dados sensíveis/)
  assert.match(html, /64 tokens.*512 tokens/)
})

test('launch links carry only the four supported modes and citations point to the reviewed sources', () => {
  const links = [...html.matchAll(/href="([^"]+)"/g)].map(match => match[1])
  const launches = ['pretrain', 'finetune', 'inference', 'full'].map(mode => `/?mode=${mode}#content`)
  const sources = [
    'https://arxiv.org/html/2402.05672v1',
    'https://huggingface.co/intfloat/multilingual-e5-small',
    'https://github.com/kipperacademy/visualizing-e5#readme',
  ]
  assert.deepEqual(new Set(links), new Set([...launches, ...sources]))
  assert.deepEqual(new Set(page.sources.map(source => source.url)), new Set(sources))
  for (const source of page.sources) assert.ok(source.label.trim())
})
