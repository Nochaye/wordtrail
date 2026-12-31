import { WORD_POOL, questionCount } from '../data/index.js'

/** Fisher-Yates 洗牌，不修改原数组 */
export function shuffle(values) {
  const result = [...values]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

/**
 * 根据所选单元/整册/专项生成一轮题目：
 * - 单一课本单元：覆盖全部词条
 * - 整册随机闯关 / 专项练习：每次随机抽取固定题数（默认 8 题）
 * - 奇数序号为多选题（2 张正确图），偶数序号为单选题（1 张正确图）
 */
export function makeRound(unit) {
  const count = questionCount(unit)
  return shuffle(unit.words)
    .slice(0, count)
    .map((entry, index) => {
      const multi = index % 2 === 1
      const answers = shuffle(entry.images).slice(0, multi ? 2 : 1)
      const options = answers.map(image => ({ image, zh: entry.zh, correct: true }))
      const used = new Set(entry.images)
      const words = new Set([entry.word])
      function fill(pool) {
        for (const other of shuffle(pool)) {
          if (options.length === 4) break
          if (words.has(other.word)) continue
          const image = shuffle(other.images).find(img => !used.has(img))
          if (!image) continue
          options.push({ image, zh: other.zh, correct: false })
          used.add(image)
          words.add(other.word)
        }
      }
      fill(unit.words.filter(w => !entry.distractors || entry.distractors.includes(w.word)))
      if (options.length < 4) fill(WORD_POOL)
      return {
        entry,
        word: entry.word,
        zh: entry.zh,
        multi,
        example: entry.images.find(img => !answers.includes(img)) || answers[0],
        options: shuffle(options)
      }
    })
}

/** 判断学生勾选的选项集合是否与正确答案完全一致 */
export function matches(question, selectedSet) {
  return question.options.every((option, i) => option.correct === selectedSet.has(i))
}

/** 使用浏览器内置语音合成朗读英文单词 */
export function speakWord(word) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(word)
    utter.lang = 'en-US'
    utter.rate = 0.88
    window.speechSynthesis.speak(utter)
  } catch {
    // 忽略部分浏览器不支持语音合成的异常
  }
}
