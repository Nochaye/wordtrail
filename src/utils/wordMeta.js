import { WORD_POOL, senseId } from '../data/index.js'

export function lookupWordMeta(word, zh, book, unit) {
  const matches = WORD_POOL.filter(w => w.word.toLowerCase() === word.toLowerCase() && (!zh || w.zh === zh))
  return matches.find(w => w.book === book && w.unit === unit) || matches[0]
}

export function normalizeWord(raw) {
  const word = raw.word.trim()
  const book = raw.book || raw.bookName
  const unit = raw.unit || raw.unitName
  const meta = lookupWordMeta(word, raw.zh, book, unit)
  const zh = raw.zh || meta?.zh || word
  return {
    word, zh, wordSenseId: senseId(word, zh),
    book: book || meta?.book || '本地练习', unit: unit || meta?.unit || '单词闯关',
    images: meta?.images || raw.images || ['art/g1/om-1f4d6.svg', 'art/g1/tw-1f4d6.svg'],
    mastered: Boolean(raw.mastered), wrongCount: Number(raw.wrongCount) || 1,
    updatedAt: Date.parse(raw.lastWrongAt) || Number(raw.updatedAt) || 0
  }
}
