<script setup>
import { computed, onMounted, ref } from 'vue'
import { useSessionStore } from '../stores/session'
import FavoriteList from '../components/favorites/FavoriteList.vue'
import DataStatus from '../components/market/DataStatus.vue'
import StockTicker from '../components/market/StockTicker.vue'
import BeiEodSummary from '../components/market/BeiEodSummary.vue'
import EquityCurve from '../components/charts/EquityCurve.vue'
import { eodComparison, getBeiEodPage, getLatestBeiEod, searchBeiEod } from '../services/market'
import { getMarketCoverage, getMarketSignals } from '../services/intelligence'

const session = useSessionStore()
const marketRows = ref([])
const signals = ref([])
const marketCoverage = ref(null)
const chartRows = ref([])
const eodDate = ref(null)
const tickerHasMore = ref(false)
const tickerLoadingMore = ref(false)
const tickerError = ref('')
const tickerQuery = ref('')
const tickerSearchActive = ref(false)
const tickerSearchRows = ref([])
const tickerSearchState = ref('idle')
const tickerSearchError = ref('')
const selectedMarket = ref(null)
const state = ref('loading')
const profileError = ref('')
const marketError = ref('')
const signalError = ref('')
const chartState = ref('idle')
const chartError = ref('')
const chartComparison = ref(false)
const refreshedAt = ref(null)
let dashboardGeneration = 0
let chartGeneration = 0
let tickerSearchGeneration = 0

const counts = computed(() => ({
  buy: marketCoverage.value ? marketCoverage.value.buy_signal_symbols : null,
  hold: marketCoverage.value ? marketCoverage.value.hold_signal_symbols : null,
  sell: marketCoverage.value ? marketCoverage.value.sell_signal_symbols : null,
  none: marketCoverage.value ? marketCoverage.value.no_signal_symbols : null,
}))
const rankedSignals = computed(() => [...signals.value]
  .sort((a, b) => Number(b.score ?? -1) - Number(a.score ?? -1))
  .slice(0, 8))
const tickerItems = computed(() => (tickerSearchActive.value ? tickerSearchRows.value : marketRows.value).map(item => ({
  ...item, points: eodComparison(item), lastPrice: item.close_price, changeValue: item.change_value, marketDate: item.market_date,
})))
const chartDirection = computed(() => {
  if (chartRows.value.length < 2) return 'neutral'
  const first = Number(chartRows.value[0].close_price), last = Number(chartRows.value.at(-1).close_price)
  return last > first ? 'positive' : last < first ? 'negative' : 'neutral'
})

function formatNumber(value) {
  if (value === null || value === undefined || value === '') return '—'
  const number = Number(value)
  return Number.isFinite(number) ? new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(number) : value
}
function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(date)
}
function signalClass(value) {
  return String(value || 'NO SIGNAL').toLowerCase().replaceAll(' ', '-')
}
async function loadChart(item) {
  if (!item) return
  const sequence = ++chartGeneration
  selectedMarket.value = { symbol: item.symbol, source: item.source }
  chartState.value = 'loading'
  chartError.value = ''
  chartComparison.value = false
  try {
    const rows = await getBeiEodPage({ symbol: item.symbol, limit: 500 })
    if (sequence !== chartGeneration) return
    chartRows.value = Array.isArray(rows) ? rows.slice().reverse().map(row => ({
      date: row.market_date,
      close_price: row.close_price,
    })) : []
    chartRows.value = chartRows.value.filter(row => row.close_price != null)
    chartComparison.value = chartRows.value.length === 1
    if (chartComparison.value) chartRows.value = eodComparison(rows.find(row => row.close_price != null))
    chartState.value = chartRows.value.length >= 2 ? 'ready' : 'empty'
  } catch (err) {
    if (sequence !== chartGeneration) return
    chartRows.value = []
    chartError.value = err.message || 'Grafik historis tidak dapat dimuat.'
    chartState.value = 'error'
  }
}
async function loadMoreStocks() {
  if (tickerSearchActive.value || !tickerHasMore.value || tickerLoadingMore.value || !eodDate.value) return
  tickerLoadingMore.value = true
  tickerError.value = ''
  const sequence = dashboardGeneration
  try {
    const rows = await getBeiEodPage({ start: eodDate.value, end: eodDate.value, limit: 50, offset: marketRows.value.length })
    if (sequence !== dashboardGeneration) return
    marketRows.value = [...marketRows.value, ...rows]
    tickerHasMore.value = rows.length === 50
  } catch (err) {
    if (sequence !== dashboardGeneration) return
    tickerError.value = err.message || 'Saham berikutnya tidak dapat dimuat.'
  } finally {
    if (sequence === dashboardGeneration) tickerLoadingMore.value = false
  }
}
async function searchTicker() {
  const code = tickerQuery.value.trim().toUpperCase()
  if (!code) { clearTickerSearch(); return }
  const sequence = ++tickerSearchGeneration
  tickerSearchActive.value = true
  tickerSearchState.value = 'loading'
  tickerSearchError.value = ''
  tickerSearchRows.value = []
  try {
    const rows = await searchBeiEod(code, eodDate.value)
    if (sequence !== tickerSearchGeneration) return
    tickerSearchRows.value = rows
    tickerSearchState.value = 'ready'
    if (rows.length) await loadChart(rows[0])
    else { chartGeneration++; selectedMarket.value = null; chartRows.value = []; chartState.value = 'empty' }
  } catch (err) {
    if (sequence !== tickerSearchGeneration) return
    tickerSearchError.value = err.message || 'Pencarian saham tidak dapat dimuat.'
    tickerSearchState.value = 'error'
  }
}
function clearTickerSearch() {
  tickerSearchGeneration++
  tickerQuery.value = ''
  tickerSearchActive.value = false
  tickerSearchRows.value = []
  tickerSearchState.value = 'idle'
  tickerSearchError.value = ''
  if (marketRows.value.length) loadChart(marketRows.value[0])
}
async function loadDashboard() {
  dashboardGeneration++
  chartGeneration++
  tickerSearchGeneration++
  tickerSearchActive.value = false
  tickerSearchRows.value = []
  tickerSearchState.value = 'idle'
  tickerQuery.value = ''
  tickerLoadingMore.value = false
  state.value = 'loading'
  marketError.value = ''
  signalError.value = ''
  chartError.value = ''
  const [profile, market, intelligence, coverageResult] = await Promise.allSettled([
    session.loadProfile(),
    getLatestBeiEod(),
    getMarketSignals({}, 0),
    getMarketCoverage(),
  ])
  if (profile.status === 'rejected') profileError.value = profile.reason?.message || 'Profil akun tidak dapat dimuat.'
  if (market.status === 'fulfilled') {
    marketRows.value = market.value.rows
    eodDate.value = market.value.date
    tickerHasMore.value = marketRows.value.length === 50
    tickerError.value = ''
    const first = marketRows.value[0]
    if (first) await loadChart(first)
    if (!first) { chartRows.value = []; chartState.value = 'empty' }
  } else {
    marketRows.value = []
    marketError.value = market.reason?.message || 'Ringkasan BEI EOD tidak dapat dimuat.'
    chartState.value = 'empty'
  }
  if (intelligence.status === 'fulfilled') {
    const payload = intelligence.value
    signals.value = Array.isArray(payload.data) ? payload.data : []
  } else {
    signals.value = []
    signalError.value = intelligence.reason?.message || 'Sinyal Market Intelligence tidak dapat dimuat.'
  }
  marketCoverage.value = coverageResult.status === 'fulfilled' ? coverageResult.value.data || null : null
  refreshedAt.value = new Date()
  state.value = 'ready'
}
onMounted(loadDashboard)
</script>

<template>
  <section class="dashboard-content compact-dashboard">
    <header class="dash-head">
      <div>
        <p class="eyebrow">NEWBIE STOCKS · MARKET OVERVIEW</p>
        <h1>Dashboard</h1>
        <p class="dash-description">Ringkasan pasar, sinyal harian, dan saham yang perlu diperhatikan.</p>
      </div>
      <button class="dash-refresh" type="button" :disabled="state === 'loading'" @click="loadDashboard">
        ↻ {{ state === 'loading' ? 'Memuat...' : 'Perbarui' }}
      </button>
    </header>

    <p v-if="state === 'loading'" class="dash-state">Memuat ringkasan pasar...</p>
    <div v-else class="dash-layout">
      <section class="dash-ticker-section">
        <div class="dash-section-head"><div><h2>Ringkasan saham BEI</h2><p>BEI EOD · {{ eodDate ? formatDate(eodDate) : 'tanggal belum tersedia' }} · geser untuk memuat saham berikutnya</p></div><span class="dash-chip">{{ tickerItems.length }} dimuat</span></div>
        <form class="ticker-search" role="search" @submit.prevent="searchTicker">
          <label for="ticker-search">Cari kode saham</label>
          <input id="ticker-search" v-model="tickerQuery" maxlength="16" pattern="[A-Za-z0-9.^-]{1,16}" placeholder="Kode lengkap, contoh TLKM" :disabled="!eodDate || tickerSearchState === 'loading'">
          <button type="submit" :disabled="!eodDate || tickerSearchState === 'loading'">Cari</button>
          <button v-if="tickerSearchActive" type="button" @click="clearTickerSearch">Tampilkan semua</button>
        </form>
        <p v-if="marketError" class="dash-error" role="alert">{{ marketError }}</p>
        <p v-else-if="tickerSearchState === 'loading'" class="dash-state">Mencari saham...</p>
        <p v-else-if="tickerSearchState === 'error'" class="dash-error" role="alert">{{ tickerSearchError }} <button type="button" @click="searchTicker">Coba lagi</button></p>
        <p v-else-if="tickerSearchActive && !tickerItems.length" class="dash-empty">Kode saham tidak ditemukan pada BEI EOD tanggal ini.</p>
        <StockTicker v-else :key="tickerSearchActive ? 'search' : 'browse'" :items="tickerItems" :active-symbol="selectedMarket?.symbol || ''" :has-more="!tickerSearchActive && tickerHasMore" :loading-more="tickerLoadingMore" @select="loadChart" @load-more="loadMoreStocks" />
        <p v-if="tickerError && !tickerSearchActive" class="dash-error" role="alert">{{ tickerError }} <button type="button" @click="loadMoreStocks">Coba lagi</button></p>
      </section>
      <section class="dash-market-card">
        <div class="dash-section-head">
          <div><h2>Histori penutupan BEI EOD</h2><p>Ringkasan penutupan harian tersimpan, bukan candle atau harga realtime.</p></div>
          <span v-if="selectedMarket" class="dash-chip">{{ selectedMarket.symbol }} · {{ selectedMarket.source }}</span>
        </div>
        <p v-if="marketError" class="dash-error" role="alert">{{ marketError }}</p>
        <template v-else>
          <div v-if="chartState === 'loading'" class="dash-state">Memuat grafik...</div>
          <p v-else-if="chartState === 'error'" class="dash-error" role="alert">{{ chartError }}</p>
          <p v-else-if="chartState === 'empty'" class="dash-empty">Grafik memerlukan sedikitnya dua tanggal EOD; histori untuk saham ini belum cukup.</p>
          <template v-else><p v-if="chartComparison" class="dash-disclaimer">Dua titik: penutupan sebelumnya (penutupan dikurangi selisih BEI) dan penutupan EOD. Bukan grafik intraday.</p><EquityCurve :class="'dash-chart-' + chartDirection" :points="chartRows" value-key="close_price" prefix="Rp " label="Grafik penutupan BEI" /></template>
          <p v-if="!marketRows.length && !marketError" class="dash-empty">Belum ada ringkasan BEI EOD yang diimpor.</p>
        </template>
      </section>

      <BeiEodSummary />

      <section class="dash-signal-card">
        <div class="dash-section-head">
          <div><h2>Sinyal emiten</h2><p>Ringkasan seluruh emiten aktif di master; daftar di bawah adalah preview kandidat.</p></div>
          <RouterLink to="/intelligence" class="dash-link">Lihat semua →</RouterLink>
        </div>
        <p v-if="!marketCoverage" class="dash-disclaimer">Cakupan universe belum tersedia; total sinyal tidak ditampilkan agar tidak disalahartikan sebagai hitungan seluruh emiten.</p>
        <div class="dash-signal-counts">
          <div><strong class="signal-buy">{{ formatNumber(counts.buy) }}</strong><span>BUY</span></div>
          <div><strong class="signal-hold">{{ formatNumber(counts.hold) }}</strong><span>HOLD</span></div>
          <div><strong class="signal-sell">{{ formatNumber(counts.sell) }}</strong><span>SELL</span></div>
          <div><strong class="signal-none">{{ formatNumber(counts.none) }}</strong><span>NO SIGNAL</span></div>
        </div>
        <p v-if="signalError" class="dash-error" role="alert">{{ signalError }}</p>
        <div v-else-if="!rankedSignals.length" class="dash-empty">
          Belum ada sinyal yang dipublikasikan. Kandidat akan tampil setelah pipeline analisis menyimpan hasil valid.
        </div>
        <div v-else class="dash-recommendations">
          <details v-for="item in rankedSignals" :key="item.symbol + ':' + item.source">
            <summary>
              <strong>{{ item.symbol }}</strong>
              <span class="dash-badge" :class="'badge-' + signalClass(item.signal)">{{ item.signal }}</span>
              <span class="dash-score">{{ item.score == null ? '—' : formatNumber(item.score) }}</span>
            </summary>
            <div class="dash-reason">
              <p v-for="reason in item.rationale || []" :key="reason">{{ reason }}</p>
              <p v-for="risk in item.risk_notes || []" :key="risk" class="risk-note">Risiko: {{ risk }}</p>
              <small>Data {{ formatDate(item.market_date) }} · {{ item.source }} · Probabilitas {{ item.confidence == null ? 'belum dikalibrasi' : formatNumber(item.confidence) + '%' }}</small>
            </div>
          </details>
        </div>
        <p class="dash-disclaimer">Skor menggabungkan heuristik teknikal/fundamental dengan sentimen judul berita berbobot 10% bila tersedia. Ini bukan prediksi ML terlatih atau probabilitas keberhasilan.</p>
      </section>

      <div class="dash-support-grid">
        <FavoriteList />
        <DataStatus />
      </div>
    </div>
    <p v-if="profileError" class="dash-error" role="alert">Profil: {{ profileError }}</p>
    <p v-if="refreshedAt" class="dash-updated">Pembaruan halaman: {{ refreshedAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) }} WIB</p>
  </section>
</template>

<style scoped>
.compact-dashboard{max-width:1500px;margin:0 auto;padding:4px 0 22px}
.dash-head{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;margin-bottom:18px}
.dash-head h1{font-size:clamp(1.65rem,2.3vw,2.15rem);letter-spacing:-.045em;margin:5px 0}
.dash-description,.dash-section-head p{margin:0;color:var(--muted);font-size:.82rem;line-height:1.45}
.dash-refresh{background:var(--blue);color:var(--button-text);border:1px solid var(--blue);border-radius:8px;padding:8px 13px;font-size:.8rem;font-weight:700;text-decoration:none;white-space:nowrap}
.dash-refresh:disabled{opacity:.55;cursor:wait}
.dash-layout{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(320px,1fr);gap:14px;align-items:start}
.dash-ticker-section,.dash-market-card,.dash-signal-card,.dash-support-grid>:deep(.favorite-panel),.dash-support-grid>:deep(.panel){min-width:0;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:16px;margin:0;max-width:none}
.dash-ticker-section{grid-column:1/-1;min-width:0;background:transparent}
.dash-section-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:12px}
.dash-section-head h2{font-size:.98rem;margin:0 0 4px;letter-spacing:-.02em}
.dash-chip{background:var(--accent-soft);color:var(--blue);padding:4px 8px;border-radius:7px;font-size:.7rem;font-weight:700;white-space:nowrap}
.dash-link{font-size:.75rem;color:var(--blue);text-decoration:none;white-space:nowrap}
.dash-signal-counts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:12px 0}
.dash-signal-counts div{background:var(--app-bg);border:1px solid var(--line);border-radius:8px;padding:8px;min-width:0}
.dash-signal-counts strong{display:block;font-size:1.15rem;line-height:1.2}
.dash-signal-counts span{display:block;color:var(--muted);font-size:.65rem;margin-top:3px}
.signal-buy{color:#16a34a}.signal-hold{color:var(--muted)}.signal-sell{color:#dc2626}.signal-none{color:var(--muted)}
.dash-recommendations{display:grid}
.dash-recommendations details{border-top:1px solid var(--line);padding:9px 0}
.dash-recommendations summary{display:flex;align-items:center;gap:9px;cursor:pointer;list-style:none;font-size:.82rem}
.dash-recommendations summary::-webkit-details-marker{display:none}
.dash-recommendations summary:after{content:'⌄';color:var(--muted);margin-left:auto}
.dash-badge{font-size:.65rem;font-weight:800;padding:3px 7px;border-radius:99px;background:var(--accent-soft)}
.badge-buy{color:#15803d;background:#dcfce7}.badge-hold{color:var(--muted);background:var(--line)}.badge-sell{color:#b91c1c;background:#fee2e2}.badge-no-signal{color:var(--muted)}
.dash-score{margin-left:auto;color:var(--muted);font-variant-numeric:tabular-nums}
.dash-reason{padding:7px 10px 2px;color:var(--muted);font-size:.75rem;line-height:1.45}
.dash-reason p{margin:4px 0}.dash-reason small{display:block;margin-top:7px}
.risk-note{color:var(--error)}
.dash-disclaimer,.dash-updated{font-size:.68rem;color:var(--muted);line-height:1.4;margin:10px 0 0}
.dash-empty,.dash-state{color:var(--muted);font-size:.8rem;padding:14px 4px}
.dash-error{color:var(--error);font-size:.8rem}
.ticker-search{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 12px;font-size:.75rem}
.ticker-search label{color:var(--muted);font-weight:600}
.ticker-search input{min-width:180px;max-width:240px;flex:1;padding:7px 9px;border:1px solid var(--line);border-radius:7px;background:var(--surface);color:var(--ink)}
.ticker-search button{padding:7px 10px;border:1px solid var(--line);border-radius:7px;color:var(--blue);text-decoration:none}
.ticker-search button:disabled{opacity:.55;cursor:wait}
.dash-chart-positive :deep(.chart-line){stroke:var(--market-up)}.dash-chart-positive :deep(.chart-area){fill:var(--market-up)}
.dash-chart-negative :deep(.chart-line){stroke:var(--market-down)}.dash-chart-negative :deep(.chart-area){fill:var(--market-down)}
.dash-chart-neutral :deep(.chart-line){stroke:var(--muted)}.dash-chart-neutral :deep(.chart-area){fill:var(--muted)}
.dash-market-picker{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid var(--line);font-size:.7rem;color:var(--muted)}
.dash-market-picker button{border:1px solid var(--line);border-radius:6px;padding:4px 7px;text-decoration:none;color:var(--muted);font-size:.68rem}
.dash-market-picker button.active{background:var(--accent-soft);border-color:var(--blue);color:var(--blue)}
.dash-support-grid{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1.2fr) minmax(280px,1fr);gap:14px;align-items:start}
.dash-support-grid :deep(.favorite-panel),.dash-support-grid :deep(.panel){width:100%}
.dash-support-grid :deep(.favorite-panel p),.dash-support-grid :deep(.panel p){font-size:.78rem}
.dash-support-grid :deep(.data-status){grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.dash-support-grid :deep(.data-status div){padding:9px}
.dash-support-grid :deep(.data-status dd){font-size:.78rem}
@media(max-width:1050px){.dash-layout{grid-template-columns:minmax(0,1fr)}.dash-support-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
@media(max-width:680px){.dash-head{align-items:center}.dash-layout{gap:10px}.dash-market-card,.dash-signal-card{padding:12px}.dash-support-grid{grid-template-columns:minmax(0,1fr)}.dash-signal-counts{gap:5px}.dash-signal-counts div{padding:7px}.dash-section-head{gap:6px}}
</style>
