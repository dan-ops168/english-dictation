<script setup lang="ts">
interface Unit {
  id: number
  unitKey: string
  unitTitle: string
  unitDesc: string
  unitSort: number
  wordCount: number
}
interface Word {
  id: number
  english: string
  chinese: string
  phonetic: string
  pos: string
  wordType: number
  seq: number
  unitKey: string
}
interface Book {
  bookCode: string
  bookName: string
  versionShort: string
  edition: string
}
interface Group {
  key: string
  title: string
  desc: string
  words: Word[]
}
interface Me {
  entitlements: {
    scopeMode: 'book' | 'all'
    bookCode: string
  }[]
}

const route = useRoute()
const code = String(route.params.code)
const unitsParam = String(route.query.units || '').trim()

const { data: allUnits } = await useFetch<Unit[]>(`/api/books/${encodeURIComponent(code)}/units`)
const { data: catalog } = await useFetch<Book[]>('/api/catalog')
const { data: me } = await useFetch<Me>('/api/me', { getCachedData: () => undefined })
const book = computed(() => (catalog.value || []).find(b => b.bookCode === code))
const printUnlocked = computed(() =>
  (me.value?.entitlements || []).some(e =>
    e.scopeMode === 'all' || (e.scopeMode === 'book' && e.bookCode === code)
  )
)
const showPaywall = ref(false)

const targetKeys = unitsParam
  ? unitsParam.split(',').map(s => s.trim()).filter(Boolean)
  : (allUnits.value || []).map(u => u.unitKey)
const unitsCsv = targetKeys.join(',')

const { data: words, pending } = await useFetch<Word[]>('/api/words', {
  query: { book: code, units: unitsCsv, order: 'book' }
})

const groups = computed<Group[]>(() => {
  return targetKeys.map((key) => {
    const u = (allUnits.value || []).find(x => x.unitKey === key)
    const ws = (words.value || []).filter(w => w.unitKey === key)
    return { key, title: u?.unitTitle || key, desc: u?.unitDesc || '', words: ws }
  }).filter(g => g.words.length)
})

const selected = ref<number[]>([])
const selectedSet = computed(() => new Set(selected.value))
const selectedCount = computed(() => selected.value.length)

function isSelected(id: number) { return selectedSet.value.has(id) }
function toggle(id: number) {
  const i = selected.value.indexOf(id)
  if (i >= 0) selected.value.splice(i, 1)
  else selected.value.push(id)
}
function selectedInUnit(g: Group) { return g.words.filter(w => selectedSet.value.has(w.id)).length }
function unitAllSelected(g: Group) { return g.words.length > 0 && selectedInUnit(g) === g.words.length }
function toggleUnit(g: Group) {
  if (unitAllSelected(g)) {
    selected.value = selected.value.filter(id => !g.words.some(w => w.id === id))
  } else {
    const add = g.words.map(w => w.id).filter(id => !selectedSet.value.has(id))
    selected.value.push(...add)
  }
}
function clearAll() { selected.value = [] }

const collapsed = ref<string[]>(unitsParam ? [] : targetKeys.slice(1))
function isOpen(key: string) { return !collapsed.value.includes(key) }
function toggleOpen(key: string) {
  const i = collapsed.value.indexOf(key)
  if (i >= 0) collapsed.value.splice(i, 1)
  else collapsed.value.push(key)
}
function expandAll() { collapsed.value = [] }
function collapseAll() { collapsed.value = targetKeys.slice() }

const order = ref<'book' | 'random'>('book')
const seed = ref(Math.random().toString(36).slice(2, 9))
const targetUrl = computed(() => {
  const q = new URLSearchParams({ ids: selected.value.join(','), order: order.value })
  if (order.value === 'random') q.set('seed', seed.value)
  return `/book/${encodeURIComponent(code)}/words?${q.toString()}`
})

function generate() {
  if (!selectedCount.value) return
  if (!printUnlocked.value) {
    showPaywall.value = true
    return
  }
  navigateTo(targetUrl.value)
}
</script>

<template>
  <section>
    <div class="book-hero">
      <BookCover :book-code="code" :name="book?.bookName" size="md" />
      <div class="book-hero-main">
        <NuxtLink :to="`/book/${encodeURIComponent(code)}`" class="btn btn-ghost btn-sm" style="margin-left:-10px">← 返回单元</NuxtLink>
        <h1 class="page-title">挑选单词</h1>
        <p class="page-sub">{{ book?.bookName || code }} · 勾选要打印的单词，底部选择顺序。</p>
      </div>
    </div>

    <div class="card info-card">
      <ul class="info-list" style="margin:0">
        <li>点单元标题可展开/收起；勾选单元前的方框可整单元选择。</li>
        <li><b>课本顺序</b>：按教材词序排列，适合背记核对。</li>
        <li><b>随机顺序</b>：打乱顺序，适合听写练习。</li>
      </ul>
    </div>

    <div v-if="!printUnlocked" class="card unlock-banner">
      <div>
        <b>打印练习卷需要解锁</b>
        <p class="small muted" style="margin:2px 0 0">选词免费；生成打印版式前需要解锁本册。</p>
      </div>
      <button class="btn btn-primary btn-sm" @click="showPaywall = true">查看解锁方式</button>
    </div>

    <div class="toolbar spread" style="margin:14px 0 10px">
      <span class="small muted">已选 <b style="color:var(--primary)">{{ selectedCount }}</b> 词</span>
      <div class="flex gap8">
        <button class="btn btn-ghost btn-sm" @click="expandAll">展开全部</button>
        <button class="btn btn-ghost btn-sm" @click="collapseAll">收起全部</button>
        <button class="btn btn-ghost btn-sm" :disabled="!selectedCount" @click="clearAll">清空</button>
      </div>
    </div>

    <div v-if="pending" class="loading">加载中…</div>
    <div v-else-if="!groups.length" class="empty">暂无单词。</div>
    <div v-else class="select-unit-list">
      <div v-for="g in groups" :key="g.key" class="card select-unit">
        <div class="select-unit-head" @click="toggleOpen(g.key)">
          <input
            type="checkbox"
            :checked="unitAllSelected(g)"
            @click.stop
            @change="toggleUnit(g)"
          >
          <div style="flex:1;min-width:0">
            <div class="u-title">{{ g.title }}</div>
            <div v-if="g.desc" class="u-desc">{{ g.desc }}</div>
          </div>
          <span class="tag tag-gray">{{ selectedInUnit(g) }}/{{ g.words.length }}</span>
          <span class="chev">{{ isOpen(g.key) ? '▾' : '▸' }}</span>
        </div>

        <div v-if="isOpen(g.key)" class="select-words">
          <label
            v-for="w in g.words"
            :key="w.id"
            class="select-word"
            :class="{ checked: isSelected(w.id) }"
          >
            <input type="checkbox" :checked="isSelected(w.id)" @change="toggle(w.id)">
            <span class="sw-en">{{ w.english }}<span v-if="w.phonetic" class="w-ph"> {{ w.phonetic }}</span></span>
            <span class="sw-cn">{{ w.chinese }}<span v-if="w.pos" class="w-pos">{{ w.pos }}</span></span>
          </label>
        </div>
      </div>
    </div>

    <div class="select-bar">
      <div class="toolbar spread" style="margin-bottom:10px">
        <span class="small">已选 <b style="color:var(--primary)">{{ selectedCount }}</b> 词</span>
        <div class="seg">
          <button :class="{ active: order === 'book' }" @click="order = 'book'">课本顺序</button>
          <button :class="{ active: order === 'random' }" @click="order = 'random'">随机顺序</button>
        </div>
      </div>
      <p class="small muted" style="margin:0 0 10px">
        {{ order === 'book' ? '按教材单元和单词顺序排列。' : '打乱顺序，适合做听写练习。' }}
      </p>
      <button class="btn btn-primary btn-block" :disabled="!selectedCount" @click="generate">
        {{ printUnlocked ? `生成单词表 · ${selectedCount} 词` : `生成单词表 · 需解锁打印` }}
      </button>
    </div>

    <Paywall
      :open="showPaywall"
      :book-code="code"
      :title="book?.bookName"
      :next="targetUrl"
      @close="showPaywall = false"
    />
  </section>
</template>
