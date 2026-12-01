<script setup lang="ts">
interface Book {
  bookCode: string
  bookName: string
  versionCode: string
  versionName: string
  versionShort: string
  grade: number
  semester: number
  edition: string
  editionYear: number
  unitCount: number
}

const { data: catalog, pending, error } = await useFetch<Book[]>('/api/catalog')

const versionCode = ref('')
const grade = ref<number | null>(null)
const semester = ref<number | null>(null)

const versions = computed(() => {
  const map = new Map<string, { code: string; short: string; name: string }>()
  for (const b of catalog.value || []) {
    if (!map.has(b.versionCode)) {
      map.set(b.versionCode, { code: b.versionCode, short: b.versionShort, name: b.versionName })
    }
  }
  return [...map.values()]
})

const grades = computed(() =>
  [...new Set((catalog.value || [])
    .filter(b => b.versionCode === versionCode.value)
    .map(b => b.grade))].sort((a, b) => a - b)
)

const semesters = computed(() =>
  [...new Set((catalog.value || [])
    .filter(b => b.versionCode === versionCode.value && b.grade === grade.value)
    .map(b => b.semester))].sort((a, b) => a - b)
)

const books = computed(() =>
  (catalog.value || []).filter(b =>
    b.versionCode === versionCode.value &&
    b.grade === grade.value &&
    b.semester === semester.value
  )
)

function semesterLabel(s: number) {
  return s === 1 ? '上册' : '下册'
}

watchEffect(() => {
  const list = catalog.value || []
  if (!list.length) return
  if (!versionCode.value) versionCode.value = versions.value[0]?.code || ''
  if (grade.value == null && grades.value.length) grade.value = grades.value[0]
  if (semester.value == null && semesters.value.length) semester.value = semesters.value[0]
})

watch(versionCode, () => {
  if (grade.value != null && !grades.value.includes(grade.value)) {
    grade.value = grades.value[0] ?? null
  }
})

watch(grade, () => {
  if (semester.value != null && !semesters.value.includes(semester.value)) {
    semester.value = semesters.value[0] ?? null
  }
})
</script>

<template>
  <section>
    <h1 class="page-title">选择教材</h1>
    <p class="page-sub">按版本、年级、学期找到你要听写的课本。</p>

    <div class="card">
      <div class="field-grid">
        <div class="field">
          <label>版本</label>
          <select v-model="versionCode">
            <option v-for="v in versions" :key="v.code" :value="v.code">{{ v.short }}</option>
          </select>
        </div>
        <div class="field">
          <label>年级</label>
          <select v-model.number="grade">
            <option v-for="g in grades" :key="g" :value="g">{{ g }} 年级</option>
          </select>
        </div>
        <div class="field">
          <label>学期</label>
          <select v-model.number="semester">
            <option v-for="s in semesters" :key="s" :value="s">{{ semesterLabel(s) }}</option>
          </select>
        </div>
      </div>
    </div>

    <div v-if="pending" class="loading">加载中…</div>
    <div v-else-if="error" class="empty">加载失败，请确认数据库服务已启动。</div>
    <template v-else>
      <div v-if="!books.length" class="empty">该条件下暂无教材。</div>
      <div v-else class="book-grid">
        <NuxtLink
          v-for="b in books"
          :key="b.bookCode"
          class="book-card"
          :to="`/book/${encodeURIComponent(b.bookCode)}`"
        >
          <BookCover :book-code="b.bookCode" :name="b.bookName" size="md" />
          <div class="book-card-body">
            <div class="name">{{ b.bookName }}</div>
            <div class="meta">
              <span class="tag">{{ b.versionShort }}</span>
              <span v-if="b.edition" class="tag tag-orange">{{ b.edition }} 版</span>
              <span class="tag tag-gray">{{ b.unitCount }} 个单元</span>
            </div>
          </div>
        </NuxtLink>
      </div>
    </template>
  </section>
</template>
