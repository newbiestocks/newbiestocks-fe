<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
import { computed, onMounted, reactive, ref } from 'vue'
import MarketDatePicker from '../components/market/MarketDatePicker.vue'
import { getBeiEodDates } from '../services/market'
import { runBeiScreener } from '../services/screener'
import { chunkPage, chunkPageNumbers } from '../shared/pagination'
const dates = ref([])
const dateState = ref('loading')
const form = reactive({ market_date: '', min_price: '', max_price: '', min_change_pct: '', min_value: '', min_frequency: '', min_volume_ratio: '', rising_20: false, closing_breakout_20: false })
const fields = [
  ['min_price', 'Harga minimum (Rp)'], ['max_price', 'Harga maksimum (Rp)'],
  ['min_change_pct', 'Perubahan harian minimum (%)'], ['min_value', 'Nilai transaksi minimum (Rp)'],
  ['min_frequency', 'Frekuensi minimum'], ['min_volume_ratio', 'Rasio volume minimum terhadap 20 sesi'],
]
const state = ref('idle')
const error = ref('')
const result = ref(null)
const applied = ref(null)
const offset = ref(0)
const pageSize = 10
const chunkSize = 50
const chunkOffset = ref(0)
const retryOffset = ref(0)
const currentPage = computed(() => Math.floor(offset.value / pageSize) + 1)
const visibleRows = computed(() => chunkPage(result.value?.data || [], chunkOffset.value, offset.value, pageSize))
const pages = computed(() => chunkPageNumbers(result.value?.data || [], chunkOffset.value, pageSize))
const hasNextPage = computed(() => offset.value + pageSize < chunkOffset.value + (result.value?.data.length || 0) || result.value?.meta.has_more)
async function loadDates() {
  dateState.value = 'loading'; error.value = ''
  try { dates.value = await getBeiEodDates(); form.market_date ||= dates.value[0] || ''; dateState.value = 'ready' }
  catch (err) { error.value = err.message; dateState.value = err.status === 403 ? 'denied' : 'error' }
}
onMounted(loadDates)
async function run(nextOffset = 0, reset = false) {
  if (state.value === 'loading') return
  if (reset) {
    applied.value = Object.fromEntries(Object.entries(form).map(([key,value]) => [key, value === '' ? null : value]))
  }
  if (!applied.value) return
  const start = Math.floor(nextOffset / chunkSize) * chunkSize
  if (!reset && result.value && start === chunkOffset.value && state.value === 'ready') {
    offset.value = nextOffset
    return
  }
  retryOffset.value = nextOffset
  state.value = 'loading'; error.value = ''
  try {
    result.value = await runBeiScreener({ ...applied.value, offset: start })
    chunkOffset.value = start
    offset.value = nextOffset; state.value = 'ready'
  } catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
function number(value) { return value == null ? '?' : new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(Number(value)) }
function marketDateLabel(value) {
  return value ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`)) : 'Terbaru'
}
</script>
<template>
  <section data-v-ui-bea62895 class="market-data-page min-w-0">
    <header data-v-ui-bea62895 class="page-heading"><div data-v-ui-bea62895><p data-v-ui-bea62895 class="eyebrow">STOCK SCREENER</p><h1 data-v-ui-bea62895>Screener BEI EOD</h1><p data-v-ui-bea62895 class="intro">Filter harga penutupan, aktivitas transaksi, dan tren dari data BEI yang sudah diimpor. Hasil berupa informasi historis untuk ditinjau.</p></div></header>
    <GlobalNotification />
    <section data-v-ui-bea62895 class="panel screener-filter-card bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]">
      <p data-v-ui-bea62895 v-if="dateState === 'loading'" role="status">Memuat tanggal BEI...</p>
      <p data-v-ui-bea62895 v-else-if="dateState === 'denied'" role="alert">Anda tidak memiliki izin melihat data pasar.</p>
      <p data-v-ui-bea62895 v-else-if="dateState === 'error'" role="alert">{{ error }} <BaseButton data-v-ui-bea62895 @click="loadDates">Coba lagi</BaseButton></p>
      <p data-v-ui-bea62895 v-else-if="!dates.length">Belum ada data BEI yang diimpor.</p>
      <form data-v-ui-bea62895 v-else @submit.prevent="run(0, true)">
        <fieldset data-v-ui-bea62895 class="m-0 grid min-w-0 grid-cols-1 items-end gap-3 border-0 p-0 text-xs sm:grid-cols-2 xl:grid-cols-4 [&>label]:flex [&>label]:min-w-0 [&>label]:flex-col [&>label]:gap-1.5 [&>label]:font-semibold [&_input:not([type=checkbox])]:w-full [&_input:not([type=checkbox])]:min-w-0 [&_input:not([type=checkbox])]:rounded-lg [&_input:not([type=checkbox])]:border [&_input:not([type=checkbox])]:border-(--line) [&_input:not([type=checkbox])]:bg-(--surface) [&_input:not([type=checkbox])]:text-(--ink)" :disabled="state === 'loading'">
          <label data-v-ui-bea62895>Tanggal perdagangan<MarketDatePicker data-v-ui-bea62895 v-model="form.market_date" class="[&_.market-date-popup]:left-0! [&_.market-date-popup]:right-auto!" label="Tanggal screener" :available-dates="dates" availability-state="ready" /></label>
          <label data-v-ui-bea62895 v-for="[key,label] in fields" :key="key">{{ label }}<BaseInput data-v-ui-bea62895 v-model="form[key]" type="number" :step="key === 'min_frequency' ? '1' : 'any'" :min="key === 'min_change_pct' ? '-100' : '0'" placeholder="Tanpa batas" /></label>
          <div data-v-ui-bea62895 class="flex flex-wrap items-center gap-3 sm:col-span-2 xl:col-span-4">
            <div data-v-ui-bea62895 class="flex min-w-0 flex-1 flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border border-(--line) bg-(--app-bg) p-3">
              <label data-v-ui-bea62895 class="flex min-w-0 items-center gap-2 font-medium"><input data-v-ui-bea62895 v-model="form.rising_20" type="checkbox" class="m-0 size-4 shrink-0 accent-(--blue)"> Penutupan naik dibanding 20 sesi sebelumnya</label>
              <label data-v-ui-bea62895 class="flex min-w-0 items-center gap-2 font-medium"><input data-v-ui-bea62895 v-model="form.closing_breakout_20" type="checkbox" class="m-0 size-4 shrink-0 accent-(--blue)"> Melewati penutupan tertinggi 20 sesi sebelumnya</label>
            </div>
            <BaseButton data-v-ui-bea62895 class="ml-auto inline-flex shrink-0 items-center justify-center border! border-(--blue)! bg-(--blue)! text-(--button-text)! no-underline! disabled:opacity-50" type="submit">{{ state === 'loading' ? 'Memproses...' : 'Jalankan Screener' }}</BaseButton>
          </div>
        </fieldset>
      </form>
    </section>
    <section data-v-ui-bea62895 class="panel screener-results-card bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]" aria-live="polite">
      <h2 data-v-ui-bea62895>Hasil seleksi</h2>
      <p data-v-ui-bea62895 v-if="state === 'idle'" class="text-xs! text-(--muted)">Pilih filter, lalu jalankan screener.</p>
      <p data-v-ui-bea62895 v-else-if="state === 'loading'" role="status">Membaca data BEI...</p>
      <p data-v-ui-bea62895 v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin screener.</p>
      <p data-v-ui-bea62895 v-else-if="state === 'error'" role="alert">{{ error }} <BaseButton data-v-ui-bea62895 @click="run(retryOffset)">Coba lagi</BaseButton></p>
      <template v-else-if="result">
        <p data-v-ui-bea62895 class="text-xs! text-(--muted)">Tanggal perdagangan: {{ marketDateLabel(applied.market_date) }} · BEI EOD · Historis</p>
        <p data-v-ui-bea62895 v-if="!result.data.length">Tidak ada saham yang memenuhi filter.</p>
        <div data-v-ui-bea62895 v-else class="market-table-wrap screener-results-table min-w-0 bg-(--surface) [&_table]:text-[.8rem]! [&_thead]:bg-(--app-bg) [&_th]:text-(--muted) [&_tbody_tr:hover]:bg-(--accent-soft) [&_tbody_tr:last-child_td]:border-b-0 [&_tr>:nth-child(n+2):nth-child(-n+8)]:text-right [&_td:nth-child(n+2):nth-child(-n+8)]:tabular-nums [&_td:first-child]:font-semibold [&_td:first-child]:text-(--blue) overflow-x-auto max-w-[100%] w-full overflow-x-auto rounded-[9px] [border:1px_solid_var(--line)]" role="region" aria-label="Hasil screener saham" tabindex="0"><table data-v-ui-bea62895>
          <caption data-v-ui-bea62895 class="sr-only">Saham yang memenuhi filter Screener BEI EOD</caption>
          <thead data-v-ui-bea62895><tr data-v-ui-bea62895><th data-v-ui-bea62895>Saham</th><th data-v-ui-bea62895>Penutupan</th><th data-v-ui-bea62895>Harian (%)</th><th data-v-ui-bea62895>20 sesi (%)</th><th data-v-ui-bea62895>Volume (saham)</th><th data-v-ui-bea62895>Rasio volume</th><th data-v-ui-bea62895>Nilai transaksi (Rp)</th><th data-v-ui-bea62895>Frekuensi</th><th data-v-ui-bea62895>Alasan</th></tr></thead>
          <tbody data-v-ui-bea62895><tr data-v-ui-bea62895 v-for="row in visibleRows" :key="row.symbol"><td data-v-ui-bea62895>{{ row.symbol }}</td><td data-v-ui-bea62895>{{ number(row.close_price) }}</td><td data-v-ui-bea62895>{{ number(row.change_pct) }}</td><td data-v-ui-bea62895>{{ number(row.return_20_pct) }}</td><td data-v-ui-bea62895>{{ number(row.volume) }}</td><td data-v-ui-bea62895>{{ number(row.volume_ratio_20) }}</td><td data-v-ui-bea62895>{{ number(row.transaction_value) }}</td><td data-v-ui-bea62895>{{ number(row.frequency) }}</td><td data-v-ui-bea62895>{{ row.reasons.join('; ') || 'Memenuhi batas filter' }}</td></tr></tbody>
        </table></div>
        <nav data-v-ui-bea62895 v-if="result.data.length || offset" class="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5 [&>button]:min-w-[34px] [&>button]:shrink-0 [&>button]:rounded-[7px] [&>button]:border! [&>button]:border-(--line)! [&>button]:bg-(--surface)! [&>button]:px-2.5! [&>button]:py-[7px]! [&>button]:text-[.72rem]! [&>button]:text-(--ink)! [&>button]:no-underline! [&>button:disabled]:cursor-not-allowed [&>button:disabled]:opacity-45 [&>button[aria-current=page]]:border-(--blue)! [&>button[aria-current=page]]:bg-(--blue)! [&>button[aria-current=page]]:text-(--button-text)!" aria-label="Halaman hasil Screener">
          <BaseButton data-v-ui-bea62895 type="button" :disabled="currentPage === 1" @click="run(offset - pageSize)">Sebelumnya</BaseButton>
          <BaseButton data-v-ui-bea62895 v-for="page in pages" :key="page" type="button" :aria-current="page === currentPage ? 'page' : undefined" @click="run((page - 1) * pageSize)">{{ page }}</BaseButton>
          <BaseButton data-v-ui-bea62895 type="button" :disabled="!hasNextPage" @click="run(offset + pageSize)">Berikutnya</BaseButton>
        </nav>
      </template>
      <p data-v-ui-bea62895 class="text-xs! text-(--muted)">Data mengikuti tanggal BEI yang tersedia. Analisis 20 sesi membutuhkan 21 hari perdagangan. Data yang belum tersedia ditandai kosong. Harga belum disesuaikan dengan aksi korporasi.</p>
    </section>
  </section>
</template>
