<script setup>
import { onMounted, reactive, ref } from 'vue'
import BaseSelect from '../components/BaseSelect.vue'
import { compareMarketSources, getMarketSources } from '../services/market'
import { useSessionStore } from '../stores/session'

const session = useSessionStore()
const form = reactive({ symbol: '', source_a: '', source_b: '', start: '', end: '' })
const sources = ref([])
const result = ref(null)
const state = ref('loading')
const error = ref('')

onMounted(async () => {
  await session.loadTheme()
  try {
    sources.value = await getMarketSources('prices')
    const preferred = session.sourcePreferences.price_source
    const first = preferred && sources.value.some(item => item.id === preferred)
      ? preferred
      : sources.value[0]?.id || ''
    const second = sources.value.find(item => item.id !== first)?.id || ''
    form.source_a = first
    form.source_b = second
    state.value = 'idle'
  } catch (err) {
    error.value = err.message || 'Daftar sumber tidak dapat dimuat'
    state.value = 'error'
  }
})

async function compare() {
  error.value = ''
  result.value = null
  if (form.source_a === form.source_b) {
    error.value = 'Pilih dua sumber yang berbeda.'
    state.value = 'error'
    return
  }
  if (form.start && form.end && form.start > form.end) {
    error.value = 'Tanggal awal tidak boleh melebihi tanggal akhir.'
    state.value = 'error'
    return
  }
  state.value = 'loading'
  try {
    result.value = await compareMarketSources(form.symbol.trim().toUpperCase(), form)
    state.value = 'ready'
  } catch (err) {
    error.value = err.message || 'Perbandingan sumber gagal dimuat'
    state.value = err.status === 403 ? 'denied' : 'error'
  }
}

function number(value, suffix = '') {
  if (value === null || value === undefined || value === '') return '—'
  const parsed = Number(value)
  return Number.isFinite(parsed)
    ? new Intl.NumberFormat('id-ID', { maximumFractionDigits: 4 }).format(parsed) + suffix
    : '—'
}

function time(value) {
  if (!value) return '—'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return '—'
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta',
  }).format(parsed) + ' WIB'
}
</script>

<template>
  <section>
    <header class="page-heading">
      <div>
        <p class="eyebrow">KUALITAS DAN PROVENANCE</p>
        <h1>Perbandingan Sumber Data</h1>
        <p class="intro">Bandingkan penutupan dari dua provider pada tanggal perdagangan yang sama. Halaman ini membaca data yang sudah tersimpan dan tidak mengirim request ke provider.</p>
      </div>
    </header>

    <section class="panel">
      <h2>Parameter perbandingan</h2>
      <form @submit.prevent="compare">
        <fieldset class="form-grid account-form" :disabled="state === 'loading'">
          <label>Simbol saham
            <input v-model="form.symbol" maxlength="16" pattern="[A-Za-z0-9.^-]{1,16}" placeholder="BBCA" required>
          </label>
          <label>Sumber A
            <BaseSelect v-model="form.source_a" :required="true" :options="[{ value: '', label: 'Pilih sumber pertama', disabled: true }, ...sources.map(item => ({ value: item.id, label: `${item.label} · ${item.records} observasi` }))]" />
          </label>
          <label>Sumber B
            <BaseSelect v-model="form.source_b" :required="true" :options="[{ value: '', label: 'Pilih sumber kedua', disabled: true }, ...sources.map(item => ({ value: item.id, label: `${item.label} · ${item.records} observasi`, disabled: item.id === form.source_a }))]" />
          </label>
          <label>Dari tanggal
            <input v-model="form.start" type="date">
          </label>
          <label>Sampai tanggal
            <input v-model="form.end" type="date">
          </label>
          <button class="action" type="submit" :disabled="sources.length < 2">Bandingkan</button>
        </fieldset>
      </form>
      <p v-if="sources.length < 2">Perbandingan memerlukan minimal dua sumber harga yang sudah memiliki data tersimpan.</p>
    </section>

    <section class="panel">
      <h2>Hasil perbandingan</h2>
      <p v-if="state === 'loading'">Memuat data yang tersimpan...</p>
      <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat data pasar.</p>
      <p v-else-if="state === 'error'" role="alert">{{ error }}</p>
      <template v-else-if="result">
        <p>{{ result.symbol }} · {{ result.source_a }} dibandingkan dengan {{ result.source_b }} · {{ result.start || 'awal data' }} s.d. {{ result.end || 'terbaru' }}</p>
        <div class="form-grid">
          <article class="panel">
            <h3>Tanggal cocok</h3>
            <strong>{{ number(result.summary.matched_sessions, ' sesi') }}</strong>
          </article>
          <article class="panel">
            <h3>Hanya sumber A</h3>
            <strong>{{ number(result.summary.only_a_sessions, ' sesi') }}</strong>
          </article>
          <article class="panel">
            <h3>Hanya sumber B</h3>
            <strong>{{ number(result.summary.only_b_sessions, ' sesi') }}</strong>
          </article>
          <article class="panel">
            <h3>Rata-rata selisih</h3>
            <strong>{{ number(result.summary.average_difference_percent, '%') }}</strong>
          </article>
          <article class="panel">
            <h3>Selisih maksimum</h3>
            <strong>{{ number(result.summary.maximum_difference_percent, '%') }}</strong>
          </article>
        </div>
        <p v-if="!result.comparisons.length">Tidak ada observasi untuk simbol dan rentang tanggal tersebut.</p>
        <div v-else class="market-table-wrap">
          <table>
            <thead>
              <tr><th>Tanggal</th><th>Close A</th><th>Close B</th><th>Selisih</th><th>Selisih %</th><th>Ketersediaan</th><th>Diimpor A</th><th>Diimpor B</th></tr>
            </thead>
            <tbody>
              <tr v-for="row in result.comparisons" :key="row.market_date">
                <td>{{ row.market_date }}</td>
                <td>{{ number(row.close_a) }}</td>
                <td>{{ number(row.close_b) }}</td>
                <td>{{ number(row.absolute_difference) }}</td>
                <td>{{ number(row.difference_percent, '%') }}</td>
                <td>{{ row.match_status === 'matched' ? 'Keduanya tersedia' : row.match_status === 'only_a' ? 'Hanya A' : 'Hanya B' }}</td>
                <td>{{ time(row.fetched_a) }}</td>
                <td>{{ time(row.fetched_b) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="result.returned === result.limit">Menampilkan maksimal {{ result.limit }} tanggal terbaru. Ringkasan jumlah sesi dan selisih dihitung atas seluruh rentang yang dipilih.</p>
      </template>
      <p v-else>Masukkan simbol dan pilih dua sumber untuk memulai.</p>
    </section>

    <section class="panel">
      <h2>Catatan interpretasi</h2>
      <p>Selisih dihitung hanya pada tanggal yang sama, menggunakan persentase terhadap rata-rata absolut kedua harga. Tanggal yang hanya ada di satu sumber ditampilkan terpisah dan tidak diperlakukan sebagai harga nol.</p>
      <p>Selisih bukan otomatis berarti salah satu provider keliru. Basis penyesuaian corporate action, cakupan, waktu publikasi, dan metodologi provider dapat berbeda atau belum diketahui. Jangan merata-ratakan harga antar-sumber atau memakai hasil ini sebagai sinyal transaksi tanpa verifikasi tambahan.</p>
    </section>
  </section>
</template>
