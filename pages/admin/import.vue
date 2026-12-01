<script setup lang="ts">
useHead({ title: '批量导入 · 英语听写' })

interface PreviewResp {
  ok: boolean
  total: number
  errors: { row: number; message: string }[]
  preview: any[]
}
interface ImportResp {
  ok: boolean
  total: number
  errors: { row: number; message: string }[]
  report: { batch: string; books: number; units: number; inserted: number; updated: number; skipped: number } | null
}

const HEADER = 'book_code,version_code,version_name,version_short,grade,semester,edition,edition_year,book_name,unit_key,unit_title,unit_desc,unit_sort,source_id,word_type,english,chinese,phonetic,pos,seq'
const SAMPLE = [
  HEADER,
  'demo-2024,demo,示例版,示例,7,1,2024,2024,示例版七年级上册,u1,Unit 1,第一单元,1,u1_w001,1,hello,你好,/həˈləʊ/,int.,1',
  'demo-2024,demo,示例版,示例,7,1,2024,2024,示例版七年级上册,u1,Unit 1,第一单元,1,u1_w002,2,good morning,早上好,,,2',
  'demo-2024,demo,示例版,示例,7,1,2024,2024,示例版七年级上册,u2,Unit 2,第二单元,2,u2_w001,1,family,家庭,/ˈfæməli/,n.,1'
].join('\n')

const csvText = ref('')
const parsedRows = ref<Record<string, string>[] | null>(null)
const fileName = ref('')
const preview = ref<PreviewResp | null>(null)
const result = ref<ImportResp | null>(null)
const errMsg = ref('')
const busy = ref(false)

async function onFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  fileName.value = file.name
  preview.value = null
  result.value = null
  errMsg.value = ''

  if (/\.(xlsx|xls)$/i.test(file.name)) {
    try {
      const XLSX = await import('xlsx')
      const buf = await file.arrayBuffer()
      const wb = XLSX.read(buf, { type: 'array' })
      const sheet = wb.Sheets[wb.SheetNames[0]]
      const raw = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '', raw: false })
      parsedRows.value = raw.map((r) => {
        const o: Record<string, string> = {}
        for (const k of Object.keys(r)) o[String(k).trim()] = String(r[k] ?? '').trim()
        return o
      })
      csvText.value = ''
    } catch (err: any) {
      parsedRows.value = null
      errMsg.value = `Excel 解析失败：${err?.message || err}`
    }
  } else {
    parsedRows.value = null
    csvText.value = await file.text()
  }
}

function loadSample() {
  csvText.value = SAMPLE
  parsedRows.value = null
  fileName.value = ''
  preview.value = null
  result.value = null
}

function hasData() {
  return !!parsedRows.value || !!csvText.value.trim()
}

function buildBody(extra: Record<string, any>) {
  return parsedRows.value ? { rows: parsedRows.value, ...extra } : { text: csvText.value, ...extra }
}

function downloadTemplate() {
  const blob = new Blob(['\uFEFF' + SAMPLE], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = '教材导入模板.csv'
  a.click()
  URL.revokeObjectURL(url)
}

async function doPreview() {
  if (!hasData()) { errMsg.value = '请先粘贴内容或选择文件'; return }
  busy.value = true
  errMsg.value = ''
  result.value = null
  try {
    preview.value = await $fetch<PreviewResp>('/api/admin/import', {
      method: 'POST', body: buildBody({ dryRun: true })
    })
  } catch (e: any) {
    errMsg.value = e?.data?.statusMessage || '解析失败'
  } finally {
    busy.value = false
  }
}

async function doImport() {
  if (!hasData()) { errMsg.value = '请先粘贴内容或选择文件'; return }
  const n = preview.value?.total
  if (!window.confirm(n ? `确认导入这 ${n} 行数据？` : '确认导入当前数据？')) return
  busy.value = true
  errMsg.value = ''
  try {
    result.value = await $fetch<ImportResp>('/api/admin/import', {
      method: 'POST', body: buildBody({})
    })
    preview.value = null
  } catch (e: any) {
    errMsg.value = e?.data?.statusMessage || '导入失败'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section>
    <div class="admin-head">
      <div>
        <div class="small muted"><NuxtLink to="/admin">← 教材列表</NuxtLink></div>
        <h1 class="page-title">批量导入</h1>
        <p class="page-sub">支持 .csv / .xlsx / .xls 文件，也可直接粘贴 CSV 文本；读取第一个工作表。</p>
      </div>
      <div class="admin-actions">
        <button class="btn btn-sm" @click="loadSample">载入示例</button>
        <button class="btn btn-sm" @click="downloadTemplate">下载模板</button>
      </div>
    </div>

    <div class="card">
      <div class="form-inline">
        <div class="field" style="flex:1;min-width:220px">
          <label>选择 CSV / Excel 文件</label>
          <input type="file" accept=".csv,.txt,.xlsx,.xls" @change="onFile">
        </div>
        <div v-if="fileName" class="small muted">已选择：{{ fileName }}</div>
      </div>
      <div class="field mt16">
        <label>CSV 内容</label>
        <textarea v-model="csvText" placeholder="在此粘贴 CSV 内容…" @input="parsedRows = null"></textarea>
      </div>
      <div class="admin-actions mt16">
        <button class="btn btn-sm" :disabled="busy" @click="doPreview">{{ busy ? '处理中…' : '预览校验' }}</button>
        <button class="btn btn-primary btn-sm" :disabled="busy" @click="doImport">开始导入</button>
      </div>
      <p class="small muted mt8">
        表头支持英文列名（book_code、unit_key、english、chinese 等）与常见中文列名。
        新书首次导入需补齐版本、年级、书名；已有教材可只填 book_code、unit_key、english、chinese。
      </p>
    </div>

    <div v-if="errMsg" class="alert alert-error">{{ errMsg }}</div>

    <div v-if="preview" class="card mt16">
      <h2 class="section-title">校验结果</h2>
      <div class="alert" :class="preview.ok ? 'alert-success' : 'alert-error'">
        共解析 {{ preview.total }} 行，{{ preview.ok ? '校验通过，可以导入。' : `发现 ${preview.errors.length} 个问题。` }}
      </div>
      <ul v-if="preview.errors.length" class="err-list">
        <li v-for="(e, i) in preview.errors" :key="i">第 {{ e.row }} 行：{{ e.message }}</li>
      </ul>
      <div class="table-wrap preview-wrap">
        <table class="admin-table">
          <thead>
            <tr><th>#</th><th>book_code</th><th>unit_key</th><th>英文</th><th>中文</th><th>类型</th><th>source_id</th></tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in preview.preview" :key="i">
              <td>{{ i + 1 }}</td>
              <td>{{ r.bookCode }}</td>
              <td>{{ r.unitKey }}</td>
              <td>{{ r.english }}</td>
              <td>{{ r.chinese }}</td>
              <td>{{ r.wordType === 2 ? '短语' : r.wordType === 3 ? '句子' : '单词' }}</td>
              <td class="muted">{{ r.sourceId || '（自动）' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="preview.total > preview.preview.length" class="small muted mt8">
        仅预览前 {{ preview.preview.length }} 行。
      </p>
    </div>

    <div v-if="result" class="card mt16">
      <h2 class="section-title">导入结果</h2>
      <div v-if="result.errors.length" class="alert alert-error">
        导入未执行，发现 {{ result.errors.length }} 个问题。
        <ul class="err-list">
          <li v-for="(e, i) in result.errors" :key="i">{{ e.row ? `第 ${e.row} 行：` : '' }}{{ e.message }}</li>
        </ul>
      </div>
      <template v-else-if="result.report">
        <div class="alert alert-success">
          导入完成：新增 {{ result.report.inserted }} 条，更新 {{ result.report.updated }} 条，无变化 {{ result.report.skipped }} 条；
          涉及 {{ result.report.books }} 本书、{{ result.report.units }} 个单元。
        </div>
        <p class="small muted mt8">导入批次：{{ result.report.batch }}</p>
        <div class="admin-actions mt16">
          <NuxtLink to="/admin" class="btn btn-sm btn-primary">返回教材列表</NuxtLink>
        </div>
      </template>
    </div>
  </section>
</template>
