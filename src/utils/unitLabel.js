export function formatUnitShortLabel(unit, fallbackContext = '') {
  if (!unit) return fallbackContext.slice(0, 12) || '单词闯关'

  const book = String(unit.book || '')
  const name = String(unit.name || '')

  // 专项模式
  if (!book || book.includes('专项')) {
    const clean = name.replace(/专项$/, '').trim()
    return clean ? `${clean}专项` : '专项闯关'
  }

  // 解析教材前缀（PEP / 新起点省略前缀更清爽）
  const isPep = /PEP/i.test(book)
  const gradeMap = { '一': '一', '二': '二', '三': '三', '四': '四', '五': '五', '六': '六' }
  const gradeMatch = book.match(/([一二三四五六])年级/)
  const termMatch = book.match(/(上|下)册/)
  const shortBook = gradeMatch && termMatch
    ? `${isPep ? 'PEP' : ''}${gradeMap[gradeMatch[1]]}${termMatch[1]}`
    : book.slice(0, 6)

  // 解析单元号（Unit 1 -> U1）或整册随机
  const unitMatch = name.match(/Unit\s*(\d+)/i)
  if (unitMatch) {
    return `${shortBook} U${unitMatch[1]}`
  }
  if (name.includes('整册')) {
    return `${shortBook} 整册`
  }
  return `${shortBook} ${name.slice(0, 6)}`.trim()
}
