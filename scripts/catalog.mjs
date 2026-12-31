import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { QUIZ_UNITS, questionCount } from '../src/data/index.js'
import { AVATARS } from '../src/data/avatars.js'
import { formatUnitShortLabel } from '../src/utils/unitLabel.js'

const units = Object.fromEntries(QUIZ_UNITS.map(unit => [unit.unitId, {
  label: formatUnitShortLabel(unit),
  context: [unit.book, unit.name].filter(Boolean).join(' · '),
  count: questionCount(unit),
  words: Object.fromEntries(unit.words.map(w => [w.wordSenseId, w.images]))
}]))
const avatars = AVATARS.map(({ id, image, rarity }) => ({ id, image, rarity }))
const version = createHash('sha256').update(JSON.stringify({ units, avatars })).digest('hex').slice(0, 16)
const outputs = [
  ['../backend/src/main/resources/quiz-catalog.json', JSON.stringify({ version, units, avatars })],
  ['../src/data/catalogVersion.js', "export const CATALOG_VERSION = '" + version + "'"]
]
for (const [path, content] of outputs) {
  const url = new URL(path, import.meta.url)
  if (process.argv.includes('--check')) {
    if (readFileSync(url, 'utf8').trim() !== content) throw Error('题库已变更，请运行 npm run catalog')
  } else writeFileSync(url, content + '\n')
}
