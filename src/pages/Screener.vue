<script setup>
// Screener hanya menyaring indikator historis, bukan memberi rekomendasi.
import { reactive, ref } from 'vue'
import { runScreener } from '../services/screener'
const form = reactive({ source:'', trend:'any', min_rsi:'0', max_rsi:'100' })
const applied = ref(null), after = ref(''), previous = ref([]), result = ref(null), state = ref('idle'), error = ref('')
async function execute(reset = false) {
  if (reset) { applied.value = { ...form, source:form.source.trim() }; after.value = ''; previous.value = [] }
  state.value = 'loading'; error.value = ''
  try { result.value = await runScreener({ ...applied.value, after:after.value }); state.value = 'ready' }
  catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
function next() { previous.value.push(after.value); after.value = result.value.meta.next_cursor; execute() }
function back() { after.value = previous.value.pop() ?? ''; execute() }
function time(value) { return new Intl.DateTimeFormat('id-ID', { dateStyle:'medium', timeStyle:'short', timeZone:'Asia/Jakarta' }).format(new Date(value)) + ' WIB' }
</script>
<template>
  <section><p class="eyebrow">FILTER HISTORIS</p><h1>Screener</h1><p class="intro">Saring indikator dari satu sumber data yang telah diimpor. Hasil bukan rekomendasi investasi.</p><section class="panel"><h2>Filter</h2><p>Setiap batch memeriksa maksimal 25 simbol menurut abjad. RSI memakai 14 observasi perubahan; tren membandingkan SMA 5 dan SMA 20. Simbol dengan histori tidak cukup dilewati.</p><form @submit.prevent="execute(true)"><fieldset class="form-grid account-form" :disabled="state === 'loading'"><label>Sumber data<input v-model="form.source" maxlength="100" required></label><label>Tren SMA<select v-model="form.trend"><option value="any">Semua</option><option value="above">SMA 5 di atas SMA 20</option><option value="below">SMA 5 di bawah SMA 20</option></select></label><label>RSI minimum<input v-model="form.min_rsi" inputmode="decimal" required></label><label>RSI maksimum<input v-model="form.max_rsi" inputmode="decimal" required></label><button class="action">Jalankan filter</button></fieldset></form></section>
  <section class="panel"><h2>Hasil filter</h2><p v-if="state === 'idle'">Masukkan sumber dan jalankan filter.</p><p v-else-if="state === 'loading'">Memeriksa data historis...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat data pasar.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="execute()">Coba lagi</button></p><template v-else><p>Diproses {{ result.meta.processed }} simbol; {{ result.meta.insufficient }} tidak cukup data. Sumber: {{ applied.source }}. Data bersifat historis.</p><p v-if="!result.data.length">Tidak ada hasil yang memenuhi filter pada batch ini.</p><div v-else class="market-table-wrap"><table><thead><tr><th>Simbol</th><th>RSI 14</th><th>SMA 5</th><th>SMA 20</th><th>Tanggal pasar</th><th>Waktu sumber</th><th>Diimpor</th></tr></thead><tbody><tr v-for="row in result.data" :key="row.symbol"><td>{{ row.symbol }}</td><td>{{ row.rsi_14 }}</td><td>{{ row.sma_5 ?? 'Tidak cukup data' }}</td><td>{{ row.sma_20 ?? 'Tidak cukup data' }}</td><td>{{ row.latest_date }}</td><td>{{ time(row.source_timestamp) }}</td><td>{{ time(row.fetched_at) }}</td></tr></tbody></table></div><div class="favorite-pagination"><button v-if="previous.length" @click="back">Sebelumnya</button><button v-if="result.meta.next_cursor" @click="next">Batch berikutnya</button></div></template></section></section></template>
