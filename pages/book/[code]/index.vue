<script setup lang="ts">
interface Unit {
  id: number
  unitKey: string
  unitTitle: string
  unitDesc: string
  unitSort: number
  wordCount: number
}
interface Book {
  bookCode: string
  bookName: string
  versionShort: string
  grade: number
  semester: number
  edition: string
}

const route = useRoute()
const code = String(route.params.code)

const { data: units, pending } = await useFetch<Unit[]>(`/api/books/${encodeURIComponent(code)}/units`)
const { data: catalog } = await useFetch<Book[]>('/api/catalog')
const book = computed(() => (catalog.value || []).find(b => b.bookCode === code))

const seed = Math.random().toString(36).slice(2, 9)

function wordsUrl(unitKey: string, order: 'book' | 'random') {
  const q = new URLSearchParams({ units: unitKey, order })
  if (order === 'random') q.set('seed', seed)
  return `/book/${encodeURIComponent(code)}/words?${q.toString()}`
}
function selectUrl(unitKey: string) {
  return `/book/${encodeURIComponent(code)}/select?units=${encodeURIComponent(unitKey)}`
}
</script>

<template>
  <section>
    <div class="book-hero">
      <BookCover :book-code="code" :name="book?.bookName" size="lg" />
      <div class="book-hero-main">
        <NuxtLink to="/" class="btn btn-ghost btn-sm" style="margin-left:-10px">← 换教材</NuxtLink>
        <h1 class="page-title">{{ book?.bookName || code }}</h1>
        <p class="page-sub">
          <span v-if="book?.versionShort">{{ book.versionShort }}</span>
          <span v-if="book?.edition"> · {{ book.edition }} 版</span>
          <span v-if="book"> · {{ book.grade }} 年级{{ book.semester === 1 ? '上册' : '下册' }}</span>
        </p>
      </div>
    </div>

    <div class="card info-card">
      <div class="section-title" style="margin-bottom:6px">每个单元可以这样用</div>
      <ul class="info-list">
        <li><b>按课本顺序</b>：单词按教材词序排列，适合背记、核对。</li>
        <li><b>随机顺序</b>：打乱顺序，适合听写练习。</li>
        <li><b>选词打印</b>：只挑这个单元里的部分单词，做成练习卷。</li>
      </ul>
    </div>

    <div v-if="pending" class="loading">加载中…</div>
    <div v-else-if="!units?.length" class="empty">暂无单元。</div>
    <div v-else class="unit-card-list">
      <div v-for="u in units" :key="u.unitKey" class="unit-card">
        <div class="unit-head">
          <div style="min-width:0">
            <div class="u-title">{{ u.unitTitle || u.unitKey }}</div>
            <div v-if="u.unitDesc" class="u-desc">{{ u.unitDesc }}</div>
          </div>
          <span class="tag tag-gray">{{ u.wordCount }} 词</span>
        </div>
        <div class="unit-actions">
          <NuxtLink class="btn btn-sm" :to="wordsUrl(u.unitKey, 'book')">按课本顺序</NuxtLink>
          <NuxtLink class="btn btn-sm" :to="wordsUrl(u.unitKey, 'random')">随机顺序</NuxtLink>
          <NuxtLink class="btn btn-sm btn-primary" :to="selectUrl(u.unitKey)">选词打印</NuxtLink>
        </div>
      </div>
    </div>

    <div class="card multi-entry">
      <div style="min-width:0">
        <div class="section-title" style="margin-bottom:2px">多个单元组合</div>
        <p class="small muted" style="margin:0">较少使用：跨单元挑选部分单词，组合成一张练习卷。</p>
      </div>
      <NuxtLink class="btn btn-sm" :to="`/book/${encodeURIComponent(code)}/select`">跨单元选词</NuxtLink>
    </div>
  </section>
</template>
