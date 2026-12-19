<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, Cloud, PanelLeftOpen } from 'lucide-vue-next'
import { playConfirm, playPageFlip, playTap } from '../utils/sound.js'

const props = defineProps({
  seriesList: { type: Array, required: true },
  seriesId: { type: String, required: true },
  seriesPrefix: { type: String, default: '' },
  books: { type: Array, required: true },
  activeIndex: { type: Number, required: true },
  collapsed: { type: Boolean, default: false }
})

const emit = defineEmits(['update:activeIndex', 'update:seriesId', 'open-cloud-hub', 'confirm', 'expand'])

const trackRef = ref(null)
const cardRefs = ref([])

const currentBookWordCount = computed(() => {
  const b = props.books[props.activeIndex]
  return b?.fullBookUnit?.words?.length || b?.units?.reduce((n, u) => n + u.words.length, 0) || 0
})

const currentSeriesLabel = computed(
  () => props.seriesList.find(s => s.id === props.seriesId)?.label || '教材'
)

function scrollBookIntoView(idx) {
  const el = cardRefs.value[idx]
  if (el && trackRef.value) {
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
  }
}

watch(
  () => props.seriesId,
  async () => {
    await nextTick()
    if (trackRef.value) trackRef.value.scrollLeft = 0
  }
)

watch(
  () => props.activeIndex,
  async idx => {
    await nextTick()
    scrollBookIntoView(idx)
  }
)

onMounted(async () => {
  if (!props.collapsed) {
    await nextTick()
    scrollBookIntoView(props.activeIndex)
  }
})

function selectBook(idx) {
  if (idx !== props.activeIndex) {
    playPageFlip()
    emit('update:activeIndex', idx)
  } else {
    confirmCurrentBook()
  }
}

function confirmCurrentBook() {
  playConfirm()
  emit('confirm')
}

function expandShelf() {
  playTap()
  emit('expand')
}

function prevBook() {
  if (props.activeIndex > 0) selectBook(props.activeIndex - 1)
}

function nextBook() {
  if (props.activeIndex < props.books.length - 1) {
    selectBook(props.activeIndex + 1)
  }
}
</script>

<template>
  <!-- 收起态（确认选书后左滑停靠在最左侧，只留一点点让注意力聚焦右侧选单元） -->
  <aside
    v-if="collapsed"
    class="star-card min-w-0 p-3.5 sm:p-4 flex flex-row lg:flex-col items-center lg:items-stretch justify-between gap-3.5 h-full"
    aria-label="当前已选教材"
  >
    <div class="flex lg:flex-col items-center gap-3 min-w-0 flex-1 lg:flex-initial">
      <!-- 已选课本小封面（点击可展开书架换书） -->
      <button
        type="button"
        @click="expandShelf"
        title="点击展开完整书架更换课本"
        class="group relative w-14 sm:w-16 lg:w-full lg:max-w-[138px] aspect-[0.72] p-1.5 rounded-2xl bg-[#f8fafc] ring-2 ring-[#fec195] shadow-md cursor-pointer transition-transform hover:scale-[1.03] active:scale-95 shrink-0"
      >
        <img
          :src="books[activeIndex].cover"
          :alt="books[activeIndex].title + '英语教材封面'"
          draggable="false"
          class="w-full h-full object-contain rounded-xl select-none"
        />
      </button>

      <div class="min-w-0 text-left lg:text-center lg:w-full">
        <span class="ver-tag !text-[10.5px] !py-0.5 !px-2 mb-1">
          {{ currentSeriesLabel }}
        </span>
        <p class="text-sm sm:text-base font-extrabold star-text m-0 truncate">
          {{ books[activeIndex].title }}
        </p>
        <p class="text-[11px] font-semibold star-muted mt-0.5 mb-0 tabular-nums">
          共 {{ currentBookWordCount }} 词 · {{ activeIndex + 1 }} / {{ books.length }}
        </p>
      </div>
    </div>

    <!-- 快捷上下切书 + 展开完整书架按钮 -->
    <div class="flex lg:flex-col items-center gap-2 shrink-0 lg:w-full">
      <div class="hidden sm:flex items-center justify-center gap-1.5 lg:w-full">
        <button
          type="button"
          @click="prevBook"
          :disabled="activeIndex === 0"
          aria-label="上一本"
          title="上一本课本"
          class="icon-btn small lg:flex-1"
        >
          <ChevronLeft class="w-4 h-4" />
        </button>
        <button
          type="button"
          @click="nextBook"
          :disabled="activeIndex === books.length - 1"
          aria-label="下一本"
          title="下一本课本"
          class="icon-btn small lg:flex-1"
        >
          <ChevronRight class="w-4 h-4" />
        </button>
      </div>

      <button
        type="button"
        @click="expandShelf"
        class="star-btn-ghost lg:w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap"
      >
        <PanelLeftOpen class="w-3.5 h-3.5 text-[var(--star-peach-text)] shrink-0" />
        <span>换一本书</span>
      </button>
    </div>
  </aside>

  <!-- 展开态（初始占满整个上方舞台，专注挑课本） -->
  <section
    v-else
    class="star-card min-w-0 p-5 sm:p-7 flex flex-col justify-between gap-5"
    aria-label="选择教材"
  >
    <!-- 顶栏：书架标题 + 教材版本切换 -->
    <div class="flex flex-wrap items-center justify-between gap-2.5">
      <div class="flex items-center gap-2 min-w-0">
        <span class="w-8 h-8 rounded-xl bg-[#fec195]/20 border border-[#fec195]/40 flex items-center justify-center shrink-0">
          <BookOpen class="w-4 h-4 text-[var(--star-peach-text)]" />
        </span>
        <h1 class="text-lg sm:text-xl font-extrabold star-text tracking-tight m-0 whitespace-nowrap">
          我的英语书架
        </h1>
        <span class="ver-tag tabular-nums shrink-0">{{ activeIndex + 1 }} / {{ books.length }}</span>
      </div>

      <!-- 教材版本切换胶囊（手机端等宽双栏 / 桌面端紧凑右对齐） -->
      <div class="star-seg w-full sm:w-auto shrink-0">
        <button
          v-for="s in seriesList"
          :key="s.id"
          type="button"
          @click="playTap(); emit('update:seriesId', s.id)"
          class="star-seg-btn flex-1 sm:flex-none px-3.5 py-1.5 text-xs sm:text-sm whitespace-nowrap text-center"
          :class="{ 'is-active': s.id === seriesId }"
        >
          {{ s.label }}
        </button>
      </div>
    </div>

    <!-- 中间左对齐零卡顿书架（两个版本第一本均稳稳停靠最左侧，点选即切换、再点确认） -->
    <div class="flex items-center gap-2 sm:gap-3 min-w-0">
      <button
        type="button"
        @click="prevBook"
        :disabled="activeIndex === 0"
        aria-label="上一本"
        class="icon-btn shrink-0"
      >
        <ChevronLeft class="w-5 h-5" />
      </button>

      <div
        ref="trackRef"
        class="no-scrollbar min-w-0 flex-1 flex items-end justify-start gap-3.5 sm:gap-4 overflow-x-auto py-4 px-2.5"
      >
        <button
          v-for="(book, i) in books"
          :key="seriesId + '-' + book.title"
          :ref="el => { cardRefs[i] = el }"
          type="button"
          :aria-label="i === activeIndex ? `确认选择 ${book.title}` : book.title"
          :aria-pressed="String(i === activeIndex)"
          @click="selectBook(i)"
          class="group shrink-0 w-[124px] sm:w-[144px] flex flex-col items-center gap-2 bg-transparent border-0 p-0 cursor-pointer transition-transform duration-200"
          :class="i === activeIndex ? '-translate-y-1.5' : 'opacity-80 hover:opacity-100 hover:-translate-y-0.5'"
        >
          <div
            class="w-full aspect-[0.72] p-1.5 rounded-2xl bg-[#f8fafc] transition-transform duration-200"
            :class="
              i === activeIndex
                ? 'ring-2 ring-[#fec195] shadow-[0_12px_22px_rgba(0,0,0,0.2)]'
                : 'border border-black/10 shadow-sm'
            "
          >
            <img
              :src="book.cover"
              :alt="book.title + '英语教材封面'"
              draggable="false"
              decoding="async"
              class="w-full h-full object-contain rounded-xl select-none pointer-events-none"
            />
          </div>
          <span
            class="text-xs font-extrabold px-2.5 py-0.5 rounded-full whitespace-nowrap"
            :style="
              i === activeIndex
                ? 'background: #fec195; color: #181818;'
                : 'color: var(--star-muted);'
            "
          >
            {{ book.title }}
          </span>
        </button>
      </div>

      <button
        type="button"
        @click="nextBook"
        :disabled="activeIndex === books.length - 1"
        aria-label="下一本"
        class="icon-btn shrink-0"
      >
        <ChevronRight class="w-5 h-5" />
      </button>
    </div>

    <!-- 底部节点条：当前教材信息 + 确认选书主按钮 -->
    <div class="node-bar flex-wrap sm:flex-nowrap">
      <div class="min-w-0 flex-1">
        <p class="text-base sm:text-lg font-extrabold star-text m-0 truncate" aria-live="polite">
          {{ seriesPrefix }}{{ books[activeIndex].title }}
        </p>
        <p class="text-xs font-semibold star-muted mt-0.5 mb-0 truncate">
          本册共 {{ currentBookWordCount }} 词 · 点击已选中封面或右侧按钮进入选单元
        </p>
      </div>

      <div class="grid grid-cols-[auto_1fr] sm:flex items-center gap-2 shrink-0 w-full sm:w-auto">
        <button
          type="button"
          @click="playTap(); emit('open-cloud-hub')"
          class="star-btn-ghost inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-2.5 text-xs whitespace-nowrap"
          title="进入云端账号与同步中心"
        >
          <Cloud class="w-3.5 h-3.5 text-[#10B981] shrink-0" />
          <span>云同步</span>
        </button>

        <button
          type="button"
          @click="confirmCurrentBook"
          class="star-btn w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-6 py-2.5 text-xs sm:text-base whitespace-nowrap"
        >
          <span>选这本 · 挑单元</span>
          <ArrowRight class="w-4 h-4 stroke-[2.5] shrink-0" />
        </button>
      </div>
    </div>
  </section>
</template>
