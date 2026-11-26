<script setup>
// Hanya tampilkan observasi yang sudah tersedia dan diimpor pada waktu acuan.
import { onMounted, reactive, ref } from 'vue'
import BaseSelect from '../components/BaseSelect.vue'
import { getFundamentals, getFundamentalSummary, getFundamentalScore, getMarketSources } from '../services/market'
import { useSessionStore } from '../stores/session'
const form = reactive({symbol:'',source:'',as_of:''}), applied = ref(null), rows = ref([]), summary = ref(null), scoreResult = ref(null), sources = ref([]), offset = ref(0), state = ref('idle'), error = ref('')
const session = useSessionStore()
onMounted(async () => {
  await session.loadTheme()
  try { sources.value = await getMarketSources('fundamentals') } catch { sources.value = [] }
  const preferred = session.sourcePreferences.fundamental_source
  if (preferred && sources.value.some(item => item.id === preferred)) form.source = preferred
})
async function load(reset = false) {
  if (reset) { applied.value = {...form, symbol:form.symbol.trim().toUpperCase(), source:form.source.trim()}; offset.value = 0 }
  state.value = 'loading'; error.value = ''
  try { const [items, latest, scoring] = await Promise.all([getFundamentals(applied.value.symbol, applied.value, offset.value), getFundamentalSummary(applied.value.symbol, applied.value), getFundamentalScore(applied.value.symbol, applied.value)]); rows.value = items; summary.value = latest; scoreResult.value = scoring; state.value = 'ready' }
  catch (err) { error.value = err instanceof RangeError ? 'Waktu acuan tidak valid' : err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
function time(value) { return new Intl.DateTimeFormat('id-ID', {dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(new Date(value)) + ' WIB' }
function safeLink(value) { try { const url = new URL(value); return ['http:','https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '' } catch { return '' } }
</script>
<template>
  <section>
    <header class="page-heading">
      <div>
        <p class="eyebrow">DATA LAPORAN</p>
        <h1>Fundamental</h1>
        <p class="intro">Lihat metrik yang diimpor beserta periode dan sumbernya. Nilai belum diverifikasi secara otomatis.</p>
      </div>
    </header><section class="panel"><h2>Cari metrik</h2><p>Waktu acuan menggunakan WIB. Tanpa waktu acuan, hasil memakai data yang sudah diimpor sampai sekarang. Data yang diimpor belakangan tidak dianggap tersedia pada tanggal sebelumnya.</p><form @submit.prevent="load(true)"><fieldset class="form-grid account-form" :disabled="state === 'loading'"><label>Simbol<input v-model="form.symbol" maxlength="16" pattern="[A-Za-z0-9.^-]{1,16}" required></label><label>Sumber<BaseSelect v-model="form.source" :options="[{ value: '', label: 'Semua sumber' }, ...sources.map(item => ({ value: item.id, label: `${item.label} (${item.records} data)` }))]" /></label><label>Waktu acuan (WIB)<input v-model="form.as_of" type="datetime-local"></label><button class="action">Cari</button></fieldset></form><p v-if="state === 'idle'">Masukkan simbol untuk mencari.</p><p v-else-if="state === 'loading'">Memuat fundamental...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat data.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load()">Coba lagi</button></p><template v-else>
 <section v-if="scoreResult?.scores?.length" class="panel"><h2>Skor fundamental (heuristik)</h2><p>Skor dihitung terpisah per sumber dan periode fiskal terbaru agar rasio dari periode laporan berbeda tidak tercampur. Ini bukan sinyal BUY/HOLD/SELL dan belum disesuaikan dengan sektor.</p><article v-for="item in scoreResult.scores" :key="'score:' + item.source" class="panel"><h3>{{ item.source }} · Periode {{ item.fiscal_period }}</h3><p v-if="item.score !== null"><strong>{{ item.score }}/100</strong> — {{ item.assessment }} · Cakupan kategori {{ item.coverage_percent }}%</p><p v-else>Data belum cukup: minimal dua kategori harus tersedia. Skor tidak dipaksakan.</p><div class="market-table-wrap"><table><thead><tr><th>Kategori</th><th>Status</th><th>Poin</th><th>Bobot</th></tr></thead><tbody><tr v-for="(category, name) in item.categories" :key="name"><td>{{ name }}</td><td>{{ category.status === 'available' ? 'Tersedia' : 'Belum tersedia' }}</td><td>{{ category.score ?? '—' }}</td><td>{{ category.weight }}</td></tr></tbody></table></div><ul><li v-for="caveat in item.caveats" :key="caveat">{{ caveat }}</li></ul></article></section><section v-else-if="scoreResult" class="panel"><h2>Skor fundamental</h2><p>Belum ada sumber dengan metrik fundamental yang dapat dinilai. Impor data laporan yang valid terlebih dahulu.</p></section>
 <section v-if="summary?.metrics?.length" class="panel"><h2>Ringkasan metrik terbaru</h2><p>Setiap metrik menampilkan periode fiskal terakhir yang sudah tersedia dari sumbernya pada waktu acuan. Periode antar-metrik dapat berbeda.</p><div class="market-table-wrap"><table><thead><tr><th>Metrik</th><th>Nilai</th><th>Unit</th><th>Periode</th><th>Sumber</th><th>Tersedia</th></tr></thead><tbody><tr v-for="item in summary.metrics" :key="'summary:' + item.metric + ':' + item.source"><td>{{ item.metric }}</td><td>{{ item.value }}</td><td>{{ item.unit }}</td><td>{{ item.fiscal_period }}</td><td><a v-if="safeLink(item.source_url)" :href="safeLink(item.source_url)" target="_blank" rel="noopener noreferrer">{{ item.source }}</a><span v-else>{{ item.source }}</span></td><td>{{ time(item.available_at) }}</td></tr></tbody></table></div></section>
 <p v-if="!rows.length">Tidak ada data historis untuk filter dan waktu acuan ini.</p><div v-else class="market-table-wrap"><table><thead><tr><th>Simbol</th><th>Periode fiskal</th><th>Metrik</th><th>Nilai</th><th>Unit</th><th>Sumber</th><th>Tersedia</th><th>Diimpor</th></tr></thead><tbody><tr v-for="row in rows" :key="row.symbol + ':' + row.fiscal_period + ':' + row.metric + ':' + row.source"><td>{{ row.symbol }}</td><td>{{ row.fiscal_period }}</td><td>{{ row.metric }}</td><td>{{ row.value }}</td><td>{{ row.unit }}</td><td><a v-if="safeLink(row.source_url)" :href="safeLink(row.source_url)" target="_blank" rel="noopener noreferrer">{{ row.source }}</a><span v-else>{{ row.source }}</span></td><td>{{ time(row.available_at) }}</td><td>{{ time(row.fetched_at) }}</td></tr></tbody></table></div><div class="favorite-pagination"><button v-if="offset > 0" @click="offset -= 20; load()">Sebelumnya</button><button v-if="rows.length === 20" @click="offset += 20; load()">Berikutnya</button></div></template></section></section></template>
