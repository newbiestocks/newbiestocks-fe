<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
import { invalidatePage } from '../shared/pageCache'
import { computed, onMounted, ref } from 'vue'
import { useSessionStore } from '../stores/session'
import StockTicker from '../components/market/StockTicker.vue'
import EquityCurve from '../components/charts/EquityCurve.vue'
import ChartPeriodFilter from '../components/charts/ChartPeriodFilter.vue'
import ChartEmptyState from '../components/charts/ChartEmptyState.vue'
import ChartLoadingState from '../components/charts/ChartLoadingState.vue'
import ImportAlerts from '../components/market/ImportAlerts.vue'
import DataStatus from '../components/market/DataStatus.vue'
import { eodComparison, getBeiEodDates, getBeiEodPage, getLatestBeiEod, getStockHistory } from '../services/market'

const session = useSessionStore()
const dataStatus = ref(null)
const marketRows = ref([])
const chartRows = ref([])
const ihsgRows = ref([])
const ihsgState = ref('loading')
const ihsgError = ref('')
const stockSource = 'bei.public.eod'
const eodDate = ref(null)
const eodDates = ref([])
const eodDatesError = ref('')
const stockChartMeta = ref(null)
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
const chartState = ref('idle')
const chartError = ref('')
const refreshedAt = ref(null)
const stockChartPeriod = ref('today')
const ihsgChartPeriod = ref('today')
let dashboardGeneration = 0
let chartGeneration = 0
let tickerSearchGeneration = 0

const tickerItems = computed(() => (tickerSearchActive.value ? tickerSearchRows.value : marketRows.value).map(item => ({
  ...item, points: eodComparison(item), lastPrice: item.close_price, changeValue: item.change_value, marketDate: item.market_date,
})))
const stockPeriodDates = computed(() => {
  if (!eodDate.value) return []
  const count = stockChartPeriod.value === 'today' ? 1 : Number(stockChartPeriod.value)
  return eodDates.value.filter(date => date <= eodDate.value).slice(0, count)
})
const visibleStockChart = computed(() => {
  if (stockChartPeriod.value === 'today') {
    const latest = chartRows.value.find(row => row.date === eodDate.value)
    if (!latest) return []
    const previous = chartRows.value.filter(row => row.date < latest.date).at(-1)
    return previous ? [previous, latest] : [latest]
  }
  const dates = new Set(stockPeriodDates.value)
  return chartRows.value.filter(row => dates.has(row.date))
})
const ihsgChartRows = computed(() => ihsgRows.value
  .filter(row => row.close_price != null && row.close_price !== '' && Number.isFinite(Number(row.close_price)))
  .slice().reverse().map(row => ({ date: row.market_date, close_price: row.close_price })))
const visibleIhsgChart = computed(() => {
  const count = ihsgChartPeriod.value === 'today' ? 2 : Number(ihsgChartPeriod.value)
  return ihsgChartRows.value.slice(-count)
})
function chartMetric(rows, visible, period, useReportedChange = false) {
  const latest = visible.at(-1)
  if (!latest) return null
  if (period !== 'today' || visible.length > 1) {
    const first = visible[0]
    const prior = Number(first.close_price)
    const value = Number(latest.close_price)
    if (visible.length < 2 || !Number.isFinite(prior) || prior <= 0) return { ...latest, direction: 'neutral', change: null }
    const points = value - prior
    return { ...latest, direction: points > 0 ? 'positive' : points < 0 ? 'negative' : 'neutral',
      change: { points, percent: points / prior * 100, previousDate: first.date } }
  }
  const reported = latest.change_value
  if (useReportedChange && reported != null && reported !== '' && Number.isFinite(Number(reported))) {
    const points = Number(reported)
    const prior = Number(latest.close_price) - points
    return { ...latest, direction: points > 0 ? 'positive' : points < 0 ? 'negative' : 'neutral',
      change: { points, percent: prior > 0 ? points / prior * 100 : null, previousDate: null } }
  }
  const previous = rows.slice().reverse().find(row => row.date < latest.date)
  const value = Number(latest.close_price)
  const prior = previous ? Number(previous.close_price) : NaN
  if (!Number.isFinite(prior) || prior <= 0) return { ...latest, direction: 'neutral', change: null }
  const points = value - prior
  return { ...latest, direction: points > 0 ? 'positive' : points < 0 ? 'negative' : 'neutral',
    change: { points, percent: points / prior * 100, previousDate: previous.date } }
}
const stockMetric = computed(() => chartMetric(chartRows.value, visibleStockChart.value, stockChartPeriod.value, true))
const ihsgMetric = computed(() => chartMetric(ihsgChartRows.value, visibleIhsgChart.value, ihsgChartPeriod.value))
const ihsgChange = computed(() => ihsgMetric.value?.change || null)
const chartDirection = computed(() => stockMetric.value?.direction || 'neutral')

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
async function loadChart(item, { force = false } = {}) {
  if (!item || item.missing) return
  if (!force && selectedMarket.value?.symbol === item.symbol && ['loading', 'ready', 'empty'].includes(chartState.value)) return
  const sequence = ++chartGeneration
  selectedMarket.value = { symbol: item.symbol, source: stockSource }
  chartState.value = 'loading'
  chartError.value = ''
  stockChartMeta.value = null
  try {
    const rows = await getBeiEodPage({ symbol: item.symbol, limit: 100 })
    if (sequence !== chartGeneration) return
    stockChartMeta.value = rows[0] || null
    chartRows.value = Array.isArray(rows) ? rows.slice().reverse().map(row => ({
      date: row.market_date,
      close_price: row.close_price,
      change_value: row.change_value,
    })) : []
    chartRows.value = chartRows.value.filter(row => row.close_price != null && row.close_price !== '' && Number.isFinite(Number(row.close_price)))
    chartState.value = chartRows.value.length ? 'ready' : 'empty'
  } catch (err) {
    if (sequence !== chartGeneration) return
    chartRows.value = []
    chartError.value = err.message || 'Grafik historis tidak dapat dimuat.'
    chartState.value = 'error'
  }
}
async function loadMoreStocks() {
  if (!tickerHasMore.value || tickerLoadingMore.value) return
  tickerLoadingMore.value = true
  tickerError.value = ''
  const sequence = dashboardGeneration
  try {
    const rows = await getBeiEodPage({ start: eodDate.value, end: eodDate.value, limit: 21, offset: marketRows.value.length })
    if (sequence !== dashboardGeneration) return
    marketRows.value = [...marketRows.value, ...rows.slice(0, 20)]
    tickerHasMore.value = rows.length > 20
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
    const rows = eodDate.value ? await getBeiEodPage({ symbol: code, start: eodDate.value, end: eodDate.value, limit: 1 }) : []
    if (sequence !== tickerSearchGeneration) return
    tickerSearchRows.value = rows
    tickerSearchState.value = 'ready'
    if (rows.length && !rows[0].missing) await loadChart(rows[0])
    else { chartGeneration++; selectedMarket.value = null; chartRows.value = []; stockChartMeta.value = null; chartState.value = 'empty' }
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
  const first = marketRows.value.find(row => !row.missing)
  if (first) loadChart(first)
  else { chartGeneration++; selectedMarket.value = null; chartRows.value = []; stockChartMeta.value = null; chartState.value = 'empty' }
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
  profileError.value = ''
  marketError.value = ''
  chartError.value = ''
  stockChartMeta.value = null
  eodDate.value = null
  eodDates.value = []
  eodDatesError.value = ''
  ihsgState.value = 'loading'
  ihsgError.value = ''
  const [profile, market, indexResult, datesResult] = await Promise.allSettled([
    session.loadProfile(),
    getLatestBeiEod(21),
    getStockHistory('^JKSE', { limit: 1 }),
    getBeiEodDates(),
  ])
  if (datesResult.status === 'fulfilled') eodDates.value = datesResult.value
  else eodDatesError.value = datesResult.reason?.status === 403 ? 'Tidak memiliki izin melihat tanggal BEI.' : 'Tanggal perdagangan BEI tidak dapat dimuat.'
  if (indexResult.status === 'fulfilled') {
    const latest = indexResult.value?.[0]
    if (latest?.source) {
      try {
        ihsgRows.value = await getStockHistory('^JKSE', { source: latest.source, limit: 100 })
        ihsgState.value = ihsgRows.value.length ? 'ready' : 'empty'
      } catch (err) {
        ihsgRows.value = []
        ihsgError.value = err.message || 'Data IHSG tidak dapat dimuat.'
        ihsgState.value = err.status === 403 ? 'denied' : 'error'
      }
    } else {
      ihsgRows.value = []
      ihsgState.value = 'empty'
    }
  } else {
    ihsgRows.value = []
    ihsgError.value = indexResult.reason?.message || 'Data IHSG tidak dapat dimuat.'
    ihsgState.value = indexResult.reason?.status === 403 ? 'denied' : 'error'
  }
  if (profile.status === 'rejected') profileError.value = profile.reason?.message || 'Profil akun tidak dapat dimuat.'
  if (market.status === 'fulfilled') {
    try {
      eodDate.value = market.value.date
      marketRows.value = market.value.rows.slice(0, 20)
      tickerHasMore.value = market.value.rows.length > 20
      tickerError.value = ''
      const first = marketRows.value.find(row => !row.missing)
      if (first) await loadChart(first, { force: true })
      else { selectedMarket.value = null; chartRows.value = []; stockChartMeta.value = null; chartState.value = 'empty' }
    } catch (err) {
      marketRows.value = []
      marketError.value = err.message || 'Data saham tidak dapat dimuat.'
      chartState.value = 'empty'
    }
  } else {
    marketRows.value = []
    marketError.value = market.reason?.message || 'Data saham tidak dapat dimuat.'
    chartState.value = 'empty'
  }
  refreshedAt.value = new Date()
  state.value = 'ready'
}
onMounted(loadDashboard)
function refreshDashboard() { invalidatePage('/'); return Promise.all([loadDashboard(), dataStatus.value?.load()]) }
</script>

<template>
  <section data-v-ui-52e31af6 class="dashboard-content compact-dashboard market-data-page max-w-[1500px] m-[0_auto] p-[4px_0_22px]">
    <header data-v-ui-52e31af6 class="page-heading">
      <div data-v-ui-52e31af6>
        <p data-v-ui-52e31af6 class="eyebrow">NEWBIE STOCKS · MARKET OVERVIEW</p>
        <h1 data-v-ui-52e31af6>Dashboard</h1>
        <p data-v-ui-52e31af6 class="intro">Ringkasan pasar dan saham yang perlu diperhatikan.</p>
      </div>
      <div data-v-ui-52e31af6 class="dash-head-actions">
        <p data-v-ui-52e31af6 v-if="refreshedAt" class="dash-updated">Pembaruan halaman: {{ refreshedAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) }} WIB</p>
        <BaseButton data-v-ui-52e31af6 variant="primary" class="whitespace-nowrap" type="button" :disabled="state === 'loading'" @click="refreshDashboard">{{ state === 'loading' ? 'Memuat...' : 'Perbarui' }}</BaseButton>
      </div>
    </header>
    <GlobalNotification />

    <p data-v-ui-52e31af6 v-if="state === 'loading'" class="dash-state">Memuat ringkasan pasar...</p>
    <div data-v-ui-52e31af6 v-else class="dash-layout">
      <ImportAlerts data-v-ui-52e31af6 :key="dashboardGeneration" class="dash-import-alert [grid-column:1/-1]" />
      <section data-v-ui-52e31af6 class="dash-ticker-section [grid-column:1/-1] min-w-[0] [background:transparent]">
        <div data-v-ui-52e31af6 class="dash-section-head dash-ticker-heading items-center flex-wrap">
          <h2 data-v-ui-52e31af6>Ringkasan saham BEI EOD</h2>
          <span data-v-ui-52e31af6 class="dash-chip bg-(--accent-soft) text-(--blue) p-[4px_8px] rounded-[7px] text-[.7rem] font-[700] whitespace-nowrap">{{ tickerItems.length }} dimuat</span>
          <form data-v-ui-52e31af6 class="ticker-search flex items-center gap-[8px] flex-wrap m-[0_0_12px] text-[.75rem]" role="search" @submit.prevent="searchTicker">
            <label data-v-ui-52e31af6 for="ticker-search">Cari kode bursa</label>
            <BaseInput data-v-ui-52e31af6 id="ticker-search" :value="tickerQuery" @input="tickerQuery = $event.target.value.toUpperCase(); $event.target.value = tickerQuery" maxlength="16" pattern="[A-Za-z0-9.^-]{1,16}" placeholder="Kode lengkap, contoh BBCA" :disabled="tickerSearchState === 'loading'" />
            <BaseButton data-v-ui-52e31af6 type="submit" class="search-action bg-(--blue) [border-color:var(--blue)] text-(--button-text) [text-decoration:none]" :disabled="tickerSearchState === 'loading'">Cari</BaseButton>
            <BaseButton data-v-ui-52e31af6 v-if="tickerSearchActive" type="button" @click="clearTickerSearch">Tampilkan semua</BaseButton>
          </form>
        </div>
        <p data-v-ui-52e31af6 v-if="marketError" class="dash-error text-(--error) text-[.8rem]" role="alert">{{ marketError }}</p>
        <p data-v-ui-52e31af6 v-else-if="tickerSearchState === 'loading'" class="dash-state">Mencari saham...</p>
        <p data-v-ui-52e31af6 v-else-if="tickerSearchState === 'error'" class="dash-error text-(--error) text-[.8rem]" role="alert">{{ tickerSearchError }} <BaseButton data-v-ui-52e31af6 type="button" @click="searchTicker">Coba lagi</BaseButton></p>
        <p data-v-ui-52e31af6 v-else-if="tickerSearchActive && !tickerItems.length" class="dash-empty">Kode saham tidak ditemukan pada tanggal BEI EOD terbaru.</p>
        <p data-v-ui-52e31af6 v-else-if="!marketRows.length" class="dash-empty">Belum ada ringkasan saham BEI yang tersimpan.</p>
        <StockTicker data-v-ui-52e31af6 v-else :key="tickerSearchActive ? 'search' : 'browse'" :items="tickerItems" :active-symbol="selectedMarket?.symbol || ''" :has-more="!tickerSearchActive && tickerHasMore" :loading-more="tickerLoadingMore" @select="loadChart" @load-more="loadMoreStocks" />
        <p data-v-ui-52e31af6 v-if="tickerError && !tickerSearchActive" class="dash-error text-(--error) text-[.8rem]" role="alert">{{ tickerError }} <BaseButton data-v-ui-52e31af6 type="button" @click="loadMoreStocks">Coba lagi</BaseButton></p>
      </section>
      <section data-v-ui-52e31af6 class="dash-ihsg-card" aria-labelledby="ihsg-heading">
        <div data-v-ui-52e31af6 class="dash-section-head">
          <div data-v-ui-52e31af6><h2 data-v-ui-52e31af6 id="ihsg-heading">IHSG</h2><p data-v-ui-52e31af6>Indeks Harga Saham Gabungan</p></div>
          <span data-v-ui-52e31af6 class="dash-chip bg-(--accent-soft) text-(--blue) p-[4px_8px] rounded-[7px] text-[.7rem] font-[700] whitespace-nowrap">IDX Composite</span>
        </div>
        <div data-v-ui-52e31af6 class="dash-chart-controls flex items-start justify-between gap-[8px_16px] flex-wrap min-h-[56px] mb-[12px]">
          <ChartPeriodFilter data-v-ui-52e31af6 v-model="ihsgChartPeriod" label="Rentang grafik IHSG" today-label="Terbaru" />
          <div data-v-ui-52e31af6 v-if="ihsgState === 'ready' && ihsgMetric" class="dash-chart-value grid [justify-items:end] gap-[2px] min-w-[0] text-(--muted) text-right" :class="ihsgMetric.direction" :title="`Penutupan ${formatDate(ihsgMetric.date)}${ihsgChange ? ` dibanding ${formatDate(ihsgChange.previousDate)}` : '; pembanding belum tersedia'}`"><strong data-v-ui-52e31af6>{{ formatNumber(ihsgMetric.close_price) }}</strong><span data-v-ui-52e31af6 v-if="ihsgChange">{{ ihsgChange.points > 0 ? '+' : '' }}{{ formatNumber(ihsgChange.points) }} ({{ ihsgChange.percent > 0 ? '+' : '' }}{{ formatNumber(ihsgChange.percent) }}%)</span><span data-v-ui-52e31af6 v-else>Pembanding belum tersedia</span></div>
        </div>
        <ChartLoadingState data-v-ui-52e31af6 v-if="ihsgState === 'loading'" message="Memuat grafik IHSG..." />
        <div data-v-ui-52e31af6 v-else-if="ihsgState === 'error' || ihsgState === 'denied'" class="dash-ihsg-empty grid [align-content:center] [justify-items:start] gap-[8px] min-h-[150px] text-(--muted) text-[.8rem]" role="alert">
          <strong data-v-ui-52e31af6>Data IHSG tidak dapat dimuat</strong><p data-v-ui-52e31af6>{{ ihsgError }}</p><BaseButton data-v-ui-52e31af6 type="button" @click="loadDashboard">Coba lagi</BaseButton>
        </div>
        <div data-v-ui-52e31af6 v-else-if="ihsgState === 'ready'" class="dash-ihsg-content">
          <div data-v-ui-52e31af6 class="dash-chart-plot min-w-[0]">
            <EquityCurve data-v-ui-52e31af6 v-if="visibleIhsgChart.length" :key="ihsgChartPeriod" :class="'dash-chart-' + (ihsgMetric?.direction || 'neutral')" :points="visibleIhsgChart" :show-last-value="false" animate value-key="close_price" label="Grafik historis penutupan IHSG dalam poin" />
            <ChartEmptyState data-v-ui-52e31af6 v-else message="Data IHSG tidak tersedia pada rentang yang dipilih." />
          </div>
          <p data-v-ui-52e31af6 v-if="ihsgChartPeriod === 'today' && visibleIhsgChart.length > 1" class="dash-chart-note">Perbandingan dua penutupan IHSG terakhir yang tersimpan.</p>
          <p data-v-ui-52e31af6 v-else-if="ihsgChartPeriod !== 'today' && visibleIhsgChart.length < Number(ihsgChartPeriod)" class="dash-chart-note">Hanya {{ visibleIhsgChart.length }} tanggal IHSG tersedia dari {{ ihsgChartPeriod }} hari yang dipilih.</p>
          <p data-v-ui-52e31af6 v-else-if="visibleIhsgChart.length === 1" class="dash-chart-note">Satu titik penutupan harian; data pergerakan intraday belum tersedia.</p>
          <div data-v-ui-52e31af6 class="dash-source-block mt-[auto]">
            <p data-v-ui-52e31af6 class="dash-source-meta m-[6px_0] text-(--muted) text-[.8rem] leading-[1.5]">Sumber: {{ ihsgRows[0].source }} · Historis</p>
            <a data-v-ui-52e31af6 class="dash-source-link text-(--blue) text-[.8rem] font-[600]" href="https://www.idx.co.id/id/data-pasar/ringkasan-perdagangan/ringkasan-indeks/" target="_blank" rel="noopener noreferrer">Lihat ringkasan indeks BEI ↗</a>
          </div>
        </div>
        <div data-v-ui-52e31af6 v-else class="dash-ihsg-empty grid [align-content:center] [justify-items:start] gap-[8px] min-h-[150px] text-(--muted) text-[.8rem]" role="status">
          <strong data-v-ui-52e31af6>Belum tersedia</strong>
          <p data-v-ui-52e31af6>Data historis IHSG (^JKSE) belum tersimpan di aplikasi.</p>
          <ChartEmptyState data-v-ui-52e31af6 message="Belum ada data IHSG untuk digambar." />
          <a data-v-ui-52e31af6 href="https://www.idx.co.id/id/data-pasar/ringkasan-perdagangan/ringkasan-indeks/" target="_blank" rel="noopener noreferrer">Lihat ringkasan indeks BEI ↗</a>
        </div>
      </section>

      <section data-v-ui-52e31af6 class="dash-market-card">
        <div data-v-ui-52e31af6 class="dash-section-head">
          <div data-v-ui-52e31af6><h2 data-v-ui-52e31af6>GRAFIK SAHAM BEI EOD</h2><p data-v-ui-52e31af6>Penutupan harian historis yang tersimpan</p></div>
          <span data-v-ui-52e31af6 v-if="selectedMarket" class="dash-chip bg-(--accent-soft) text-(--blue) p-[4px_8px] rounded-[7px] text-[.7rem] font-[700] whitespace-nowrap">{{ selectedMarket.symbol }} · {{ selectedMarket.source }}</span>
        </div>
        <div data-v-ui-52e31af6 class="dash-chart-controls flex items-start justify-between gap-[8px_16px] flex-wrap min-h-[56px] mb-[12px]">
          <ChartPeriodFilter data-v-ui-52e31af6 v-model="stockChartPeriod" label="Rentang grafik saham" today-label="Terbaru" />
          <div data-v-ui-52e31af6 v-if="chartState === 'ready' && !eodDatesError && stockMetric" class="dash-chart-value grid [justify-items:end] gap-[2px] min-w-[0] text-(--muted) text-right" :class="stockMetric.direction" :title="`Penutupan ${formatDate(stockMetric.date)}${stockMetric.change?.previousDate ? ` dibanding ${formatDate(stockMetric.change.previousDate)}` : stockMetric.change ? '; perubahan harian BEI' : '; pembanding belum tersedia'}`"><strong data-v-ui-52e31af6>Rp {{ formatNumber(stockMetric.close_price) }}</strong><span data-v-ui-52e31af6 v-if="!stockMetric.change">Pembanding belum tersedia</span></div>
        </div>
        <p data-v-ui-52e31af6 v-if="marketError" class="dash-error text-(--error) text-[.8rem]" role="alert">{{ marketError }}</p>
        <div data-v-ui-52e31af6 v-else class="dash-stock-content">
          <div data-v-ui-52e31af6 class="dash-chart-plot min-w-[0]">
            <ChartLoadingState data-v-ui-52e31af6 v-if="chartState === 'loading'" />
            <p data-v-ui-52e31af6 v-else-if="eodDatesError" class="dash-chart-error grid [place-items:center] [aspect-ratio:600/240] m-[0_0_calc(8px_+_1.2em)] text-(--error) text-center" role="alert">{{ eodDatesError }} <BaseButton data-v-ui-52e31af6 type="button" @click="loadDashboard">Coba lagi</BaseButton></p>
            <p data-v-ui-52e31af6 v-else-if="chartState === 'error'" class="dash-chart-error grid [place-items:center] [aspect-ratio:600/240] m-[0_0_calc(8px_+_1.2em)] text-(--error) text-center" role="alert">{{ chartError }}</p>
            <ChartEmptyState data-v-ui-52e31af6 v-else-if="chartState === 'empty'" message="Histori BEI EOD untuk saham ini belum tersimpan." />
            <ChartEmptyState data-v-ui-52e31af6 v-else-if="!visibleStockChart.length" message="Data saham tidak tersedia pada rentang yang dipilih." />
            <EquityCurve data-v-ui-52e31af6 v-else :key="`${selectedMarket?.symbol}:${stockChartPeriod}`" :class="'dash-chart-' + chartDirection" :points="visibleStockChart" animate show-first-value value-key="close_price" prefix="Rp " label="Grafik historis penutupan saham BEI EOD" />
          </div>
          <div data-v-ui-52e31af6 class="dash-chart-note-slot min-h-[32px]"><p data-v-ui-52e31af6 v-if="chartState === 'ready' && !eodDatesError && stockChartPeriod === 'today' && visibleStockChart.length > 1" class="dash-chart-note">Perbandingan dua penutupan saham terakhir yang tersimpan.</p><p data-v-ui-52e31af6 v-else-if="chartState === 'ready' && !eodDatesError && stockChartPeriod !== 'today' && stockPeriodDates.length < Number(stockChartPeriod)" class="dash-chart-note">Hanya {{ stockPeriodDates.length }} tanggal bursa yang tersedia dari {{ stockChartPeriod }} hari yang dipilih.</p><p data-v-ui-52e31af6 v-else-if="chartState === 'ready' && !eodDatesError && stockChartPeriod !== 'today' && visibleStockChart.length < stockPeriodDates.length" class="dash-chart-note">Data saham tersedia untuk {{ visibleStockChart.length }} dari {{ stockPeriodDates.length }} tanggal bursa terpilih.</p><p data-v-ui-52e31af6 v-else-if="chartState === 'ready' && !eodDatesError && visibleStockChart.length === 1" class="dash-chart-note">Satu titik penutupan harian; data pergerakan intraday belum tersedia.</p></div>
          <div data-v-ui-52e31af6 class="dash-source-block mt-[auto]">
            <p data-v-ui-52e31af6 v-if="selectedMarket" class="dash-source-meta m-[6px_0] text-(--muted) text-[.8rem] leading-[1.5]">Sumber: {{ selectedMarket.source }} · Historis</p>
            <a data-v-ui-52e31af6 class="dash-source-link text-(--blue) text-[.8rem] font-[600]" href="https://www.idx.co.id/id/data-pasar/ringkasan-perdagangan/ringkasan-saham/" target="_blank" rel="noopener noreferrer">Lihat ringkasan saham BEI ↗</a>
          </div>
        </div>
      </section>



    </div>
    <p data-v-ui-52e31af6 v-if="profileError" class="dash-error text-(--error) text-[.8rem]" role="alert">Profil: {{ profileError }}</p>
    <DataStatus v-if="session.can('market.view')" ref="dataStatus" />
  </section>
</template>
