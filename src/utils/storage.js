import { scopedStore } from './session.js'
import { TAROT_CARDS, NORMAL_CARDS, RARE_CARDS } from '../data/tarot.js'

export const rewardStore = scopedStore('rewards', saved => ({
  revision: saved?.revision ?? -1,
  yellowStars: Number(saved?.yellowStars) || 0,
  rainbowStars: Number(saved?.rainbowStars) || 0,
  collection: saved?.collection && typeof saved.collection === 'object' ? saved.collection : {}
}))

/**
 * 闯关完成发放星星奖励：
 * - 普通黄色星星：做完就有！基础 +1 颗；得分率 >= 60% 共 +2 颗；>= 80% 共 +3 颗
 * - 彩色星星：满分（100%）额外奖励 +1 颗！
 */
export function grantQuizReward(score, maxScore) {
  const ratio = maxScore > 0 ? score / maxScore : 0
  let yellowEarned = 1
  if (ratio >= 0.8) yellowEarned = 3
  else if (ratio >= 0.6) yellowEarned = 2

  const rainbowEarned = maxScore > 0 && score === maxScore ? 1 : 0

  rewardStore.yellowStars += yellowEarned
  rewardStore.rainbowStars += rainbowEarned

  return { yellowEarned, rainbowEarned }
}

/**
 * 消耗 1 颗对应星星抽取塔罗牌
 * @param {'normal' | 'rare'} pool 卡池类型
 * @returns {{ card: object, isNew: boolean } | null}
 */
export function drawTarotCard(pool) {
  if (pool === 'normal') {
    if (rewardStore.yellowStars < 1) return null
    rewardStore.yellowStars -= 1
  } else {
    if (rewardStore.rainbowStars < 1) return null
    rewardStore.rainbowStars -= 1
  }

  const candidates = pool === 'normal' ? NORMAL_CARDS : RARE_CARDS
  const weighted = []
  for (const card of candidates) {
    const owned = rewardStore.collection[card.id] || 0
    const weight = owned === 0 ? 3 : 1
    for (let i = 0; i < weight; i++) weighted.push(card)
  }

  const picked = weighted[Math.floor(Math.random() * weighted.length)]
  const prevCount = rewardStore.collection[picked.id] || 0
  rewardStore.collection[picked.id] = prevCount + 1

  return { card: picked, isNew: prevCount === 0 }
}

/** 开发者测试：一键解锁全部塔罗牌 */
export function devUnlockAllTarot() {
  for (const card of TAROT_CARDS) {
    if (!rewardStore.collection[card.id]) {
      rewardStore.collection[card.id] = 1
    }
  }
}

/** 开发者测试：增加 10 颗黄星与 10 颗彩星 */
export function devAddStars() {
  rewardStore.yellowStars += 10
  rewardStore.rainbowStars += 10
}

/** 开发者测试：清空星星与图鉴存档 */
export function devResetAll() {
  rewardStore.yellowStars = 0
  rewardStore.rainbowStars = 0
  rewardStore.collection = {}
}
