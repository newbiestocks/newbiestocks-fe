<script setup>
defineProps({ message: { type: String, default: 'Memuat grafik...' } })
</script>

<template>
  <div data-v-ui-7c31e358 class="chart-loading grid [place-items:center] w-full [aspect-ratio:600/240] text-(--muted)" role="status" aria-live="polite">
    <div data-v-ui-7c31e358 class="chart-loading-content grid gap-[10px] w-[min(180px,70%)] text-center text-[.78rem]">
      <span data-v-ui-7c31e358>{{ message }}</span>
      <div data-v-ui-7c31e358 class="chart-loading-track h-[4px] overflow-hidden rounded-[999px] bg-(--line)" aria-hidden="true"><span data-v-ui-7c31e358></span></div>
    </div>
  </div>
</template>
