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
  <p v-if="!items.length" class="chart-empty" role="status">Belum ada data untuk digambar.</p>
  <ul v-else class="bar-chart" :aria-label="label">
    <li v-for="item in items" :key="item.label" class="bar-row">
      <span class="bar-label">{{ item.label }}</span>
      <span class="bar-track" aria-hidden="true"><span class="bar-fill" :class="item.tone === 'accent' ? 'bar-accent' : 'bar-primary'" :style="{ width: `${width(item)}%` }" /></span>
      <span class="bar-value">{{ item.text }}</span>
    </li>
  </ul>
</template>
