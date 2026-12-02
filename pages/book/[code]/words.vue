<script setup lang="ts">
interface Word {
  id: number
  english: string
  chinese: string
  phonetic: string
  pos: string
  wordType: number
  audioKey: string
  seq: number
  unitKey: string
  unitTitle: string
  unitDesc: string
  unitSort: number
}
interface Book {
  bookCode: string
  bookName: string
  versionShort: string
  edition: string
}
interface Section {
  unitKey: string
  unitTitle: string
  unitDesc: string
  unitSort: number
  words: Word[]
  phrases: Word[]
  total: number
}
interface Item {
  no: number
  given: string
}
interface Row {
  header?: string
  left?: Item
  right?: Item | null
}
interface Me {
  entitlements: {
    scopeMode: 'book' | 'all'
    bookCode: string
  }[]
}
interface PrintResponse {
  words: Word[]
  watermark: { device: string; date: string }
}
type PrintMode = 'han' | 'en' | 'both'

const route = useRoute()
const code = String(route.params.code)
const units = String(route.query.units || '')
const ids = String(route.query.ids || '')
const seed = String(route.query.seed || 'default')
const order = String(route.query.order || 'random')

const { data: words, pending } = await useFetch<Word[]>('/api/words', {
  query: { book: code, units, ids, seed, order }
})
const { data: catalog } = await useFetch<Book[]>('/api/catalog')
const { data: me } = await useFetch<Me>('/api/me', { getCachedData: () => undefined })
const book = computed(() => (catalog.value || []).find(b => b.bookCode === code))

const printUnlocked = computed(() =>
  (me.value?.entitlements || []).some(e =>
    e.scopeMode === 'all' || (e.scopeMode === 'book' && e.bookCode === code)
  )
)

const hideChinese = ref(false)
const printMode = ref<PrintMode>('both')
const printWords = ref<Word[]>([])
const printMeta = ref<PrintResponse['watermark'] | null>(null)
const showPaywall = ref(false)
const printLoading = ref(false)
const printError = ref('')
const { speak } = useSpeak()

const sections = computed<Section[]>(() => {
  const map = new Map<string, Section>()
  for (const w of printWords.value) {
    if (!map.has(w.unitKey)) {
      map.set(w.unitKey, {
        unitKey: w.unitKey,
        unitTitle: w.unitTitle,
        unitDesc: w.unitDesc,
        unitSort: w.unitSort,
        words: [],
        phrases: [],
        total: 0
      })
    }
    const s = map.get(w.unitKey)!
    if (w.wordType === 1) s.words.push(w)
    else s.phrases.push(w)
  }
  const list = [...map.values()]
  list.sort((a, b) => (a.unitSort - b.unitSort) || a.unitKey.localeCompare(b.unitKey))
  for (const s of list) {
    s.words.sort((a, b) => a.seq - b.seq)
    s.phrases.sort((a, b) => a.seq - b.seq)
    s.total = s.words.length + s.phrases.length
  }
  return list
})

const directions = computed<('han' | 'en')[]>(() =>
  printMode.value === 'both' ? ['han', 'en'] : [printMode.value]
)

function docTitle(dir: 'han' | 'en') {
  const v = book.value
  const prefix = v ? `${v.versionShort}${v.bookName}` : ''
  return `${prefix}英语单词（${dir === 'han' ? '汉译英' : '英译汉'}）`
}
function givenText(w: Word, dir: 'han' | 'en') {
  if (dir === 'han') {
    return w.chinese + (w.pos ? `（${w.pos}）` : '')
  }
  return w.english + (w.phonetic ? `  ${w.phonetic}` : '')
}

function pairRows(items: Item[], rows: Row[]) {
  for (let i = 0; i < items.length; i += 2) {
    rows.push({ left: items[i], right: items[i + 1] || null })
  }
}

function sectionRows(sec: Section, dir: 'han' | 'en'): Row[] {
  const rows: Row[] = []
  const wordItems = sec.words.map((w, i) => ({ no: i + 1, given: givenText(w, dir) }))
  const phraseItems = sec.phrases.map((w, j) => ({ no: sec.words.length + j + 1, given: givenText(w, dir) }))

  pairRows(wordItems, rows)
  if (sec.phrases.length) {
    rows.push({ header: `短语（共 ${sec.phrases.length} 个）` })
    pairRows(phraseItems, rows)
  }
  return rows
}

function startDictation() {
  navigateTo({
    path: '/dictation',
    query: { book: code, units, ids, seed, order }
  })
}

async function printList() {
  if (!words.value?.length) return
  if (!printUnlocked.value) {
    showPaywall.value = true
    return
  }

  printLoading.value = true
  printError.value = ''
  try {
    if (!printWords.value.length) {
      const res = await $fetch<PrintResponse>('/api/print/sheet', {
        query: { book: code, units, ids, seed, order }
      })
      printWords.value = res.words
      printMeta.value = res.watermark
    }
    await nextTick()
    if (import.meta.client) window.print()
  } catch (e: any) {
    const status = e?.statusCode || e?.status || e?.response?.status
    if (status === 402) {
      showPaywall.value = true
    } else {
      printError.value = e?.data?.statusMessage || e?.data?.message || '打印数据加载失败，请刷新后重试'
    }
  } finally {
    printLoading.value = false
  }
}
</script>

<template>
  <section class="words-page">
    <div class="book-hero no-print">
      <BookCover :book-code="code" :name="book?.bookName" size="md" />
      <div class="book-hero-main">
        <NuxtLink
          :to="ids ? `/book/${encodeURIComponent(code)}/select?units=${encodeURIComponent(units)}` : `/book/${encodeURIComponent(code)}`"
          class="btn btn-ghost btn-sm"
          style="margin-left:-10px"
        >← {{ ids ? '返回选词' : '改单元' }}</NuxtLink>
        <h1 class="page-title">{{ book?.bookName || code }}</h1>
        <p class="page-sub">
          {{ words?.length || 0 }} 个词 ·
          {{ order === 'book' ? '课本顺序' : '乱序' }}
          <span v-if="order !== 'book'"> · seed {{ seed }}</span>
        </p>
      </div>
    </div>

    <div class="toolbar spread no-print" style="margin-bottom:14px">
      <div class="seg">
        <button :class="{ active: printMode === 'han' }" @click="printMode = 'han'">汉译英</button>
        <button :class="{ active: printMode === 'en' }" @click="printMode = 'en'">英译汉</button>
        <button :class="{ active: printMode === 'both' }" @click="printMode = 'both'">双向</button>
      </div>
      <div class="flex gap8 center">
        <span v-if="!printUnlocked" class="tag tag-orange">打印未解锁</span>
        <label class="btn btn-sm" style="gap:8px">
          <input v-model="hideChinese" type="checkbox" style="width:16px;height:16px;accent-color:var(--primary)">
          隐藏中文
        </label>
        <button class="btn btn-sm btn-primary" :disabled="!words?.length || printLoading" @click="printList">
          {{ printLoading ? '准备打印…' : printUnlocked ? '打印单词表' : '打印单词表 · 需解锁' }}
        </button>
      </div>
    </div>

    <div v-if="printError" class="alert alert-error no-print">{{ printError }}</div>

    <div v-if="!printUnlocked" class="card unlock-banner no-print">
      <div>
        <b>打印练习卷需要解锁</b>
        <p class="small muted" style="margin:2px 0 0">
          免费可以查看词表、在线听写；解锁后可使用作答格、双向排版和跨单元组卷。
        </p>
      </div>
      <button class="btn btn-primary btn-sm" @click="showPaywall = true">查看解锁方式</button>
    </div>

    <div v-if="pending" class="loading">加载中…</div>
    <div v-else-if="!words?.length" class="empty">没有词条，请返回重新选择单元。</div>
    <div v-else class="word-list no-print">
      <div v-for="(w, i) in words" :key="w.id" class="word-item">
        <span class="idx">{{ i + 1 }}</span>
        <div style="flex:1;min-width:0">
          <div>
            <span class="w-en">{{ w.english }}</span>
            <span v-if="w.phonetic" class="w-ph"> {{ w.phonetic }}</span>
          </div>
          <div v-if="!hideChinese" class="w-cn">
            {{ w.chinese }}<span v-if="w.pos" class="w-pos">{{ w.pos }}</span>
          </div>
        </div>
        <button class="btn btn-ghost btn-sm speak" title="朗读" @click="speak(w.english)">🔊</button>
      </div>
    </div>

    <div v-if="printWords.length" class="print-sheet">
      <div v-for="dir in directions" :key="dir" class="print-doc">
        <h1 class="doc-title">{{ docTitle(dir) }}</h1>

        <section v-for="sec in sections" :key="dir + sec.unitKey" class="doc-unit">
          <h2 class="doc-unit-title">
            {{ sec.unitTitle }}<template v-if="sec.unitDesc">｜{{ sec.unitDesc }}</template>
          </h2>
          <div class="doc-stat">
            单词 {{ sec.words.length }} 个　短语 {{ sec.phrases.length }} 个　｜　
            完成日期 ____________　用时 ____________　正确 ____________ / {{ sec.total }}
          </div>
          <table class="doc-table">
            <thead>
              <tr>
                <th class="col-given">{{ dir === 'han' ? '中文提示' : '英文' }}</th>
                <th class="col-answer">{{ dir === 'han' ? '英文（作答）' : '中文（作答）' }}</th>
                <th class="col-given">{{ dir === 'han' ? '中文提示' : '英文' }}</th>
                <th class="col-answer">{{ dir === 'han' ? '英文（作答）' : '中文（作答）' }}</th>
              </tr>
            </thead>
            <tbody>
              <template v-for="(row, ri) in sectionRows(sec, dir)" :key="ri">
                <tr v-if="row.header" class="phrase-row">
                  <td colspan="4">{{ row.header }}</td>
                </tr>
                <tr v-else>
                  <td class="col-given">
                    <span class="no">{{ row.left?.no }}.</span> {{ row.left?.given }}
                  </td>
                  <td class="blank" />
                  <td class="col-given">
                    <template v-if="row.right"><span class="no">{{ row.right.no }}.</span> {{ row.right.given }}</template>
                  </td>
                  <td class="blank" />
                </tr>
              </template>
            </tbody>
          </table>
        </section>

        <div class="doc-watermark">
          仅供个人学习使用 · 设备 {{ printMeta?.device }} · {{ printMeta?.date }}
        </div>
      </div>
    </div>

    <div class="sticky-bar no-print">
      <button class="btn btn-primary btn-block" :disabled="!words?.length" @click="startDictation">
        开始听写 · {{ words?.length || 0 }} 词
      </button>
    </div>

    <Paywall
      :open="showPaywall"
      :book-code="code"
      :title="book?.bookName"
      @close="showPaywall = false"
    />
  </section>
</template>
