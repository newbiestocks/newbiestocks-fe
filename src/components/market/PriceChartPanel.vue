<script setup>
// Grafik penutupan historis untuk satu simbol dan sumber yang dipilih di dashboard.
// Data memakai endpoint riwayat harga yang sudah ada; bukan harga realtime.
import { ref, watch } from 'vue'
import { getStockHistory } from '../../services/market'
import EquityCurve from '../charts/EquityCurve.vue'
const props = defineProps({ selection: { type: Object, default: null } })
const points = ref([]), state = ref('idle'), error = ref('')
let sequence = 0
async function load() {
  if (!props.selection) { state.value = 'idle'; return }
  const current = ++sequence
  state.value = 'loading'; error.value = ''
  try {
    const rows = await getStockHistory(props.selection.symbol, { source: props.selection.source })
    if (current !== sequence) return // Abaikan respons usang saat pilihan berganti cepat.
    points.value = rows.slice().reverse().map(row => ({ date: row.market_date, close_price: row.close_price }))
    state.value = 'ready'
  } catch (err) {
    if (current !== sequence) return
    error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error'
  }
}
watch(() => props.selection, load, { immediate: true })
</script>
<template>
  <section class="panel chart-panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]" aria-labelledby="chart-heading">
    <div class="chart-panel-head flex flex-wrap items-center justify-between gap-[8px]">
      <h2 id="chart-heading">Grafik penutupan</h2>
      <span v-if="selection" class="chart-chip bg-(--accent-soft) text-(--blue) rounded-[99px] p-[4px_12px] text-[.78rem] font-[700]">{{ selection.symbol }} - {{ selection.source }}</span>
    </div>
    <p>Penutupan historis yang tersimpan (maksimal 20 data terbaru). Bukan harga realtime.</p>
    <p v-if="state === 'idle'">Pilih simbol pada tabel data pasar untuk menampilkan grafik.</p>
    <p v-else-if="state === 'loading'">Memuat grafik...</p>
    <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat data pasar.</p>
    <p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load">Coba lagi</button></p>
    <EquityCurve v-else :points="points" value-key="close_price" :label="`Grafik penutupan historis ${selection.symbol}`" />
  </section>
</template>
