import { GRADE1 } from './grade1.js'
import { GRADE2 } from './grade2.js'
import { GRADE3 } from './grade3.js'
import { UNITS } from './bank.js'
import { TOPICS } from './topics.js'

/** 六册人教新起点《英语（一年级起点）》一～三年级全部 36 个单元 */
export const TEXTBOOKS = [...GRADE1, ...GRADE2, ...GRADE3]

const BOOK_COVERS = [
  'covers/book-1.jpg',
  'covers/book-2.jpg',
  'covers/book-3.jpg',
  'covers/book-4.jpg',
  'covers/book-5.jpg',
  'covers/book-6.jpg'
]

/** 书架上的六本教材（每册含 6 个原版单元 + 1 个「整册随机闯关」汇总题库） */
export const BOOKS = [...new Set(TEXTBOOKS.map(unit => unit.book))].map((title, idx) => {
  const units = TEXTBOOKS.filter(unit => unit.book === title)
  const seen = new Set()
  const allWords = []
  for (const u of units) {
    for (const w of u.words) {
      if (!seen.has(w.word)) {
        seen.add(w.word)
        allWords.push(w)
      }
    }
  }
  return {
    title,
    cover: BOOK_COVERS[idx] || `covers/book-${idx + 1}.svg`,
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

/** 第 6 个专项：「自然与天气」（汇集二年级真实课本中的天气、四季与公园自然词，手机端正好凑齐 2×3 对称网格） */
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

/** 全部 6 个专项测试（颜色、动物、水果、餐桌食物、交通工具、自然与天气），手机端 2×3、电脑端 3×2 / 6×1 完美对称 */
export const ALL_TOPICS = [
  ...TOPICS,
  ...UNITS.filter(unit => ['餐桌食物', '交通工具'].includes(unit.name)),
  NATURE_TOPIC
]

/** 每题分值 */
export const POINTS_PER_QUESTION = 10
