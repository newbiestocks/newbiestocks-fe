<script setup>
// Semua tanggal ditampilkan di Asia/Jakarta dan bersumber dari data impor.
import { onMounted, reactive, ref } from 'vue'
import { getCalendar } from '../services/calendar'
const filters = reactive({start:'',end:''}), applied = ref({}), rows = ref([]), offset = ref(0), state = ref('loading'), error = ref('')
const levels = {low:'Rendah',medium:'Sedang',high:'Tinggi'}
async function load(reset = false) {
  if (reset) { applied.value = {...filters}; offset.value = 0 }
  state.value = 'loading'; error.value = ''
  try { const result = await getCalendar(applied.value, offset.value); rows.value = result.data; state.value = 'ready' }
  catch (err) { error.value = err instanceof RangeError ? 'Tanggal tidak valid' : err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
function time(value) { return new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(new Date(value)) + ' WIB' }
function safeLink(value) { try { const url = new URL(value); return ['http:','https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '' } catch { return '' } }
onMounted(() => load(true))
</script>
<template>
  <section>
    <header class="page-heading">
      <div>
        <p class="eyebrow">PERISTIWA</p>
        <h1>Kalender ekonomi</h1>
        <p class="intro">Jadwal dari data impor; waktu dan perubahan acara perlu diperiksa kembali ke sumber.</p>
      </div>
    </header><section class="panel"><h2>Jadwal peristiwa</h2><p>Default: 90 hari ke depan. Filter tanggal mengikuti WIB dan tanggal akhir disertakan. Tingkat kepentingan berasal dari data impor, bukan penilaian otomatis.</p><form @submit.prevent="load(true)"><fieldset class="form-grid account-form" :disabled="state === 'loading'"><label>Dari tanggal<input v-model="filters.start" type="date"></label><label>Sampai tanggal<input v-model="filters.end" type="date"></label><button class="action">Tampilkan</button></fieldset></form><p v-if="state === 'loading'">Memuat kalender...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat kalender.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load()">Coba lagi</button></p><template v-else><p v-if="!rows.length">Belum ada peristiwa pada rentang ini.</p><div v-else class="market-table-wrap"><table><thead><tr><th>Jadwal (WIB)</th><th>Peristiwa</th><th>Wilayah</th><th>Kepentingan</th><th>Sumber</th><th>Diimpor</th></tr></thead><tbody><tr v-for="item in rows" :key="item.id"><td>{{ time(item.scheduled_at) }}</td><td>{{ item.title }}</td><td>{{ item.region }}</td><td>{{ levels[item.importance] }}</td><td><a v-if="safeLink(item.source_url)" :href="safeLink(item.source_url)" target="_blank" rel="noopener noreferrer">{{ item.source }}</a><span v-else>{{ item.source }}</span></td><td>{{ time(item.fetched_at) }}</td></tr></tbody></table></div><div class="favorite-pagination"><button v-if="offset > 0" @click="offset -= 20; load()">Sebelumnya</button><button v-if="rows.length === 20" @click="offset += 20; load()">Berikutnya</button></div></template></section></section></template>
