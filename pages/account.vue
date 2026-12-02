<script setup lang="ts">
useHead({ title: '我的权限 · 英语听写' })

interface Entitlement {
  id: number
  scopeMode: 'book' | 'all'
  bookCode: string
  title: string
  createdAt: string
}

interface Me {
  subjectId: number | null
  device: string | null
  entitlements: Entitlement[]
  revokedCount: number
}

const { data, pending, refresh } = await useFetch<Me>('/api/me', { getCachedData: () => undefined })
const entitlements = computed(() => data.value?.entitlements || [])

function targetUrl(e: Entitlement) {
  return e.scopeMode === 'all' ? '/' : `/book/${encodeURIComponent(e.bookCode)}`
}
</script>

<template>
  <section>
    <div class="book-hero">
      <div class="book-hero-main">
        <NuxtLink to="/" class="btn btn-ghost btn-sm" style="margin-left:-10px">← 返回首页</NuxtLink>
        <h1 class="page-title">我的权限</h1>
        <p class="page-sub">当前设备已解锁的打印版内容。</p>
      </div>
    </div>

    <div v-if="pending" class="loading">加载中…</div>
    <template v-else>
      <div class="card">
        <div class="toolbar spread">
          <div>
            <div class="small muted">设备识别码</div>
            <div class="device-code">{{ data?.device || '—' }}</div>
          </div>
          <button class="btn btn-sm" @click="refresh()">刷新</button>
        </div>
      </div>

      <div v-if="data?.revokedCount" class="alert alert-error">
        你之前兑换的部分权限已失效，可能是兑换码已更新。请重新下载购买时收到的百度网盘文件，并使用最新兑换码。
      </div>

      <div v-if="!entitlements.length" class="card mt16">
        <div class="empty" style="padding:24px 12px">
          当前设备还没有解锁打印版。
          <div class="mt16">
            <NuxtLink to="/redeem" class="btn btn-primary btn-sm">输入兑换码</NuxtLink>
          </div>
        </div>
      </div>

      <div v-else class="mt16 entitlement-list">
        <div v-for="e in entitlements" :key="e.id" class="card entitlement-row">
          <div>
            <div class="entitlement-title">
              {{ e.title }}
              <span class="tag" :class="e.scopeMode === 'all' ? 'tag-green' : 'tag-gray'">
                {{ e.scopeMode === 'all' ? '全站永久' : '单册永久' }}
              </span>
            </div>
            <div class="small muted">解锁时间：{{ e.createdAt }}</div>
          </div>
          <NuxtLink :to="targetUrl(e)" class="btn btn-sm">去使用</NuxtLink>
        </div>
      </div>

      <div class="card mt16">
        <h2 class="section-title">需要帮助？</h2>
        <ul class="info-list">
          <li>兑换码不限设备，清缓存后重新输入同一个码即可恢复。</li>
          <li>如果提示兑换码失效，请回到小红书订单重新下载百度网盘文件。</li>
          <li>免费功能包括查看词表和在线听写，不受打印权限影响。</li>
        </ul>
        <NuxtLink to="/redeem" class="btn btn-sm mt16">输入新的兑换码</NuxtLink>
      </div>
    </template>
  </section>
</template>
