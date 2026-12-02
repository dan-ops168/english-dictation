<script setup lang="ts">
useHead({ title: '售卖与兑换码 · 英语听写' })

interface Item {
  id: number
  scopeMode: 'book' | 'all'
  bookCode: string
  title: string
  priceCents: number
  shopUrl: string
  activeCodeId: number | null
  code: string
  version: number
  redeemCount: number
  codeStatus: string | null
  codeCreatedAt: string | null
  activeEntitlements: number
}

interface HistoryRow {
  id: number
  code: string
  version: number
  status: string
  redeemCount: number
  createdAt: string
  disabledAt: string | null
}

const { data: items, pending, error, refresh } = await useFetch<Item[]>('/api/admin/access-codes')
const keyword = ref('')
const message = ref('')
const isError = ref(false)
const busy = ref(false)
const history = ref<{ title: string; rows: HistoryRow[] } | null>(null)
let timer: any

function toast(text: string, bad = false) {
  message.value = text
  isError.value = bad
  clearTimeout(timer)
  timer = setTimeout(() => { message.value = '' }, 5000)
}

const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  const list = items.value || []
  if (!k) return list
  return list.filter(i =>
    i.title.toLowerCase().includes(k) ||
    i.bookCode.toLowerCase().includes(k) ||
    i.code.toLowerCase().includes(k)
  )
})

async function syncItems() {
  busy.value = true
  try {
    const res = await $fetch<{ created: number }>('/api/admin/access-codes/sync', { method: 'POST' })
    toast(res.created ? `已生成 ${res.created} 个兑换码` : '所有售卖项都已有生效兑换码')
    await refresh()
  } catch (e: any) {
    toast(e?.data?.statusMessage || '初始化失败', true)
  } finally {
    busy.value = false
  }
}

async function copyCode(item: Item) {
  if (!item.code) {
    toast('当前还没有兑换码，请先初始化或轮换', true)
    return
  }
  try {
    await navigator.clipboard.writeText(item.code)
    toast('兑换码已复制')
  } catch {
    window.prompt('请手动复制兑换码', item.code)
  }
}

async function rotate(item: Item) {
  const custom = window.prompt(
    `为「${item.title}」生成新兑换码。\n留空自动生成，也可以输入 8-32 位自定义码。`,
    ''
  )
  if (custom === null) return
  if (!window.confirm('旧兑换码将立即失效，并回收所有旧码权限。确定轮换？')) return

  busy.value = true
  try {
    const res = await $fetch<{ code: string; revokedCount: number }>('/api/admin/access-codes/rotate', {
      method: 'POST',
      body: { saleItemId: item.id, customCode: custom.trim() || undefined }
    })
    toast(`已轮换。新码：${res.code}；回收权限 ${res.revokedCount} 个`)
    await refresh()
  } catch (e: any) {
    toast(e?.data?.statusMessage || '轮换失败', true)
  } finally {
    busy.value = false
  }
}

async function disable(item: Item) {
  if (!window.confirm(`确定停用「${item.title}」的当前兑换码？\n所有已解锁设备会立即失去权限。`)) return
  busy.value = true
  try {
    const res = await $fetch<{ revokedCount: number }>('/api/admin/access-codes/disable', {
      method: 'POST',
      body: { saleItemId: item.id }
    })
    toast(`已停用，回收权限 ${res.revokedCount} 个`)
    await refresh()
  } catch (e: any) {
    toast(e?.data?.statusMessage || '停用失败', true)
  } finally {
    busy.value = false
  }
}

async function savePrice(item: Item, event: Event) {
  const yuan = Number((event.target as HTMLInputElement).value)
  if (!Number.isFinite(yuan) || yuan < 0) {
    toast('价格格式不正确', true)
    return
  }
  try {
    await $fetch('/api/admin/access-codes/update', {
      method: 'POST',
      body: { saleItemId: item.id, priceCents: Math.round(yuan * 100), shopUrl: item.shopUrl }
    })
    toast(`「${item.title}」价格已保存`)
    await refresh()
  } catch (e: any) {
    toast(e?.data?.statusMessage || '保存失败', true)
  }
}

async function openHistory(item: Item) {
  try {
    const rows = await $fetch<HistoryRow[]>('/api/admin/access-codes/history', {
      query: { saleItemId: item.id }
    })
    history.value = { title: item.title, rows }
  } catch (e: any) {
    toast(e?.data?.statusMessage || '历史记录加载失败', true)
  }
}

async function exportCodes() {
  try {
    const res = await $fetch<{ text: string }>('/api/admin/access-codes/export')
    if (!res.text) {
      toast('没有可导出的生效兑换码', true)
      return
    }
    const blob = new Blob(['\uFEFF' + res.text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `兑换码-${new Date().toISOString().slice(0, 10)}.txt`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast('兑换码已导出')
  } catch (e: any) {
    toast(e?.data?.statusMessage || '导出失败', true)
  }
}

function priceText(item: Item) {
  return (item.priceCents / 100).toFixed(2)
}
</script>

<template>
  <section>
    <div class="admin-head">
      <div>
        <div class="small muted"><NuxtLink to="/admin">← 教材管理</NuxtLink></div>
        <h1 class="page-title">售卖与兑换码</h1>
        <p class="page-sub">每个商品一个固定兑换码，不限设备；轮换会立即回收旧权限。</p>
      </div>
      <div class="admin-actions">
        <button class="btn btn-sm" :disabled="busy" @click="syncItems">初始化/补齐兑换码</button>
        <button class="btn btn-sm" @click="exportCodes">导出网盘文案</button>
      </div>
    </div>

    <div v-if="message" class="alert" :class="isError ? 'alert-error' : 'alert-success'">{{ message }}</div>

    <div class="card">
      <input v-model="keyword" type="text" placeholder="搜索教材 / 编码 / 兑换码…">
    </div>

    <div v-if="pending" class="loading">加载中…</div>
    <div v-else-if="error" class="empty">加载失败：{{ error.message }}</div>
    <div v-else-if="!filtered.length" class="empty">暂无售卖项，点击右上角“初始化/补齐兑换码”。</div>
    <div v-else class="table-wrap mt16">
      <table class="admin-table">
        <thead>
          <tr>
            <th>商品</th>
            <th>当前兑换码</th>
            <th class="cell-tiny">版本</th>
            <th class="cell-tiny">兑换</th>
            <th class="cell-tiny">有效权限</th>
            <th class="cell-narrow">价格(元)</th>
            <th class="cell-actions">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in filtered" :key="item.id">
            <td>
              <div class="en">{{ item.title }}</div>
              <div class="small muted">
                <span class="tag" :class="item.scopeMode === 'all' ? 'tag-green' : 'tag-gray'">
                  {{ item.scopeMode === 'all' ? '全站' : '单册' }}
                </span>
                <span v-if="item.bookCode"> {{ item.bookCode }}</span>
              </div>
            </td>
            <td>
              <div v-if="item.code" class="code-text">{{ item.code }}</div>
              <span v-else class="status-off">未生成</span>
              <div v-if="item.codeStatus" class="small muted">{{ item.codeStatus }}</div>
            </td>
            <td class="num">v{{ item.version || '—' }}</td>
            <td class="num">{{ item.redeemCount }}</td>
            <td class="num">{{ item.activeEntitlements }}</td>
            <td>
              <input
                type="number"
                min="0"
                step="0.01"
                :value="priceText(item)"
                @change="savePrice(item, $event)"
              >
            </td>
            <td class="cell-actions">
              <button class="btn btn-sm" :disabled="busy" @click="copyCode(item)">复制</button>
              <button class="btn btn-sm" :disabled="busy" @click="rotate(item)">轮换</button>
              <button class="btn btn-sm" :disabled="busy || !item.code" @click="disable(item)">停用</button>
              <button class="btn btn-sm" :disabled="busy" @click="openHistory(item)">历史</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="history" class="card mt16">
      <div class="toolbar spread">
        <h2 class="section-title" style="margin:0">「{{ history.title }}」兑换码历史</h2>
        <button class="btn btn-sm" @click="history = null">关闭</button>
      </div>
      <div class="table-wrap mt16">
        <table class="admin-table">
          <thead>
            <tr>
              <th>版本</th>
              <th>兑换码</th>
              <th>状态</th>
              <th>兑换次数</th>
              <th>创建时间</th>
              <th>停用时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in history.rows" :key="row.id">
              <td class="num">v{{ row.version }}</td>
              <td class="code-text">{{ row.code }}</td>
              <td>
                <span :class="row.status === 'active' ? 'status-on' : 'status-off'">
                  {{ row.status === 'active' ? '生效' : '已停用' }}
                </span>
              </td>
              <td class="num">{{ row.redeemCount }}</td>
              <td class="small muted">{{ row.createdAt }}</td>
              <td class="small muted">{{ row.disabledAt || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="card mt16">
      <h2 class="section-title">网盘发货说明</h2>
      <ul class="info-list">
        <li>每个商品放一个独立百度网盘文件，避免单册买家看到其他书的兑换码。</li>
        <li>点击“导出网盘文案”生成当前所有生效码，复制到对应网盘文件。</li>
        <li>轮换后旧码立即失效，网站会提示买家重新下载网盘文件。</li>
      </ul>
    </div>
  </section>
</template>
