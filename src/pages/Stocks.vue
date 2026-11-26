<script setup>
// Data berasal dari impor tersimpan dan selalu diberi label historis.
import { onMounted, reactive, ref } from 'vue'
import BaseSelect from '../components/BaseSelect.vue'
import EquityCurve from '../components/charts/EquityCurve.vue'
import { getStockHistory, getStockIndicators, getStockSymbols, getMarketSources } from '../services/market'
import { useSessionStore } from '../stores/session'
const symbols = ref([]), symbolOffset = ref(0), symbolState = ref('loading')
const symbol = ref(''), selected = ref(''), rows = ref([]), offset = ref(0), state = ref('idle'), error = ref('')
const filters = reactive({ start: '', end: '', source: '' }), activeFilters = ref({})
const indicators = ref(null), indicatorState = ref('idle'), indicatorError = ref('')
const sources = ref([])
const session = useSessionStore()
async function loadSymbols() {
  symbolState.value = 'loading'
  try { symbols.value = await getStockSymbols(symbolOffset.value); symbolState.value = 'ready' }
  catch (err) { error.value = err.message; symbolState.value = err.status === 403 ? 'denied' : 'error' }
}
async function search(reset = true) {
  if (reset) { offset.value = 0; selected.value = symbol.value.trim().toUpperCase(); activeFilters.value = { ...filters }; indicators.value = null; indicatorState.value = 'idle' }
  state.value = 'loading'; error.value = ''
  try { rows.value = await getStockHistory(selected.value, activeFilters.value, offset.value); state.value = 'ready' }
  catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
async function analyze(source) {
  indicatorState.value = 'loading'; indicatorError.value = ''; indicators.value = null
  try { indicators.value = await getStockIndicators(selected.value, source); indicatorState.value = 'ready' }
  catch (err) { indicatorError.value = err.message; indicatorState.value = 'error' }
}
function choose(item) { symbol.value = item; search() }
function resetSearch() {
  symbol.value = ''; selected.value = ''; rows.value = []; offset.value = 0
  filters.start = ''; filters.end = ''; filters.source = ''
  activeFilters.value = {}; indicators.value = null; indicatorState.value = 'idle'
  indicatorError.value = ''; error.value = ''; state.value = 'idle'
}
function time(value) { return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(value)) + ' WIB' }
onMounted(async () => {
  await session.loadTheme()
  filters.source = session.sourcePreferences.price_source || ''
  try { sources.value = await getMarketSources('prices') } catch { sources.value = [] }
  await loadSymbols()
})
</script>
<template>
  <section class="stocks-page">
    <header class="page-heading">
      <div>
        <p class="eyebrow">DATA HISTORIS</p>
        <h1>Data saham</h1>
        <p class="intro">Telusuri riwayat harga yang sudah diimpor berdasarkan simbol, rentang tanggal, dan sumber. Data ini bersifat historis, bukan realtime.</p>
      </div>
    </header>
    <section class="panel"><h2>Simbol tersimpan</h2><p v-if="symbolState === 'loading'">Memuat simbol...</p><p v-else-if="symbolState === 'denied'">Anda tidak memiliki izin melihat data pasar.</p><p v-else-if="symbolState === 'error'" role="alert">{{ error }} <button @click="loadSymbols">Coba lagi</button></p><template v-else><p v-if="!symbols.length">Tidak ada simbol pada halaman ini.</p><div v-else class="stock-symbols"><button v-for="item in symbols" :key="item" :disabled="state === 'loading' || indicatorState === 'loading'" @click="choose(item)">{{ item }}</button></div><div class="favorite-pagination"><button v-if="symbolOffset > 0" @click="symbolOffset -= 20; loadSymbols()">Sebelumnya</button><button v-if="symbols.length === 20" @click="symbolOffset += 20; loadSymbols()">Berikutnya</button></div></template></section>
    <section class="panel"><h2>Riwayat penutupan</h2><form class="stock-filter-form" @submit.prevent="search()">
        <fieldset class="form-grid account-form stock-filter-grid" :disabled="state === 'loading' || indicatorState === 'loading'">
          <label>Simbol<input v-model="symbol" maxlength="16" pattern="[A-Za-z0-9.^-]{1,16}" placeholder="Contoh: BBCA" required></label>
          <label>Dari tanggal<input v-model="filters.start" type="date" :max="filters.end || undefined"></label>
          <label>Sampai tanggal<input v-model="filters.end" type="date" :min="filters.start || undefined"></label>
          <label>Sumber<BaseSelect v-model="filters.source" :options="[{ value: '', label: 'Semua sumber' }, ...sources.map(item => ({ value: item.id, label: `${item.label} (${item.records} data)` }))]" /></label>
          <div class="stock-filter-actions">
            <button class="action" type="submit">Terapkan filter</button>
            <button class="stock-reset" type="button" @click="resetSearch">Reset</button>
          </div>
        </fieldset>
      </form>
      <p v-if="state === 'idle'">Pilih atau masukkan simbol untuk melihat riwayat.</p><p v-else-if="state === 'loading' || indicatorState === 'loading'">Memuat riwayat...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat data pasar.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="search(false)">Coba lagi</button></p><template v-else><p v-if="!rows.length">Tidak ada data untuk filter ini.</p><template v-else><div v-if="activeFilters.source" class="stock-chart"><h3>Grafik penutupan</h3><p>Grafik historis untuk sumber dan halaman yang dipilih. Nilai grafik merupakan visualisasi, bukan harga realtime.</p><EquityCurve :points="rows.slice().reverse().map(row => ({ date: row.market_date, close_price: row.close_price }))" value-key="close_price" label="Grafik harga penutupan historis" /></div><p v-else>Pilih sumber pada filter untuk menampilkan grafik satu sumber.</p><div class="market-table-wrap"><table><thead><tr><th>Simbol</th><th>Tanggal pasar</th><th>Penutupan</th><th>Sumber</th><th>Waktu sumber</th><th>Diimpor</th><th>Status</th><th>Analisis</th></tr></thead><tbody><tr v-for="row in rows" :key="row.market_date + ':' + row.source"><td>{{ row.symbol }}</td><td>{{ row.market_date }}</td><td>{{ row.close_price }}</td><td>{{ row.source }}</td><td>{{ time(row.source_timestamp) }}</td><td>{{ time(row.fetched_at) }}</td><td>Historis</td><td><button :disabled="indicatorState === 'loading'" @click="analyze(row.source)">Indikator</button></td></tr></tbody></table></div></template><div class="favorite-pagination"><button v-if="offset > 0" @click="offset -= 20; search(false)">Sebelumnya</button><button v-if="rows.length === 20" @click="offset += 20; search(false)">Berikutnya</button></div></template>
    </section>
    <section v-if="indicatorState !== 'idle'" class="panel" aria-live="polite"><h2>Indikator penutupan</h2><p v-if="indicatorState === 'loading'">Menghitung...</p><p v-else-if="indicatorState === 'error'" role="alert">{{ indicatorError }}</p><template v-else><p>{{ indicators.symbol }} - {{ indicators.source }} - data terakhir {{ indicators.latest_date }} - historis</p><p>SMA 5: {{ indicators.averages.sma_5 ?? 'Data belum cukup' }}<br>SMA 20: {{ indicators.averages.sma_20 ?? 'Data belum cukup' }}<br>SMA 50: {{ indicators.averages.sma_50 ?? 'Data belum cukup' }}<br>SMA 200: {{ indicators.averages.sma_200 ?? 'Data belum cukup' }}</p><p>EMA 9: {{ indicators.ema.ema_9 ?? 'Data belum cukup' }}<br>EMA 21: {{ indicators.ema.ema_21 ?? 'Data belum cukup' }}<br>EMA 50: {{ indicators.ema.ema_50 ?? 'Data belum cukup' }}</p><p>RSI 14: {{ indicators.rsi_14 ?? 'Data belum cukup' }}<br>MACD: {{ indicators.macd.line ?? 'Data belum cukup' }}<br>Signal: {{ indicators.macd.signal ?? 'Data belum cukup' }}<br>Histogram: {{ indicators.macd.histogram ?? 'Data belum cukup' }}</p><p>{{ indicators.calculation }} Dihitung dari histori terbaru sumber ini, tanpa filter tanggal di atas; {{ indicators.observations }} observasi tersedia (maksimal 250). Waktu sumber terbaru: {{ time(indicators.latest_source_timestamp) }}; waktu impor: {{ time(indicators.latest_fetched_at) }}.</p></template></section>
  </section></template>
