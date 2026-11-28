<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowLeft, Sparkles } from 'lucide-vue-next'
import { BOOKS, ALL_TOPICS } from './data/index.js'
import { makeRound } from './utils/quiz.js'
import AppHeader from './components/AppHeader.vue'
import BookShelf from './components/BookShelf.vue'
import UnitPanel from './components/UnitPanel.vue'
import TopicSection from './components/TopicSection.vue'
import QuizBoard from './components/QuizBoard.vue'
import ResultCard from './components/ResultCard.vue'

/** 页面状态：'setup'（选书/选单元） | 'quiz'（答题中） | 'result'（结算） */
const screen = ref('setup')

/** 当前书架选中的课本索引（0~3） */
const bookIndex = ref(0)

/** 若用户点了专项测试，则记录该专项；为 null 表示课本模式 */
const activeTopic = ref(null)

/** 当前选中的单元（课本单元或专项） */
const selectedUnit = ref(BOOKS[0].units[0])

/** 练习难度：'basic' | 'challenge' */
const difficulty = ref('basic')

/** 当前一轮的题目列表与结算数据 */
const questions = ref([])
const lastResult = ref(null)

const currentBook = computed(() => BOOKS[bookIndex.value])

const contextLabel = computed(() =>
  [selectedUnit.value.book, selectedUnit.value.name].filter(Boolean).join(' · ')
)

const topicCardColors = [
  'bg-[#fff0b8]',
  'bg-[#d5f5e3]',
  'bg-[#ffdcd4]',
  'bg-[#d9ecff]',
  'bg-[#ece0ff]'
]

function topicCover(topic) {
  const preferred = ['blue', 'tiger', 'apple', 'bread', 'bike']
  const match = topic.words.find(w => preferred.includes(w.word)) || topic.words[0]
  return match.images[0]
}

/** 切换课本时，自动选中新课本的第一个单元 */
watch(bookIndex, idx => {
  if (!activeTopic.value) {
    selectedUnit.value = BOOKS[idx].units[0]
  }
})

function openTopic(topic) {
  activeTopic.value = topic
  selectedUnit.value = topic
  screen.value = 'setup'
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function backToBooks() {
  activeTopic.value = null
  selectedUnit.value = currentBook.value.units[0]
  screen.value = 'setup'
}

function startQuiz() {
  questions.value = makeRound(selectedUnit.value)
  lastResult.value = null
  screen.value = 'quiz'
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function handleFinish(result) {
  lastResult.value = result
  screen.value = 'result'
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<template>
  <div class="min-h-screen flex flex-col">
    <AppHeader />

    <main class="w-full max-w-6xl mx-auto px-3.5 sm:px-7 pt-2 pb-12 flex-1">
      <Transition name="view-fade" mode="out-in">
        <!-- 首页：课本选关 / 专项选关（均为对称双栏，无空荡留白） -->
        <div v-if="screen === 'setup'" key="setup">
          <div class="grid gap-5 grid-cols-1 lg:grid-cols-[1.02fr_1fr] items-stretch">
            <!-- 左栏：课本模式显示 3D 书架；专项模式显示 5 大专项书签切换板 -->
            <BookShelf
              v-if="!activeTopic"
              :books="BOOKS"
              v-model:activeIndex="bookIndex"
            />

            <section
              v-else
              class="sb-card rounded-3xl bg-[#ffe89e] p-5 sm:p-7 flex flex-col justify-between"
              aria-label="切换专项测试"
            >
              <div>
                <div class="flex items-center justify-between gap-2 mb-4">
                  <div class="flex items-center gap-2">
                    <span class="w-8 h-8 rounded-xl bg-[#fffdf9] border-2 border-[#3a2d28] flex items-center justify-center">
                      <Sparkles class="w-4 h-4 text-[#ff6b4a]" />
                    </span>
                    <h1 class="text-xl sm:text-2xl font-black text-[#3a2d28] m-0">
                      全部专项测试
                    </h1>
                  </div>
                  <button
                    type="button"
                    @click="backToBooks"
                    class="sb-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#fffdf9] hover:bg-[#fff3c4] text-xs sm:text-sm font-black text-[#3a2d28] cursor-pointer"
                  >
                    <ArrowLeft class="w-4 h-4 stroke-[2.5]" />
                    <span>返回课本</span>
                  </button>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    v-for="(topic, idx) in ALL_TOPICS"
                    :key="topic.name"
                    type="button"
                    :aria-pressed="String(topic.name === activeTopic.name)"
                    @click="openTopic(topic)"
                    class="sb-btn rounded-2xl p-3 flex items-center gap-3 text-left cursor-pointer"
                    :class="[
                      topic.name === activeTopic.name
                        ? 'bg-[#c9f2dc] ring-2 ring-[#3a2d28] anim-select'
                        : topicCardColors[idx % topicCardColors.length],
                      idx === ALL_TOPICS.length - 1 && ALL_TOPICS.length % 2 === 1 ? 'sm:col-span-2' : ''
                    ]"
                  >
                    <div class="w-11 h-11 rounded-xl bg-[#fffdf9] border-[1.5px] border-[#3a2d28] flex items-center justify-center shrink-0">
                      <img :src="topicCover(topic)" alt="" class="w-8 h-8 object-contain" />
                    </div>
                    <div class="min-w-0">
                      <strong class="block text-base font-black text-[#3a2d28]">
                        {{ topic.name }}
                      </strong>
                      <small class="block text-xs font-bold text-[#66564f]">
                        {{ topic.words.length }} 个词 · 随机 8 题
                      </small>
                    </div>
                  </button>
                </div>
              </div>

              <p class="mt-4 mb-0 text-xs font-bold text-[#6b5951] text-center bg-[#fffdf9] border-2 border-[#3a2d28] rounded-xl py-2 px-3 shadow-[2px_2px_0_#3a2d28]">
                点击左侧任意主题即可切换，无需反复返回首页
              </p>
            </section>

            <!-- 右栏：单元/专项配置与开考面板 -->
            <UnitPanel
              :units="activeTopic ? [] : currentBook.units"
              :selected-unit="selectedUnit"
              :is-topic-mode="Boolean(activeTopic)"
              v-model:difficulty="difficulty"
              @select-unit="selectedUnit = $event"
              @start="startQuiz"
            />
          </div>

          <!-- 底部统一 5 大专项入口（仅课本模式展示） -->
          <TopicSection
            v-if="!activeTopic"
            :topics="ALL_TOPICS"
            @select-topic="openTopic"
          />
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
          v-else
          key="result"
          :context-label="contextLabel"
          :result="lastResult"
          @again="startQuiz"
          @home="screen = 'setup'"
        />
      </Transition>
    </main>
  </div>
</template>
