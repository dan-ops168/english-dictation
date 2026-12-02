<script setup lang="ts">
useHead({ title: '兑换打印权限 · 英语听写' })

interface RedeemResult {
  ok: boolean
  already: boolean
  entitlement: {
    scopeMode: 'book' | 'all'
    bookCode: string
    title: string
  }
}

const route = useRoute()
const code = ref('')
const loading = ref(false)
const error = ref('')
const result = ref<RedeemResult | null>(null)

const next = computed(() => {
  const n = String(route.query.next || '')
  return n.startsWith('/') && !n.startsWith('//') ? n : ''
})

async function submit() {
  const value = code.value.trim()
  if (!value) {
    error.value = '请输入兑换码'
    return
  }
  loading.value = true
  error.value = ''
  try {
    result.value = await $fetch<RedeemResult>('/api/redeem', {
      method: 'POST',
      body: { code: value }
    })
    if (next.value) {
      await navigateTo(next.value)
    }
  } catch (e: any) {
    error.value = e?.data?.statusMessage || e?.data?.message || '兑换失败，请检查兑换码'
  } finally {
    loading.value = false
  }
}

function resultUrl() {
  const r = result.value
  if (!r) return '/'
  if (r.entitlement.scopeMode === 'all') return '/'
  return `/book/${encodeURIComponent(r.entitlement.bookCode)}`
}
</script>

<template>
  <section class="redeem-wrap">
    <div class="book-hero">
      <div class="book-hero-main">
        <NuxtLink to="/" class="btn btn-ghost btn-sm" style="margin-left:-10px">← 返回首页</NuxtLink>
        <h1 class="page-title">兑换打印权限</h1>
        <p class="page-sub">输入小红书订单中获取的兑换码，解锁对应教材的打印版式。</p>
      </div>
    </div>

    <div class="card">
      <form @submit.prevent="submit">
        <div class="field">
          <label>兑换码</label>
          <input
            v-model="code"
            type="text"
            class="code-input"
            placeholder="例如 ED7K-9QMX-4P2A"
            autocomplete="off"
            spellcheck="false"
            autofocus
          >
        </div>
        <div v-if="error" class="alert alert-error">{{ error }}</div>
        <button class="btn btn-primary btn-block mt16" :disabled="loading || !code.trim()">
          {{ loading ? '兑换中…' : '立即兑换' }}
        </button>
      </form>
    </div>

    <div v-if="result" class="card success-card mt16">
      <h2 class="section-title">兑换成功</h2>
      <p style="margin:0 0 12px">
        已解锁：<b>{{ result.entitlement.title }}</b>
        <span v-if="result.already" class="tag tag-gray">本设备此前已解锁</span>
      </p>
      <div class="flex gap8 wrap">
        <NuxtLink :to="resultUrl()" class="btn btn-primary btn-sm">
          {{ result.entitlement.scopeMode === 'all' ? '去选择教材' : '去打印本册' }}
        </NuxtLink>
        <NuxtLink to="/account" class="btn btn-sm">查看我的权限</NuxtLink>
      </div>
    </div>

    <div class="card mt16">
      <h2 class="section-title">使用说明</h2>
      <ul class="info-list">
        <li>兑换码不限设备，手机和电脑都可以使用。</li>
        <li>兑换后，对应教材的“打印单词表”按钮即可使用。</li>
        <li>如果提示兑换码失效，请重新下载购买时收到的百度网盘文件。</li>
        <li>免费用户仍可查看词表和在线听写。</li>
      </ul>
    </div>
  </section>
</template>
