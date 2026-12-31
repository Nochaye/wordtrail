<script setup>
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { ArrowLeft } from 'lucide-vue-next'
import { BOOK_SERIES, ALL_TOPICS, POINTS_PER_QUESTION } from './data/index.js'
import { makeRound } from './utils/quiz.js'
import { grantQuizReward } from './utils/storage.js'
import { formatUnitShortLabel } from './utils/leaderboard.js'
import { pushToast } from './utils/toast.js'
import { authState, beginRound, finishRound, lastSettlement, recordWrongWords, pendingCount } from './utils/cloudApi.js'
import { sessionVersion } from './utils/session.js'
import { playBubble, playTap } from './utils/sound.js'
import AppHeader from './components/AppHeader.vue'
import BookShelf from './components/BookShelf.vue'
import UnitPanel from './components/UnitPanel.vue'
import TopicSection from './components/TopicSection.vue'
import QuizBoard from './components/QuizBoard.vue'
import ResultCard from './components/ResultCard.vue'
import GachaView from './components/GachaView.vue'
import CollectionView from './components/CollectionView.vue'
import LeaderboardView from './components/LeaderboardView.vue'
import WrongBookView from './components/WrongBookView.vue'
import CloudHubView from './components/CloudHubView.vue'
const DevTools = import.meta.env.DEV ? defineAsyncComponent(() => import('./components/DevTools.vue')) : null
import TopToast from './components/TopToast.vue'

/** 页面状态：'setup' | 'quiz' | 'result' | 'gacha' | 'collection' | 'leaderboard' | 'wrongbook' | 'cloudhub' */
const screen = ref('setup')

/** 排行榜默认打开的页签：'local' | 'cloud' */
const leaderboardTab = ref('local')

/** 当前教材版本：'sl'（人教新起点） | 'pep'（人教 PEP） */
const seriesId = ref('sl')

/** 当前书架选中的课本索引 */
const bookIndex = ref(0)

/** 是否已确认选定某本课本（false：书架占满上方；true：书架左滑收起，右侧选单元放大聚焦） */
const bookConfirmed = ref(false)

const currentSeries = computed(
  () => BOOK_SERIES.find(s => s.id === seriesId.value) || BOOK_SERIES[0]
)

const currentBooks = computed(() => currentSeries.value.books)

/** 若用户点了专项测试，则记录该专项；为 null 表示课本模式 */
const activeTopic = ref(null)

/** 当前选中的单元（课本单元、整册随机或专项） */
const selectedUnit = ref(BOOK_SERIES[0].books[0].units[0])

/** 练习难度：'basic' | 'challenge' */
const difficulty = ref('basic')

/** 当前一轮的题目列表与结算数据 */
const questions = ref([])
const lastResult = ref(null)
const practice = ref(null)
const playing = computed(() => practice.value || selectedUnit.value)
let roundId
let startToken = 0

watch(screen, next => {
  startToken++
  if (!['quiz', 'result'].includes(next)) practice.value = null
}, { flush: 'sync' })

watch(lastSettlement, receipt => {
  if (receipt && lastResult.value?.roundId === receipt.roundId) {
    Object.assign(lastResult.value, receipt, { notice: '' })
  }
})

const currentBook = computed(() => currentBooks.value[bookIndex.value] || currentBooks.value[0])

// Discard work associated with the previous player, including a temporary wrong-word quiz.
watch(sessionVersion, () => {
  practice.value = null
  questions.value = []
  lastResult.value = null
  if (!currentBook.value.units.includes(selectedUnit.value) && !selectedUnit.value.isFullBook) {
    selectedUnit.value = activeTopic.value || currentBook.value.units[0]
  }
  if (screen.value !== 'cloudhub') screen.value = 'setup'
})

const contextLabel = computed(() =>
  [playing.value.book, playing.value.name].filter(Boolean).join(' · ')
)

const unitShortLabel = computed(() =>
  formatUnitShortLabel(playing.value, contextLabel.value)
)

function openLeaderboard(tab = 'local') {
  leaderboardTab.value = tab === 'cloud' ? 'cloud' : 'local'
  screen.value = 'leaderboard'
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function topicCover(topic) {
  const preferred = ['blue', 'tiger', 'apple', 'bread', 'bike', 'sunny']
  const match = topic.words.find(w => preferred.includes(w.word)) || topic.words[0]
  return match.images[0]
}

/** 切换教材版本时，重置到该版本的第一本书和第一单元 */
watch(seriesId, () => {
  bookIndex.value = 0
  if (!activeTopic.value) {
    selectedUnit.value = currentBooks.value[0].units[0]
  }
})

/** 切换课本时，自动选中新课本的第一个单元 */
watch(bookIndex, idx => {
  if (!activeTopic.value && currentBooks.value[idx]) {
    selectedUnit.value = currentBooks.value[idx].units[0]
  }
})

function openTopic(topic) {
  activeTopic.value = topic
  selectedUnit.value = topic
  screen.value = 'setup'
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function backToBooks() {
  startToken++
  activeTopic.value = null
  bookConfirmed.value = false
  selectedUnit.value = currentBook.value.units[0]
  screen.value = 'setup'
}

function goHomeReset() {
  startToken++
  if (activeTopic.value || !selectedUnit.value?.book) {
    selectedUnit.value = currentBook.value.units[0]
  }
  activeTopic.value = null
  bookConfirmed.value = false
  screen.value = 'setup'
}

async function startQuiz() {
  const token = ++startToken
  const version = sessionVersion.value
  const unit = playing.value
  const level = difficulty.value
  const next = makeRound(unit)
  let id
  if (authState.user) {
    try {
      id = await beginRound(unit, level, next)
    } catch (err) {
      if (version !== sessionVersion.value || token !== startToken) return
      pushToast('本局为本地练习，不计云端奖励。' + err.message, 'info')
    }
  }
  if (version !== sessionVersion.value || token !== startToken || unit !== playing.value || level !== difficulty.value) return
  roundId = id
  questions.value = next
  lastResult.value = null
  screen.value = 'quiz'
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function startWrongQuiz(virtualUnit) {
  practice.value = virtualUnit
  startQuiz()
}

function handleFinish(result) {
  if (screen.value !== 'quiz') return
  const version = sessionVersion.value
  const reward = authState.user
    ? { notice: roundId ? '待同步' : '本地练习', yellowEarned: 0, rainbowEarned: 0 }
    : grantQuizReward(result.score, result.maxScore)
  lastResult.value = { ...result, ...reward, roundId }
  screen.value = 'result'
  window.scrollTo({ top: 0, behavior: 'smooth' })
  const id = roundId
  const tasks = []
  if (id) tasks.push(finishRound(id, result.answers))
  if (sessionVersion.value === version && result.missedEntries?.length) {
    tasks.push(recordWrongWords(result.missedEntries))
  }
  Promise.all(tasks).catch(error => {
    if (version !== sessionVersion.value) return
    if (id && lastResult.value?.roundId === id && lastResult.value.notice && !pendingCount.value) {
      lastResult.value.notice = '结算失败'
    }
    pushToast(pendingCount.value ? '练习已记录，等待同步' : error.message, 'warn')
  })
}

function skipQuizPerfect() {
  if (!import.meta.env.DEV) return
  roundId = undefined
  if (screen.value !== 'quiz' || !questions.value.length) return
  const maxScore = questions.value.length * POINTS_PER_QUESTION
  handleFinish({
    total: questions.value.length,
    missedWords: [],
    score: maxScore,
    maxScore
  })
}
</script>

<template>
  <div class="min-h-screen flex flex-col">
    <!-- 正上方统一日志提示弹窗 -->
    <TopToast />

    <AppHeader
      :active-screen="screen"
      @go-home="goHomeReset"
      @go-gacha="screen = 'gacha'"
      @go-collection="screen = 'collection'"
      @go-leaderboard="openLeaderboard('local')"
      @go-wrong-book="screen = 'wrongbook'"
      @go-cloud-hub="screen = 'cloudhub'"
    />

    <main class="w-full max-w-6xl mx-auto px-3.5 sm:px-7 pt-2 pb-20 sm:pb-24 flex-1">
      <Transition name="view-fade" mode="out-in">
        <!-- 首页：课本选关 / 专项选关 -->
        <div v-if="screen === 'setup'" key="setup">
          <!-- 课本模式：纯 GPU 左滑聚焦切屏（展开选书 / 左侧窄条 + 右侧放大选单元） -->
          <Transition v-if="!activeTopic" name="shelf-stage" mode="out-in">
            <div v-if="!bookConfirmed" key="shelf-full" class="w-full">
              <BookShelf
                :series-list="BOOK_SERIES"
                v-model:seriesId="seriesId"
                :series-prefix="currentSeries.prefix"
                :books="currentBooks"
                v-model:activeIndex="bookIndex"
                :collapsed="false"
                @confirm="bookConfirmed = true"
                @open-cloud-hub="screen = 'cloudhub'"
              />

              <!-- 底部统一 6 大专项入口（随展开书架一同过渡，进入选单元后平滑切出） -->
              <TopicSection
                :topics="ALL_TOPICS"
                @select-topic="openTopic"
              />
            </div>

            <div
              v-else
              key="shelf-focused"
              class="flex flex-col lg:flex-row gap-5 items-stretch"
            >
              <div class="w-full lg:w-[208px] shrink-0 min-w-0">
                <BookShelf
                  :series-list="BOOK_SERIES"
                  v-model:seriesId="seriesId"
                  :series-prefix="currentSeries.prefix"
                  :books="currentBooks"
                  v-model:activeIndex="bookIndex"
                  :collapsed="true"
                  @expand="bookConfirmed = false"
                  @open-cloud-hub="screen = 'cloudhub'"
                />
              </div>

              <div class="flex-1 min-w-0">
                <UnitPanel
                  :units="currentBook.units"
                  :full-book-unit="currentBook.fullBookUnit"
                  :selected-unit="selectedUnit"
                  :is-topic-mode="false"
                  v-model:difficulty="difficulty"
                  @select-unit="selectedUnit = $event"
                  @start="startQuiz"
                />
              </div>
            </div>
          </Transition>

          <!-- 专项模式：左侧窄列表 + 右侧等高主舞台 -->
          <div
            v-else
            class="grid gap-4 sm:gap-5 grid-cols-1 lg:grid-cols-[208px_minmax(0,1fr)] items-stretch"
          >
            <aside
              class="star-card p-3 flex flex-col"
              aria-label="专项列表"
            >
              <button
                type="button"
                @click="playTap(); backToBooks()"
                class="star-btn-ghost w-full mb-2.5 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs"
              >
                <ArrowLeft class="w-3.5 h-3.5 stroke-[2.4]" />
                <span>返回</span>
              </button>

              <nav class="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0 no-scrollbar flex-1">
                <button
                  v-for="topic in ALL_TOPICS"
                  :key="topic.name"
                  type="button"
                  :aria-pressed="String(topic.name === activeTopic.name)"
                  @click="playBubble(); openTopic(topic)"
                  class="star-opt shrink-0 lg:w-full flex items-center gap-2.5 px-2.5 py-2 text-left"
                  :class="topic.name === activeTopic.name ? 'is-selected font-extrabold' : 'font-semibold'"
                >
                  <span class="star-art-box w-8 h-8 flex items-center justify-center shrink-0 p-1">
                    <img
                      :src="topicCover(topic)"
                      alt=""
                      class="w-full h-full object-contain"
                    />
                  </span>
                  <span class="text-sm whitespace-nowrap">{{ topic.name }}</span>
                </button>
              </nav>
            </aside>

            <UnitPanel
              :units="[]"
              :selected-unit="selectedUnit"
              :is-topic-mode="true"
              v-model:difficulty="difficulty"
              @start="startQuiz"
            />
          </div>
        </div>

        <!-- 答题页 -->
        <QuizBoard
          v-else-if="screen === 'quiz'"
          key="quiz"
          :context-label="contextLabel"
          :questions="questions"
          :difficulty="difficulty"
          @back="screen = 'setup'"
          @finish="handleFinish"
        />

        <!-- 结算页 -->
        <ResultCard
          v-else-if="screen === 'result'"
          key="result"
          :context-label="contextLabel"
          :unit-short-label="unitShortLabel"
          :difficulty="difficulty"
          :result="lastResult"
          @again="startQuiz"
          @home="screen = 'setup'"
          @go-gacha="screen = 'gacha'"
          @go-leaderboard="openLeaderboard"
          @go-wrong-book="screen = 'wrongbook'"
        />

        <!-- 智能错词本 -->
        <WrongBookView
          v-else-if="screen === 'wrongbook'"
          key="wrongbook"
          @back="screen = 'setup'"
          @start-wrong-quiz="startWrongQuiz"
        />

        <!-- 三端云同步与 Spring Boot 监控看板 -->
        <CloudHubView
          v-else-if="screen === 'cloudhub'"
          key="cloudhub"
          @back="screen = 'setup'"
          @go-wrong-book="screen = 'wrongbook'"
        />

        <!-- 抽卡屋 -->
        <GachaView
          v-else-if="screen === 'gacha'"
          key="gacha"
          @back="screen = 'setup'"
          @go-collection="screen = 'collection'"
        />

        <!-- 排行榜 -->
        <LeaderboardView
          v-else-if="screen === 'leaderboard'"
          key="leaderboard"
          :initial-tab="leaderboardTab"
          @back="screen = 'setup'"
        />

        <!-- 塔罗收藏馆 -->
        <CollectionView
          v-else
          key="collection"
          @back="screen = 'setup'"
          @go-gacha="screen = 'gacha'"
        />
      </Transition>
    </main>

    <!-- 右下角开发者测试面板 -->
    <DevTools v-if="DevTools"
      :in-quiz="screen === 'quiz'"
      @skip-quiz-perfect="skipQuizPerfect"
    />
  </div>
</template>
