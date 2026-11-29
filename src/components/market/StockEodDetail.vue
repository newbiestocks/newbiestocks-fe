<script setup>
import { computed, nextTick, onBeforeUnmount, onDeactivated, onMounted, ref } from 'vue'
import { X } from 'lucide-vue-next'
import { showContentDialog, closeContentDialog } from '../../shared/alert'

const props = defineProps({ stock: { type: Object, required: true } })
const emit = defineEmits(['close'])
const content = ref(null)
let active = true
function dismiss() { closeContentDialog(content.value) }
onMounted(async () => {
  content.value = document.createElement('div')
  await nextTick()
  if (!active) return
  showContentDialog(content.value, {
    customClass: { popup: 'ns-alert-popup stock-detail-popup', htmlContainer: 'ns-alert-message stock-detail-content' },
    didOpen: popup => popup.setAttribute('aria-labelledby', 'stock-detail-title'),
    didDestroy: () => { if (active) emit('close') },
  })
})
onDeactivated(() => { active = false; dismiss(); emit('close') })
onBeforeUnmount(() => { active = false; dismiss() })
const priceFields = computed(() => [
  { label: 'Pembukaan', value: money(props.stock.open_price) },
  { label: 'Tertinggi', value: money(props.stock.high_price) },
  { label: 'Terendah', value: money(props.stock.low_price) },
])
const tradingFields = computed(() => [
  { label: 'Volume', value: volumeLots(props.stock.volume) },
  { label: 'Nilai transaksi', value: money(props.stock.transaction_value) },
  { label: 'Frekuensi', value: withUnit(props.stock.frequency, 'kali') },
])
const changeTone = computed(() => props.stock.change_value == null || props.stock.change_value === '' ? '' : Number(props.stock.change_value) > 0 ? 'up' : Number(props.stock.change_value) < 0 ? 'down' : '')
const changeLabel = computed(() => {
  const value = props.stock.change_value
  if (value == null || value === '' || !Number.isFinite(Number(value))) return 'Perubahan tidak tersedia'
  const number = Number(value)
  return `${number > 0 ? '+' : number < 0 ? '−' : ''}Rp ${format(Math.abs(number))}`
})
const sourceUrl = computed(() => {
  try {
    const url = new URL(props.stock.source_url)
    return url.protocol === 'https:' && !url.username && !url.password && (url.hostname === 'idx.co.id' || url.hostname.endsWith('.idx.co.id')) ? url.href : null
  } catch { return null }
})
function format(value) {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? new Intl.NumberFormat('id-ID', { maximumFractionDigits: 4 }).format(parsed) : null
}
function money(value) { const formatted = format(value); return formatted === null ? '—' : `Rp ${formatted}` }
function withUnit(value, unit) { const formatted = format(value); return formatted === null ? '—' : `${formatted} ${unit}` }
function volumeLots(value) {
  if (value === null || value === undefined || value === '' || !Number.isFinite(Number(value))) return '—'
  return withUnit(Number(value) / 100, 'lot')
}
function timestamp(value) {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(date) + ' WIB' : '—'
}
</script>

<template>
  <Teleport data-v-ui-5622a585 v-if="content" :to="content">
    <section data-v-ui-5622a585 aria-labelledby="stock-detail-title">
      <header data-v-ui-5622a585 class="detail-header flex items-start justify-between gap-[12px]">
        <div data-v-ui-5622a585><p data-v-ui-5622a585 class="detail-eyebrow m-[0] text-(--muted) text-[.65rem] font-[700] tracking-[.06em]">RINGKASAN SAHAM · BEI EOD</p><h2 data-v-ui-5622a585 id="stock-detail-title">{{ stock.symbol }}</h2><p data-v-ui-5622a585 class="detail-date m-[0] text-(--muted) text-[.75rem]">Tanggal perdagangan: {{ stock.market_date || '—' }}</p></div>
        <button data-v-ui-5622a585 type="button" class="detail-close grid [place-items:center] [flex:none] w-[34px] h-[34px] [border:1px_solid_var(--line)] rounded-[8px] bg-(--surface) text-(--ink) [text-decoration:none]" aria-label="Tutup detail saham" @click="dismiss"><X data-v-ui-5622a585 :size="18" aria-hidden="true" /></button>
      </header>
      <section data-v-ui-5622a585 class="detail-overview" aria-label="Harga penutupan">
        <div data-v-ui-5622a585><span data-v-ui-5622a585>Penutupan</span><strong data-v-ui-5622a585>{{ money(stock.close_price) }}</strong></div>
        <div data-v-ui-5622a585 class="detail-change"><span data-v-ui-5622a585>Selisih</span><strong data-v-ui-5622a585 :class="changeTone">{{ changeLabel }}</strong></div>
      </section>
      <section data-v-ui-5622a585 class="detail-section mt-[16px]"><h3 data-v-ui-5622a585>Harga perdagangan</h3><dl data-v-ui-5622a585 class="detail-grid"><div data-v-ui-5622a585 v-for="field in priceFields" :key="field.label"><dt data-v-ui-5622a585>{{ field.label }}</dt><dd data-v-ui-5622a585>{{ field.value }}</dd></div></dl></section>
      <section data-v-ui-5622a585 class="detail-section mt-[16px]"><h3 data-v-ui-5622a585>Aktivitas perdagangan</h3><dl data-v-ui-5622a585 class="detail-grid"><div data-v-ui-5622a585 v-for="field in tradingFields" :key="field.label"><dt data-v-ui-5622a585>{{ field.label }}</dt><dd data-v-ui-5622a585>{{ field.value }}</dd></div></dl></section>
      <div data-v-ui-5622a585 class="detail-meta flex justify-between gap-[10px] flex-wrap mt-[16px] pt-[12px] [border-top:1px_solid_var(--line)] text-(--muted) text-[.7rem]"><span data-v-ui-5622a585>Diimpor: {{ timestamp(stock.fetched_at) }} · Data historis</span><a data-v-ui-5622a585 v-if="sourceUrl" :href="sourceUrl" target="_blank" rel="noopener noreferrer">Sumber BEI ↗</a></div>
    </section>
  </Teleport>
</template>
