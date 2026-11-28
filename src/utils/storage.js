import { reactive, watch } from 'vue'
import { NORMAL_CARDS, RARE_CARDS } from '../data/tarot.js'

const STORAGE_KEY = 'wordtrail_rewards_v1'

function loadInitial() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return {
        yellowStars: Number(parsed.yellowStars) || 0,
        rainbowStars: Number(parsed.rainbowStars) || 0,
        collection: parsed.collection && typeof parsed.collection === 'object' ? parsed.collection : {}
      }
    }
  } catch {
    // 忽略隐私模式或 localStorage 异常
  }
  return { yellowStars: 0, rainbowStars: 0, collection: {} }
}

/** 全局响应式星星与塔罗牌收藏仓库（自动持久化到 localStorage） */
export const rewardStore = reactive(loadInitial())

watch(
  rewardStore,
  val => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(val))
    } catch {
      // 忽略写入异常
    }
  },
  { deep: true }
)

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
  // 适度提高未拥有卡牌的权重（3 倍），让小朋友更容易集齐图鉴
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
