<script setup>
import { computed, onMounted, ref } from 'vue'

const props = defineProps({ stock: { type: Object, required: true } })
const emit = defineEmits(['close'])
const dialog = ref(null)
const fields = computed(() => [
  { label: 'Open', value: money(props.stock.open_price) },
  { label: 'Tertinggi', value: money(props.stock.high_price) },
  { label: 'Terendah', value: money(props.stock.low_price) },
  { label: 'Penutupan', value: money(props.stock.close_price) },
  { label: 'Selisih', value: money(props.stock.change_value), tone: Number(props.stock.change_value) > 0 ? 'up' : Number(props.stock.change_value) < 0 ? 'down' : '' },
  { label: 'Volume', value: withUnit(props.stock.volume, 'saham') },
  { label: 'Nilai transaksi', value: money(props.stock.transaction_value) },
  { label: 'Frekuensi', value: withUnit(props.stock.frequency, 'kali') },
])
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
function timestamp(value) {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(date) + ' WIB' : '—'
}
function dismiss() { dialog.value?.close() }
function backdrop(event) { if (event.target === dialog.value) dismiss() }
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <Teleport to="body">
    <dialog ref="dialog" class="stock-detail" aria-labelledby="stock-detail-title" @close="emit('close')" @click="backdrop">
      <header class="detail-header">
        <div><p class="detail-eyebrow">BEI EOD · {{ stock.market_date }}</p><h2 id="stock-detail-title">{{ stock.symbol }}</h2></div>
        <button type="button" class="detail-close" aria-label="Tutup detail saham" @click="dismiss">×</button>
      </header>
      <p class="detail-caption">Ringkasan perdagangan harian yang tersimpan, bukan harga realtime.</p>
      <dl class="detail-grid"><div v-for="field in fields" :key="field.label"><dt>{{ field.label }}</dt><dd :class="field.tone">{{ field.value }}</dd></div></dl>
      <div class="detail-meta"><span>Diimpor: {{ timestamp(stock.fetched_at) }}</span><a v-if="sourceUrl" :href="sourceUrl" target="_blank" rel="noopener noreferrer">Sumber BEI ↗</a></div>
    </dialog>
  </Teleport>
</template>

<style scoped>
.stock-detail{width:min(560px,calc(100% - 24px));max-height:min(85dvh,720px);overflow:auto;padding:18px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);box-shadow:0 18px 50px var(--overlay)}
.stock-detail::backdrop{background:rgba(0,0,0,.48)}
.detail-header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.detail-header h2{margin:4px 0 0;font-size:1.35rem}.detail-eyebrow{margin:0;color:var(--muted);font-size:.72rem;font-weight:700}
.detail-close{width:32px;height:32px;border:1px solid var(--line);border-radius:6px;color:var(--ink);font-size:1.25rem;text-decoration:none}
.detail-caption{margin:10px 0 14px;color:var(--muted);font-size:.8rem;line-height:1.4}
.detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0}.detail-grid div{min-width:0;padding:10px;border:1px solid var(--line);border-radius:6px}.detail-grid dt{color:var(--muted);font-size:.72rem}.detail-grid dd{margin:5px 0 0;font-size:.9rem;font-weight:700;overflow-wrap:anywhere}.detail-grid .up{color:var(--market-up)}.detail-grid .down{color:var(--market-down)}
.detail-meta{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:14px;color:var(--muted);font-size:.72rem}.detail-meta a{color:var(--blue)}
@media(max-width:400px){.stock-detail{padding:12px}.detail-grid div{padding:8px}}
</style>
