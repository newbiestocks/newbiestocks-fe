<script setup>
import { computed, onMounted, ref } from 'vue'
import BaseSelect from '../components/BaseSelect.vue'
import EquityCurve from '../components/charts/EquityCurve.vue'
import { getStockHistory } from '../services/market'
import { getMarketCoverage, getMarketRegime, getMarketSignals, getProviderQuota, createTradingPlan } from '../services/intelligence'

const rows = ref([])
const coverage = ref(null)
const coverageState = ref('loading')
const coverageError = ref('')
const marketRegime = ref(null)
const marketRegimeState = ref('loading')
const marketRegimeError = ref('')
const providerQuota = ref(null)
const providerQuotaState = ref('loading')
const providerQuotaError = ref('')
const state = ref('loading')
const error = ref('')
const selectedSignal = ref('')
const selectedDate = ref('')
const offset = ref(0)
const hasMore = ref(false)
const refreshedAt = ref(null)
const tradingInputs = ref({})
const tradingPeaks = ref({})
const tradingPlans = ref({})
const tradingErrors = ref({})
const tradingLoading = ref({})
const tradingCharts = ref({})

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
  state.value = 'loading'
  error.value = ''
  coverageError.value = ''
  const [signalsResult, coverageResult, regimeResult, quotaResult] = await Promise.allSettled([
    getMarketSignals({
      signal_date: selectedDate.value,
      signal: selectedSignal.value,
    }, nextOffset),
    getMarketCoverage(selectedDate.value),
    getMarketRegime(selectedDate.value),
    getProviderQuota(),
  ])

  if (signalsResult.status === 'fulfilled') {
    const result = signalsResult.value
    rows.value = Array.isArray(result.data) ? result.data : []
    offset.value = nextOffset
    hasMore.value = Boolean(result.meta?.has_more)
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

  if (quotaResult.status === 'fulfilled') {
    providerQuota.value = quotaResult.value.data || null
    providerQuotaState.value = 'ready'
    providerQuotaError.value = ''
  } else {
    providerQuota.value = null
    providerQuotaError.value = quotaResult.reason?.message || 'Meter kuota belum dapat dimuat.'
    providerQuotaState.value = 'error'
  }
}
function tradingKey(item) { return item.symbol + ':' + item.source }
async function calculatePlan(item) {
  const key = tradingKey(item)
  const entry = Number(tradingInputs.value[key])
  const peakRaw = tradingPeaks.value[key]
  if (!Number.isFinite(entry) || entry <= 0) {
    tradingErrors.value[key] = 'Masukkan harga entry yang valid dan lebih besar dari nol.'
    return
  }
  const payload = { entry_price: entry }
  if (peakRaw !== undefined && peakRaw !== '') {
    const peak = Number(peakRaw)
    if (!Number.isFinite(peak) || peak < entry) {
      tradingErrors.value[key] = 'Peak harus berupa angka valid dan tidak boleh lebih rendah dari entry.'
      return
    }
    payload.peak_price = peak
  }

  tradingLoading.value[key] = true
  tradingErrors.value[key] = ''
  tradingPlans.value[key] = null
  tradingCharts.value[key] = []
  try {
    const result = await createTradingPlan(item.symbol, item.source, payload)
    tradingPlans.value[key] = result.data
    try {
      const history = await getStockHistory(item.symbol, { source: item.source, limit: 60 }, 0)
      tradingCharts.value[key] = Array.isArray(history)
        ? history.slice().reverse()
          .map(row => ({ date: row.market_date, close_price: row.close_price }))
          .filter(row => row.close_price != null)
        : []
    } catch {
      // Perhitungan level tetap ditampilkan meski histori chart tidak tersedia.
      tradingCharts.value[key] = []
    }
  } catch (err) {
    tradingErrors.value[key] = err.message || 'Trading plan tidak dapat dihitung.'
  } finally {
    tradingLoading.value[key] = false
  }
}
function clearFilters() {
  selectedSignal.value = ''
  selectedDate.value = ''
  load(0)
}
onMounted(() => load(0))
</script>

<template>
  <section class="intelligence-page">
    <header class="intelligence-heading">
      <div>
        <p class="eyebrow">MARKET INTELLIGENCE</p>
        <h1>Analisis Pasar</h1>
        <p class="intelligence-intro">Ringkasan sinyal harian saham BEI dengan skor teknikal/fundamental dan komponen sentimen berita 7 hari terakhir jika tersedia.</p>
      </div>
      <button class="intelligence-refresh" type="button" :disabled="state === 'loading'" @click="load(0)">
        <span aria-hidden="true">↻</span> {{ state === 'loading' ? 'Memuat...' : 'Perbarui' }}
      </button>
    </header>

    <div class="intelligence-config">
      <span class="config-dot"></span>
      <span>Target universe <strong>ALL BEI</strong></span>
      <span class="config-separator"></span>
      <span>Strategi <strong>Balanced</strong></span>
      <span class="config-separator"></span>
      <span>Target publikasi <strong>Night · WIB</strong></span>
      <span class="config-note">Sinyal bukan perintah transaksi.</span>
    </div>

    <section class="quota-panel" aria-label="Pemakaian kuota provider">
      <div class="quota-panel-heading">
        <div><h2>Kuota data API</h2><p>Meter reservasi request Api.co.id bulan {{ providerQuota?.usage_month || 'ini' }}</p></div>
        <span v-if="providerQuotaState === 'ready'" class="quota-local-label">Meter lokal</span>
      </div>
      <p v-if="providerQuotaState === 'loading'" class="coverage-state">Memuat status kuota...</p>
      <p v-else-if="providerQuotaState === 'error'" class="coverage-state" role="status">{{ providerQuotaError }}</p>
      <div v-else-if="providerQuota" class="quota-content">
        <div class="quota-numbers">
          <strong>{{ formatNumber(providerQuota.used) }} <small>/ {{ formatNumber(providerQuota.limit) }} hit</small></strong>
          <span>{{ formatNumber(providerQuota.remaining) }} hit tersisa</span>
        </div>
        <div class="quota-track" role="progressbar" :aria-valuenow="providerQuota.used" :aria-valuemin="0" :aria-valuemax="providerQuota.limit">
          <span :style="{ width: (providerQuota.limit ? Math.min(100, providerQuota.used / providerQuota.limit * 100) : 0) + '%' }"></span>
        </div>
        <p class="quota-disclaimer">Pemakaian yang dicatat aplikasi sebelum setiap request. Bukan angka billing resmi provider dan belum mencakup penggunaan API key dari aplikasi lain.</p>
      </div>
    </section>

    <section class="coverage-panel" aria-label="Cakupan data pasar">
      <div class="coverage-heading">
        <div><h2>Cakupan universe emiten</h2><p>Jumlah berdasarkan master emiten dan data yang benar-benar tersimpan.</p></div>
        <span v-if="coverage?.signal_date">Snapshot {{ formatDate(coverage.signal_date) }} · Master {{ formatDateTime(coverage.universe_imported_at) }}</span>
      </div>
      <p v-if="coverageState === 'loading'" class="coverage-state">Memuat cakupan data...</p>
      <p v-else-if="coverageState === 'error'" class="coverage-state" role="status">{{ coverageError }}</p>
      <template v-else-if="coverage">
        <div class="coverage-metrics">
          <article><span>Universe aktif</span><strong>{{ formatNumber(coverage.universe_total) }}</strong><small>Emiten pada master CSV</small></article>
          <article><span>Data harga tersimpan</span><strong>{{ formatNumber(coverage.price_covered_symbols) }}</strong><small>{{ formatNumber(coverage.price_missing_symbols) }} belum memiliki histori</small></article>
          <article><span>Harga segar</span><strong>{{ formatNumber(coverage.fresh_price_symbols) }}</strong><small>Data maksimum berumur 5 hari</small></article>
          <article><span>Harga usang</span><strong>{{ formatNumber(coverage.stale_price_symbols) }}</strong><small>Melewati batas kesegaran 5 hari</small></article>
          <article><span>Tanggal anomali</span><strong>{{ formatNumber(coverage.future_price_symbols) }}</strong><small>Tanggal pasar berada di masa depan</small></article>
          <article><span>Sudah diproses</span><strong>{{ formatNumber(coverage.signal_covered_symbols) }}</strong><small>{{ formatNumber(coverage.signal_missing_symbols) }} belum memiliki hasil sinyal</small></article>
          <article><span>Sinyal teknikal valid</span><strong>{{ formatNumber(coverage.valid_signal_symbols) }}</strong><small>BUY, HOLD, atau SELL</small></article>
          <article><span>NO SIGNAL</span><strong>{{ formatNumber(coverage.no_signal_symbols) }}</strong><small>Prasyarat data belum terpenuhi</small></article>
        </div>
        <div v-if="coverage.sources?.length" class="coverage-sources">
          <h3>Cakupan per sumber harga</h3>
          <div class="coverage-source-table">
            <table>
              <thead><tr><th>Sumber</th><th>Emiten dengan harga</th><th>Tanggal pasar terbaru</th><th>Impor terakhir</th></tr></thead>
              <tbody><tr v-for="source in coverage.sources" :key="source.source">
                <td>{{ source.source }}</td><td>{{ formatNumber(source.covered_symbols) }}</td>
                <td>{{ formatDate(source.latest_market_date) }}</td><td>{{ formatDateTime(source.latest_fetched_at) }}</td>
              </tr></tbody>
            </table>
          </div>
        </div>
        <p class="coverage-note">Cakupan mengikuti isi master emiten yang diimpor. Angka ini bukan bukti bahwa master CSV sudah identik dengan seluruh daftar resmi IDX. Harga yang tidak tersedia tidak diisi atau diperkirakan.</p>
      </template>
    </section>

    <section class="regime-panel" aria-label="Kondisi pasar dan kekuatan sektor">
      <div class="regime-heading"><div><h2>Kondisi pasar</h2><p>Breadth emiten dan partisipasi sektor dari satu sumber harga.</p></div><span v-if="marketRegime?.signal_date">Acuan {{ formatDate(marketRegime.signal_date) }}</span></div>
      <p v-if="marketRegimeState === 'loading'" class="coverage-state">Menghitung breadth pasar...</p>
      <p v-else-if="marketRegimeState === 'error'" class="coverage-state" role="status">{{ marketRegimeError }}</p>
      <template v-else-if="marketRegime">
        <div class="regime-summary">
          <div :class="['regime-status', 'regime-' + marketRegime.regime.toLowerCase()]"><span>Market breadth</span><strong>{{ marketRegime.regime === 'INSUFFICIENT_DATA' ? 'Data belum cukup' : marketRegime.regime }}</strong></div>
          <div><span>Advancers / Decliners</span><strong>{{ formatNumber(marketRegime.advancers) }} / {{ formatNumber(marketRegime.decliners) }}</strong></div>
          <div><span>Di atas SMA20</span><strong>{{ marketRegime.above_sma20_pct == null ? '—' : formatNumber(marketRegime.above_sma20_pct) + '%' }}</strong><small>{{ formatNumber(marketRegime.sma20_sample) }} emiten</small></div>
          <div><span>Di atas SMA50</span><strong>{{ marketRegime.above_sma50_pct == null ? '—' : formatNumber(marketRegime.above_sma50_pct) + '%' }}</strong><small>{{ formatNumber(marketRegime.sma50_sample) }} emiten</small></div>
          <div><span>Cakupan harga</span><strong>{{ formatNumber(marketRegime.price_covered_symbols) }} / {{ formatNumber(marketRegime.universe_total) }}</strong><small>{{ marketRegime.coverage_pct == null ? '—' : formatNumber(marketRegime.coverage_pct) + '%' }}</small></div>
          <div><span>Rata-rata perubahan</span><strong>{{ marketRegime.average_change_pct == null ? '—' : formatNumber(marketRegime.average_change_pct) + '%' }}</strong></div>
        </div>
        <div v-if="marketRegime.sectors?.length" class="regime-sector-table"><h3>Kekuatan sektor IDX-IC</h3><div class="coverage-source-table"><table><thead><tr><th>Sektor</th><th>Emiten</th><th>Rata-rata perubahan</th><th>Di atas SMA20</th><th>Naik / Turun</th></tr></thead><tbody><tr v-for="sector in marketRegime.sectors" :key="sector.sector_code"><td>{{ sector.sector_name }}</td><td>{{ formatNumber(sector.symbols) }}</td><td>{{ sector.average_change_pct == null ? '—' : formatNumber(sector.average_change_pct) + '%' }}</td><td>{{ sector.above_sma20_pct == null ? '—' : formatNumber(sector.above_sma20_pct) + '%' }}</td><td>{{ formatNumber(sector.advancers) }} / {{ formatNumber(sector.decliners) }}</td></tr></tbody></table></div></div>
        <p class="regime-note">Ini indikator breadth emiten, bukan prediksi IHSG. Regime tidak diterbitkan jika cakupan di bawah 30 emiten atau 30% universe. Hanya data yang tersedia pada cutoff publikasi 20:45 WIB yang digunakan.</p>
      </template>
    </section>

    <section v-if="state === 'loading' && !rows.length" class="intelligence-state" aria-live="polite">
      <span class="intelligence-spinner" aria-hidden="true"></span>
      <strong>Memuat hasil analisis...</strong>
      <p>Mengambil sinyal yang sudah dipublikasikan backend.</p>
    </section>
    <section v-else-if="state === 'denied'" class="intelligence-state" role="alert">
      <strong>Akses Market Intelligence tidak tersedia</strong>
      <p>Akun ini belum memiliki izin melihat data pasar.</p>
    </section>
    <section v-else-if="state === 'error'" class="intelligence-state" role="alert">
      <strong>Data analisis gagal dimuat</strong>
      <p>{{ error }}</p>
      <button class="intelligence-refresh" @click="load">Coba lagi</button>
    </section>

    <template v-else>
      <section class="intelligence-kpis" aria-label="Ringkasan sinyal">
        <article><span>Hasil halaman ini</span><strong>{{ counts.total }}</strong><small>Simbol dan sumber</small></article>
        <article class="kpi-buy"><span>BUY</span><strong>{{ counts.buy }}</strong><small>Skor gabungan dengan gerbang teknikal</small></article>
        <article class="kpi-hold"><span>HOLD</span><strong>{{ counts.hold }}</strong><small>Belum ada keunggulan skor dan teknikal</small></article>
        <article class="kpi-sell"><span>SELL</span><strong>{{ counts.sell }}</strong><small>Skor lemah dengan konfirmasi teknikal</small></article>
        <article class="kpi-none"><span>NO SIGNAL</span><strong>{{ counts.none }}</strong><small>Data belum memenuhi syarat</small></article>
      </section>

      <section class="intelligence-panel">
        <div class="intelligence-panel-head">
          <div><h2>Sinyal saham</h2><p>Setiap sinyal menyertakan alasan, risiko, tanggal data, dan sumbernya.</p></div>
          <span v-if="refreshedAt" class="intelligence-updated">Diperbarui {{ refreshedAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) }} WIB</span>
        </div>
        <div class="intelligence-filters">
          <label>Tanggal sinyal<input v-model="selectedDate" type="date" @change="load(0)"></label>
          <label>Jenis sinyal<BaseSelect v-model="selectedSignal" @change="load(0)" :options="[{ value: '', label: 'Semua sinyal' }, { value: 'BUY', label: 'BUY' }, { value: 'HOLD', label: 'HOLD' }, { value: 'SELL', label: 'SELL' }, { value: 'NO SIGNAL', label: 'NO SIGNAL' }]" /></label>
          <button class="intelligence-clear" type="button" :disabled="!selectedDate && !selectedSignal" @click="clearFilters">Reset filter</button>
        </div>

        <p v-if="state === 'loading'" class="intelligence-inline-state">Memperbarui data...</p>
        <div v-else-if="!rows.length" class="intelligence-empty">
          <strong>Belum ada sinyal untuk filter ini</strong>
          <p>Hasil akan muncul setelah pipeline nightly berjalan dan data tervalidasi tersimpan.</p>
        </div>
        <div v-else class="intelligence-table-wrap">
          <table>
            <thead><tr><th>Saham</th><th>Sinyal</th><th>Skor</th><th>Probabilitas / confidence</th><th>Tanggal data</th><th>Sumber</th><th>Alasan utama</th></tr></thead>
            <tbody>
              <tr v-for="item in rows" :key="`${item.symbol}-${item.source}`">
                <td class="ticker-cell">{{ item.symbol }}<small v-if="item.issuer_name">{{ item.issuer_name }}</small></td>
                <td><span class="signal-badge" :class="`signal-${item.signal.toLowerCase().replace(' ', '-')}`">{{ signalLabel(item.signal) }}</span></td>
                <td class="number-cell">{{ formatNumber(item.score) }}</td>
                <td class="number-cell">{{ item.confidence == null ? 'Belum dikalibrasi' : formatNumber(item.confidence) + '%' }}</td>
                <td>{{ formatDate(item.market_date) }}</td>
                <td><span class="source-label">{{ item.source }}</span></td>
                <td class="reason-cell">
                  <details>
                    <summary>{{ item.rationale?.[0] || 'Tidak ada alasan tersedia' }}</summary>
                    <div class="signal-detail">
                      <strong>Rasional</strong>
                      <ul><li v-for="reason in item.rationale || []" :key="reason">{{ reason }}</li></ul>
                      <strong>Catatan risiko</strong>
                      <ul><li v-for="risk in item.risk_notes || []" :key="risk">{{ risk }}</li></ul>
                      <section class="trading-plan-box">
                        <strong>Trading Plan · ATR 14</strong>
                        <p>Masukkan harga entry rencana untuk menghitung Stop Loss, Trailing Stop, dan Take Profit dari histori sumber ini.</p>
                        <div class="trading-plan-controls">
                          <input v-model="tradingInputs[tradingKey(item)]" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="Harga entry (Rp)" :aria-label="'Harga entry ' + item.symbol">
                          <input v-model="tradingPeaks[tradingKey(item)]" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="Peak harga (opsional)" :aria-label="'Peak harga ' + item.symbol">
                          <button type="button" :disabled="tradingLoading[tradingKey(item)]" @click="calculatePlan(item)">{{ tradingLoading[tradingKey(item)] ? 'Menghitung...' : 'Hitung level' }}</button>
                        </div>
                        <p v-if="tradingErrors[tradingKey(item)]" class="trading-plan-error" role="alert">{{ tradingErrors[tradingKey(item)] }}</p>
                        <div v-if="tradingPlans[tradingKey(item)]" class="trading-plan-levels">
                          <div><span>Entry</span><strong>Rp {{ formatNumber(tradingPlans[tradingKey(item)].entry_price) }}</strong></div>
                          <div><span>Stop Loss</span><strong class="plan-negative">Rp {{ formatNumber(tradingPlans[tradingKey(item)].stop_loss) }}</strong></div>
                          <div><span>Trailing Stop saat ini</span><strong>Rp {{ formatNumber(tradingPlans[tradingKey(item)].trailing_stop.current) }}</strong></div>
                          <div><span>Aktivasi trailing</span><strong>Rp {{ formatNumber(tradingPlans[tradingKey(item)].trailing_stop.activation_price) }}</strong></div>
                          <div><span>Take Profit 1 · 1.5R</span><strong class="plan-positive">Rp {{ formatNumber(tradingPlans[tradingKey(item)].take_profit.tp_1) }}</strong></div>
                          <div><span>Take Profit 2 · 2R</span><strong class="plan-positive">Rp {{ formatNumber(tradingPlans[tradingKey(item)].take_profit.tp_2) }}</strong></div>
                          <div><span>Take Profit 3 · 3R</span><strong class="plan-positive">Rp {{ formatNumber(tradingPlans[tradingKey(item)].take_profit.tp_3) }}</strong></div>
                          <div><span>ATR 14 · Risiko</span><strong>{{ formatNumber(tradingPlans[tradingKey(item)].atr_14) }} · {{ formatNumber(tradingPlans[tradingKey(item)].risk_percent) }}%</strong></div>
                        </div>
                        <small v-if="tradingPlans[tradingKey(item)]" class="trading-plan-disclaimer">{{ tradingPlans[tradingKey(item)].disclaimer }}</small>
                        <div v-if="tradingPlans[tradingKey(item)] && tradingCharts[tradingKey(item)]?.length" class="trading-plan-chart">
                          <strong>Level risiko pada grafik historis</strong>
                          <EquityCurve :points="tradingCharts[tradingKey(item)]" value-key="close_price" prefix="Rp " label="Grafik harga historis dengan level trading plan"
                            :reference-lines="[
                              { label: 'Entry', value: tradingPlans[tradingKey(item)].entry_price, kind: 'entry' },
                              { label: 'Stop Loss', value: tradingPlans[tradingKey(item)].stop_loss, kind: 'stop' },
                              { label: 'Trailing', value: tradingPlans[tradingKey(item)].trailing_stop.current, kind: 'trailing' },
                              { label: 'TP1', value: tradingPlans[tradingKey(item)].take_profit.tp_1, kind: 'target' },
                              { label: 'TP2', value: tradingPlans[tradingKey(item)].take_profit.tp_2, kind: 'target' },
                              { label: 'TP3', value: tradingPlans[tradingKey(item)].take_profit.tp_3, kind: 'target' }
                            ]" />
                        </div>
                      </section>
                      <small>Data {{ formatDate(item.market_date) }} · {{ item.data_status }} · Target trading belum ditentukan.</small>
                    </div>
                  </details>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <footer class="intelligence-pagination">
          <span>Halaman {{ Math.floor(offset / 200) + 1 }}</span>
          <div>
            <button type="button" :disabled="offset === 0 || state === 'loading'" @click="load(Math.max(0, offset - 200))">← Sebelumnya</button>
            <button type="button" :disabled="!hasMore || state === 'loading'" @click="load(offset + 200)">Berikutnya →</button>
          </div>
        </footer>
      </section>
      <p class="intelligence-disclaimer">Sinyal saat ini merupakan heuristik: skor teknikal/fundamental digabung dengan komponen sentimen judul berita berbobot 10% jika berita relevan tersedia. Tanpa berita, komponen tersebut tidak diimputasi. Sentimen bukan ML, analisis isi penuh, atau verifikasi fakta. Kondisi indeks/makro, likuiditas, aksi korporasi, dan kalender perdagangan resmi belum menjadi komponen skor. NO SIGNAL berarti prasyarat data belum terpenuhi, bukan rekomendasi untuk membeli atau menjual.</p>
    </template>
  </section>
</template>

<style scoped>
.quota-panel{margin:0 0 16px;padding:13px 15px;background:var(--surface);border:1px solid var(--line);border-radius:12px}
.quota-panel-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.quota-panel-heading h2{margin:0 0 3px;font-size:.9rem}.quota-panel-heading p{margin:0;color:var(--muted);font-size:.7rem}
.quota-local-label{padding:4px 7px;border-radius:6px;background:var(--app-bg);border:1px solid var(--line);color:var(--muted);font-size:.64rem}
.quota-content{margin-top:10px}.quota-numbers{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.quota-numbers strong{font-size:1.05rem;font-variant-numeric:tabular-nums}.quota-numbers strong small{font-size:.72rem;color:var(--muted);font-weight:500}.quota-numbers>span{font-size:.72rem;color:var(--muted)}
.quota-track{height:7px;margin-top:8px;border-radius:99px;overflow:hidden;background:var(--app-bg)}.quota-track span{display:block;height:100%;border-radius:inherit;background:var(--blue);transition:width .2s ease}
.quota-disclaimer{margin:7px 0 0;color:var(--muted);font-size:.64rem;line-height:1.45}
.coverage-panel{margin:0 0 16px;padding:15px;background:var(--surface);border:1px solid var(--line);border-radius:12px}
.coverage-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:12px}
.coverage-heading h2{margin:0 0 4px;font-size:.95rem}.coverage-heading p,.coverage-heading>span{margin:0;color:var(--muted);font-size:.72rem}
.coverage-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.coverage-metrics article{min-width:0;padding:10px;border:1px solid var(--line);border-radius:9px;background:var(--app-bg)}
.coverage-metrics span,.coverage-metrics small{display:block;color:var(--muted);font-size:.67rem;line-height:1.4}
.coverage-metrics strong{display:block;margin:5px 0;font-size:1.25rem;font-variant-numeric:tabular-nums}
.coverage-sources{margin-top:13px}.coverage-sources h3{margin:0 0 7px;font-size:.78rem}
.coverage-source-table{overflow-x:auto}.coverage-source-table table{width:100%;border-collapse:collapse;text-align:left;font-size:.7rem}
.coverage-source-table th,.coverage-source-table td{padding:8px 10px;border-top:1px solid var(--line);white-space:nowrap}
.coverage-source-table th{color:var(--muted);font-size:.65rem}
.coverage-note,.coverage-state{margin:10px 0 0;color:var(--muted);font-size:.68rem;line-height:1.5}
.intelligence-page{max-width:1440px;margin:0 auto;padding:clamp(18px,2.2vw,30px);color:var(--ink)}
.intelligence-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;margin-bottom:18px}
.intelligence-heading h1{font-size:clamp(1.55rem,2.2vw,2rem);letter-spacing:-.045em;margin:5px 0 7px}
.intelligence-intro{margin:0;color:var(--muted);font-size:.88rem;line-height:1.5;max-width:680px}
.intelligence-refresh{background:var(--blue);color:var(--button-text);border:1px solid var(--blue);border-radius:9px;padding:9px 14px;font-size:.82rem;font-weight:700;text-decoration:none;white-space:nowrap}
.intelligence-refresh:disabled{opacity:.55;cursor:wait}
.intelligence-config{display:flex;align-items:center;flex-wrap:wrap;gap:11px;padding:11px 14px;background:var(--surface);border:1px solid var(--line);border-radius:11px;color:var(--muted);font-size:.78rem;margin-bottom:16px}
.intelligence-config strong{color:var(--ink);font-weight:700}
.config-dot{width:7px;height:7px;border-radius:50%;background:#16a34a}
.config-separator{height:15px;width:1px;background:var(--line)}
.config-note{margin-left:auto;font-size:.72rem}
.intelligence-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin-bottom:16px}
.intelligence-kpis article{min-width:0;padding:13px 15px;background:var(--surface);border:1px solid var(--line);border-radius:12px}
.intelligence-kpis span{display:block;color:var(--muted);font-size:.72rem;font-weight:700;letter-spacing:.03em}
.intelligence-kpis strong{display:block;font-size:1.55rem;letter-spacing:-.04em;margin:6px 0 2px}
.intelligence-kpis small{display:block;color:var(--muted);font-size:.68rem;line-height:1.35}
.kpi-buy strong{color:#16a34a}.kpi-hold strong{color:#3b82f6}.kpi-sell strong{color:#dc2626}.kpi-none strong{color:var(--muted)}
.intelligence-panel{background:var(--surface);border:1px solid var(--line);border-radius:13px;overflow:hidden}
.intelligence-panel-head{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:17px 18px 12px}
.intelligence-panel-head h2{font-size:1rem;margin:0 0 4px;letter-spacing:-.025em}
.intelligence-panel-head p{margin:0;color:var(--muted);font-size:.76rem}
.intelligence-updated{color:var(--muted);font-size:.7rem;white-space:nowrap}
.intelligence-filters{display:flex;align-items:end;flex-wrap:wrap;gap:10px;padding:0 18px 14px}
.intelligence-filters label{display:grid;gap:5px;color:var(--muted);font-size:.7rem;font-weight:600}
.intelligence-filters input{height:34px;min-width:150px;padding:0 9px;border:1px solid var(--line);border-radius:7px;background:var(--surface);color:var(--ink);font-size:.78rem}
.intelligence-clear{height:34px;padding:0 10px;border:1px solid var(--line);border-radius:7px;color:var(--muted);font-size:.75rem;text-decoration:none}
.intelligence-clear:disabled{opacity:.4;cursor:not-allowed}
.intelligence-table-wrap{overflow-x:auto}
.intelligence-table-wrap table{width:100%;border-collapse:collapse;text-align:left;font-size:.76rem}
.intelligence-table-wrap th{padding:10px 12px;color:var(--muted);background:color-mix(in srgb,var(--surface) 88%,var(--app-bg));font-size:.66rem;font-weight:700;white-space:nowrap}
.intelligence-table-wrap td{padding:12px;border-top:1px solid var(--line);vertical-align:top}
.ticker-cell{font-weight:800;letter-spacing:.02em}.ticker-cell small{display:block;margin-top:3px;color:var(--muted);font-size:.65rem;font-weight:500;letter-spacing:0;line-height:1.35}.number-cell{font-variant-numeric:tabular-nums}
.signal-badge{display:inline-flex;padding:4px 8px;border-radius:999px;font-size:.66rem;font-weight:800;white-space:nowrap}
.signal-buy{background:rgba(22,163,74,.12);color:#16a34a}.signal-hold{background:rgba(59,130,246,.12);color:#3b82f6}.signal-sell{background:rgba(220,38,38,.12);color:#dc2626}.signal-no-signal{background:rgba(100,116,139,.12);color:var(--muted)}
.source-label{color:var(--muted);font-size:.7rem}
.reason-cell{min-width:230px;max-width:390px}
.reason-cell details summary{cursor:pointer;color:var(--ink);line-height:1.45}
.signal-detail{padding:10px 0 2px;color:var(--muted);font-size:.72rem;line-height:1.5}
.signal-detail strong{color:var(--ink)}.signal-detail ul{margin:4px 0 10px;padding-left:17px}.signal-detail small{font-size:.66rem}
.trading-plan-box{margin:12px 0;padding:11px;border:1px solid var(--line);border-radius:9px;background:var(--app-bg)}
.trading-plan-box>strong{font-size:.75rem}.trading-plan-box>p{margin:4px 0 9px;font-size:.68rem;color:var(--muted)}
.trading-plan-controls{display:flex;gap:7px;max-width:560px}.trading-plan-controls input{flex:1;min-width:0;width:0;height:33px;padding:0 9px;border:1px solid var(--line);border-radius:7px;background:var(--surface);color:var(--ink);font-size:.74rem}
.trading-plan-controls button{padding:0 11px;border:1px solid var(--blue);border-radius:7px;background:var(--blue);color:var(--button-text);font-size:.7rem;font-weight:700}.trading-plan-controls button:disabled{opacity:.55}
.trading-plan-error{color:var(--error)!important;font-size:.7rem!important}.trading-plan-levels{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin-top:10px}
.trading-plan-levels div{min-width:0;padding:8px;border:1px solid var(--line);border-radius:7px;background:var(--surface)}.trading-plan-levels span{display:block;color:var(--muted);font-size:.62rem}
.trading-plan-levels strong{display:block;margin-top:4px;font-size:.73rem;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.plan-negative{color:var(--error)}.plan-positive{color:#16a34a}
.trading-plan-disclaimer{display:block;margin-top:8px;color:var(--muted);line-height:1.45}.trading-plan-chart{margin-top:12px;padding-top:10px;border-top:1px solid var(--line)}.trading-plan-chart>strong{display:block;margin-bottom:7px;font-size:.7rem}@media(max-width:700px){.trading-plan-levels{grid-template-columns:repeat(2,minmax(0,1fr))}.trading-plan-controls{max-width:none}}
.intelligence-empty,.intelligence-state{display:grid;justify-items:center;text-align:center;gap:7px;padding:48px 18px;color:var(--muted)}
.intelligence-empty strong,.intelligence-state strong{color:var(--ink)}
.intelligence-empty p,.intelligence-state p{margin:0;font-size:.8rem}
.intelligence-inline-state{padding:16px 18px;color:var(--muted);font-size:.78rem}
.intelligence-pagination{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-top:1px solid var(--line);color:var(--muted);font-size:.72rem}.intelligence-pagination div{display:flex;gap:8px}.intelligence-pagination button{padding:6px 9px;border:1px solid var(--line);border-radius:7px;color:var(--ink);font-size:.72rem;text-decoration:none}.intelligence-pagination button:disabled{opacity:.4;cursor:not-allowed}.intelligence-disclaimer{margin:12px 2px 0;color:var(--muted);font-size:.7rem;line-height:1.5}
.intelligence-spinner{width:22px;height:22px;border:2px solid var(--line);border-top-color:var(--blue);border-radius:50%;animation:spin .8s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
@media(max-width:900px){.intelligence-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}.coverage-metrics{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:600px){.intelligence-page{padding:14px}.coverage-panel{padding:11px}.coverage-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.coverage-heading{flex-direction:column;gap:4px}.intelligence-heading{gap:10px}.intelligence-heading h1{font-size:1.45rem}.intelligence-intro{font-size:.78rem}.intelligence-refresh{padding:8px 10px;font-size:.72rem}.intelligence-config{gap:7px;padding:9px;font-size:.7rem}.config-note{width:100%;margin-left:14px}.intelligence-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.intelligence-kpis article{padding:10px}.intelligence-kpis strong{font-size:1.3rem}.intelligence-panel-head{align-items:flex-start;padding:14px}.intelligence-filters{padding:0 14px 12px}.intelligence-filters label{flex:1;min-width:130px}.intelligence-filters input,.intelligence-filters select{min-width:0;width:100%}.intelligence-table-wrap table{min-width:850px}}

.regime-panel{margin:18px 0;padding:18px;border:1px solid var(--line);border-radius:16px;background:var(--surface);color:var(--text)}
.regime-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px}
.regime-heading h2,.regime-sector-table h3{margin:0;font-size:15px}.regime-heading p,.regime-note{margin:5px 0 0;color:var(--muted);font-size:12px}.regime-heading>span{font-size:11px;color:var(--muted)}
.regime-summary{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px}
.regime-summary>div{min-width:0;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--app-bg)}
.regime-summary span,.regime-summary small{display:block;color:var(--muted);font-size:11px}.regime-summary strong{display:block;margin-top:6px;font-size:17px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.regime-summary small{margin-top:3px}
.regime-status strong{font-size:14px}.regime-bullish strong{color:var(--success,#16a34a)}.regime-bearish strong{color:var(--danger,#dc2626)}.regime-mixed strong{color:var(--warning,#d97706)}.regime-insufficient_data strong{color:var(--muted)}
.regime-sector-table{margin-top:16px}.regime-sector-table h3{margin-bottom:8px}
.regime-note{margin-top:12px;line-height:1.5}
@media(max-width:1100px){.regime-summary{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:640px){.regime-panel{padding:13px}.regime-summary{grid-template-columns:repeat(2,minmax(0,1fr))}.regime-heading{flex-direction:column}}

/* Selaraskan hierarki dan kepadatan dengan Dashboard tanpa menghapus panel analisis khusus. */
.intelligence-page{max-width:1500px;margin:0 auto;padding:4px 0 22px;color:var(--ink)}
.intelligence-heading{align-items:flex-start;gap:18px;margin:0 0 18px}
.intelligence-heading h1{font-size:clamp(1.65rem,2.3vw,2.15rem);line-height:1.15;letter-spacing:-.045em;margin:4px 0 6px}
.intelligence-intro{max-width:760px;margin:0;color:var(--muted);font-size:.82rem;line-height:1.45}
.intelligence-config{margin-bottom:14px;padding:10px 13px;border-radius:10px;font-size:.74rem}
.intelligence-kpis{gap:9px;margin-bottom:14px}
.intelligence-kpis article{padding:12px 14px;border-radius:10px}
.intelligence-panel,.regime-panel,.coverage-panel,.quota-panel{border-radius:12px}
.intelligence-panel-head{padding:15px 16px 11px}
.intelligence-panel-head h2,.regime-heading h2{font-size:.98rem;letter-spacing:-.02em}
.intelligence-panel-head p,.regime-heading p{font-size:.75rem;line-height:1.45}
.intelligence-refresh{border-radius:8px;padding:8px 13px;font-size:.78rem}
.regime-panel{margin:14px 0;padding:16px;border-radius:12px}
.regime-summary{gap:8px}
.regime-summary>div{padding:10px;border-radius:9px}
@media(max-width:639px){
 .intelligence-page{padding:4px 0 18px}
 .intelligence-heading{flex-direction:column;align-items:flex-start;gap:10px}
 .intelligence-heading h1{font-size:1.4rem}
 .intelligence-refresh{align-self:flex-start}
 .intelligence-config{gap:7px;padding:9px;font-size:.7rem}
 .intelligence-panel-head{padding:13px}
 .regime-panel{padding:13px}
}
</style>
