import assert from 'node:assert/strict'
import test from 'node:test'
import { identity } from '../../../geo/identity.mjs'

test('identity exposes only the verified publisher and processing notice', () => {
  assert.deepEqual(Object.keys(identity).sort(), ['dataNotice', 'publisher'])
  assert.deepEqual(identity.publisher, {
    name: 'Kipper Academy',
    url: 'https://www.kipperacademy.com.br/',
    id: 'https://labs.e5.kipperacademy.com.br/#publisher',
  })
})

test('the pre-submit notice describes the hosted inputs, risk and local alternative', () => {
  const { dataNotice } = identity
  assert.match(dataNotice, /hosted inference.*question.*passages.*E5 Lab server/i)
  assert.match(dataNotice, /do not submit sensitive data/i)
  assert.match(dataNotice, /locally.*your own computer/i)
  assert.doesNotMatch(dataNotice, /[<>]|\b(logged|stored|retained|deleted|no-store)\b/i)
})
