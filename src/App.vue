<script setup>
import AppLoadingSkeleton from './components/layout/AppLoadingSkeleton.vue'
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { isPageReady, markPageReady, pageRefresh } from './shared/pageCache'
import { isGloballyLoading } from './shared/loading'
const route = useRoute()
const pageReady = ref(false)
let revealTimer
let revealVersion = 0
function scheduleReveal() {
  clearTimeout(revealTimer)
  const version = ++revealVersion
  if (isGloballyLoading.value) return
  // Tunggu mount halaman dan rangkaian request awal, bukan hanya request pertama.
  nextTick(() => {
    if (version !== revealVersion) return
    revealTimer = setTimeout(async () => {
      await document.fonts?.ready
      await nextTick()
      if (version === revealVersion && !isGloballyLoading.value) { pageReady.value = true; markPageReady(route.path) }
    }, 150)
  })
}
watch(() => route.fullPath, () => {
  pageReady.value = isPageReady(route.path)
  scheduleReveal()
}, { immediate: true, flush: 'post' })
watch(pageRefresh, change => { if (change.path === route.path) { pageReady.value = false; scheduleReveal() } })
watch(isGloballyLoading, scheduleReveal, { flush: 'post' })
onBeforeUnmount(() => { clearTimeout(revealTimer); revealVersion++ })
</script>
<template>
  <div class="contents">
    <div class="contents" :class="{ invisible: !pageReady }" :aria-hidden="!pageReady">
      <RouterView />
    </div>
    <AppLoadingSkeleton v-if="!pageReady" :show-shell="route.path !== '/login'" />
  </div>
</template>
