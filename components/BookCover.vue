<script setup lang="ts">
const props = withDefaults(defineProps<{
  bookCode: string
  name?: string
  size?: 'sm' | 'md' | 'lg'
}>(), {
  name: '',
  size: 'md'
})

const failed = ref(false)
const src = computed(() => `/covers/cover_${encodeURIComponent(props.bookCode)}.jpg`)
const initial = computed(() => (props.name || props.bookCode).slice(0, 2))

watch(() => props.bookCode, () => { failed.value = false })
</script>

<template>
  <div class="book-cover" :class="`book-cover-${size}`">
    <img v-if="!failed" :src="src" :alt="name || bookCode" loading="lazy" @error="failed = true">
    <span v-else class="book-cover-fallback">{{ initial }}</span>
  </div>
</template>
