<script setup lang="ts">
const route = useRoute()
</script>

<template>
  <div class="app-shell">
    <header class="app-header">
      <div class="app-header-inner">
        <NuxtLink to="/" class="brand">
          <span class="brand-mark">听</span>
          <span class="brand-text">英语听写</span>
        </NuxtLink>
        <nav class="header-nav">
          <NuxtLink to="/redeem">兑换码</NuxtLink>
          <NuxtLink to="/account">我的</NuxtLink>
        </nav>
      </div>
    </header>
    <main class="app-main" :class="{ 'app-main-wide': route.path.startsWith('/admin') }">
      <NuxtPage />
    </main>
  </div>
</template>
