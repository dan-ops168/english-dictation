<script setup lang="ts">
const props = defineProps<{
  open: boolean
  title?: string
  bookCode?: string
  next?: string
}>()

const emit = defineEmits<{ close: [] }>()

const route = useRoute()
const nextPath = computed(() => props.next || route.fullPath)
const redeemUrl = computed(() => `/redeem?next=${encodeURIComponent(nextPath.value)}`)
</script>

<template>
  <div v-if="props.open" class="modal-mask" @click.self="emit('close')">
    <div class="modal-card">
      <div class="paywall-icon">🔒</div>
      <h2 class="modal-title">解锁打印版</h2>
      <p class="muted small" style="margin:0 0 14px">
        免费可以查看词表和在线听写；打印练习卷需要解锁
        <b v-if="props.title">《{{ props.title }}》</b>
        <b v-else>本册</b>。
      </p>
      <div class="paywall-steps">
        <div>1. 在小红书下单对应教材</div>
        <div>2. 在订单中获取百度网盘链接</div>
        <div>3. 下载兑换码后回到这里输入</div>
      </div>
      <div class="paywall-actions">
        <NuxtLink :to="redeemUrl" class="btn btn-primary btn-block">我有兑换码</NuxtLink>
        <button class="btn btn-block" @click="emit('close')">稍后再说</button>
      </div>
      <p class="small muted" style="margin:12px 0 0;text-align:center">
        一个兑换码不限设备，手机和电脑均可使用。
      </p>
    </div>
  </div>
</template>
