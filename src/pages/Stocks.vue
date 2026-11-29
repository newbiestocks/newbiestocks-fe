<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
import { invalidateQueries } from '../shared/queryCache'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import BasePagination from '../components/BasePagination.vue'
import EquityCurve from '../components/charts/EquityCurve.vue'
import StockEodDetail from '../components/market/StockEodDetail.vue'
import MarketDatePicker from '../components/market/MarketDatePicker.vue'
import BeiEodImport from '../components/market/BeiEodImport.vue'
import {
  getBeiEodChunk,
  getBeiEodDates,
  getBeiEodPage,
  getLatestBeiEod,
  getStockHistory,
  getStockIndicators,
} from '../services/market'
import { chunkPage, chunkPageNumbers } from '../shared/pagination'
import { useSessionStore } from '../stores/session'
import { favorites } from '../services/favorites'
import { Star } from 'lucide-vue-next'

const stocksTabKey = 'newbiestocks-stocks-tab'
const activeTab = ref(sessionStorage.getItem(stocksTabKey) === 'history' ? 'history' : 'eod')
watch(activeTab, tab => sessionStorage.setItem(stocksTabKey, tab))

// ============================================================
// BEI EOD
// ============================================================
const pageSize = 10
const chunkSize = 100
const eodRows = ref([])
const favoriteSymbols = ref(new Set())
const favoritesState = ref('loading')
const favoritesError = ref('')
const favoriteBusy = ref('')
const marketDate = ref(null)
const eodDateInput = ref('')
const eodDates = ref([])
const eodDatesState = ref('loading')
const eodQuery = ref('')
const activeSymbol = ref('')
const selectedStock = ref(null)
const eodOffset = ref(0)
const eodState = ref('loading')
const eodError = ref('')
const eodRetryLatest = ref(true)
const eodRetryOffset = ref(0)
const eodHasMore = ref(false)
const eodChunkOffset = ref(0)
const eodChunkRows = ref([])
let eodRequestId = 0
const eodChunks = new Map()

const eodPages = computed(() =>
  chunkPageNumbers(eodChunkRows.value, eodChunkOffset.value, pageSize),
)

function showEodPage(chunk, start, nextOffset) {
  eodChunkOffset.value = start
  eodChunkRows.value = chunk.rows
  eodOffset.value = nextOffset

  const localOffset = nextOffset - start
  eodRows.value = chunkPage(chunk.rows, start, nextOffset, pageSize)
  eodHasMore.value =
    localOffset + pageSize < chunk.rows.length || chunk.hasMore
  eodState.value = 'ready'
}

function formatNumber(value) {
  if (value === null || value === undefined || value === '') return '—'
  const parsed = Number(value)
  return Number.isFinite(parsed)
    ? new Intl.NumberFormat('id-ID', { maximumFractionDigits: 4 }).format(parsed)
    : '—'
}

function formatChange(value) {
  if (value === null || value === undefined || value === '' || !Number.isFinite(Number(value))) return 'Tidak tersedia'
  const amount = Number(value)
  if (amount === 0) return 'Tetap (Rp 0)'
  return `${amount > 0 ? 'Naik' : 'Turun'} (${amount > 0 ? '+' : '−'}Rp ${formatNumber(Math.abs(amount))})`
}

function formatTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(date) + ' WIB'
}

async function loadLatestEod() {
  const current = ++eodRequestId
  eodRetryLatest.value = true
  eodState.value = 'loading'
  eodError.value = ''

  try {
    const result = await getLatestBeiEod(chunkSize)
    const chunk = result.date
      ? await getBeiEodChunk({
          marketDate: result.date,
          initialRows: result.rows,
        })
      : { rows: [], hasMore: false }

    if (current !== eodRequestId) return

    marketDate.value = result.date
    eodDateInput.value = result.date || ''
    activeSymbol.value = ''
    eodQuery.value = ''
    eodChunks.clear()
    eodChunks.set(0, chunk)
    showEodPage(chunk, 0, 0)
  } catch (err) {
    if (current !== eodRequestId) return
    eodError.value = err.message
    eodState.value = err.status === 403 ? 'denied' : 'error'
  }
}

async function loadEodDates() {
  eodDatesState.value = 'loading'
  try {
    eodDates.value = await getBeiEodDates()
    eodDatesState.value = 'ready'
  } catch (err) {
    eodDates.value = []
    eodDatesState.value = err.status === 403 ? 'denied' : 'error'
  }
}

function refreshEod() {
  invalidateQueries('market')
  invalidateQueries('portfolio')
  loadEodDates()
  loadLatestEod()
}

async function loadEodPage(nextOffset = 0) {
  if (!marketDate.value) return

  const current = ++eodRequestId
  eodRetryLatest.value = false
  eodRetryOffset.value = nextOffset
  eodState.value = 'loading'
  eodError.value = ''

  try {
    const start = Math.floor(nextOffset / chunkSize) * chunkSize
    const chunk =
      eodChunks.get(start) ??
      await getBeiEodChunk({
        symbol: activeSymbol.value,
        marketDate: marketDate.value,
        offset: start,
      })

    if (current !== eodRequestId) return

    eodChunks.set(start, chunk)
    showEodPage(chunk, start, nextOffset)
  } catch (err) {
    if (current !== eodRequestId) return
    eodError.value = err.message
    eodState.value = err.status === 403 ? 'denied' : 'error'
  }
}

function searchEod() {
  activeSymbol.value = eodQuery.value.trim().toUpperCase()
  eodChunks.clear()
  loadEodPage(0)
}

function clearEodSearch() {
  eodQuery.value = ''
  activeSymbol.value = ''
  eodChunks.clear()
  loadEodPage(0)
}

function chooseEodDate() {
  if (!eodDateInput.value) return
  marketDate.value = eodDateInput.value
  eodQuery.value = ''
  activeSymbol.value = ''
  eodChunks.clear()
  loadEodPage(0)
}

// ============================================================
// RIWAYAT HARGA DAN ANALISIS
// ============================================================
const symbol = ref('')
const selected = ref('')
const historyRows = ref([])
const historyHasMore = ref(false)
let historyRequestId = 0
const historyOffset = ref(0)
const historyState = ref('idle')
const historyError = ref('')

function defaultHistoryDates() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]))
  const first = `${values.year}-${values.month}-01`
  const last = new Date(Date.UTC(Number(values.year), Number(values.month), 0)).toISOString().slice(0, 10)
  return { start: first, end: last }
}

const filters = reactive({
  ...defaultHistoryDates(),
  source: 'bei.public.eod',
})
const activeFilters = ref({})

const indicators = ref(null)
let indicatorRequestId = 0
const indicatorState = ref('idle')
const indicatorError = ref('')
const indicatorSource = ref('')
const sources = ref([])
const sourceState = ref('loading')
const sourceError = ref('')

const session = useSessionStore()

async function loadFavorites() {
  if (!session.can('favorite.manage')) { favoritesState.value = 'denied'; return }
  favoritesState.value = 'loading'
  favoritesError.value = ''
  try {
    favoriteSymbols.value = new Set((await favorites.listAll()).map(item => item.symbol))
    favoritesState.value = 'ready'
  } catch (err) {
    favoritesState.value = 'error'
    favoritesError.value = err.message || 'Favorit tidak dapat dimuat.'
  }
}

async function toggleFavorite(code) {
  if (favoriteBusy.value) return
  favoriteBusy.value = code
  favoritesError.value = ''
  try {
    const next = new Set(favoriteSymbols.value)
    if (next.has(code)) { await favorites.remove(code); next.delete(code) }
    else { await favorites.add(code); next.add(code) }
    favoriteSymbols.value = next
  } catch (err) {
    favoritesError.value = err.message || 'Favorit tidak dapat diperbarui.'
  } finally { favoriteBusy.value = '' }
}

async function searchHistory(reset = true) {
  const requestId = ++historyRequestId

  if (reset) {
    historyOffset.value = 0
    selected.value = symbol.value.trim().toUpperCase()
    activeFilters.value = { ...filters }
    indicators.value = null
    indicatorRequestId++
    indicatorState.value = 'idle'
    indicatorError.value = ''
  }

  if (!selected.value) {
    historyRows.value = []
    historyHasMore.value = false
    historyState.value = 'idle'
    return
  }

  historyState.value = 'loading'
  historyError.value = ''

  try {
    const result = activeFilters.value.source === 'bei.public.eod'
      ? await getBeiEodPage({ symbol: selected.value, start: activeFilters.value.start, end: activeFilters.value.end, limit: 21, offset: historyOffset.value })
      : await getStockHistory(selected.value, { ...activeFilters.value, limit: 21 }, historyOffset.value)
    if (requestId !== historyRequestId) return

    historyHasMore.value = result.length > 20
    historyRows.value = result.slice(0, 20)
    historyState.value = 'ready'
  } catch (err) {
    if (requestId !== historyRequestId) return
    historyError.value = err.message
    historyState.value = err.status === 403 ? 'denied' : 'error'
  }
}

async function analyze(source) {
  if (!selected.value || !source) return

  const requestId = ++indicatorRequestId
  const requestedSymbol = selected.value
  indicatorSource.value = source
  indicatorState.value = 'loading'
  indicatorError.value = ''
  indicators.value = null

  try {
    const result = await getStockIndicators(requestedSymbol, source)
    if (requestId !== indicatorRequestId || requestedSymbol !== selected.value) return
    indicators.value = result
    indicatorState.value = 'ready'
  } catch (err) {
    if (requestId !== indicatorRequestId || requestedSymbol !== selected.value) return
    indicatorError.value = err.message
    indicatorState.value = 'error'
  }
}

function resetHistorySearch() {
  historyRequestId++
  indicatorRequestId++
  symbol.value = ''
  selected.value = ''
  historyRows.value = []
  historyHasMore.value = false
  historyOffset.value = 0

  Object.assign(filters, defaultHistoryDates())
  filters.source = 'bei.public.eod'

  activeFilters.value = {}
  indicators.value = null
  indicatorSource.value = ''
  indicatorState.value = 'idle'
  indicatorError.value = ''
  historyError.value = ''
  historyState.value = 'idle'
}

function changeHistoryPage(direction) {
  const nextOffset = Math.max(0, historyOffset.value + direction * 20)
  if (nextOffset === historyOffset.value) return
  historyOffset.value = nextOffset
  searchHistory(false)
}

async function loadHistorySources() {
  sources.value = []
  sourceState.value = 'ready'
  filters.source = 'bei.public.eod'
}

onMounted(async () => {
  try {
    await session.loadTheme()
  } catch {
    // Preferensi sumber tidak wajib untuk membuka halaman.
  }

  await loadHistorySources()

  await Promise.all([
    loadLatestEod(),
    loadEodDates(),
    loadFavorites(),
  ])
})
</script>

<template>
  <section data-v-ui-0586f399 class="stocks-page market-data-page min-h-[0] flex flex-col gap-[8px]">
    <header data-v-ui-0586f399 class="page-heading stocks-main-heading mb-[0]">
      <div data-v-ui-0586f399>
        <p data-v-ui-0586f399 class="eyebrow">MARKET DATA</p>
        <h1 data-v-ui-0586f399>Data saham</h1>
        <p data-v-ui-0586f399 class="intro">
          Data perdagangan BEI dan riwayat harga saham untuk analisis historis.
          Data yang ditampilkan bukan harga realtime.
        </p>
      </div>
    </header>
    <GlobalNotification />

    <nav data-v-ui-0586f399 class="stocks-tabs grid w-max max-w-full grid-cols-2 items-stretch gap-[6px] self-start [flex-shrink:0]" aria-label="Kategori data saham">
      <BaseButton data-v-ui-0586f399
        type="button"
        :class="{ active: activeTab === 'eod' }"
        :aria-current="activeTab === 'eod' ? 'page' : undefined"
        @click="activeTab = 'eod'"
      >
        BEI EOD
      </BaseButton>
      <BaseButton data-v-ui-0586f399
        type="button"
        :class="{ active: activeTab === 'history' }"
        :aria-current="activeTab === 'history' ? 'page' : undefined"
        @click="activeTab = 'history'"
      >
        Riwayat &amp; Analisis
      </BaseButton>
    </nav>

    <!-- ======================================================
         TAB BEI EOD
    ======================================================= -->
    <section data-v-ui-0586f399 v-if="activeTab === 'eod'" class="stocks-tab-content flex flex-col gap-[14px] min-h-[0]">
      <section data-v-ui-0586f399 class="panel stocks-table-panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[8px] p-[14px] m-[0] max-w-[none] flex min-h-[0] flex-col">
        <div data-v-ui-0586f399 class="stocks-heading stocks-panel-heading">
          <div data-v-ui-0586f399 class="history-card-heading">
            <p data-v-ui-0586f399 class="eyebrow">DATA BURSA EFEK INDONESIA</p>
            <h2 data-v-ui-0586f399>Ringkasan perdagangan harian</h2>
          </div>
          <div data-v-ui-0586f399 class="stocks-heading-actions">
            <form data-v-ui-0586f399 class="stocks-search stocks-date-filter" @submit.prevent="chooseEodDate">
              <span data-v-ui-0586f399>Tanggal perdagangan</span>
              <MarketDatePicker data-v-ui-0586f399 v-model="eodDateInput" label="Tanggal perdagangan" :available-dates="eodDates" :availability-state="eodDatesState" :disabled="eodState === 'loading'" @retry="loadEodDates" />
              <BaseButton data-v-ui-0586f399 type="submit" :disabled="eodState === 'loading'">Tampilkan tanggal</BaseButton>
            </form>
            <BeiEodImport data-v-ui-0586f399 v-if="session.can('role.manage')" :date="eodDateInput" :disabled="eodState === 'loading'" @imported="loadEodDates(); chooseEodDate()" />
            <BaseButton data-v-ui-0586f399 variant="primary" type="button" class="whitespace-nowrap" :disabled="eodState === 'loading'" @click="refreshEod">{{ eodState === 'loading' ? 'Memuat...' : 'Perbarui' }}</BaseButton>
          </div>
        </div>


        <form data-v-ui-0586f399 class="stocks-search" role="search" @submit.prevent="searchEod">
          <label data-v-ui-0586f399 for="stock-search">Kode bursa</label>
          <BaseInput data-v-ui-0586f399
            id="stock-search"
            :value="eodQuery"
            @input="eodQuery = $event.target.value.toUpperCase(); $event.target.value = eodQuery"
            maxlength="16"
            pattern="[A-Za-z0-9.^-]{1,16}"
            placeholder="Contoh: TLKM"
            :disabled="eodState === 'loading' || !marketDate"
           />
          <BaseButton data-v-ui-0586f399 variant="primary"
            type="submit"
            class="action search-action bg-(--blue) [border-color:var(--blue)] text-(--button-text) [text-decoration:none]"
            :disabled="eodState === 'loading' || !marketDate"
          >
            Cari
          </BaseButton>
          <BaseButton data-v-ui-0586f399
            v-if="activeSymbol"
            type="button"
            :disabled="eodState === 'loading'"
            @click="clearEodSearch"
          >
            Tampilkan semua
          </BaseButton>
        </form>

        <p data-v-ui-0586f399 v-if="favoritesError" class="stocks-note" role="alert">{{ favoritesError }} <BaseButton data-v-ui-0586f399 v-if="favoritesState === 'error'" type="button" @click="loadFavorites">Coba lagi</BaseButton></p>

        <p data-v-ui-0586f399 v-if="eodState === 'loading'" role="status">
          Memuat data BEI...
        </p>
        <p data-v-ui-0586f399 v-else-if="eodState === 'denied'" role="alert">
          Anda tidak memiliki izin melihat data pasar.
        </p>
        <p data-v-ui-0586f399 v-else-if="eodState === 'error'" role="alert">
          {{ eodError }}
          <BaseButton data-v-ui-0586f399
            type="button"
            @click="eodRetryLatest ? loadLatestEod() : loadEodPage(eodRetryOffset)"
          >
            Coba lagi
          </BaseButton>
        </p>

        <template v-else>
          <p data-v-ui-0586f399 v-if="!eodRows.length">
            {{
              activeSymbol
                ? 'Kode saham tidak ditemukan pada BEI EOD tanggal ini.'
                : 'Belum ada ringkasan BEI EOD yang diimpor.'
            }}
          </p>

          <div data-v-ui-0586f399 v-else class="market-table-wrap stocks-eod-table-wrap overflow-x-auto max-w-[100%]">
            <table data-v-ui-0586f399>
              <thead data-v-ui-0586f399>
                <tr data-v-ui-0586f399>
                  <th data-v-ui-0586f399 v-if="session.can('favorite.manage')">Favorit</th>
                  <th data-v-ui-0586f399>Emiten</th>
                  <th data-v-ui-0586f399>Open (Rp)</th>
                  <th data-v-ui-0586f399>Tertinggi (Rp)</th>
                  <th data-v-ui-0586f399>Terendah (Rp)</th>
                  <th data-v-ui-0586f399>Penutupan (Rp)</th>
                  <th data-v-ui-0586f399>Selisih (Rp)</th>
                  <th data-v-ui-0586f399>Volume (saham)</th>
                  <th data-v-ui-0586f399>Nilai transaksi (Rp)</th>
                  <th data-v-ui-0586f399>Frekuensi (kali)</th>
                  <th data-v-ui-0586f399>Diimpor</th>
                </tr>
              </thead>
              <tbody data-v-ui-0586f399>
                <tr data-v-ui-0586f399
                  v-for="row in eodRows"
                  :key="row.symbol + ':' + row.market_date + ':' + row.source"
                  class="stock-row cursor-pointer"
                  @click="selectedStock = row"
                >
                  <td data-v-ui-0586f399 v-if="session.can('favorite.manage')"><button data-v-ui-0586f399 type="button" class="stock-favorite grid [place-items:center] w-[26px] h-[26px] p-[0] text-(--muted) [text-decoration:none]" :disabled="favoritesState !== 'ready' || !!favoriteBusy || !/^[A-Z0-9]{1,12}$/.test(row.symbol)" :aria-label="`${favoriteSymbols.has(row.symbol) ? 'Hapus' : 'Tambah'} ${row.symbol} ${favoriteSymbols.has(row.symbol) ? 'dari' : 'ke'} favorit`" :aria-pressed="favoriteSymbols.has(row.symbol)" @click.stop="toggleFavorite(row.symbol)"><Star data-v-ui-0586f399 :size="14" :fill="favoriteSymbols.has(row.symbol) ? 'currentColor' : 'none'" aria-hidden="true" /></button></td>
                  <td data-v-ui-0586f399>
                    <button data-v-ui-0586f399
                      type="button"
                      class="stock-detail-trigger p-[0] text-(--blue) font-[700] [text-decoration:none]"
                      :aria-label="`Lihat detail ${row.symbol}`"
                      @click.stop="selectedStock = row"
                    >
                      {{ row.symbol }}
                    </button>
                  </td>
                  <td data-v-ui-0586f399>{{ formatNumber(row.open_price) }}</td>
                  <td data-v-ui-0586f399>{{ formatNumber(row.high_price) }}</td>
                  <td data-v-ui-0586f399>{{ formatNumber(row.low_price) }}</td>
                  <td data-v-ui-0586f399>{{ formatNumber(row.close_price) }}</td>
                  <td data-v-ui-0586f399
                    :class="
                      Number(row.change_value) > 0
                        ? 'positive'
                        : Number(row.change_value) < 0
                          ? 'negative'
                          : ''
                    "
                  >
                    {{ formatNumber(row.change_value) }}
                  </td>
                  <td data-v-ui-0586f399>{{ formatNumber(row.volume) }}</td>
                  <td data-v-ui-0586f399>{{ formatNumber(row.transaction_value) }}</td>
                  <td data-v-ui-0586f399>{{ formatNumber(row.frequency) }}</td>
                  <td data-v-ui-0586f399>{{ formatTime(row.fetched_at) }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <BasePagination
            v-if="eodRows.length || eodOffset > 0"
            :offset="eodOffset"
            :page-size="pageSize"
            :available-pages="eodPages"
            :has-more="eodHasMore"
            :disabled="eodState === 'loading'"
            label="Halaman data BEI EOD"
            @change="loadEodPage"
          />
        </template>

        <p data-v-ui-0586f399 class="stocks-note">
          Data BEI EOD merupakan ringkasan perdagangan harian yang sudah
          diimpor. Bukan data realtime atau intraday.
        </p>
      </section>

      <StockEodDetail data-v-ui-0586f399
        v-if="selectedStock"
        :stock="selectedStock"
        @close="selectedStock = null"
      />
    </section>

    <!-- ======================================================
         TAB RIWAYAT DAN ANALISIS
    ======================================================= -->
    <section data-v-ui-0586f399 v-else class="stocks-tab-content stocks-history-content flex flex-col gap-[14px] min-h-[0] gap-[10px]">
      <section data-v-ui-0586f399 class="stocks-history-section">
        <div data-v-ui-0586f399 class="stock-history-layout">
        <form data-v-ui-0586f399 class="panel stock-filter-form bg-(--surface) [border:1px_solid_var(--line)] rounded-[8px] p-[14px] m-[0] max-w-[none]" @submit.prevent="searchHistory()">
          <div data-v-ui-0586f399 class="history-card-heading stocks-panel-heading">
            <p data-v-ui-0586f399 class="eyebrow">DATA HISTORIS</p>
            <h2 data-v-ui-0586f399>Riwayat harga</h2>
            <p data-v-ui-0586f399 class="text-xs!">Pilih saham dan rentang tanggal. Sumber: BEI EOD.</p>
          </div>
          <p data-v-ui-0586f399 v-if="sourceState === 'loading'" role="status" class="stocks-muted text-(--muted) text-[.82rem]">Memuat sumber harga...</p>
          <p data-v-ui-0586f399 v-else-if="sourceState === 'denied'" role="alert">Anda tidak memiliki izin melihat sumber harga.</p>
          <p data-v-ui-0586f399 v-else-if="sourceState === 'error'" role="alert">{{ sourceError }} <BaseButton data-v-ui-0586f399 type="button" @click="loadHistorySources">Coba lagi</BaseButton></p>
          <fieldset data-v-ui-0586f399
            class="form-grid account-form stock-filter-grid flex flex-wrap [align-items:end] gap-[12px] [border:0] p-[0] m-[0] min-w-[0]"
            :disabled="
              historyState === 'loading' || indicatorState === 'loading'
            "
          >
            <label data-v-ui-0586f399>
              Kode bursa
              <BaseInput data-v-ui-0586f399
                :value="symbol"
                @input="symbol = $event.target.value.toUpperCase(); $event.target.value = symbol"
                maxlength="16"
                pattern="[A-Za-z0-9.^-]{1,16}"
                placeholder="Contoh: BBCA"
                required
               />
            </label>

            <div data-v-ui-0586f399 class="stock-filter-field">
              <span data-v-ui-0586f399>Dari tanggal</span>
              <MarketDatePicker data-v-ui-0586f399 v-model="filters.start" label="Dari tanggal" :max="filters.end" :available-dates="filters.source === 'bei.public.eod' ? eodDates : []" :availability-state="filters.source === 'bei.public.eod' ? eodDatesState : 'unavailable'" :disabled="historyState === 'loading' || indicatorState === 'loading'" @retry="loadEodDates" />
            </div>

            <div data-v-ui-0586f399 class="stock-filter-field">
              <span data-v-ui-0586f399>Sampai tanggal</span>
              <MarketDatePicker data-v-ui-0586f399 v-model="filters.end" label="Sampai tanggal" :min="filters.start" :available-dates="filters.source === 'bei.public.eod' ? eodDates : []" :availability-state="filters.source === 'bei.public.eod' ? eodDatesState : 'unavailable'" :disabled="historyState === 'loading' || indicatorState === 'loading'" @retry="loadEodDates" />
            </div>

            <div data-v-ui-0586f399 class="stock-filter-actions">
              <BaseButton data-v-ui-0586f399 variant="primary" class="action" type="submit">
                Terapkan filter
              </BaseButton>
              <BaseButton data-v-ui-0586f399
                class="stock-reset"
                type="button"
                @click="resetHistorySearch"
              >
                Reset
              </BaseButton>
            </div>
          </fieldset>
        </form>

        <div data-v-ui-0586f399 class="stock-chart">
          <div data-v-ui-0586f399 class="history-card-heading stocks-panel-heading">
            <h3 data-v-ui-0586f399>Penutupan historis</h3>
            <p data-v-ui-0586f399>Pergerakan harga pada halaman yang ditampilkan.</p>
          </div>
          <p data-v-ui-0586f399 v-if="historyState === 'loading'" role="status">Memuat grafik...</p>
          <p data-v-ui-0586f399 v-else-if="historyState !== 'ready'">Terapkan filter untuk melihat grafik.</p>
          <p data-v-ui-0586f399 v-else-if="!historyRows.length">Tidak ada data untuk filter ini.</p>
          <p data-v-ui-0586f399 v-else-if="!activeFilters.source">Pilih sumber untuk menampilkan grafik satu sumber.</p>
          <template v-else>
            <EquityCurve data-v-ui-0586f399
              :points="historyRows.filter(row => row.close_price !== null && row.close_price !== undefined && row.close_price !== '').slice().reverse().map(row => ({ date: row.market_date, close_price: row.close_price }))"
              value-key="close_price"
              label="Grafik harga penutupan historis"
            />
          </template>
        </div>
        </div>

        <p data-v-ui-0586f399 v-if="historyState === 'loading'" role="status">
          Memuat riwayat...
        </p>
        <p data-v-ui-0586f399 v-else-if="historyState === 'denied'" role="alert">
          Anda tidak memiliki izin melihat data pasar.
        </p>
        <p data-v-ui-0586f399 v-else-if="historyState === 'error'" role="alert">
          {{ historyError }}
          <BaseButton data-v-ui-0586f399 type="button" @click="searchHistory(false)">
            Coba lagi
          </BaseButton>
        </p>

        <template v-else-if="historyState === 'ready'">
          <p data-v-ui-0586f399 v-if="!historyRows.length">
            Tidak ada data untuk filter ini.
          </p>

          <template v-else>
            <div data-v-ui-0586f399 class="history-results-heading flex items-center justify-between gap-[12px] flex-wrap m-[22px_0_12px]">
              <div data-v-ui-0586f399><p data-v-ui-0586f399 class="eyebrow">DATA HISTORIS</p><h3 data-v-ui-0586f399>Riwayat perdagangan</h3></div>
              <span data-v-ui-0586f399 class="stocks-history-badge inline-flex items-center p-[4px_8px] rounded-[6px] bg-(--accent-soft) text-(--muted) text-[.75rem] whitespace-nowrap">{{ historyRows.length }} data ditampilkan</span>
            </div>
            <div data-v-ui-0586f399 class="market-table-wrap stocks-history-table-wrap overflow-x-auto max-w-[100%] w-full max-h-[360px] overflow-auto mt-[0] [border:1px_solid_var(--line)] rounded-[10px] bg-(--surface)">
              <table data-v-ui-0586f399>
                <thead data-v-ui-0586f399>
                  <tr data-v-ui-0586f399>
                    <th data-v-ui-0586f399>Kode bursa</th>
                    <th data-v-ui-0586f399>Tanggal pasar</th>
                    <th data-v-ui-0586f399>Pembukaan (Rp)</th>
                    <th data-v-ui-0586f399>Penutupan (Rp)</th>
                    <th data-v-ui-0586f399>Perubahan (Rp)</th>
                    <th data-v-ui-0586f399>Sumber</th>
                    <th data-v-ui-0586f399>Waktu sumber</th>
                    <th data-v-ui-0586f399>Diimpor</th>
                    <th data-v-ui-0586f399>Status</th>
                    <th data-v-ui-0586f399>Analisis</th>
                  </tr>
                </thead>
                <tbody data-v-ui-0586f399>
                  <tr data-v-ui-0586f399
                    v-for="row in historyRows"
                    :key="row.market_date + ':' + row.source"
                  >
                    <td data-v-ui-0586f399>{{ row.symbol }}</td>
                    <td data-v-ui-0586f399>{{ row.market_date }}</td>
                    <td data-v-ui-0586f399>{{ row.open_price == null ? 'Tidak tersedia' : formatNumber(row.open_price) }}</td>
                    <td data-v-ui-0586f399>{{ formatNumber(row.close_price) }}</td>
                    <td data-v-ui-0586f399 :class="row.change_value == null ? '' : Number(row.change_value) > 0 ? 'positive' : Number(row.change_value) < 0 ? 'negative' : ''">{{ formatChange(row.change_value) }}</td>
                    <td data-v-ui-0586f399>{{ row.source }}</td>
                    <td data-v-ui-0586f399>{{ formatTime(row.source_timestamp) }}</td>
                    <td data-v-ui-0586f399>{{ formatTime(row.fetched_at) }}</td>
                    <td data-v-ui-0586f399><span data-v-ui-0586f399 class="stocks-history-badge inline-flex items-center p-[4px_8px] rounded-[6px] bg-(--accent-soft) text-(--muted) text-[.75rem] whitespace-nowrap">Historis</span></td>
                    <td data-v-ui-0586f399>
                      <BaseButton data-v-ui-0586f399 size="compact" v-if="row.source !== 'bei.public.eod'"
                        type="button"
                        :disabled="indicatorState === 'loading'"
                        @click="analyze(row.source)"
                      >
                        Indikator
                      </BaseButton>
                      <span data-v-ui-0586f399 v-else class="stocks-muted text-(--muted) text-[.82rem]">Tidak tersedia untuk BEI EOD</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p data-v-ui-0586f399 class="stocks-note">Ringkasan pergerakan harga saham pada periode yang dipilih.</p>
          </template>

          <div data-v-ui-0586f399 class="favorite-pagination flex gap-[12px]">
            <BaseButton data-v-ui-0586f399
              v-if="historyOffset > 0"
              type="button"
              @click="changeHistoryPage(-1)"
            >
              Sebelumnya
            </BaseButton>
            <BaseButton data-v-ui-0586f399
              v-if="historyHasMore"
              type="button"
              @click="changeHistoryPage(1)"
            >
              Berikutnya
            </BaseButton>
          </div>
        </template>
      </section>

      <!-- INDIKATOR TEKNIKAL -->
      <section data-v-ui-0586f399
        v-if="indicatorState !== 'idle'"
        class="panel stocks-indicator-panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]"
        aria-live="polite"
      >
        <div data-v-ui-0586f399 class="stocks-section-heading">
          <div data-v-ui-0586f399>
            <p data-v-ui-0586f399 class="eyebrow">TECHNICAL ANALYSIS</p>
            <h2 data-v-ui-0586f399>Indikator teknikal</h2>
          </div>
          <span data-v-ui-0586f399 v-if="indicators" class="stocks-history-badge inline-flex items-center p-[4px_8px] rounded-[6px] bg-(--accent-soft) text-(--muted) text-[.75rem] whitespace-nowrap">
            {{ indicators.symbol }} · {{ indicators.source }}
          </span>
        </div>

        <p data-v-ui-0586f399 v-if="indicatorState === 'loading'" role="status">
          Menghitung indikator...
        </p>
        <p data-v-ui-0586f399 v-else-if="indicatorState === 'error'" role="alert">
          {{ indicatorError }}
          <BaseButton data-v-ui-0586f399
            type="button"
            @click="analyze(indicatorSource)"
          >
            Coba lagi
          </BaseButton>
        </p>

        <template v-else-if="indicators">
          <p data-v-ui-0586f399 class="stocks-muted text-(--muted) text-[.82rem]">
            Data terakhir: {{ indicators.latest_date }} · Historis
          </p>

          <div data-v-ui-0586f399 class="stocks-indicator-grid">
            <article data-v-ui-0586f399 class="stocks-indicator-card min-w-[0] p-[14px] [border:1px_solid_var(--line)] rounded-[9px] bg-(--surface)">
              <h3 data-v-ui-0586f399>Simple Moving Average</h3>
              <dl data-v-ui-0586f399>
                <div data-v-ui-0586f399><dt data-v-ui-0586f399>SMA 5</dt><dd data-v-ui-0586f399>{{ indicators.averages.sma_5 ?? 'Data belum cukup' }}</dd></div>
                <div data-v-ui-0586f399><dt data-v-ui-0586f399>SMA 20</dt><dd data-v-ui-0586f399>{{ indicators.averages.sma_20 ?? 'Data belum cukup' }}</dd></div>
                <div data-v-ui-0586f399><dt data-v-ui-0586f399>SMA 50</dt><dd data-v-ui-0586f399>{{ indicators.averages.sma_50 ?? 'Data belum cukup' }}</dd></div>
                <div data-v-ui-0586f399><dt data-v-ui-0586f399>SMA 200</dt><dd data-v-ui-0586f399>{{ indicators.averages.sma_200 ?? 'Data belum cukup' }}</dd></div>
              </dl>
            </article>

            <article data-v-ui-0586f399 class="stocks-indicator-card min-w-[0] p-[14px] [border:1px_solid_var(--line)] rounded-[9px] bg-(--surface)">
              <h3 data-v-ui-0586f399>Exponential Moving Average</h3>
              <dl data-v-ui-0586f399>
                <div data-v-ui-0586f399><dt data-v-ui-0586f399>EMA 9</dt><dd data-v-ui-0586f399>{{ indicators.ema.ema_9 ?? 'Data belum cukup' }}</dd></div>
                <div data-v-ui-0586f399><dt data-v-ui-0586f399>EMA 21</dt><dd data-v-ui-0586f399>{{ indicators.ema.ema_21 ?? 'Data belum cukup' }}</dd></div>
                <div data-v-ui-0586f399><dt data-v-ui-0586f399>EMA 50</dt><dd data-v-ui-0586f399>{{ indicators.ema.ema_50 ?? 'Data belum cukup' }}</dd></div>
              </dl>
            </article>

            <article data-v-ui-0586f399 class="stocks-indicator-card min-w-[0] p-[14px] [border:1px_solid_var(--line)] rounded-[9px] bg-(--surface)">
              <h3 data-v-ui-0586f399>Momentum</h3>
              <dl data-v-ui-0586f399>
                <div data-v-ui-0586f399><dt data-v-ui-0586f399>RSI 14</dt><dd data-v-ui-0586f399>{{ indicators.rsi_14 ?? 'Data belum cukup' }}</dd></div>
                <div data-v-ui-0586f399><dt data-v-ui-0586f399>MACD</dt><dd data-v-ui-0586f399>{{ indicators.macd.line ?? 'Data belum cukup' }}</dd></div>
                <div data-v-ui-0586f399><dt data-v-ui-0586f399>Signal</dt><dd data-v-ui-0586f399>{{ indicators.macd.signal ?? 'Data belum cukup' }}</dd></div>
                <div data-v-ui-0586f399><dt data-v-ui-0586f399>Histogram</dt><dd data-v-ui-0586f399>{{ indicators.macd.histogram ?? 'Data belum cukup' }}</dd></div>
              </dl>
            </article>
          </div>

          <p data-v-ui-0586f399 class="stocks-note">
            {{ indicators.calculation }}
            Dihitung dari histori terbaru sumber ini, tanpa filter tanggal
            di atas; {{ indicators.observations }} observasi tersedia
            (maksimal 250). Waktu sumber terbaru:
            {{ formatTime(indicators.latest_source_timestamp) }};
            waktu impor:
            {{ formatTime(indicators.latest_fetched_at) }}.
          </p>
        </template>
      </section>
    </section>
  </section>
</template>
