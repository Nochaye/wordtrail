import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { QUIZ_UNITS, BOOK_SERIES, WORD_POOL, questionCount } from '../src/data/index.js'
import { AVATARS, avatarFor } from '../src/data/avatars.js'
import { makeRound } from '../src/utils/quiz.js'

function check(q) {
  assert.equal(new Set(q.options.map(o => o.image)).size, 4)
  assert.equal(q.options.filter(o => o.correct).length, q.multi ? 2 : 1)
  for (const o of q.options) assert.equal(q.entry.images.includes(o.image),o.correct)
}

test('all units, full books and topics use four distinct pictures, also with the reported seed', () => {
  const random = Math.random
  let seed = 42
  Math.random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296)
  try {
    for (let i=0;i<125;i++) makeRound(BOOK_SERIES[1].books[3].fullBookUnit).forEach(check)
    for (const unit of QUIZ_UNITS) {
      assert.equal(makeRound(unit).length, questionCount(unit))
      assert.equal(new Set(unit.words.map(w => w.wordSenseId)).size, unit.words.length)
      const full = { ...unit, drawCount:unit.words.length }
      for (let i=0;i<8;i++) makeRound(full).forEach(check)
      for (const word of unit.words) {
        for (const img of word.images) assert.ok(existsSync('public/' + img),img)
      }
    }
  } finally { Math.random = random }
})

test('special training tests only the original sense and keeps its source, excluding shared target art', () => {
  const item = WORD_POOL.find(w => w.word === 'pencil')
  const round = makeRound({ book:'错词本', words:[item] })
  assert.equal(round.length,1)
  assert.equal(round[0].entry,item)
  check(round[0])
  makeRound({ words:[item,{...item,word:'other'}] }).forEach(check)
  for (const word of ['orange','music']) {
    const a = WORD_POOL.filter(w => word === 'music' ? ['music room','music class'].includes(w.word) : w.word === word)
    assert.equal(new Set(a.map(w => w.wordSenseId)).size,2)
    for (const x of a) for (const y of a) if (x.zh !== y.zh) assert.ok(!x.images.some(img => y.images.includes(img)))
  }
})

test('all 38 avatars and fallback are local assets', () => {
  assert.equal(new Set(AVATARS.map(a => a.id)).size,38)
  for (const a of AVATARS) {
    assert.equal(avatarFor(a.image),a)
    assert.equal(avatarFor(a.id),a)
    assert.ok(existsSync('public/' + a.image),a.image)
  }
  assert.equal(avatarFor('missing'),AVATARS[0])
})
