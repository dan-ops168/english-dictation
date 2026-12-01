<script setup lang="ts">
useHead({ title: '后台登录 · 英语听写' })

const password = ref('')
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await $fetch('/api/admin/login', { method: 'POST', body: { password: password.value } })
    await navigateTo('/admin')
  } catch (e: any) {
    error.value = e?.data?.statusMessage || '登录失败，请重试'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section class="login-wrap">
    <h1 class="page-title">后台登录</h1>
    <p class="page-sub">管理教材、单元与词条，或批量导入。</p>
    <div class="card">
      <form @submit.prevent="submit">
        <div class="field">
          <label>管理口令</label>
          <input v-model="password" type="password" placeholder="请输入后台口令" autofocus>
        </div>
        <div v-if="error" class="alert alert-error">{{ error }}</div>
        <button class="btn btn-primary btn-block mt16" :disabled="loading || !password">
          {{ loading ? '登录中…' : '进入后台' }}
        </button>
      </form>
    </div>
    <p class="small muted mt16" style="text-align:center">
      <NuxtLink to="/">← 返回前台</NuxtLink>
    </p>
  </section>
</template>
