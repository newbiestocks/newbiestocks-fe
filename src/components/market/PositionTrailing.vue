<script setup>
import { computed, ref, watch } from 'vue'
import BaseSelect from '../BaseSelect.vue'
import { paper } from '../../services/paper'
import { portfolio } from '../../services/portfolio'

const props = defineProps({ kind: { type: String, required: true }, accountId: { type: Number, required: true }, positions: { type: Array, required: true } })
const symbol = ref(''), peak = ref(''), data = ref(null), error = ref(''), busy = ref(false)
const activePositions = computed(() => props.positions.filter(position => Number(position.quantity) > 0))
const service = computed(() => props.kind === 'paper' ? paper : portfolio)
let sequence = 0
watch(() => [props.accountId, props.kind, activePositions.value.map(position => position.symbol).join(',')], () => {
  if (!activePositions.value.some(position => position.symbol === symbol.value)) symbol.value = activePositions.value[0]?.symbol || ''
}, { immediate: true })
watch(() => [props.accountId, props.kind, symbol.value], async ([account, , value]) => {
  const request = ++sequence
  data.value = null; error.value = ''
  peak.value = ''; busy.value = false
  if (!value || !activePositions.value.some(position => position.symbol === value)) return
  busy.value = true
  try { const result = await service.value.trailing(account, value); if (request === sequence) data.value = result }
  catch (err) { if (request === sequence) error.value = err.message }
  finally { if (request === sequence) busy.value = false }
}, { immediate: true })
async function update() {
  if (busy.value || !activePositions.value.some(position => position.symbol === symbol.value)) return
  const account = props.accountId, selectedSymbol = symbol.value, selectedService = service.value
  const request = ++sequence
  busy.value = true; error.value = ''
  try {
    await selectedService.updateTrailing(account, selectedSymbol, { source: 'bei.public.eod', peak_price: peak.value })
    if (request !== sequence) return
    const result = await selectedService.trailing(account, selectedSymbol)
    if (request === sequence) data.value = result
  } catch (err) { if (request === sequence) error.value = err.message }
  finally { if (request === sequence) busy.value = false }
}
</script>

<template>
  <section data-v-ui-dba41292 class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]">
    <h2 data-v-ui-dba41292>Trailing stop posisi</h2>
    <p data-v-ui-dba41292>Memakai histori BEI dan harga tertinggi sejak posisi dibuka. Hanya acuan; tidak menjual otomatis.</p>
    <p data-v-ui-dba41292 v-if="!activePositions.length">Belum ada posisi aktif.</p>
    <template v-else>
      <form data-v-ui-dba41292 class="trailing-form grid min-w-0 grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(2,minmax(0,1fr))_auto]" @submit.prevent="update">
        <label data-v-ui-dba41292>Posisi<BaseSelect data-v-ui-dba41292 v-model="symbol" required :disabled="busy" placeholder="Pilih saham" :options="activePositions.map(position => ({ value: position.symbol, label: position.symbol }))" /></label>
        <label data-v-ui-dba41292>Harga tertinggi sejak beli (Rp)<BaseInput data-v-ui-dba41292 v-model="peak" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" required :disabled="busy" /></label>
        <BaseButton data-v-ui-dba41292 variant="primary" class="action" :disabled="busy || !symbol">{{ busy ? 'Memproses...' : 'Hitung dan simpan' }}</BaseButton>
      </form>
      <p data-v-ui-dba41292 v-if="error" role="alert" class="auth-error">{{ error }}</p>
      <template v-if="data">
        <p data-v-ui-dba41292 v-if="!data.state">Belum ada trailing untuk posisi ini.</p>
        <p data-v-ui-dba41292 v-else>Peak Rp {{ data.state.peak_price }} · ATR {{ data.state.atr }} · Trailing Rp {{ data.state.stop_price }}<br data-v-ui-dba41292>Sumber {{ data.state.source ?? 'tidak tercatat' }} · tanggal {{ data.state.market_date ?? 'tidak tercatat' }} · fraksi Rp {{ data.state.tick_size ?? 'tidak tercatat' }}</p>
        <details data-v-ui-dba41292 v-if="data.history.length"><summary data-v-ui-dba41292>Riwayat perhitungan</summary><div data-v-ui-dba41292 class="market-table-wrap overflow-x-auto max-w-[100%]"><table data-v-ui-dba41292><thead data-v-ui-dba41292><tr data-v-ui-dba41292><th data-v-ui-dba41292>Waktu</th><th data-v-ui-dba41292>Posisi</th><th data-v-ui-dba41292>Peak</th><th data-v-ui-dba41292>ATR</th><th data-v-ui-dba41292>Trailing</th><th data-v-ui-dba41292>Sumber dan tanggal</th></tr></thead><tbody data-v-ui-dba41292><tr data-v-ui-dba41292 v-for="(item, index) in data.history" :key="index"><td data-v-ui-dba41292>{{ new Date(item.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) }} WIB</td><td data-v-ui-dba41292>{{ item.cycle_id === data.state?.cycle_id ? 'Saat ini' : 'Sebelumnya' }}</td><td data-v-ui-dba41292>{{ item.peak_price }}</td><td data-v-ui-dba41292>{{ item.atr }}</td><td data-v-ui-dba41292>{{ item.stop_price }}</td><td data-v-ui-dba41292>{{ item.source ?? 'Tidak tercatat' }} · {{ item.market_date ?? 'Tidak tercatat' }}</td></tr></tbody></table></div></details>
      </template>
    </template>
  </section>
</template>
