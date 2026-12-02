<script setup lang="ts">
useHead({ title: '教材管理 · 英语听写' })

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
  activeUnits: number
}

const { data: books, pending, error } = await useFetch<Book[]>('/api/admin/books')
const keyword = ref('')

const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  if (!k) return books.value || []
  return (books.value || []).filter(b =>
    b.bookName.toLowerCase().includes(k) ||
    b.bookCode.toLowerCase().includes(k) ||
    b.versionShort.toLowerCase().includes(k) ||
    b.versionName.toLowerCase().includes(k)
  )
})

function semesterLabel(s: number) {
  return s === 1 ? '上册' : '下册'
}

async function logout() {
  await $fetch('/api/admin/logout', { method: 'POST' })
  await navigateTo('/admin/login')
}
</script>

<template>
  <section>
    <div class="admin-head">
      <div>
        <h1 class="page-title">教材管理</h1>
        <p class="page-sub">共 {{ (books || []).length }} 套教材。点击「管理单元」维护单元与词条。</p>
      </div>
      <div class="admin-actions">
        <NuxtLink to="/admin/access-codes" class="btn btn-sm">售卖与兑换码</NuxtLink>
        <NuxtLink to="/admin/import" class="btn btn-primary btn-sm">导入教材</NuxtLink>
        <button class="btn btn-sm" @click="logout">退出</button>
      </div>
    </div>

    <div class="card">
      <input v-model="keyword" type="text" placeholder="搜索书名 / 版本 / 编码…">
    </div>

    <div v-if="pending" class="loading">加载中…</div>
    <div v-else-if="error" class="empty">加载失败：{{ error.message }}</div>
    <div v-else-if="!filtered.length" class="empty">没有匹配的教材。</div>
    <div v-else class="table-wrap mt16">
      <table class="admin-table">
        <thead>
          <tr>
            <th>封面</th>
            <th>书名</th>
            <th>版本</th>
            <th>年级</th>
            <th>版次</th>
            <th>单元</th>
            <th>状态</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="b in filtered" :key="b.bookCode">
            <td><BookCover :book-code="b.bookCode" :name="b.bookName" size="sm" /></td>
            <td>
              <div class="en">{{ b.bookName }}</div>
              <div class="small muted">{{ b.bookCode }}</div>
            </td>
            <td>
              <span class="tag">{{ b.versionShort }}</span>
              <div class="small muted">{{ b.versionName }}</div>
            </td>
            <td>{{ b.grade }} 年级 {{ semesterLabel(b.semester) }}</td>
            <td>{{ b.edition || '—' }}<span v-if="b.editionYear" class="small muted"> / {{ b.editionYear }}</span></td>
            <td class="num">{{ b.activeUnits }} / {{ b.unitCount }}</td>
            <td>
              <span :class="b.activeUnits > 0 ? 'status-on' : 'status-off'">
                {{ b.activeUnits > 0 ? '启用' : '全部停用' }}
              </span>
            </td>
            <td class="cell-actions">
              <NuxtLink :to="`/admin/book/${encodeURIComponent(b.bookCode)}`" class="btn btn-sm">管理单元</NuxtLink>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
