<script setup>
import { onMounted, reactive, ref } from 'vue'
import BaseSelect from '../components/BaseSelect.vue'
import { runScreener } from '../services/screener'
import { getMarketSources } from '../services/market'
import { useSessionStore } from '../stores/session'

const form = reactive({
  source: '',
  strategy: 'trend_following',
  min_rsi: '',
  max_rsi: '',
  close_above_sma20: false,
  sma20_above_sma50: false,
  macd_bullish: false,
  breakout_20: false,
  min_volume_ratio: '',
})
const applied = ref(null)
const after = ref('')
const previous = ref([])
const result = ref(null)
const state = ref('idle')
const error = ref('')
const sources = ref([])
const session = useSessionStore()
onMounted(async () => {
  await session.loadTheme()
  try { sources.value = await getMarketSources('prices') } catch { sources.value = [] }
  const preferred = session.sourcePreferences.price_source
  if (preferred && sources.value.some(item => item.id === preferred)) form.source = preferred
})

const descriptions = {
  trend_following: 'Close di atas SMA 20, SMA 20 di atas SMA 50, dan MACD line di atas signal',
  momentum: 'RSI 14 berada pada 50–70 dan MACD histogram positif',
  breakout: 'Close terakhir menembus high tertinggi 20 sesi sebelumnya',
  volume_spike: 'Volume terakhir minimal 2 kali rata-rata 20 sesi sebelumnya',
  custom: 'Gabungkan kriteria indikator yang tersedia. Kriteria yang tidak dicentang tidak digunakan.',
}

function buildPayload() {
  const payload = { source: form.source.trim(), strategy: form.strategy, after: '' }
  if (form.strategy === 'custom') {
    const custom = {
      close_above_sma20: form.close_above_sma20,
      sma20_above_sma50: form.sma20_above_sma50,
      macd_bullish: form.macd_bullish,
      breakout_20: form.breakout_20,
    }
    if (form.min_rsi !== '') custom.min_rsi = form.min_rsi
    if (form.max_rsi !== '') custom.max_rsi = form.max_rsi
    if (form.min_volume_ratio !== '') custom.min_volume_ratio = form.min_volume_ratio
    payload.custom = custom
  }
  return payload
}

async function execute(reset = false) {
  if (reset) {
    if (form.strategy === 'custom') {
      const hasCustomFilter = form.min_rsi !== '' || form.max_rsi !== '' || form.min_volume_ratio !== '' ||
        form.close_above_sma20 || form.sma20_above_sma50 || form.macd_bullish || form.breakout_20
      if (!hasCustomFilter) {
        applied.value = null
        result.value = null
        state.value = 'error'
        error.value = 'Pilih minimal satu kriteria untuk Custom Screener.'
        return
      }
      if (form.min_rsi !== '' && form.max_rsi !== '' && Number(form.min_rsi) > Number(form.max_rsi)) {
        applied.value = null
        result.value = null
        state.value = 'error'
        error.value = 'RSI minimum tidak boleh melebihi RSI maksimum.'
        return
      }
    }
    applied.value = buildPayload()
    after.value = ''
    previous.value = []
  }
  if (!applied.value) return
  state.value = 'loading'
  error.value = ''
  try {
    result.value = await runScreener({ ...applied.value, after: after.value })
    state.value = 'ready'
  } catch (err) {
    error.value = err.message || 'Gagal menjalankan screener'
    state.value = err.status === 403 ? 'denied' : 'error'
  }
}

function next() {
  if (!result.value?.meta?.next_cursor || state.value === 'loading') return
  previous.value.push(after.value)
  after.value = result.value.meta.next_cursor
  execute()
}

function back() {
  if (!previous.value.length || state.value === 'loading') return
  after.value = previous.value.pop() ?? ''
  execute()
}

function time(value) {
  if (!value) return '—'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return '—'
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta',
  }).format(parsed) + ' WIB'
}

function display(value) {
  return value === null || value === undefined ? '—' : value
}
</script>

<template>
  <section>
    <header class="page-heading">
      <div>
        <p class="eyebrow">FILTER INDIKATOR TERSIMPAN</p>
        <h1>Stock Screener</h1>
        <p class="intro">Temukan saham berdasarkan indikator OHLCV historis yang sudah dihitung dan disimpan di database. Screener tidak mengunduh data provider saat pencarian dan hasilnya bukan rekomendasi investasi.</p>
      </div>
    </header>

    <section class="panel">
      <h2>Strategi screener</h2>
      <form @submit.prevent="execute(true)">
        <fieldset class="form-grid account-form" :disabled="state === 'loading'">
          <label>Sumber data
            <BaseSelect v-model="form.source" :required="true" :options="[{ value: '', label: 'Pilih sumber harga', disabled: true }, ...sources.map(item => ({ value: item.id, label: `${item.label} (${item.records} data)` }))]" />
          </label>
          <label>Preset strategi
            <BaseSelect v-model="form.strategy" :options="[{ value: 'trend_following', label: 'Trend Following' }, { value: 'momentum', label: 'Momentum' }, { value: 'breakout', label: 'Breakout' }, { value: 'volume_spike', label: 'Volume Spike' }, { value: 'custom', label: 'Custom Screener' }]" />
          </label>
        </fieldset>
        <p class="intro">{{ descriptions[form.strategy] }}</p>

        <fieldset v-if="form.strategy === 'custom'" class="form-grid account-form" :disabled="state === 'loading'">
          <label>RSI minimum (opsional)
            <input v-model="form.min_rsi" type="number" min="0" max="100" step="0.01" placeholder="Tidak dibatasi">
          </label>
          <label>RSI maksimum (opsional)
            <input v-model="form.max_rsi" type="number" min="0" max="100" step="0.01" placeholder="Tidak dibatasi">
          </label>
          <label>Volume minimal (kali rata-rata)
            <input v-model="form.min_volume_ratio" type="number" min="0" max="100" step="0.01" placeholder="Tidak dibatasi">
          </label>
          <label><input v-model="form.close_above_sma20" type="checkbox"> Close di atas SMA 20</label>
          <label><input v-model="form.sma20_above_sma50" type="checkbox"> SMA 20 di atas SMA 50</label>
          <label><input v-model="form.macd_bullish" type="checkbox"> MACD bullish</label>
          <label><input v-model="form.breakout_20" type="checkbox"> Breakout 20 sesi</label>
        </fieldset>

        <button class="action" type="submit" :disabled="state === 'loading'">Jalankan Screener</button>
      </form>
    </section>

    <section class="panel">
      <h2>Hasil</h2>
      <p v-if="state === 'idle'">Pilih sumber dan strategi, lalu jalankan screener.</p>
      <p v-else-if="state === 'loading'">Memuat snapshot indikator...</p>
      <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat data pasar.</p>
      <p v-else-if="state === 'error'" role="alert">{{ error }} <button v-if="applied" type="button" @click="execute()">Coba lagi</button></p>
      <template v-else>
        <p>{{ result.meta.matched }} saham cocok dari {{ result.meta.processed }} simbol pada batch ini. Strategi: {{ result.meta.strategy }}. Sumber: {{ applied.source }}.</p>
        <p v-if="!result.data.length">Belum ada saham yang memenuhi kriteria pada batch ini. Data OHLCV yang belum tersedia tidak dianggap memenuhi kriteria.</p>
        <div v-else class="market-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Simbol</th><th>Close</th><th>RSI 14</th><th>SMA 20</th><th>SMA 50</th>
                <th>MACD Hist.</th><th>High 20S</th><th>Volume x</th><th>Tanggal pasar</th><th>Timestamp sumber</th><th>Diimpor</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in result.data" :key="row.symbol">
                <td>{{ row.symbol }}</td><td>{{ display(row.close_price) }}</td><td>{{ display(row.rsi_14) }}</td>
                <td>{{ display(row.sma_20) }}</td><td>{{ display(row.sma_50) }}</td><td>{{ display(row.macd_histogram) }}</td>
                <td>{{ display(row.previous_20_high) }}</td><td>{{ display(row.volume_ratio_20) }}</td>
                <td>{{ row.market_date }}</td><td>{{ time(row.source_timestamp) }}</td><td>{{ time(row.fetched_at) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="favorite-pagination">
          <button type="button" v-if="previous.length" :disabled="state === 'loading'" @click="back">Sebelumnya</button>
          <button type="button" v-if="result.meta.next_cursor" :disabled="state === 'loading'" @click="next">Batch berikutnya</button>
        </div>
      </template>
    </section>
    <section class="panel">
      <h2>Ketersediaan data</h2>
      <p>Trend Following dan Momentum membutuhkan histori harga yang cukup. Breakout membutuhkan high 20 sesi sebelumnya. Volume Spike membutuhkan volume sesi terbaru dan 20 sesi sebelumnya. Jika CSV hanya berisi close, dua strategi terakhir tidak akan mengembalikan hasil sampai OHLCV diimpor.</p>
      <p>Setelah migrasi screener diterapkan, impor baru otomatis memperbarui snapshot indikator. Untuk data lama, jalankan perintah rebuild indikator satu kali. Migrasi belum dijalankan otomatis oleh aplikasi.</p>
    </section>
  </section>
</template>
