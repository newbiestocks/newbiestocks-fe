<script setup>
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import BaseSelect from './BaseSelect.vue'
const props = defineProps({ offset: { type: Number, default: 0 }, pageSize: { type: Number, default: 10 }, pageSizes: { type: Array, default: () => [10, 25, 50, 100] }, total: { type: Number, default: null }, availablePages: { type: Array, default: () => [] }, hasMore: Boolean, disabled: Boolean, label: { type: String, default: 'Halaman tabel' } })
const emit = defineEmits(['change', 'size-change'])
const currentPage = computed(() => Math.floor(props.offset / props.pageSize) + 1)
const totalPages = computed(() => Number.isInteger(props.total) && props.total >= 0 ? Math.max(1, Math.ceil(props.total / props.pageSize)) : null)
const canNext = computed(() => totalPages.value === null ? props.hasMore : currentPage.value < totalPages.value)
const pages = computed(() => {
  if (totalPages.value === null) {
    const known = props.availablePages || []
    const index = known.indexOf(currentPage.value)
    const start = Math.max(0, Math.min(index - 2, known.length - 5))
    return known.slice(start, start + 5)
  }
  const start = Math.max(1, Math.min(currentPage.value - 2, totalPages.value - 4))
  const end = Math.min(totalPages.value, start + 4)
  return Array.from({ length: end - start + 1 }, (_, index) => start + index)
})
function change(offset) {
  if (props.disabled || offset < 0 || offset === props.offset) return
  if (totalPages.value !== null ? offset >= props.total : offset > props.offset && !(props.availablePages || []).includes(Math.floor(offset / props.pageSize) + 1) && (!props.hasMore || offset > props.offset + props.pageSize)) return
  emit('change', offset)
}
function changePageSize(value) {
  const size = Number(value)
  if (!props.disabled && props.pageSizes.includes(size) && size !== props.pageSize) emit('size-change', size)
}
</script>
<template>
  <div class="table-pagination">
    <div class="pagination-info">
      <span v-if="totalPages !== null">Menampilkan {{ total === 0 ? 0 : Math.min(offset + 1, total) }}–{{ Math.min(offset + pageSize, total) }} dari {{ total }} data</span>
      <span v-if="totalPages === null">Halaman {{ currentPage }}</span>
      <label v-if="totalPages !== null" class="pagination-page-size"><span>Per halaman</span><BaseSelect :model-value="String(pageSize)" :options="pageSizes.map(size => ({ value: String(size), label: String(size) }))" :searchable="false" :disabled="disabled" aria-label="Jumlah data per halaman" @update:model-value="changePageSize" /></label>
    </div>
    <nav class="pagination-navigation" :aria-label="label">
      <BaseButton type="button" size="compact" class="pagination-direction" aria-label="Halaman sebelumnya" :disabled="disabled || offset === 0" @click="change(Math.max(0, offset - pageSize))"><ChevronLeft :size="16" class="pagination-chevron" /><span class="pagination-direction-label">Sebelumnya</span></BaseButton>
      <div class="pagination-pages">
      <BaseButton v-for="page in pages" :key="page" type="button" size="compact" :variant="page === currentPage ? 'primary' : 'default'" :aria-current="page === currentPage ? 'page' : undefined" :aria-label="`Halaman ${page}`" :disabled="disabled" @click="change((page - 1) * pageSize)">{{ page }}</BaseButton>
      </div>
      <BaseButton type="button" size="compact" class="pagination-direction" aria-label="Halaman berikutnya" :disabled="disabled || !canNext" @click="change(offset + pageSize)"><span class="pagination-direction-label">Berikutnya</span><ChevronRight :size="16" class="pagination-chevron" /></BaseButton>
    </nav>
  </div>
</template>
