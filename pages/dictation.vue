<script setup lang="ts">
interface Word {
  id: number
  english: string
  chinese: string
  phonetic: string
  pos: string
  wordType: number
}
interface Record {
  word: Word
  your: string
  correct: boolean
}

const route = useRoute()
const book = String(route.query.book || '')
const units = String(route.query.units || '')
const seed = String(route.query.seed || 'default')
const order = String(route.query.order || 'random')

const { data: fetched, pending } = await useFetch<Word[]>('/api/words', {
  query: { book, units, seed, order }
})

const words = ref<Word[]>(fetched.value ? [...fetched.value] : [])
const index = ref(0)
const records = ref<Record[]>([])
const input = ref('')
const status = ref<'' | 'correct' | 'wrong'>('')
const revealed = ref(false)
const finished = ref(false)
const inputEl = ref<HTMLInputElement | null>(null)

const { speak } = useSpeak()

const current = computed(() => words.value[index.value])
const total = computed(() => words.value.length)
const answered = computed(() => status.value !== '')
const progress = computed(() => total.value ? Math.round((index.value / total.value) * 100) : 0)
const correctCount = computed(() => records.value.filter(r => r.correct).length)
const wrongRecords = computed(() => records.value.filter(r => !r.correct))
const scorePercent = computed(() =>
  records.value.length ? Math.round(correctCount.value / records.value.length * 100) : 0
)
const scoreClass = computed(() =>
  scorePercent.value >= 85 ? 'ok' : scorePercent.value >= 60 ? 'mid' : 'bad'
)

function normalize(s: string) {
  return s.toLowerCase().trim().replace(/\s+/g, ' ').replace(/[.,!?;:]/g, '')
}

function play() {
  if (current.value) speak(current.value.english)
}

function submit() {
  if (!current.value || answered.value) return
  const your = input.value.trim()
  if (!your) return
  const correct = normalize(your) === normalize(current.value.english)
  records.value.push({ word: current.value, your, correct })
  status.value = correct ? 'correct' : 'wrong'
  revealed.value = !correct
}

function showAnswer() {
  revealed.value = true
}

function skip() {
  if (answered.value || !current.value) return
  records.value.push({ word: current.value, your: '', correct: false })
  status.value = 'wrong'
  revealed.value = true
}

function next() {
  if (index.value < words.value.length - 1) {
    index.value++
    input.value = ''
    status.value = ''
    revealed.value = false
    focusInput()
  } else {
    finished.value = true
  }
}

function onEnter() {
  if (answered.value) next()
  else submit()
}

function focusInput() {
  nextTick(() => inputEl.value?.focus())
}

function restart() {
  index.value = 0
  records.value = []
  input.value = ''
  status.value = ''
  revealed.value = false
  finished.value = false
  focusInput()
}

function practiceWrong() {
  const wrong = wrongRecords.value.map(r => r.word)
  if (!wrong.length) return
  words.value = wrong
  restart()
}

onMounted(() => {
  focusInput()
  if (words.value.length) setTimeout(play, 300)
})
watch(index, () => { if (!finished.value) setTimeout(play, 120) })
</script>

<template>
  <section>
    <div v-if="pending" class="loading">加载中…</div>
    <div v-else-if="!total" class="empty">没有听写内容，请返回重新选择。</div>

    <template v-else-if="!finished">
      <div class="card dictation-panel">
        <div class="progress"><i :style="{ width: progress + '%' }" /></div>
        <div class="progress-text">{{ index + 1 }} / {{ total }}</div>

        <button class="big-play" @click="play" title="播放发音">🔊</button>
        <div v-if="current" class="muted small">{{ current.chinese }}</div>

        <div class="answer-box mt24">
          <input
            ref="inputEl"
            v-model="input"
            type="text"
            class="answer-input"
            :placeholder="answered ? '' : '输入听到的英文'"
            :disabled="answered"
            autocomplete="off"
            autocapitalize="off"
            autocorrect="off"
            spellcheck="false"
            @keyup.enter="onEnter"
          >
          <div
            class="feedback"
            :class="status === 'correct' ? 'ok' : status === 'wrong' ? 'bad' : ''"
          >
            <template v-if="status === 'correct'">✓ 正确</template>
            <template v-else-if="status === 'wrong'">✗ 答案：{{ current?.english }}</template>
          </div>
        </div>

        <div class="toolbar mt16" style="justify-content:center">
          <template v-if="!answered">
            <button class="btn btn-sm" @click="skip">跳过</button>
            <button class="btn btn-sm" @click="showAnswer">显示答案</button>
            <button class="btn btn-primary btn-sm" :disabled="!input.trim()" @click="submit">确认</button>
          </template>
          <button v-else class="btn btn-primary btn-sm" @click="next">
            {{ index + 1 < total ? '下一个' : '查看结果' }}
          </button>
        </div>
      </div>
    </template>

    <template v-else>
      <div class="card result-hero">
        <div class="result-score" :class="scoreClass">{{ scorePercent }}<span style="font-size:20px">分</span></div>
        <div class="result-label">共 {{ records.length }} 题，正确 {{ correctCount }} 题</div>
        <div class="toolbar mt16" style="justify-content:center">
          <button v-if="wrongRecords.length" class="btn btn-sm" @click="practiceWrong">重练错词</button>
          <button class="btn btn-sm" @click="restart">再来一遍</button>
        </div>
      </div>

      <div class="result-list">
        <div
          v-for="(r, i) in records"
          :key="i"
          class="result-row"
          :class="r.correct ? 'correct' : 'wrong'"
        >
          <span class="ri">{{ r.correct ? '✓' : '✗' }}</span>
          <div class="r-main">
            <div class="r-en">{{ r.word.english }}<span v-if="r.word.phonetic" class="w-ph"> {{ r.word.phonetic }}</span></div>
            <div class="r-sub">{{ r.word.chinese }}</div>
            <div v-if="!r.correct && r.your" class="r-yours">你的答案：{{ r.your }}</div>
            <div v-else-if="!r.correct && !r.your" class="r-yours">未作答</div>
          </div>
          <button class="btn btn-ghost btn-sm" @click="speak(r.word.english)">🔊</button>
        </div>
      </div>

      <div class="mt16">
        <NuxtLink :to="`/book/${encodeURIComponent(book)}/words?units=${encodeURIComponent(units)}&seed=${encodeURIComponent(seed)}&order=${order}`" class="btn btn-block">
          返回单词表
        </NuxtLink>
      </div>
    </template>
  </section>
</template>
