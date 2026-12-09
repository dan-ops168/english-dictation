<script setup lang="ts">
useHead({ title: '单元管理 · 英语听写' })

interface BookInfo {
  bookCode: string
  versionCode: string
  versionName: string
  versionShort: string
  grade: number
  semester: number
  edition: string
  editionYear: number
  bookName: string
}
interface Unit {
  id: number
  unitKey: string
  unitTitle: string
  unitDesc: string
  unitSort: number
  status: number
  verified: boolean
  verifiedAt: string
  wordCount: number
}

const route = useRoute()
const code = decodeURIComponent(String(route.params.code))

const { data, pending, error, refresh } = await useFetch<{ book: BookInfo | null; units: Unit[] }>(
  '/api/admin/units', { query: { bookCode: code } }
)

const message = ref('')
const isError = ref(false)
let timer: any
function toast(text: string, bad = false) {
  message.value = text
  isError.value = bad
  clearTimeout(timer)
  timer = setTimeout(() => { message.value = '' }, 3000)
}

const editingBook = ref(false)
const savingBook = ref(false)
const bookForm = reactive({
  versionCode: '', versionName: '', versionShort: '', grade: 0,
  semester: 2, edition: '', editionYear: 0, bookName: ''
})

const coverInput = ref<HTMLInputElement | null>(null)
const coverKey = ref(0)
const uploadingCover = ref(false)

function chooseCover() { coverInput.value?.click() }

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('图片读取失败'))
    img.src = src
  })
}

async function makeCoverJpeg(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url)
    const max = 1000
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const width = Math.max(1, Math.round(img.naturalWidth * scale))
    const height = Math.max(1, Math.round(img.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('浏览器不支持图片处理')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(img, 0, 0, width, height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    if (!blob) throw new Error('封面处理失败')
    return blob
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function onCoverChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) { toast('请选择图片文件', true); return }
  if (file.size > 10 * 1024 * 1024) { toast('原图不能超过 10MB', true); return }
  uploadingCover.value = true
  try {
    const jpeg = await makeCoverJpeg(file)
    const fd = new FormData()
    fd.append('bookCode', code)
    fd.append('file', jpeg, `${code}.jpg`)
    await $fetch('/api/admin/cover', { method: 'POST', body: fd })
    coverKey.value++
    toast('封面已更新')
  } catch (e: any) {
    toast(e?.data?.statusMessage || '封面上传失败', true)
  } finally {
    uploadingCover.value = false
  }
}

async function resetCover() {
  if (!window.confirm('确定恢复为默认封面？已上传的封面会被删除。')) return
  uploadingCover.value = true
  try {
    await $fetch('/api/admin/cover', { method: 'DELETE', query: { bookCode: code } })
    coverKey.value++
    toast('已恢复默认封面')
  } catch (e: any) {
    toast(e?.data?.statusMessage || '恢复默认封面失败', true)
  } finally {
    uploadingCover.value = false
  }
}

function openBookEdit() {
  const b = data.value?.book
  if (!b) return
  Object.assign(bookForm, b)
  editingBook.value = true
}

async function saveBook() {
  savingBook.value = true
  try {
    await $fetch('/api/admin/books', { method: 'POST', body: { bookCode: code, ...bookForm } })
    await refresh()
    editingBook.value = false
    toast('书籍信息已保存')
  } catch (e: any) {
    toast(e?.data?.statusMessage || '保存失败', true)
  } finally {
    savingBook.value = false
  }
}

async function saveUnit(u: Unit) {
  try {
    await $fetch('/api/admin/units', {
      method: 'POST',
      body: { bookCode: code, unitKey: u.unitKey, unitTitle: u.unitTitle, unitDesc: u.unitDesc, unitSort: u.unitSort, status: u.status, verified: u.verified }
    })
    await refresh()
    toast(`单元「${u.unitTitle || u.unitKey}」已保存`)
  } catch (e: any) {
    toast(e?.data?.statusMessage || '保存失败', true)
  }
}

async function toggleVerified(u: Unit) {
  const next = !u.verified
  try {
    await $fetch('/api/admin/units', {
      method: 'POST',
      body: { bookCode: code, unitKey: u.unitKey, unitTitle: u.unitTitle, unitDesc: u.unitDesc, unitSort: u.unitSort, status: u.status, verified: next }
    })
    await refresh()
    toast(next ? `「${u.unitTitle || u.unitKey}」已标记为已核对` : `「${u.unitTitle || u.unitKey}」已取消核对`)
  } catch (e: any) {
    toast(e?.data?.statusMessage || '更新核对状态失败', true)
  }
}

const newUnit = reactive({ unitKey: '', unitTitle: '', unitDesc: '', unitSort: 0 })
const addingUnit = ref(false)

async function addUnit() {
  if (!newUnit.unitKey.trim()) { toast('请填写单元编码，如 u1', true); return }
  addingUnit.value = true
  try {
    await $fetch('/api/admin/units', {
      method: 'POST',
      body: { bookCode: code, unitKey: newUnit.unitKey.trim(), unitTitle: newUnit.unitTitle.trim(), unitDesc: newUnit.unitDesc.trim(), unitSort: newUnit.unitSort, status: 1 }
    })
    newUnit.unitKey = ''; newUnit.unitTitle = ''; newUnit.unitDesc = ''; newUnit.unitSort = 0
    await refresh()
    toast('单元已新增')
  } catch (e: any) {
    toast(e?.data?.statusMessage || '新增失败', true)
  } finally {
    addingUnit.value = false
  }
}

async function deleteUnit(u: Unit) {
  if (!window.confirm(`确定删除单元「${u.unitTitle || u.unitKey}」及其中 ${u.wordCount} 个词条？此操作不可恢复。`)) return
  try {
    await $fetch(`/api/admin/units/${u.id}`, { method: 'DELETE' })
    await refresh()
    toast('单元已删除')
  } catch (e: any) {
    toast(e?.data?.statusMessage || '删除失败', true)
  }
}

function formatVerifiedAt(v: string) {
  if (!v) return ''
  return v.replace('T', ' ').slice(0, 16)
}
</script>

<template>
  <section>
    <div class="admin-head">
      <div class="admin-head-main">
        <BookCover :key="coverKey" :book-code="code" :name="data?.book?.bookName" size="md" />
        <div>
          <div class="small muted"><NuxtLink to="/admin">← 教材列表</NuxtLink></div>
          <h1 class="page-title">{{ data?.book?.bookName || code }}</h1>
          <p class="page-sub">
            {{ data?.book?.versionShort }} · {{ data?.book?.grade }} 年级 {{ data?.book?.semester === 1 ? '上册' : '下册' }}
            · {{ data?.book?.edition || '—' }} 版
          </p>
        </div>
      </div>
      <div class="admin-actions">
        <input ref="coverInput" type="file" accept="image/jpeg,image/png,image/webp" style="display:none" @change="onCoverChange">
        <button class="btn btn-sm" :disabled="uploadingCover" @click="chooseCover">{{ uploadingCover ? '上传中…' : '上传封面' }}</button>
        <button class="btn btn-sm" :disabled="uploadingCover" @click="resetCover">恢复默认</button>
        <NuxtLink to="/admin/import" class="btn btn-sm btn-primary">批量导入</NuxtLink>
        <button class="btn btn-sm" @click="openBookEdit">编辑书籍信息</button>
      </div>
    </div>

    <div v-if="message" class="alert" :class="isError ? 'alert-error' : 'alert-success'">{{ message }}</div>

    <div v-if="editingBook" class="card mt16">
      <h2 class="section-title">书籍信息（保存后作用于本书全部单元）</h2>
      <div class="form-row">
        <div class="field"><label>书名</label><input v-model="bookForm.bookName" type="text"></div>
        <div class="field"><label>版本简称</label><input v-model="bookForm.versionShort" type="text"></div>
        <div class="field"><label>版本全称</label><input v-model="bookForm.versionName" type="text"></div>
        <div class="field"><label>版本编码</label><input v-model="bookForm.versionCode" type="text"></div>
        <div class="field"><label>年级</label><input v-model.number="bookForm.grade" type="number" min="1" max="12"></div>
        <div class="field"><label>学期</label><select v-model.number="bookForm.semester"><option :value="1">上册</option><option :value="2">下册</option></select></div>
        <div class="field"><label>版次</label><input v-model="bookForm.edition" type="text" placeholder="如 2024"></div>
        <div class="field"><label>版次年份</label><input v-model.number="bookForm.editionYear" type="number"></div>
      </div>
      <div class="admin-actions mt16">
        <button class="btn btn-primary btn-sm" :disabled="savingBook" @click="saveBook">{{ savingBook ? '保存中…' : '保存' }}</button>
        <button class="btn btn-sm" @click="editingBook = false">取消</button>
      </div>
    </div>

    <div v-if="pending" class="loading">加载中…</div>
    <div v-else-if="error" class="empty">加载失败：{{ error.message }}</div>
    <template v-else>
      <div class="table-wrap mt16">
        <table class="admin-table">
          <thead>
            <tr>
              <th class="cell-tiny">排序</th>
              <th class="cell-narrow">单元编码</th>
              <th>单元标题</th>
              <th>中文描述</th>
              <th class="cell-tiny">词数</th>
              <th class="cell-narrow">状态</th>
              <th class="cell-narrow">核对</th>
              <th class="cell-actions"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in data?.units || []" :key="u.id">
              <td><input v-model.number="u.unitSort" type="number"></td>
              <td class="muted">{{ u.unitKey }}</td>
              <td><input v-model="u.unitTitle" type="text"></td>
              <td><input v-model="u.unitDesc" type="text"></td>
              <td class="num">{{ u.wordCount }}</td>
              <td>
                <select v-model.number="u.status">
                  <option :value="1">启用</option>
                  <option :value="0">停用</option>
                </select>
              </td>
              <td>
                <button
                  class="btn btn-sm verify-btn"
                  :class="u.verified ? 'is-verified' : 'is-unverified'"
                  @click="toggleVerified(u)"
                  :title="u.verified ? (u.verifiedAt ? `已核对：${formatVerifiedAt(u.verifiedAt)}` : '已核对') : '点击标记为已核对'"
                >{{ u.verified ? '已核对' : '未核对' }}</button>
                <div v-if="u.verified && u.verifiedAt" class="small muted verify-time">{{ formatVerifiedAt(u.verifiedAt) }}</div>
              </td>
              <td class="cell-actions">
                <button class="btn btn-sm" @click="saveUnit(u)">保存</button>
                <NuxtLink :to="`/admin/unit/${u.id}`" class="btn btn-sm">词条</NuxtLink>
                <button class="btn btn-sm" @click="deleteUnit(u)">删除</button>
              </td>
            </tr>
            <tr v-if="!data?.units?.length">
              <td colspan="8" class="empty">本书还没有单元，请在下方新增，或使用批量导入。</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="card add-panel">
        <h2 class="section-title">新增单元</h2>
        <div class="form-row">
          <div class="field"><label>单元编码 *</label><input v-model="newUnit.unitKey" type="text" placeholder="如 u1"></div>
          <div class="field"><label>单元标题</label><input v-model="newUnit.unitTitle" type="text" placeholder="如 Unit 1"></div>
          <div class="field"><label>中文描述</label><input v-model="newUnit.unitDesc" type="text" placeholder="如 第一单元"></div>
          <div class="field"><label>排序</label><input v-model.number="newUnit.unitSort" type="number"></div>
          <div class="field"><label>&nbsp;</label><button class="btn btn-primary" :disabled="addingUnit" @click="addUnit">{{ addingUnit ? '新增中…' : '新增' }}</button></div>
        </div>
      </div>
    </template>
  </section>
</template>
