import { GRADE1 } from './grade1.js'
import { GRADE2 } from './grade2.js'
import { GRADE3 } from './grade3.js'
import { PEP_BOOKS_DATA, PEP_COVERS } from './pep.js'
import { UNITS } from './bank.js'
import { TOPICS } from './topics.js'

export function senseId(word, zh) {
  return String(word).trim().toLowerCase() + '|' + String(zh).trim()
}

function withSenses(unit) {
  unit.words = unit.words.map(w => ({
    ...w, wordSenseId: senseId(w.word, w.zh),
    book: unit.book || '启蒙专项词库', unit: unit.name
  }))
  return unit
}

function buildBooks(unitList, coversByIndex) {
  return [...new Set(unitList.map(unit => unit.book))].map((title, idx) => {
    const units = unitList.filter(unit => unit.book === title).map(withSenses)
    const seen = new Set()
    const allWords = []
    for (const u of units) {
      for (const w of u.words) {
        if (!seen.has(w.wordSenseId)) {
          seen.add(w.wordSenseId)
          allWords.push(w)
        }
      }
    }
    return {
      title,
      cover: coversByIndex[idx],
      units,
      fullBookUnit: {
        name: '整册随机闯关',
        book: title,
        isFullBook: true,
        drawCount: 8,
        words: allWords
      }
    }
  })
}

/** 人教新起点《英语（一年级起点）》一～三年级（6 册 36 单元） */
const SL_BOOKS = buildBooks(
  [...GRADE1, ...GRADE2, ...GRADE3],
  [
    'covers/book-1.jpg',
    'covers/book-2.jpg',
    'covers/book-3.jpg',
    'covers/book-4.jpg',
    'covers/book-5.jpg',
    'covers/book-6.jpg'
  ]
)

/** 人教版 PEP《英语（三年级起点）》三～四年级（4 册 24 单元，含 Zoom / Zip / Chen Jie / Mike 体系） */
const PEP_BOOKS = buildBooks(PEP_BOOKS_DATA, [
  PEP_COVERS['pep-3a'],
  PEP_COVERS['pep-3b'],
  PEP_COVERS['pep-4a'],
  PEP_COVERS['pep-4b']
])

/** 书架可选教材版本列表 */
export const BOOK_SERIES = [
  {
    id: 'sl',
    label: '人教新起点',
    prefix: '人教新起点英语 · ',
    books: SL_BOOKS
  },
  {
    id: 'pep',
    label: '人教 PEP',
    prefix: '人教版（三年级起点）· ',
    books: PEP_BOOKS
  }
]

/** 第 6 个专项：「自然与天气」 */
const NATURE_WORDS = GRADE2.filter(u =>
  ['Unit 2 Weather', 'Unit 3 Seasons', 'Unit 5 In the Park'].includes(u.name)
)
  .flatMap(u => u.words)
  .filter(w => !['hot', 'warm', 'cool', 'cold'].includes(w.word))
  .map(({ word, zh, images }) => ({ word, zh, images }))

const NATURE_TOPIC = {
  name: '自然与天气',
  words: NATURE_WORDS
}

/** 全部 6 个专项测试（颜色、动物、水果、餐桌食物、交通工具、自然与天气） */
export const ALL_TOPICS = [
  ...TOPICS,
  ...UNITS.filter(unit => ['餐桌食物', '交通工具'].includes(unit.name)),
  NATURE_TOPIC
].map(withSenses)

export const QUIZ_UNITS = []
for (const series of BOOK_SERIES) {
  series.books.forEach((book, i) => {
    ;[...book.units, book.fullBookUnit].forEach((unit, j) => {
      unit.unitId = [series.id, i, unit.isFullBook ? 'full' : j].join('-')
      QUIZ_UNITS.push(unit)
    })
  })
}
ALL_TOPICS.forEach((topic, i) => {
  topic.unitId = 'topic-' + i
  QUIZ_UNITS.push(topic)
})

export const WORD_POOL = QUIZ_UNITS.filter(u => !u.isFullBook).flatMap(u => u.words)
export const questionCount = unit => Math.min(unit.drawCount || (unit.book ? unit.words.length : 8), unit.words.length)

/** 每题分值 */
export const POINTS_PER_QUESTION = 10
