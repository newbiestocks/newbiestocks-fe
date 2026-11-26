<script setup>
import { onMounted, ref } from 'vue'
import { getBeiEodSummary } from '../../services/market'

const rows = ref([])
const state = ref('loading')
const error = ref('')

function number(value) {
  if (value == null || value === '') return '—'
  const parsed = Number(value)
  return Number.isFinite(parsed) ? new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(parsed) : '—'
}
function money(value) {
  return value == null ? '—' : `Rp ${number(value)}`
}
function timestamp(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('id-ID', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(date)
}
async function load() {
  state.value = 'loading'
  error.value = ''
  try {
    rows.value = await getBeiEodSummary({ limit: 12 })
    state.value = rows.value.length ? 'ready' : 'empty'
  } catch (err) {
    error.value = err.message || 'Ringkasan BEI belum dapat dimuat.'
    state.value = [401, 403].includes(err.status) ? 'denied' : 'error'
  }
}
onMounted(load)
</script>

<template>
  <section class="bei-eod-card" aria-labelledby="bei-eod-heading">
    <header class="bei-eod-head">
      <div>
        <h2 id="bei-eod-heading">Ringkasan Saham BEI</h2>
        <p>Ringkasan perdagangan harian dari file BEI yang telah diimpor. Bukan feed realtime atau tick intraday.</p>
      </div>
      <div class="bei-eod-actions"><span class="bei-eod-source">BEI EOD</span><button type="button" class="bei-eod-refresh" :disabled="state === 'loading'" @click="load">{{ state === 'loading' ? 'Memuat...' : 'Perbarui' }}</button></div>
    </header>
    <p v-if="state === 'loading'" class="bei-eod-muted">Memuat ringkasan BEI...</p>
    <p v-else-if="state === 'denied'" class="bei-eod-error" role="alert">Anda tidak memiliki izin melihat data pasar.</p>
    <div v-else-if="state === 'error'" class="bei-eod-error" role="alert">{{ error }} <button type="button" @click="load">Coba lagi</button></div>
    <p v-else-if="state === 'empty'" class="bei-eod-muted">Belum ada file ringkasan BEI yang diimpor.</p>
    <div v-else class="bei-eod-table-wrap">
      <table>
        <thead><tr><th>Emiten</th><th>Tanggal</th><th>Penutupan</th><th>Tertinggi</th><th>Terendah</th><th>Perubahan</th><th>Volume</th><th>Nilai Transaksi</th><th>Frekuensi</th><th>Diimpor (WIB)</th></tr></thead>
        <tbody>
          <tr v-for="row in rows" :key="row.symbol + ':' + row.market_date">
            <td><strong>{{ row.symbol }}</strong></td>
            <td>{{ row.market_date }}</td>
            <td>{{ money(row.close_price) }}</td>
            <td>{{ money(row.high_price) }}</td>
            <td>{{ money(row.low_price) }}</td>
            <td>{{ number(row.change_value) }}</td>
            <td>{{ number(row.volume) }}</td>
            <td>{{ money(row.transaction_value) }}</td>
            <td>{{ number(row.frequency) }}</td>
            <td>{{ timestamp(row.fetched_at) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.bei-eod-card{grid-column:1/-1;min-width:0;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:16px}
.bei-eod-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:12px}
.bei-eod-head h2{font-size:.98rem;margin:0 0 4px}
.bei-eod-head p,.bei-eod-muted{font-size:.76rem;line-height:1.45;color:var(--muted);margin:0}
.bei-eod-actions{display:flex;align-items:center;gap:8px;flex:none}.bei-eod-refresh{font-size:.68rem;color:var(--blue);border:1px solid var(--line);border-radius:7px;padding:4px 8px;text-decoration:none}.bei-eod-refresh:disabled{opacity:.55;cursor:wait}.bei-eod-source{font-size:.68rem;font-weight:750;color:var(--blue);background:var(--accent-soft);padding:4px 8px;border-radius:7px;white-space:nowrap}
.bei-eod-table-wrap{overflow-x:auto;max-width:100%}
.bei-eod-table-wrap table{width:100%;border-collapse:collapse;white-space:nowrap;font-size:.74rem}
.bei-eod-table-wrap th,.bei-eod-table-wrap td{text-align:right;padding:8px 10px;border-bottom:1px solid var(--line);font-variant-numeric:tabular-nums}
.bei-eod-table-wrap th:first-child,.bei-eod-table-wrap td:first-child{text-align:left}
.bei-eod-table-wrap th{color:var(--muted);font-weight:650}
.bei-eod-error{font-size:.78rem;color:var(--error)}
.bei-eod-error button{margin-left:6px}
@media(max-width:680px){.bei-eod-card{padding:12px}}
</style>
