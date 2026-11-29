<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
import { invalidatePage } from '../shared/pageCache'
import { computed, onMounted, ref } from 'vue'
import BaseSelect from '../components/BaseSelect.vue'
import BasePagination from '../components/BasePagination.vue'
import { getMarketCoverage, getMarketRegime, getMarketSignals, publishBeiAnalysis, getBeiPublicationStatus } from '../services/intelligence'

import { useSessionStore } from '../stores/session'
const session = useSessionStore()
const dailyPublication = ref(null)
const publishing = ref(false), publicationResult = ref(null), publicationError = ref('')
async function publishAnalysis() {
  if (publishing.value || dailyPublication.value?.published) return
  publishing.value = true; publicationError.value = ''; publicationResult.value = null
  try {
    const result = await publishBeiAnalysis()
    invalidatePage('/intelligence')
    publicationResult.value = result
    selectedDate.value = result.signal_date; selectedSignal.value = ''
    await load(0)
  } catch (err) { publicationError.value = err.message }
  finally { publishing.value = false }
}
const rows = ref([])
const coverage = ref(null)
const coverageState = ref('loading')
const coverageError = ref('')
const marketRegime = ref(null)
const marketRegimeState = ref('loading')
const marketRegimeError = ref('')
const state = ref('loading')
const error = ref('')
const selectedSignal = ref('')
const selectedDate = ref('')
const datesState = ref('ready')
function todayWib() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}
let loadVersion = 0
const source = 'bei.public.eod'
const pageSize = ref(10)
function changePageSize(size) { pageSize.value = size; return load(0) }
const offset = ref(0)
const hasMore = ref(false)
const totalRows = ref(null)
const refreshedAt = ref(null)
const expandedSignals = ref(new Set())

const beiSummary = computed(() => {
  const imported = coverage.value?.sources?.find(item => item.source === source)
  const regime = marketRegime.value
  const comparable = regime && ['advancers', 'decliners', 'unchanged'].every(key => regime[key] != null)
    ? regime.advancers + regime.decliners + regime.unchanged : null
  return { latestDate: imported?.latest_market_date, importedAt: imported?.latest_fetched_at, comparable }
})
const counts = computed(() => ({
  total: rows.value.length,
  buy: rows.value.filter(item => item.signal === 'BUY').length,
  hold: rows.value.filter(item => item.signal === 'HOLD').length,
  sell: rows.value.filter(item => item.signal === 'SELL').length,
  none: rows.value.filter(item => item.signal === 'NO SIGNAL').length,
}))

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(date)
}
function formatNumber(value) {
  if (value === null || value === undefined) return '—'
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(Number(value))
}
function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(date)
}
function signalLabel(value) {
  return value === 'NO SIGNAL' ? 'No Signal' : value
}
async function load(nextOffset = 0) {
  const expected = ++loadVersion
  state.value = 'loading'
  coverageState.value = 'loading'; marketRegimeState.value = 'loading'
  error.value = ''
  coverageError.value = ''
  const [signalsResult, coverageResult, regimeResult, publicationStatusResult] = await Promise.allSettled([
    getMarketSignals({
      latest: true,
      include_total: true,
      signal: selectedSignal.value, source,
    }, nextOffset, pageSize.value),
    getMarketCoverage(todayWib(), source),
    getMarketRegime(todayWib(), source),
    getBeiPublicationStatus(),
  ])

  if (expected !== loadVersion) return
  dailyPublication.value = publicationStatusResult.status === 'fulfilled' ? publicationStatusResult.value : null
  if (signalsResult.status === 'fulfilled') {
    const result = signalsResult.value
    rows.value = Array.isArray(result.data) ? result.data : []
    if (rows.value[0]?.signal_date) selectedDate.value = rows.value[0].signal_date
    offset.value = nextOffset
    expandedSignals.value = new Set()
    hasMore.value = Boolean(result.meta?.has_more)
    totalRows.value = Number.isInteger(result.meta?.total) && result.meta.total >= 0 ? result.meta.total : null
    refreshedAt.value = new Date()
    state.value = 'ready'
  } else {
    const err = signalsResult.reason
    error.value = err.message || 'Market Intelligence tidak dapat dimuat.'
    state.value = err.status === 403 ? 'denied' : 'error'
  }

  if (coverageResult.status === 'fulfilled') {
    coverage.value = coverageResult.value.data || null
    coverageState.value = 'ready'
  } else {
    coverage.value = null
    coverageError.value = coverageResult.reason?.message || 'Cakupan data belum dapat dimuat.'
    coverageState.value = 'error'
  }

  if (regimeResult.status === 'fulfilled') {
    marketRegime.value = regimeResult.value.data || null
    marketRegimeState.value = 'ready'
    marketRegimeError.value = ''
  } else {
    marketRegime.value = null
    marketRegimeError.value = regimeResult.reason?.message || 'Kondisi pasar belum dapat dimuat.'
    marketRegimeState.value = 'error'
  }

}
function tradingKey(item) { return item.symbol + ':' + item.source }
function toggleSignal(item) {
  const key = tradingKey(item)
  const next = new Set(expandedSignals.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedSignals.value = next
}
function clearFilters() {
  selectedSignal.value = ''
  selectedDate.value = todayWib()
  load(0)
}
async function initialize() {
  selectedDate.value = todayWib()
  await load(0)
}
onMounted(initialize)
function refreshSignals() { invalidatePage('/intelligence'); return initialize() }
</script>

<template>
  <section data-v-ui-7d7571b7 class="intelligence-page market-data-page min-w-0">
    <header data-v-ui-7d7571b7 class="page-heading">
      <div data-v-ui-7d7571b7>
        <p data-v-ui-7d7571b7 class="eyebrow">MARKET INTELLIGENCE</p>
        <h1 data-v-ui-7d7571b7>Analisis Pasar</h1>
        <p data-v-ui-7d7571b7 class="intro">Ringkasan data impor BEI, pergerakan saham, dan hasil analisis yang sudah tersedia.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <BaseButton v-if="session.can('role.manage')" type="button" :disabled="publishing || state === 'loading' || dailyPublication?.published" @click="publishAnalysis">{{ publishing ? 'Menghitung analisis...' : dailyPublication?.published ? 'Sudah dihitung hari ini' : 'Hitung analisis BEI' }}</BaseButton>
        <BaseButton variant="primary" class="whitespace-nowrap" type="button" :disabled="publishing || state === 'loading'" @click="refreshSignals">{{ state === 'loading' ? 'Memuat...' : 'Perbarui' }}</BaseButton>
      </div>
    </header>
    <GlobalNotification />

    <p v-if="publishing" role="status" class="text-xs text-(--muted)">Sedang menghitung seluruh emiten dari histori BEI tersimpan. Proses dapat memakan beberapa menit.</p>
    <p v-if="publicationError" role="alert" class="text-xs text-(--error)">{{ publicationError }}</p>
    <p v-if="publicationResult" role="status" class="text-xs text-(--teal)">Analisis {{ formatDate(publicationResult.signal_date) }} selesai untuk {{ publicationResult.total }} emiten.</p>
    <p v-if="!session.can('role.manage')" class="text-xs text-(--muted)">Penghitungan analisis dijalankan oleh akun pengelola data.</p>
    <section class="panel min-w-0 rounded-lg border border-(--line) bg-(--surface) p-3" aria-labelledby="bei-import-summary">
      <h2 id="bei-import-summary">Ringkasan data BEI</h2>
      <dl class="m-0 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div><dt class="text-xs text-(--muted)">Tanggal analisis</dt><dd class="m-0 mt-1 text-sm font-semibold">{{ formatDate(selectedDate) }}</dd></div>
        <div><dt class="text-xs text-(--muted)">Data BEI terbaru tersimpan</dt><dd class="m-0 mt-1 text-sm font-semibold">{{ formatDate(beiSummary.latestDate) }}</dd></div>
        <div><dt class="text-xs text-(--muted)">Impor terakhir (WIB)</dt><dd class="m-0 mt-1 text-sm font-semibold">{{ formatDateTime(beiSummary.importedAt) }}</dd></div>
        <div><dt class="text-xs text-(--muted)">Saham dengan pembanding perubahan</dt><dd class="m-0 mt-1 text-sm font-semibold">{{ formatNumber(beiSummary.comparable) }}</dd></div>
      </dl>
    </section>
    <section data-v-ui-7d7571b7 class="coverage-panel" aria-label="Cakupan data pasar">
      <div data-v-ui-7d7571b7 class="coverage-heading">
        <div data-v-ui-7d7571b7><h2 data-v-ui-7d7571b7>Cakupan universe emiten</h2><p data-v-ui-7d7571b7>Jumlah berdasarkan master emiten dan data yang benar-benar tersimpan.</p></div>
        <span data-v-ui-7d7571b7 v-if="coverage?.signal_date">Snapshot {{ formatDate(coverage.signal_date) }} · Master {{ formatDateTime(coverage.universe_imported_at) }}</span>
      </div>
      <p data-v-ui-7d7571b7 v-if="coverageState === 'loading'" class="coverage-state">Memuat cakupan data...</p>
      <p data-v-ui-7d7571b7 v-else-if="coverageState === 'error'" class="coverage-state" role="status">{{ coverageError }}</p>
      <template v-else-if="coverage">
        <div data-v-ui-7d7571b7 class="coverage-metrics">
          <article data-v-ui-7d7571b7><span data-v-ui-7d7571b7>Universe aktif</span><strong data-v-ui-7d7571b7>{{ formatNumber(coverage.universe_total) }}</strong><small data-v-ui-7d7571b7>Emiten pada master CSV</small></article>
          <article data-v-ui-7d7571b7><span data-v-ui-7d7571b7>Data harga tersimpan</span><strong data-v-ui-7d7571b7>{{ formatNumber(coverage.price_covered_symbols) }}</strong><small data-v-ui-7d7571b7>{{ formatNumber(coverage.price_missing_symbols) }} belum memiliki histori</small></article>
          <article data-v-ui-7d7571b7><span data-v-ui-7d7571b7>Harga segar</span><strong data-v-ui-7d7571b7>{{ formatNumber(coverage.fresh_price_symbols) }}</strong><small data-v-ui-7d7571b7>Data maksimum berumur 5 hari</small></article>
          <article data-v-ui-7d7571b7><span data-v-ui-7d7571b7>Harga usang</span><strong data-v-ui-7d7571b7>{{ formatNumber(coverage.stale_price_symbols) }}</strong><small data-v-ui-7d7571b7>Melewati batas kesegaran 5 hari</small></article>
          <article data-v-ui-7d7571b7><span data-v-ui-7d7571b7>Tanggal anomali</span><strong data-v-ui-7d7571b7>{{ formatNumber(coverage.future_price_symbols) }}</strong><small data-v-ui-7d7571b7>Tanggal pasar berada di masa depan</small></article>
          <article data-v-ui-7d7571b7><span data-v-ui-7d7571b7>Sudah diproses</span><strong data-v-ui-7d7571b7>{{ formatNumber(coverage.signal_covered_symbols) }}</strong><small data-v-ui-7d7571b7>{{ formatNumber(coverage.signal_missing_symbols) }} belum memiliki hasil sinyal</small></article>
          <article data-v-ui-7d7571b7><span data-v-ui-7d7571b7>Sinyal teknikal valid</span><strong data-v-ui-7d7571b7>{{ formatNumber(coverage.valid_signal_symbols) }}</strong><small data-v-ui-7d7571b7>BUY, HOLD, atau SELL</small></article>
          <article data-v-ui-7d7571b7><span data-v-ui-7d7571b7>NO SIGNAL</span><strong data-v-ui-7d7571b7>{{ formatNumber(coverage.no_signal_symbols) }}</strong><small data-v-ui-7d7571b7>Prasyarat data belum terpenuhi</small></article>
        </div>
        <div data-v-ui-7d7571b7 v-if="coverage.sources?.length" class="coverage-sources mt-[13px]">
          <h3 data-v-ui-7d7571b7>Cakupan per sumber harga</h3>
          <div data-v-ui-7d7571b7 class="market-table-wrap min-w-0 max-w-full overflow-x-auto">
            <table data-v-ui-7d7571b7 class="w-full">
              <thead data-v-ui-7d7571b7><tr data-v-ui-7d7571b7><th data-v-ui-7d7571b7>Sumber</th><th data-v-ui-7d7571b7>Emiten dengan harga</th><th data-v-ui-7d7571b7>Tanggal pasar terbaru</th><th data-v-ui-7d7571b7>Impor terakhir</th></tr></thead>
              <tbody data-v-ui-7d7571b7><tr data-v-ui-7d7571b7 v-for="source in coverage.sources" :key="source.source">
                <td data-v-ui-7d7571b7>BEI EOD</td><td data-v-ui-7d7571b7>{{ formatNumber(source.covered_symbols) }}</td>
                <td data-v-ui-7d7571b7>{{ formatDate(source.latest_market_date) }}</td><td data-v-ui-7d7571b7>{{ formatDateTime(source.latest_fetched_at) }}</td>
              </tr></tbody>
            </table>
          </div>
        </div>
        <p data-v-ui-7d7571b7 class="coverage-note">Cakupan mengikuti isi master emiten yang diimpor. Angka ini bukan bukti bahwa master CSV sudah identik dengan seluruh daftar resmi IDX. Harga yang tidak tersedia tidak diisi atau diperkirakan.</p>
      </template>
    </section>

    <section data-v-ui-7d7571b7 class="regime-panel" aria-label="Kondisi pasar dan kekuatan sektor">
      <div data-v-ui-7d7571b7 class="regime-heading"><div data-v-ui-7d7571b7><h2 data-v-ui-7d7571b7>Kondisi pasar</h2><p data-v-ui-7d7571b7>Breadth emiten dari ringkasan historis BEI EOD.</p></div><span data-v-ui-7d7571b7 v-if="marketRegime?.signal_date">Acuan {{ formatDate(marketRegime.signal_date) }}</span></div>
      <p data-v-ui-7d7571b7 v-if="marketRegimeState === 'loading'" class="coverage-state">Menghitung breadth pasar...</p>
      <p data-v-ui-7d7571b7 v-else-if="marketRegimeState === 'error'" class="coverage-state" role="status">{{ marketRegimeError }}</p>
      <template v-else-if="marketRegime">
        <div data-v-ui-7d7571b7 class="regime-summary">
                    <div data-v-ui-7d7571b7><span data-v-ui-7d7571b7>Advancers / Decliners</span><strong data-v-ui-7d7571b7>{{ formatNumber(marketRegime.advancers) }} / {{ formatNumber(marketRegime.decliners) }}</strong></div>
          <div data-v-ui-7d7571b7><span data-v-ui-7d7571b7>Cakupan harga</span><strong data-v-ui-7d7571b7>{{ formatNumber(marketRegime.price_covered_symbols) }} / {{ formatNumber(marketRegime.universe_total) }}</strong><small data-v-ui-7d7571b7>{{ marketRegime.coverage_pct == null ? '—' : formatNumber(marketRegime.coverage_pct) + '%' }}</small></div>
          <div data-v-ui-7d7571b7><span data-v-ui-7d7571b7>Rata-rata perubahan</span><strong data-v-ui-7d7571b7>{{ marketRegime.average_change_pct == null ? '—' : formatNumber(marketRegime.average_change_pct) + '%' }}</strong></div>
        </div>
        <div data-v-ui-7d7571b7 v-if="marketRegime.sectors?.length" class="regime-sector-table mt-[16px]"><h3 data-v-ui-7d7571b7>Kekuatan sektor IDX-IC</h3><div data-v-ui-7d7571b7 class="market-table-wrap min-w-0 max-w-full overflow-x-auto"><table data-v-ui-7d7571b7 class="w-full"><thead data-v-ui-7d7571b7><tr data-v-ui-7d7571b7><th data-v-ui-7d7571b7>Sektor</th><th data-v-ui-7d7571b7>Emiten</th><th data-v-ui-7d7571b7>Rata-rata perubahan</th><th data-v-ui-7d7571b7>Naik / Turun</th></tr></thead><tbody data-v-ui-7d7571b7><tr data-v-ui-7d7571b7 v-for="sector in marketRegime.sectors" :key="sector.sector_code"><td data-v-ui-7d7571b7>{{ sector.sector_name }}</td><td data-v-ui-7d7571b7>{{ formatNumber(sector.symbols) }}</td><td data-v-ui-7d7571b7>{{ sector.average_change_pct == null ? '—' : formatNumber(sector.average_change_pct) + '%' }}</td><td data-v-ui-7d7571b7>{{ formatNumber(sector.advancers) }} / {{ formatNumber(sector.decliners) }}</td></tr></tbody></table></div></div>
        <p data-v-ui-7d7571b7 class="regime-note mt-[12px] leading-[1.5]">BEI EOD · Acuan {{ formatDate(marketRegime.signal_date) }}. Menggunakan data terbaru per saham maksimal lima hari kalender sebelum acuan; tanggal antar saham dapat berbeda. Data dibatasi hingga 20:45 WIB atau waktu sekarang jika lebih awal; waktu impor per data belum ditampilkan. Jumlah naik dan turun dihitung dari penutupan dan selisih tercatat; data tanpa pembanding tidak dihitung. Bukan prediksi IHSG. SMA dan label regime belum tersedia dari ringkasan ini.</p>
      </template>
    </section>

    <section data-v-ui-7d7571b7 v-if="state === 'loading' && !rows.length" class="intelligence-state" aria-live="polite">
      <span data-v-ui-7d7571b7 class="intelligence-spinner w-[22px] h-[22px] [border:2px_solid_var(--line)] [border-top-color:var(--blue)] rounded-[50%] [animation:spin_.8s_linear_infinite]" aria-hidden="true"></span>
      <strong data-v-ui-7d7571b7>Memuat hasil analisis...</strong>
      <p data-v-ui-7d7571b7>Mengambil sinyal yang sudah dipublikasikan backend.</p>
    </section>
    <section data-v-ui-7d7571b7 v-else-if="state === 'denied'" class="intelligence-state" role="alert">
      <strong data-v-ui-7d7571b7>Akses Market Intelligence tidak tersedia</strong>
      <p data-v-ui-7d7571b7>Akun ini belum memiliki izin melihat data pasar.</p>
    </section>
    <section data-v-ui-7d7571b7 v-else-if="state === 'error'" class="intelligence-state" role="alert">
      <strong data-v-ui-7d7571b7>Data analisis gagal dimuat</strong>
      <p data-v-ui-7d7571b7>{{ error }}</p>
      <BaseButton data-v-ui-7d7571b7 class="intelligence-refresh" @click="datesState === 'error' ? initialize() : load(offset)">Coba lagi</BaseButton>
    </section>

    <template v-else>
      <section data-v-ui-7d7571b7 class="intelligence-kpis" aria-label="Ringkasan sinyal">
        <article data-v-ui-7d7571b7><span data-v-ui-7d7571b7>Hasil halaman ini</span><strong data-v-ui-7d7571b7>{{ counts.total }}</strong><small data-v-ui-7d7571b7>Saham dari sumber BEI EOD</small></article>
        <article data-v-ui-7d7571b7 class="kpi-buy"><span data-v-ui-7d7571b7>BUY</span><strong data-v-ui-7d7571b7>{{ counts.buy }}</strong><small data-v-ui-7d7571b7>Hasil BUY tersimpan</small></article>
        <article data-v-ui-7d7571b7 class="kpi-hold"><span data-v-ui-7d7571b7>HOLD</span><strong data-v-ui-7d7571b7>{{ counts.hold }}</strong><small data-v-ui-7d7571b7>Hasil HOLD tersimpan</small></article>
        <article data-v-ui-7d7571b7 class="kpi-sell"><span data-v-ui-7d7571b7>SELL</span><strong data-v-ui-7d7571b7>{{ counts.sell }}</strong><small data-v-ui-7d7571b7>Hasil SELL tersimpan</small></article>
        <article data-v-ui-7d7571b7 class="kpi-none"><span data-v-ui-7d7571b7>NO SIGNAL</span><strong data-v-ui-7d7571b7>{{ counts.none }}</strong><small data-v-ui-7d7571b7>Data belum memenuhi syarat</small></article>
      </section>

      <section data-v-ui-7d7571b7 class="panel intelligence-panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[13px] [overflow:visible]">
        <div data-v-ui-7d7571b7 class="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div data-v-ui-7d7571b7><h2 data-v-ui-7d7571b7>Sinyal saham</h2><p data-v-ui-7d7571b7>Setiap sinyal menyertakan alasan, risiko, tanggal data, dan sumbernya.</p></div>
          <span data-v-ui-7d7571b7 v-if="refreshedAt" class="intelligence-updated text-(--muted) text-[.7rem] whitespace-nowrap">Diperbarui {{ refreshedAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) }} WIB</span>
        </div>
        <div class="grid min-w-0 grid-cols-1 items-end gap-3 mb-3 sm:grid-cols-[minmax(0,190px)_minmax(0,200px)_auto]">
          <div class="flex min-w-0 flex-col gap-1.5">
            <span class="text-xs font-semibold text-(--muted)">Tanggal analisis</span>
            <span class="text-sm text-(--ink)">{{ formatDate(selectedDate) }}</span>
          </div>
          <div class="flex min-w-0 flex-col gap-1.5">
            <span class="text-xs font-semibold text-(--muted)">Jenis sinyal</span>
            <BaseSelect v-model="selectedSignal" aria-label="Jenis sinyal" @change="load(0)" :options="[{ value: '', label: 'Semua sinyal' }, { value: 'BUY', label: 'BUY' }, { value: 'HOLD', label: 'HOLD' }, { value: 'SELL', label: 'SELL' }, { value: 'NO SIGNAL', label: 'NO SIGNAL' }]" />
          </div>
          <BaseButton type="button" class="justify-self-start" :disabled="!selectedDate && !selectedSignal" @click="clearFilters">Reset filter</BaseButton>
        </div>

        <p data-v-ui-7d7571b7 v-if="state === 'loading'" class="py-3 text-xs text-(--muted)">Memperbarui data...</p>
        <div data-v-ui-7d7571b7 v-else-if="!rows.length" class="py-3 text-xs text-(--muted)">
          <strong data-v-ui-7d7571b7>Belum ada sinyal untuk filter ini</strong>
          <p data-v-ui-7d7571b7>Belum ada hasil analisis BEI yang tersimpan untuk tanggal ini. Impor harga tidak otomatis menerbitkan sinyal. Pilih tanggal analisis yang sesuai. Halaman menampilkan satu hasil terbaru per saham. Gunakan Hitung analisis BEI untuk memperbaruinya sekali sehari.</p>
        </div>
        <div data-v-ui-7d7571b7 v-else class="market-table-wrap min-w-0 max-w-full overflow-x-auto" role="region" aria-label="Sinyal saham BEI" tabindex="0">
          <table data-v-ui-7d7571b7 class="w-full">

            <thead data-v-ui-7d7571b7><tr data-v-ui-7d7571b7><th data-v-ui-7d7571b7>Saham</th><th data-v-ui-7d7571b7>Sinyal</th><th data-v-ui-7d7571b7>Skor</th><th data-v-ui-7d7571b7>Tanggal data</th><th data-v-ui-7d7571b7>Sumber</th><th data-v-ui-7d7571b7>Alasan utama</th></tr></thead>
            <tbody data-v-ui-7d7571b7>
              <template v-for="item in rows" :key="`${item.symbol}-${item.source}`">
              <tr data-v-ui-7d7571b7 class="signal-row cursor-pointer" @click="toggleSignal(item)">
                <td data-v-ui-7d7571b7><button type="button" class="stock-detail-trigger p-0 font-semibold text-(--blue)" :aria-label="`Lihat detail ${item.symbol}`" :aria-expanded="expandedSignals.has(tradingKey(item))" @click.stop="toggleSignal(item)">{{ item.symbol }}</button></td>
                <td data-v-ui-7d7571b7><span data-v-ui-7d7571b7 class="signal-badge inline-flex p-[4px_8px] rounded-[999px] text-[.66rem] font-semibold whitespace-nowrap" :class="`signal-${item.signal.toLowerCase().replace(' ', '-')}`">{{ signalLabel(item.signal) }}</span></td>
                <td data-v-ui-7d7571b7 class="number-cell [font-variant-numeric:tabular-nums]">{{ formatNumber(item.score) }}</td>
                <td data-v-ui-7d7571b7>{{ formatDate(item.market_date) }}</td>
                <td data-v-ui-7d7571b7><span data-v-ui-7d7571b7 class="source-label text-(--muted) text-[.7rem]">BEI EOD</span></td>
                <td data-v-ui-7d7571b7 class="reason-cell min-w-[230px] max-w-[390px]">
                  <span class="inline-block max-w-[320px] truncate align-middle" :title="item.rationale?.[0] || 'Tidak ada alasan tersedia'">{{ item.rationale?.[0] || 'Tidak ada alasan tersedia' }}</span>
                </td>
              </tr>
              <tr data-v-ui-7d7571b7 v-if="expandedSignals.has(tradingKey(item))" class="signal-detail-row">
                <td data-v-ui-7d7571b7 colspan="6">
                    <div data-v-ui-7d7571b7 class="signal-detail p-[4px_0] text-(--muted) text-[.72rem] leading-[1.5]">
                      <p v-if="item.issuer_name" class="m-0">{{ item.issuer_name }}</p><strong data-v-ui-7d7571b7>Rasional</strong>
                      <ul data-v-ui-7d7571b7><li data-v-ui-7d7571b7 v-for="reason in item.rationale || []" :key="reason">{{ reason }}</li></ul>
                      <strong data-v-ui-7d7571b7>Catatan risiko</strong>
                      <ul data-v-ui-7d7571b7><li data-v-ui-7d7571b7 v-for="risk in item.risk_notes || []" :key="risk">{{ risk }}</li></ul>
                      <p v-if="item.created_at">Dihitung {{ formatDateTime(item.created_at) }} WIB</p>
                      <small data-v-ui-7d7571b7>Data {{ formatDate(item.market_date) }} · {{ item.data_status }} · Target trading belum ditentukan.</small>
                    </div>
                </td>
              </tr>
              </template>
            </tbody>
          </table>
        </div>
        <div><BasePagination v-if="rows.length || offset || totalRows === 0" :offset="offset" :page-size="pageSize" :total="totalRows" :has-more="hasMore" :disabled="state === 'loading'" label="Halaman sinyal BEI" @change="load" @size-change="changePageSize" /></div>
      </section>
      <p data-v-ui-7d7571b7 class="intelligence-disclaimer m-[12px_2px_0] text-(--muted) text-[.7rem] leading-[1.5]">Skor bukan probabilitas atau jaminan hasil. Analisis hanya memakai hasil BEI yang tersimpan; NO SIGNAL berarti syarat data belum terpenuhi. Data ringkasan belum mendukung trading plan ATR.</p>
    </template>
  </section>
</template>
