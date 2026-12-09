<script setup lang="ts">
useHead({ title: '词条管理 · 英语听写' })

interface UnitInfo {
  id: number
  bookCode: string
  versionShort: string
  grade: number
  semester: number
  bookName: string
  unitKey: string
  unitTitle: string
  unitDesc: string
  unitSort: number
  status: number
}
interface Word {
  id: number
  sourceId: string
  wordType: number
  english: string
  chinese: string
  phonetic: string
  pos: string
  audioKey: string
  star: number
  seq: number
}

const route = useRoute()
const unitId = Number(route.params.id)

const { data, pending, error, refresh } = await useFetch<{ unit: UnitInfo; words: Word[] }>(
  '/api/admin/words', { query: { unitId } }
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

const keyword = ref('')
const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  const list = data.value?.words || []
  if (!k) return list
  return list.filter(w => w.english.toLowerCase().includes(k) || w.chinese.includes(keyword.value.trim()))
})

const typeLabel = (t: number) => (t === 2 ? '短语' : t === 3 ? '句子' : '单词')

async function saveWord(w: Word) {
  try {
    await $fetch('/api/admin/words', {
      method: 'POST',
      body: {
        id: w.id,
        english: w.english,
        chinese: w.chinese,
        phonetic: w.phonetic,
        pos: w.pos,
        wordType: w.wordType,
        audioKey: w.audioKey,
        star: w.star,
        seq: w.seq
      }
    })
    await refresh()
    toast(`「${w.english}」已保存`)
  } catch (e: any) {
    toast(e?.data?.statusMessage || '保存失败', true)
  }
}

const newWord = reactive({ english: '', chinese: '', phonetic: '', pos: '', wordType: 1, seq: 0 })
const adding = ref(false)

async function addWord() {
  if (!newWord.english.trim() || !newWord.chinese.trim()) {
    toast('英文和中文必填', true)
    return
  }
  adding.value = true
  try {
    await $fetch('/api/admin/words', {
      method: 'POST',
      body: {
        unitId,
        english: newWord.english.trim(),
        chinese: newWord.chinese.trim(),
        phonetic: newWord.phonetic.trim(),
        pos: newWord.pos.trim(),
        wordType: newWord.wordType,
        seq: newWord.seq
      }
    })
    newWord.english = ''
    newWord.chinese = ''
    newWord.phonetic = ''
    newWord.pos = ''
    newWord.seq = 0
    await refresh()
    toast('词条已新增')
  } catch (e: any) {
    toast(e?.data?.statusMessage || '新增失败', true)
  } finally {
    adding.value = false
  }
}

async function deleteWord(w: Word) {
  if (!window.confirm(`确定删除「${w.english}」？`)) return
  try {
    await $fetch(`/api/admin/words/${w.id}`, { method: 'DELETE' })
    await refresh()
    toast('词条已删除')
  } catch (e: any) {
    toast(e?.data?.statusMessage || '删除失败', true)
  }
}

// 拖拽排序
const draggingId = ref<number | null>(null)
const dragOverId = ref<number | null>(null)
const reordering = ref(false)
const canDrag = computed(() => !keyword.value.trim() && !reordering.value)

function onDragStart(e: DragEvent, w: Word) {
  if (!canDrag.value) return
  draggingId.value = w.id
  dragOverId.value = null
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(w.id))
  }
}

function onDragOver(e: DragEvent, w: Word) {
  if (!canDrag.value || draggingId.value == null) return
  e.preventDefault()
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
  dragOverId.value = w.id
}

function onDragLeave(w: Word) {
  if (dragOverId.value === w.id) dragOverId.value = null
}

async function onDrop(e: DragEvent, target: Word) {
  e.preventDefault()
  if (!canDrag.value || draggingId.value == null) return
  const fromId = draggingId.value
  const toId = target.id
  dragOverId.value = null
  draggingId.value = null
  if (fromId === toId) return

  const list = data.value?.words
  if (!list) return
  const fromIndex = list.findIndex(x => x.id === fromId)
  const toIndex = list.findIndex(x => x.id === toId)
  if (fromIndex < 0 || toIndex < 0) return

  // 本地先调整顺序，提升交互响应
  const moved = list.splice(fromIndex, 1)[0]
  list.splice(toIndex, 0, moved)
  // 同步更新本地 seq 显示
  list.forEach((item, idx) => { item.seq = idx + 1 })

  const orderedIds = list.map(x => x.id)
  reordering.value = true
  try {
    await $fetch('/api/admin/words/reorder', {
      method: 'POST',
      body: { unitId, orderedIds }
    })
    toast('顺序已更新')
  } catch (err: any) {
    toast(err?.data?.statusMessage || '排序保存失败，已恢复原顺序', true)
    await refresh()
  } finally {
    reordering.value = false
  }
}

function onDragEnd() {
  draggingId.value = null
  dragOverId.value = null
}
</script>

<template>
  <section>
    <div class="admin-head">
      <div>
        <div class="small muted">
          <NuxtLink :to="`/admin/book/${encodeURIComponent(data?.unit?.bookCode || '')}`">← 单元列表</NuxtLink>
        </div>
        <h1 class="page-title">{{ data?.unit?.unitTitle || data?.unit?.unitKey || '词条管理' }}</h1>
        <p class="page-sub">
          {{ data?.unit?.bookName }} · {{ data?.unit?.unitKey }}
          <span v-if="data?.unit?.unitDesc"> · {{ data?.unit?.unitDesc }}</span>
          · 共 {{ data?.words?.length || 0 }} 条
        </p>
      </div>
    </div>

    <div v-if="message" class="alert" :class="isError ? 'alert-error' : 'alert-success'">{{ message }}</div>

    <div v-if="pending" class="loading">加载中…</div>
    <div v-else-if="error" class="empty">加载失败：{{ error.message }}</div>
    <template v-else>
      <div class="card">
        <input v-model="keyword" type="text" placeholder="搜索英文或中文…">
        <p class="small muted mt8">
          <template v-if="keyword.trim()">搜索状态下暂不支持拖拽排序，请清空搜索后再调整顺序。</template>
          <template v-else>提示：拖拽左侧“☰”手柄可调整单词顺序，松开后自动保存。</template>
        </p>
      </div>

      <div class="table-wrap mt16">
        <table class="admin-table words-table">
          <thead>
            <tr>
              <th class="cell-drag">排序</th>
              <th class="cell-tiny">序号</th>
              <th>英文</th>
              <th>中文</th>
              <th class="cell-narrow">音标</th>
              <th class="cell-tiny">词性</th>
              <th class="cell-narrow">类型</th>
              <th class="cell-actions"></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="w in filtered"
              :key="w.id"
              :class="{
                'dragging-row': draggingId === w.id,
                'drag-over-row': dragOverId === w.id && draggingId !== w.id
              }"
              @dragover="onDragOver($event, w)"
              @dragleave="onDragLeave(w)"
              @drop="onDrop($event, w)"
            >
              <td class="cell-drag">
                <span
                  class="drag-handle"
                  :class="{ disabled: !canDrag }"
                  :draggable="canDrag"
                  title="拖拽调整顺序"
                  @dragstart="onDragStart($event, w)"
                  @dragend="onDragEnd"
                >☰</span>
              </td>
              <td><input v-model.number="w.seq" type="number"></td>
              <td><input v-model="w.english" type="text"></td>
              <td><input v-model="w.chinese" type="text"></td>
              <td><input v-model="w.phonetic" type="text"></td>
              <td><input v-model="w.pos" type="text"></td>
              <td>
                <select v-model.number="w.wordType">
                  <option :value="1">单词</option>
                  <option :value="2">短语</option>
                  <option :value="3">句子</option>
                </select>
              </td>
              <td class="cell-actions">
                <button class="btn btn-sm" @click="saveWord(w)">保存</button>
                <button class="btn btn-sm" @click="deleteWord(w)">删除</button>
              </td>
            </tr>
            <tr v-if="!filtered.length">
              <td colspan="8" class="empty">{{ keyword ? '没有匹配的词条。' : '本单元还没有词条，请在下方新增。' }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="card add-panel">
        <h2 class="section-title">新增词条</h2>
        <div class="form-row">
          <div class="field"><label>英文 *</label><input v-model="newWord.english" type="text"></div>
          <div class="field"><label>中文 *</label><input v-model="newWord.chinese" type="text"></div>
          <div class="field"><label>音标</label><input v-model="newWord.phonetic" type="text"></div>
          <div class="field"><label>词性</label><input v-model="newWord.pos" type="text"></div>
          <div class="field">
            <label>类型</label>
            <select v-model.number="newWord.wordType">
              <option :value="1">单词</option>
              <option :value="2">短语</option>
              <option :value="3">句子</option>
            </select>
          </div>
          <div class="field"><label>序号</label><input v-model.number="newWord.seq" type="number" placeholder="留空自动"></div>
          <div class="field"><label>&nbsp;</label><button class="btn btn-primary" :disabled="adding" @click="addWord">{{ adding ? '新增中…' : '新增' }}</button></div>
        </div>
        <p class="small muted mt8">提示：类型用于听写时区分单词、短语和句子；音标与词性可留空。新增时留空序号会自动排到末尾。</p>
      </div>
    </template>
  </section>
</template>
