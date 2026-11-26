<script setup>
// Data berasal dari impor tersimpan dan selalu diberi label historis.
import { onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import BaseSelect from '../components/BaseSelect.vue'
import EquityCurve from '../components/charts/EquityCurve.vue'
import { getStockHistory, getStockIndicators, getStockSymbols, getMarketSources, getFundamentalSummary } from '../services/market'
import { useSessionStore } from '../stores/session'

const symbols = ref([]), symbolOffset = ref(0), symbolState = ref('loading')
const symbol = ref(''), selected = ref(''), rows = ref([]), offset = ref(0), state = ref('idle'), error = ref('')
const filters = reactive({ start: '', end: '', source: '' }), activeFilters = ref({})
const indicators = ref(null), indicatorState = ref('idle'), indicatorError = ref('')
const sources = ref([])
const expandedSymbol = ref('')
const detail = ref({ history: [], fundamentals: null, source: '', latest: null })
const detailState = ref('idle'), detailError = ref('')
const session = useSessionStore()
const route = useRoute()

async function loadSymbols() {
  symbolState.value = 'loading'
  try {
    const result = await getStockSymbols(symbolOffset.value)
    symbols.value = Array.isArray(result) ? result : (Array.isArray(result?.items) ? result.items : [])
    symbolState.value = 'ready'
  } catch (err) {
    error.value = err.message
    symbolState.value = err.status === 403 ? 'denied' : 'error'
  }
}
async function search(reset = true) {
  if (reset) {
    offset.value = 0
    selected.value = symbol.value.trim().toUpperCase()
    activeFilters.value = { ...filters }
    indicators.value = null
    indicatorState.value = 'idle'
  }
  if (!selected.value) return
  state.value = 'loading'
  error.value = ''
  try {
    const result = await getStockHistory(selected.value, activeFilters.value, offset.value)
    rows.value = Array.isArray(result) ? result : []
    state.value = 'ready'
  } catch (err) {
    error.value = err.message
    state.value = err.status === 403 ? 'denied' : 'error'
  }
}
async function toggleStock(item) {
  if (expandedSymbol.value === item) {
    expandedSymbol.value = ''
    detailState.value = 'idle'
    return
  }
  expandedSymbol.value = item
  symbol.value = item
  detail.value = { history: [], fundamentals: null, source: '', latest: null }
  detailError.value = ''
  detailState.value = 'loading'
  const source = filters.source || session.sourcePreferences.price_source || sources.value[0]?.id || ''
  try {
    const [historyResult, fundamentalResult] = await Promise.allSettled([
      getStockHistory(item, { source, limit: 60 }, 0),
      getFundamentalSummary(item),
    ])
    if (expandedSymbol.value !== item) return
    if (historyResult.status === 'fulfilled') {
      const history = Array.isArray(historyResult.value) ? historyResult.value : []
      const ordered = history.slice().reverse().filter(row => row.close_price !== null && row.close_price !== undefined)
      detail.value.history = ordered.map(row => ({ date: row.market_date, close_price: row.close_price }))
      detail.value.latest = history[0] || null
      detail.value.source = history[0]?.source || source || 'Sumber tidak diketahui'
    } else {
      detailError.value = historyResult.reason?.message || 'Riwayat harga tidak dapat dimuat.'
    }
    if (fundamentalResult.status === 'fulfilled') {
      detail.value.fundamentals = fundamentalResult.value
    }
    detailState.value = 'ready'
  } catch (err) {
    detailError.value = err.message || 'Detail saham tidak dapat dimuat.'
    detailState.value = 'error'
  }
}
async function analyze(source) {
  indicatorState.value = 'loading'
  indicatorError.value = ''
  indicators.value = null
  try {
    indicators.value = await getStockIndicators(selected.value, source)
    indicatorState.value = 'ready'
  } catch (err) {
    indicatorError.value = err.message
    indicatorState.value = 'error'
  }
}
function resetSearch() {
  symbol.value = ''
  selected.value = ''
  rows.value = []
  offset.value = 0
  filters.start = ''
  filters.end = ''
  filters.source = ''
  activeFilters.value = {}
  indicators.value = null
  indicatorState.value = 'idle'
  indicatorError.value = ''
  error.value = ''
  state.value = 'idle'
  expandedSymbol.value = ''
  detailState.value = 'idle'
}
function time(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(date) + ' WIB'
}
function number(value) {
  if (value === null || value === undefined || value === '') return '—'
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(Number(value))
}
onMounted(async () => {
  await session.loadTheme()
  filters.source = session.sourcePreferences.price_source || ''
  try { sources.value = await getMarketSources('prices') } catch { sources.value = [] }
  await loadSymbols()
  const requestedSymbol = String(route.query.symbol || '').trim().toUpperCase()
  if (requestedSymbol && /^[A-Z0-9]{1,12}$/.test(requestedSymbol)) {
    await toggleStock(requestedSymbol)
  }
})

watch(() => route.query.symbol, async value => {
  const requestedSymbol = String(value || '').trim().toUpperCase()
  if (requestedSymbol && /^[A-Z0-9]{1,12}$/.test(requestedSymbol) && expandedSymbol.value !== requestedSymbol) {
    await toggleStock(requestedSymbol)
  }
})
</script>

<template>
  <section class="stocks-page">
    <header class="page-heading">
      <div>
        <p class="eyebrow">DATA HISTORIS</p>
        <h1>Data saham</h1>
        <p class="intro">Pilih kode saham untuk membuka ringkasan, grafik harga, dan informasi fundamental yang sudah tersedia. Seluruh data mengikuti hasil impor historis, bukan realtime.</p>
      </div>
    </header>

    <section class="panel stocks-universe-panel">
      <div class="stocks-section-heading">
        <div><h2>Daftar saham tersimpan</h2><p>Klik kode saham untuk membuka detail langsung di bawah daftar.</p></div>
        <span class="stocks-count">{{ symbols.length }} simbol</span>
      </div>
      <p v-if="symbolState === 'loading'">Memuat simbol...</p>
      <p v-else-if="symbolState === 'denied'" role="alert">Anda tidak memiliki izin melihat data pasar.</p>
      <p v-else-if="symbolState === 'error'" role="alert">{{ error }} <button @click="loadSymbols">Coba lagi</button></p>
      <template v-else>
        <p v-if="!symbols.length">Tidak ada simbol pada halaman ini.</p>
        <div v-else class="stock-symbols">
          <button v-for="item in symbols" :key="item" :class="{ active: expandedSymbol === item }"
            :aria-expanded="expandedSymbol === item" @click="toggleStock(item)">
            {{ item }} <span aria-hidden="true">{{ expandedSymbol === item ? '⌃' : '⌄' }}</span>
          </button>
        </div>
        <div class="favorite-pagination">
          <button v-if="symbolOffset > 0" @click="symbolOffset = Math.max(0, symbolOffset - 20); loadSymbols()">Sebelumnya</button>
          <button v-if="symbols.length === 20" @click="symbolOffset += 20; loadSymbols()">Berikutnya</button>
        </div>
      </template>

      <section v-if="expandedSymbol" class="stock-detail-dropdown" aria-live="polite">
        <div class="stock-detail-heading">
          <div><p class="eyebrow">RINGKASAN EMITEN</p><h3>{{ expandedSymbol }}</h3><p>Informasi berdasarkan data yang tersedia di penyimpanan aplikasi.</p></div>
          <button class="stock-detail-close" type="button" @click="toggleStock(expandedSymbol)" aria-label="Tutup detail">Tutup ×</button>
        </div>
        <p v-if="detailState === 'loading'" class="stock-detail-state">Memuat grafik dan informasi saham...</p>
        <p v-else-if="detailState === 'error'" class="stock-detail-error" role="alert">{{ detailError }}</p>
        <template v-else>
          <div class="stock-detail-metrics">
            <article><span>Penutupan terakhir</span><strong>Rp {{ number(detail.latest?.close_price) }}</strong></article>
            <article><span>Tanggal pasar</span><strong>{{ detail.latest?.market_date || '—' }}</strong></article>
            <article><span>Sumber harga</span><strong>{{ detail.source || '—' }}</strong></article>
            <article><span>Volume</span><strong>{{ number(detail.latest?.volume) }}</strong></article>
          </div>
          <div class="stock-detail-grid">
            <section class="stock-detail-chart">
              <div class="stock-detail-subheading"><h4>Grafik harga penutupan</h4><span>Histori tersimpan · maks. 60 observasi</span></div>
              <EquityCurve :points="detail.history" value-key="close_price" prefix="Rp " label="Grafik historis harga penutupan saham" />
              <p v-if="!detail.history.length" class="stock-detail-muted">Belum ada histori harga untuk sumber yang dipilih.</p>
            </section>
            <section class="stock-detail-fundamentals">
              <div class="stock-detail-subheading"><h4>Informasi fundamental</h4><span>Data impor</span></div>
              <div v-if="detail.fundamentals?.metrics?.length" class="stock-fundamental-list">
                <div v-for="metric in detail.fundamentals.metrics" :key="metric.metric + ':' + metric.source">
                  <span>{{ metric.metric }} <small>{{ metric.fiscal_period }} · {{ metric.source }}</small></span>
                  <strong>{{ number(metric.value) }} <small>{{ metric.unit }}</small></strong>
                </div>
              </div>
              <p v-else class="stock-detail-muted">Belum ada data fundamental yang tersedia untuk simbol ini.</p>
            </section>
          </div>
          <p class="stock-detail-provenance">Waktu sumber: {{ time(detail.latest?.source_timestamp) }} · Waktu impor: {{ time(detail.latest?.fetched_at) }}. Informasi yang tidak tersedia ditampilkan sebagai tanda pisah, bukan estimasi.</p>
          <p v-if="detailError" class="stock-detail-error" role="status">{{ detailError }}</p>
        </template>
      </section>
    </section>

    <section class="panel">
      <h2>Filter dan riwayat penutupan</h2>
      <form class="stock-filter-form" @submit.prevent="search()">
        <fieldset class="form-grid account-form stock-filter-grid" :disabled="state === 'loading' || indicatorState === 'loading'">
          <label>Simbol<input v-model="symbol" maxlength="16" pattern="[A-Za-z0-9.^-]{1,16}" placeholder="Contoh: BBCA" required></label>
          <label>Dari tanggal<input v-model="filters.start" type="date" :max="filters.end || undefined"></label>
          <label>Sampai tanggal<input v-model="filters.end" type="date" :min="filters.start || undefined"></label>
          <label>Sumber<BaseSelect v-model="filters.source" :options="[{ value: '', label: 'Semua sumber' }, ...sources.map(item => ({ value: item.id, label: `${item.label} (${item.records} data)` }))]" /></label>
          <div class="stock-filter-actions"><button class="action" type="submit">Terapkan filter</button><button class="stock-reset" type="button" @click="resetSearch">Reset</button></div>
        </fieldset>
      </form>
      <p v-if="state === 'idle'">Pilih kode saham di atas atau masukkan simbol untuk mencari riwayat.</p>
      <p v-else-if="state === 'loading'">Memuat riwayat...</p>
      <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat data pasar.</p>
      <p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="search(false)">Coba lagi</button></p>
      <template v-else>
        <p v-if="!rows.length">Tidak ada data untuk filter ini.</p>
        <template v-else>
          <div v-if="activeFilters.source" class="stock-chart"><h3>Grafik penutupan</h3><p>Grafik historis untuk sumber dan rentang filter yang dipilih, bukan harga realtime.</p><EquityCurve :points="rows.slice().reverse().map(row => ({ date: row.market_date, close_price: row.close_price }))" value-key="close_price" prefix="Rp " label="Grafik harga penutupan historis" /></div>
          <p v-else>Pilih satu sumber untuk menampilkan grafik tanpa mencampur observasi antar-provider.</p>
          <div class="market-table-wrap"><table><thead><tr><th>Simbol</th><th>Tanggal pasar</th><th>Penutupan</th><th>Sumber</th><th>Waktu sumber</th><th>Diimpor</th><th>Status</th><th>Analisis</th></tr></thead><tbody>
            <tr v-for="row in rows" :key="row.market_date + ':' + row.source"><td>{{ row.symbol }}</td><td>{{ row.market_date }}</td><td>{{ number(row.close_price) }}</td><td>{{ row.source }}</td><td>{{ time(row.source_timestamp) }}</td><td>{{ time(row.fetched_at) }}</td><td>Historis</td><td><button :disabled="indicatorState === 'loading'" @click="selected = row.symbol; analyze(row.source)">Indikator</button></td></tr>
          </tbody></table></div>
        </template>
        <div class="favorite-pagination"><button v-if="offset > 0" @click="offset -= 20; search(false)">Sebelumnya</button><button v-if="rows.length === 20" @click="offset += 20; search(false)">Berikutnya</button></div>
      </template>
    </section>

    <section v-if="indicatorState !== 'idle'" class="panel" aria-live="polite">
      <h2>Indikator penutupan</h2><p v-if="indicatorState === 'loading'">Menghitung...</p><p v-else-if="indicatorState === 'error'" role="alert">{{ indicatorError }}</p>
      <template v-else>
        <p>{{ indicators.symbol }} - {{ indicators.source }} - data terakhir {{ indicators.latest_date }} - historis</p>
        <div class="stock-indicator-grid">
          <div><span>SMA 5 / 20 / 50 / 200</span><strong>{{ number(indicators.averages.sma_5) }} / {{ number(indicators.averages.sma_20) }} / {{ number(indicators.averages.sma_50) }} / {{ number(indicators.averages.sma_200) }}</strong></div>
          <div><span>EMA 9 / 21 / 50</span><strong>{{ number(indicators.ema.ema_9) }} / {{ number(indicators.ema.ema_21) }} / {{ number(indicators.ema.ema_50) }}</strong></div>
          <div><span>RSI 14</span><strong>{{ number(indicators.rsi_14) }}</strong></div>
          <div><span>MACD / Signal / Histogram</span><strong>{{ number(indicators.macd.line) }} / {{ number(indicators.macd.signal) }} / {{ number(indicators.macd.histogram) }}</strong></div>
        </div>
        <p>{{ indicators.calculation }} Dihitung dari histori terbaru sumber ini, tanpa filter tanggal di atas; {{ indicators.observations }} observasi tersedia (maksimal 250). Waktu sumber terbaru: {{ time(indicators.latest_source_timestamp) }}; waktu impor: {{ time(indicators.latest_fetched_at) }}.</p>
      </template>
    </section>
  </section>
</template>
