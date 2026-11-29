<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
defineProps({ showShell: { type: Boolean, default: true } })
const route = useRoute()
const collapsed = localStorage.getItem('newbiestocks-sidebar-collapsed') === 'true'
const dashboard = computed(() => route.path === '/' || route.path === '/dashboard')
const portfolio = computed(() => route.path === '/portfolios')
const stocks = computed(() => route.path === '/stocks')
const columnCount = computed(() => portfolio.value ? 11 : stocks.value ? 8 : 5)
const widths = ['72%', '54%', '64%', '80%']
</script>
<template>
  <div :class="{ collapsed }" class="app-loading-skeleton fixed inset-0 z-[400] overflow-hidden bg-(--app-bg)" role="status" aria-live="polite" aria-busy="true">
    <span class="sr-only">Memuat halaman...</span>
    <div v-if="showShell" class="flex h-full min-h-0" aria-hidden="true">
      <aside class="sidebar hidden! h-full md:flex!">
        <div class="sidebar-brand"><div class="skeleton-block size-8 shrink-0"></div><div v-if="!collapsed" class="skeleton-block h-3.5 w-28"></div></div>
        <p v-if="!collapsed" class="sidebar-label m-[26px_18px_10px]"><span class="skeleton-block block h-2.5 w-20"></span></p>
        <nav class="overflow-hidden!" aria-label="Memuat navigasi">
          <a v-for="item in 18" :key="item" :class="{ active: item === 1 }" tabindex="-1">
            <svg class="nav-icon skeleton-block" width="19" height="19" aria-hidden="true"></svg>
            <span v-if="!collapsed" class="nav-label skeleton-block h-2.5" :style="{ width: widths[item % widths.length] }"></span>
          </a>
        </nav>
      </aside>
      <div class="grid min-h-0 min-w-0 flex-1 grid-rows-[var(--bar-h)_minmax(0,1fr)]">
        <div class="flex items-center gap-3 border-b border-(--line) bg-(--surface) px-4 sm:px-7">
          <div class="skeleton-block size-[38px] shrink-0"></div><div class="skeleton-block h-3.5 w-28"></div>
          <div class="ml-auto flex items-center gap-2"><div class="skeleton-block size-[38px]"></div><div class="skeleton-block size-[38px]"></div><div class="skeleton-block size-[38px]"></div><div class="skeleton-block size-[38px] rounded-full!"></div></div>
        </div>
        <div class="min-h-0 overflow-hidden p-2 [scrollbar-gutter:stable]">
          <div class="min-w-0 rounded-lg border border-(--line) bg-(--surface) p-[14px]">
            <header class="page-heading">
              <div class="w-full min-w-0">
                <p class="eyebrow"><span class="skeleton-block inline-block h-2.5 w-24 align-middle"></span></p>
                <h1><span class="skeleton-block block h-[1lh] w-44 max-w-full"></span></h1>
                <p class="intro"><span class="skeleton-block block h-[1lh] w-80 max-w-full"></span></p>
              </div>
            </header>
            <div v-if="stocks" class="mb-[14px] flex gap-1.5"><div v-for="tab in 2" :key="tab" class="skeleton-block h-(--control-height) w-24"></div></div>
            <div v-if="dashboard" class="my-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
              <div v-for="card in 4" :key="card" class="rounded-lg border border-(--line) p-5"><div class="skeleton-block mb-4 h-3 w-20"></div><div class="skeleton-block h-7 w-28 max-w-full"></div></div>
            </div>
            <div v-if="dashboard" class="mb-5 flex h-56 items-end gap-3 rounded-lg border border-(--line) p-5 sm:h-72">
              <div v-for="bar in 12" :key="bar" class="skeleton-block min-w-0 flex-1" :style="{ height: `${25 + (bar * 17) % 65}%` }"></div>
            </div>
            <section class="my-5 min-w-0 rounded-lg border border-(--line) p-[22px]">
              <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div class="skeleton-block h-5 w-36"></div>
                <div class="ml-auto flex gap-2"><div class="skeleton-block h-(--control-height) w-24"></div><div v-if="portfolio" class="skeleton-block h-(--control-height) w-28"></div></div>
              </div>
              <div v-if="portfolio" class="mb-4 flex gap-2"><div class="skeleton-block h-(--control-height) w-28"></div><div class="skeleton-block h-(--control-height) w-36"></div></div>
              <div v-if="portfolio" class="mb-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                <div v-for="balance in 2" :key="balance" class="flex min-w-0 items-center gap-3 rounded-lg border border-(--line) p-3">
                  <div class="skeleton-block size-9 shrink-0"></div>
                  <div class="min-w-0 flex-1"><div class="skeleton-block h-3 w-24 max-w-full"></div><div class="skeleton-block mt-1 h-6 w-44 max-w-full"></div></div>
                </div>
              </div>
              <div v-else-if="stocks" class="my-4 flex flex-wrap items-center gap-2"><div class="skeleton-block h-3 w-20"></div><div class="skeleton-block h-(--control-height) w-56 max-w-full"></div><div class="skeleton-block h-(--control-height) w-20"></div></div>
              <div v-else-if="!dashboard" class="mb-5 mt-4 grid grid-cols-1 items-end gap-3 rounded-lg border border-(--line) p-[14px] sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]">
                <div v-for="field in 3" :key="field"><div class="skeleton-block mb-1.5 h-3 w-20"></div><div class="skeleton-block h-(--control-height) w-full"></div></div>
                <div class="skeleton-block h-(--control-height) w-24"></div>
              </div>
              <div class="overflow-hidden rounded-lg border border-(--line)">
                <table class="w-full border-collapse" aria-hidden="true">
                  <thead class="bg-(--app-bg)"><tr><th v-for="cell in columnCount" :key="cell"><div class="flex h-5 items-center"><div class="skeleton-block h-3 w-16"></div></div></th></tr></thead>
                  <tbody><tr v-for="row in 8" :key="row" class="border-t border-(--line)"><td v-for="cell in columnCount" :key="cell"><div class="flex min-w-16 items-center" :class="cell === columnCount ? 'h-[26px]' : 'h-5'"><div class="skeleton-block h-3" :class="cell === 1 ? 'w-12' : 'w-16'"></div></div></td></tr></tbody>
                </table>
              </div>
              <div class="mt-3 flex justify-between gap-3"><div class="skeleton-block h-3 w-52 max-w-full"></div><div class="skeleton-block h-3 w-20"></div></div>
            </section>
          </div>
        </div>
      </div>
    </div>
    <div v-else class="flex h-full items-center justify-center p-5" aria-hidden="true"><div class="w-full max-w-sm rounded-lg border border-(--line) bg-(--surface) p-6"><div class="skeleton-block mb-3 h-6 w-36"></div><div class="skeleton-block mb-6 h-3 w-52"></div><div v-for="field in 2" :key="field" class="mb-4"><div class="skeleton-block mb-2 h-2.5 w-20"></div><div class="skeleton-block h-(--control-height)"></div></div><div class="skeleton-block h-(--control-height)"></div></div></div>
  </div>
</template>
