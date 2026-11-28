import { GRADE1 } from './grade1.js'
import { GRADE2 } from './grade2.js'
import { UNITS } from './bank.js'
import { TOPICS } from './topics.js'

/** 四册人教新起点《英语（一年级起点）》全部 24 个单元 */
export const TEXTBOOKS = [...GRADE1, ...GRADE2]

/** 书架上的四本教材（含对应封面图） */
export const BOOKS = [...new Set(TEXTBOOKS.map(unit => unit.book))].map((title, idx) => ({
  title,
  cover: `covers/book-${idx + 1}.jpg`,
  units: TEXTBOOKS.filter(unit => unit.book === title)
}))

/** 颜色、动物、水果三个跨年级专项 */
export { TOPICS }

/** 「更多练习」中的补充单元（餐桌食物、交通工具） */
export const EXTRA_UNITS = UNITS.filter(unit => ['餐桌食物', '交通工具'].includes(unit.name))

/** 每题分值 */
export const POINTS_PER_QUESTION = 10
