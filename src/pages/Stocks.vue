<script setup>
import { computed, onMounted, ref } from 'vue'
import { getBeiEodChunk, getLatestBeiEod } from '../services/market'
import { chunkPage, chunkPageNumbers } from '../shared/pagination'
import StockEodDetail from '../components/market/StockEodDetail.vue'

const pageSize = 10
const chunkSize = 100
const rows = ref([]), marketDate = ref(null), query = ref(''), activeSymbol = ref('')
const selectedStock = ref(null)
const offset = ref(0), state = ref('loading'), error = ref(''), hasMore = ref(false)
let requestId = 0
const chunks = new Map()
const chunkOffset = ref(0), chunkRows = ref([])
const currentPage = computed(() => Math.floor(offset.value / pageSize) + 1)
const pages = computed(() => chunkPageNumbers(chunkRows.value, chunkOffset.value, pageSize))

function showPage(chunk, start, nextOffset) {
  chunkOffset.value = start
  chunkRows.value = chunk.rows
  offset.value = nextOffset
  const localOffset = nextOffset - start
  rows.value = chunkPage(chunk.rows, start, nextOffset, pageSize)
  hasMore.value = localOffset + pageSize < chunk.rows.length || chunk.hasMore
  state.value = 'ready'
}

function number(value) {
  if (value === null || value === undefined || value === '') return '—'
  const parsed = Number(value)
  return Number.isFinite(parsed) ? new Intl.NumberFormat('id-ID', { maximumFractionDigits: 4 }).format(parsed) : '—'
}
function time(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(date) + ' WIB'
}
async function loadLatest() {
  const current = ++requestId
  state.value = 'loading'; error.value = ''
  try {
    const result = await getLatestBeiEod(chunkSize)
    const chunk = result.date
      ? await getBeiEodChunk({ marketDate: result.date, initialRows: result.rows })
      : { rows: [], hasMore: false }
    if (current !== requestId) return
    marketDate.value = result.date
    activeSymbol.value = ''; query.value = ''
    chunks.clear(); chunks.set(0, chunk)
    showPage(chunk, 0, 0)
  } catch (err) {
    if (current !== requestId) return
    error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error'
  }
}
async function loadPage(nextOffset = 0) {
  if (!marketDate.value) return
  const current = ++requestId
  state.value = 'loading'; error.value = ''
  try {
    const start = Math.floor(nextOffset / chunkSize) * chunkSize
    const chunk = chunks.get(start) ?? await getBeiEodChunk({ symbol: activeSymbol.value, marketDate: marketDate.value, offset: start })
    if (current !== requestId) return
    chunks.set(start, chunk)
    showPage(chunk, start, nextOffset)
  } catch (err) {
    if (current !== requestId) return
    error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error'
  }
}
<<<<<<< HEAD
function search() {
  activeSymbol.value = query.value.trim().toUpperCase()
  chunks.clear()
  loadPage(0)
}
function clearSearch() {
  query.value = ''; activeSymbol.value = ''; chunks.clear(); loadPage(0)
}
onMounted(loadLatest)
=======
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
>>>>>>> f4d8f5fd9c845bfdb33cdf1e948b4a3542b8c016
</script>

<template>
  <section class="stocks-page">
<<<<<<< HEAD
    <section class="panel stocks-table-panel">
      <div class="stocks-heading">
        <div>
          <p class="eyebrow">DATA BEI</p>
          <h1>Data saham</h1>
          <p class="intro">Ringkasan perdagangan BEI EOD yang sudah tersimpan. Data harian ini bukan harga realtime.</p>
          <p class="stocks-date">BEI EOD · {{ marketDate || 'Tanggal belum tersedia' }}</p>
        </div>
        <button type="button" :disabled="state === 'loading'" @click="loadLatest">Perbarui</button>
      </div>
      <form class="stocks-search" role="search" @submit.prevent="search">
        <label for="stock-search">Kode saham</label>
        <input id="stock-search" v-model="query" maxlength="16" pattern="[A-Za-z0-9.^-]{1,16}" placeholder="Kode lengkap, contoh TLKM" :disabled="state === 'loading' || !marketDate">
        <button type="submit" class="action" :disabled="state === 'loading' || !marketDate">Cari</button>
        <button v-if="activeSymbol" type="button" :disabled="state === 'loading'" @click="clearSearch">Tampilkan semua</button>
      </form>
      <p v-if="state === 'loading'" role="status">Memuat data BEI...</p>
      <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat data pasar.</p>
      <p v-else-if="state === 'error'" role="alert">{{ error }} <button type="button" @click="marketDate ? loadPage(offset) : loadLatest()">Coba lagi</button></p>
      <template v-else>
        <p v-if="!rows.length">{{ activeSymbol ? 'Kode saham tidak ditemukan pada BEI EOD tanggal ini.' : 'Belum ada ringkasan BEI EOD yang diimpor.' }}</p>
        <div v-else class="market-table-wrap"><table>
          <thead><tr><th>Emiten</th><th>Open (Rp)</th><th>Tertinggi (Rp)</th><th>Terendah (Rp)</th><th>Penutupan (Rp)</th><th>Selisih (Rp)</th><th>Volume (saham)</th><th>Nilai transaksi (Rp)</th><th>Frekuensi (kali)</th><th>Diimpor</th></tr></thead>
          <tbody><tr v-for="row in rows" :key="row.symbol + ':' + row.market_date + ':' + row.source" class="stock-row" @click="selectedStock = row"><td><button type="button" class="stock-detail-trigger" :aria-label="`Lihat detail ${row.symbol}`" @click.stop="selectedStock = row">{{ row.symbol }}</button></td><td>{{ number(row.open_price) }}</td><td>{{ number(row.high_price) }}</td><td>{{ number(row.low_price) }}</td><td>{{ number(row.close_price) }}</td><td :class="Number(row.change_value) > 0 ? 'positive' : Number(row.change_value) < 0 ? 'negative' : ''">{{ number(row.change_value) }}</td><td>{{ number(row.volume) }}</td><td>{{ number(row.transaction_value) }}</td><td>{{ number(row.frequency) }}</td><td>{{ time(row.fetched_at) }}</td></tr></tbody>
        </table></div>
        <nav v-if="rows.length || offset > 0" class="stocks-pagination" aria-label="Halaman data saham">
          <button type="button" :disabled="currentPage === 1" @click="loadPage(offset - pageSize)">Sebelumnya</button>
          <button v-for="page in pages" :key="page" type="button" :class="{ active: page === currentPage }" :aria-current="page === currentPage ? 'page' : undefined" @click="page !== currentPage && loadPage((page - 1) * pageSize)">{{ page }}</button>
          <button type="button" :disabled="!hasMore" @click="loadPage(offset + pageSize)">Berikutnya</button>
        </nav>
      </template>
=======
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
>>>>>>> f4d8f5fd9c845bfdb33cdf1e948b4a3542b8c016
    </section>
    <StockEodDetail v-if="selectedStock" :stock="selectedStock" @close="selectedStock = null" />
  </section>
</template>

<style scoped>
.stocks-page{height:100%;min-height:0;display:flex;flex-direction:column}
.stocks-table-panel{max-width:none;margin:0;padding:14px;border-radius:8px;display:flex;flex:1;min-height:0;flex-direction:column}
.stocks-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.stocks-heading .stocks-date{margin:6px 0 0;font-size:.8rem}
.stocks-search{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:16px 0 8px;font-size:.82rem}
.stocks-search input{min-width:190px;max-width:260px;flex:1;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink)}
.stocks-search button{padding:8px 12px;border:1px solid var(--line);border-radius:8px;text-decoration:none}
.stocks-search .action{background:var(--blue);color:var(--button-text);border-color:var(--blue)}
.stocks-note{font-size:.76rem}.positive{color:var(--market-up)}.negative{color:var(--market-down)}
.stocks-table-panel .market-table-wrap{flex:1;min-height:0;overflow:auto}
.stocks-table-panel th{position:sticky;top:0;background:var(--surface);z-index:1}
.stock-row{cursor:pointer}.stock-row:hover{background:var(--accent-soft)}
.stock-detail-trigger{padding:0;color:var(--blue);font-weight:700;text-decoration:none}.stock-detail-trigger:focus-visible{outline:2px solid var(--blue);outline-offset:3px}
.stocks-heading,.stocks-search,.stocks-note,.stocks-pagination{flex-shrink:0}
.stocks-pagination{display:flex;gap:6px;align-items:center;flex-wrap:nowrap;overflow-x:auto;margin-top:8px;padding-bottom:2px}
.stocks-pagination button{min-width:34px;padding:7px 10px;border:1px solid var(--line);border-radius:7px;color:var(--ink);text-decoration:none}
.stocks-pagination button.active{background:var(--blue);border-color:var(--blue);color:var(--button-text)}
.stocks-pagination button:disabled{opacity:.45;cursor:not-allowed}
@media(max-width:600px){.stocks-heading .intro{font-size:.75rem}.stocks-search{margin:8px 0 4px}.stocks-note{margin:4px 0;font-size:.68rem}.stocks-table-panel th,.stocks-table-panel td{padding:7px 8px}.stocks-pagination button{flex:0 0 auto}}
</style>
