import assert from 'node:assert/strict'
import test from 'node:test'
import examples from '../../../examples.json' with { type: 'json' }
import teacher from '../../../teacher.json' with { type: 'json' }
import home from '../../../geo/content/en/home.mjs'
import training from '../../../geo/content/en/training.mjs'
import inference from '../../../geo/content/en/inference.mjs'
import fullTraining from '../../../geo/content/en/full-training.mjs'
import methodology from '../../../geo/content/en/methodology.mjs'

const pages = [home, training, inference, fullTraining, methodology]

function section(page, id) {
  const match = page.sections.find((item) => item.id === id)
  assert.ok(match, `Missing ${id} in ${page.title}`)
  return match.html
}

test('English pages keep answers plain, headings distinct and source links explicit', () => {
  for (const key of ['title', 'description', 'h1', 'summary']) {
    assert.equal(new Set(pages.map((page) => page[key])).size, pages.length, key)
    for (const page of pages) {
      assert.ok(page[key].trim())
      assert.doesNotMatch(page[key], /[<>]/)
    }
  }
  for (const { sections, sources } of pages) {
    assert.equal(new Set(sections.map(({ id }) => id)).size, sections.length)
    for (const { id, heading, html } of sections) {
      assert.match(id, /^[a-z][a-z0-9-]*$/)
      assert.ok(heading.trim() && html.trim())
      assert.doesNotMatch(html, /<\/?(?:h[12]|script|iframe|style|img)\b|\son\w+=|javascript:/i)
      for (const [, href] of html.matchAll(/href="(https?:[^"]+)"/g)) {
        assert.ok(sources.some(({ url }) => url === href), `Unlisted source: ${href}`)
      }
    }
    for (const { label, url } of sources) {
      assert.ok(label.trim())
      assert.equal(new URL(url).protocol, 'https:')
    }
  }
})

test('home identifies both languages and quotes the first pre-training pair verbatim', () => {
  const example = section(home, 'worked-example')
  const { query, passage } = examples.pretrain[0]
  for (const [language, text] of [query, passage]) {
    assert.ok(example.includes(`<span lang="${language.toLowerCase()}">${text}</span>`))
  }
})

test('guided walkthroughs preserve the eight training and six inference steps', () => {
  for (const [page, id, count] of [[training, 'training-steps', 8], [inference, 'inference-steps', 6]]) {
    const list = section(page, id).match(/<ol>(.*?)<\/ol>/s)
    assert.ok(list)
    assert.equal(list[1].match(/<li>/g).length, count)
  }
})

test('inference distinguishes the viewer’s rejection limit from model card truncation', () => {
  const inputs = section(inference, 'inference-inputs')
  assert.match(inputs, /one to four candidate passages/)
  assert.match(inputs, /300 characters/)
  assert.match(inputs, /reject inputs longer than <strong>64 tokens/)
  assert.match(inputs, /truncation at <strong>512 tokens/)
})

test('the guided teacher disagreement is supported by Q1 and the P1/P2 logits', () => {
  const example = section(training, 'distillation')
  const [current, former] = examples.finetune
  assert.ok(example.includes(current.query[1]))
  assert.match(current.passage[1], /Brasília/)
  assert.match(former.passage[1], /Rio de Janeiro/)
  assert.ok(teacher.logits[0][1] > teacher.logits[0][0])
  assert.ok(training.sources.some(({ url }) => url === `https://huggingface.co/${teacher.model}`))
})

test('Full training separates hosted replay from local checkpoint saving', () => {
  assert.equal(examples.pretrain.length + examples.finetune.length, 8)
  assert.match(section(fullTraining, 'hosted-replay'), /Train 20 batches/)
  assert.match(fullTraining.summary, /discards the weights/)
  assert.match(section(fullTraining, 'local-checkpoints'), /\.e5-lab\/models\//)
})

test('methodology labels both axes and distinguishes the paper and three lab setups', () => {
  const table = section(methodology, 'comparison')
  assert.match(table, /<caption>[^<]+<\/caption>/)
  assert.equal(table.match(/<th scope="col">/g).length, 3)
  assert.equal(table.match(/<th scope="row">/g).length, 4)
  assert.match(table, /Hosted Full training/)
  assert.match(table, /Local Full training/)
})
