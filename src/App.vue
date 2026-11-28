<script setup>
import { computed, ref, watch } from 'vue'
import { BOOKS, EXTRA_UNITS, TOPICS } from './data/index.js'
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

/** 若用户点了专项/更多练习，则记录该专项；为 null 表示课本模式 */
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
        <!-- 首页：课本选关 / 专项配置 -->
        <div v-if="screen === 'setup'" key="setup">
          <div
            class="grid gap-4 sm:gap-5"
            :class="activeTopic ? 'grid-cols-1 max-w-3xl mx-auto' : 'grid-cols-1 lg:grid-cols-[1.05fr_1fr]'"
          >
            <BookShelf
              v-if="!activeTopic"
              :books="BOOKS"
              v-model:activeIndex="bookIndex"
            />

            <UnitPanel
              :units="activeTopic ? [] : currentBook.units"
              :selected-unit="selectedUnit"
              :is-topic-mode="Boolean(activeTopic)"
              v-model:difficulty="difficulty"
              @select-unit="selectedUnit = $event"
              @back-to-books="backToBooks"
              @start="startQuiz"
            />
          </div>

          <TopicSection
            v-if="!activeTopic"
            :topics="TOPICS"
            :extra-units="EXTRA_UNITS"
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
