import { GRADE1 } from './grade1.js'
import { GRADE2 } from './grade2.js'
import { UNITS } from './bank.js'
import { TOPICS } from './topics.js'

/** 四册人教新起点《英语（一年级起点）》全部 24 个单元 */
export const TEXTBOOKS = [...GRADE1, ...GRADE2]

/** 书架上的四本教材（每册含 6 个原版单元 + 1 个「整册随机闯关」汇总题库） */
export const BOOKS = [...new Set(TEXTBOOKS.map(unit => unit.book))].map((title, idx) => {
  const units = TEXTBOOKS.filter(unit => unit.book === title)
  // 汇总本册全部真实课本单词（按英文去重）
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
    cover: `covers/book-${idx + 1}.jpg`,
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

/** 全部 5 个专项测试（颜色、动物、水果、餐桌食物、交通工具）统一放在一起 */
export const ALL_TOPICS = [
  ...TOPICS,
  ...UNITS.filter(unit => ['餐桌食物', '交通工具'].includes(unit.name))
]

/** 每题分值 */
export const POINTS_PER_QUESTION = 10
