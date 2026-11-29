<script setup>
// Diagram batang horizontal yang dapat dipakai ulang. Panjang batang memakai Number() hanya untuk gambar;
// teks nilai tetap string asli dari server agar presisi uang tidak berubah.
import { computed } from 'vue'
const props = defineProps({
  items: { type: Array, required: true }, // { label, value: string, text: string, tone?: 'primary' | 'accent' }
  label: { type: String, default: 'Diagram batang' },
})
const max = computed(() => Math.max(0, ...props.items.map(item => Number(item.value))))
const width = item => (max.value > 0 ? Math.max(2, Number(item.value) / max.value * 100) : 0)
</script>
<template>
  <p v-if="!items.length" class="chart-empty text-(--muted)" role="status">Belum ada data untuk digambar.</p>
  <ul v-else class="bar-chart [list-style:none] m-[0] p-[0] grid gap-[10px]" :aria-label="label">
    <li v-for="item in items" :key="item.label" class="bar-row">
      <span class="bar-label font-[600] overflow-hidden text-ellipsis whitespace-nowrap">{{ item.label }}</span>
      <span class="bar-track block h-[12px] bg-(--app-bg) [border:1px_solid_var(--line)] rounded-[99px] overflow-hidden" aria-hidden="true"><span class="bar-fill block h-full rounded-[99px]" :class="item.tone === 'accent' ? 'bar-accent' : 'bar-primary'" :style="{ width: `${width(item)}%` }" /></span>
      <span class="bar-value">{{ item.text }}</span>
    </li>
  </ul>
</template>
