<script setup>
import { computed, nextTick, onBeforeUnmount, onDeactivated, onMounted, ref, watch } from 'vue'
import { CalendarDays } from 'lucide-vue-next'

const props = defineProps({ modelValue: { type: String, default: '' }, availableDates: { type: Array, default: () => [] }, availabilityState: { type: String, default: 'ready' }, disabled: Boolean, min: { type: String, default: '' }, max: { type: String, default: '' }, label: { type: String, default: 'Tanggal' } })
const emit = defineEmits(['update:modelValue', 'retry'])
const open = ref(false), month = ref('')
const root = ref(null), trigger = ref(null), popup = ref(null), popupStyle = ref({})
function close() { open.value = false }
function focusOut(event) {
  if (!root.value?.contains(event.relatedTarget) && !popup.value?.contains(event.relatedTarget)) close()
}
function outside(event) { if (!root.value?.contains(event.target) && !popup.value?.contains(event.target)) close() }
async function positionPopup() {
  await nextTick()
  if (!open.value || !trigger.value || !popup.value) return
  const anchor = trigger.value.getBoundingClientRect()
  const content = trigger.value.closest('.app-content')?.getBoundingClientRect()
  const minLeft = Math.max(8, (content?.left || 0) + 8)
  const width = Math.min(224, window.innerWidth - minLeft - 8)
  const left = Math.max(minLeft, Math.min(anchor.left, window.innerWidth - width - 8))
  popupStyle.value = { left: `${left}px`, width: `${width}px`, visibility: 'hidden' }
  await nextTick()
  if (!open.value || !popup.value) return
  const height = popup.value.getBoundingClientRect().height
  const below = anchor.bottom + 6
  const top = below + height <= window.innerHeight - 8 ? below : Math.max(8, anchor.top - height - 6)
  popupStyle.value = { left: `${left}px`, top: `${top}px`, width: `${width}px`, maxHeight: `${window.innerHeight - top - 8}px` }
}
function onScroll(event) { if (!popup.value?.contains(event.target)) close() }
watch(open, value => { if (value) positionPopup() })
watch(month, () => { if (open.value) positionPopup() })
watch(() => props.disabled, value => { if (value) close() })
onMounted(() => { document.addEventListener('pointerdown', outside); window.addEventListener('resize', close); window.addEventListener('scroll', onScroll, true) })
onBeforeUnmount(() => { document.removeEventListener('pointerdown', outside); window.removeEventListener('resize', close); window.removeEventListener('scroll', onScroll, true) })
const available = computed(() => new Set(props.availableDates))
const days = computed(() => {
  if (!/^\d{4}-\d{2}$/.test(month.value)) return []
  const [year, value] = month.value.split('-').map(Number)
  const first = new Date(Date.UTC(year, value - 1, 1))
  const count = new Date(Date.UTC(year, value, 0)).getUTCDate()
  return [...Array(first.getUTCDay()).fill(null), ...Array.from({ length: count }, (_, i) => `${month.value}-${String(i + 1).padStart(2, '0')}`)]
})
const title = computed(() => month.value ? new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month.value}-01T00:00:00Z`)) : '')
function toggle() {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit' }).formatToParts(new Date())
  const values = Object.fromEntries(today.map(item => [item.type, item.value]))
  month.value = (props.modelValue || `${values.year}-${values.month}`).slice(0, 7)
  open.value = !open.value
}
function move(step) {
  const [year, value] = month.value.split('-').map(Number)
  const date = new Date(Date.UTC(year, value - 1 + step, 1))
  month.value = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}
function select(date) { emit('update:modelValue', date); open.value = false }
onDeactivated(() => { open.value = false })
</script>

<template>
  <div data-v-ui-3c3d695d ref="root" class="market-date-picker relative min-w-[0]" @keydown.esc="close" @focusout="focusOut">
    <button data-v-ui-3c3d695d ref="trigger" type="button" class="ui-control ui-control--date market-date-trigger flex items-center justify-between gap-3 w-full text-left"" :disabled="disabled" :aria-label="`${label}: ${modelValue || 'pilih tanggal'}`" :aria-expanded="open" aria-haspopup="dialog" @click="toggle"><span data-v-ui-3c3d695d>{{ modelValue || 'Pilih tanggal' }}</span><CalendarDays data-v-ui-3c3d695d :size="15" aria-hidden="true" /></button>
    <Teleport to="body">
    <div data-v-ui-3c3d695d v-if="open" ref="popup" :style="popupStyle" @keydown.esc="close" @focusout="focusOut" class="market-date-popup fixed z-[100] overflow-auto p-[8px] [border:1px_solid_var(--line)] rounded-[8px] bg-(--surface) text-(--ink) shadow-[0_8px_24px_var(--overlay)] text-[.72rem]" role="dialog" :aria-label="label">
      <div data-v-ui-3c3d695d class="market-date-header flex items-center justify-between mb-[4px]"><button data-v-ui-3c3d695d type="button" aria-label="Bulan sebelumnya" @click="move(-1)">‹</button><strong data-v-ui-3c3d695d>{{ title }}</strong><button data-v-ui-3c3d695d type="button" aria-label="Bulan berikutnya" @click="move(1)">›</button></div>
      <div data-v-ui-3c3d695d class="market-date-grid grid grid-cols-[repeat(7,minmax(0,1fr))] gap-[1px] text-center">
        <span data-v-ui-3c3d695d v-for="day in ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']" :key="day">{{ day }}</span>
        <template v-for="(date, index) in days" :key="index"><span data-v-ui-3c3d695d v-if="!date"></span><button data-v-ui-3c3d695d v-else type="button" :disabled="Boolean((min && date < min) || (max && date > max))" :class="{ selected: date === modelValue, available: available.has(date) }" :aria-label="`${date}${available.has(date) ? ', data tersedia' : ''}`" @click="select(date)">{{ Number(date.slice(-2)) }}</button></template>
      </div>
      <small data-v-ui-3c3d695d v-if="availabilityState === 'error'" role="alert">Penanda data tidak tersedia. <button data-v-ui-3c3d695d type="button" @click="$emit('retry')">Coba lagi</button></small>
      <small data-v-ui-3c3d695d v-else-if="availabilityState === 'denied'" role="alert">Anda tidak memiliki izin melihat tanggal BEI EOD.</small>
      <small data-v-ui-3c3d695d v-else-if="availabilityState === 'loading'" role="status">Memuat penanda tanggal...</small>
      <small data-v-ui-3c3d695d v-else-if="availabilityState === 'ready'"><span data-v-ui-3c3d695d class="market-date-legend inline-block w-[9px] h-[9px] [border:1px_solid_var(--line)] rounded-[3px] bg-(--accent-soft)" aria-hidden="true"></span> Data BEI EOD tersedia</small>
    </div>
    </Teleport>
  </div>
</template>
