<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { getCalendar } from '../services/calendar'

function localDate(offsetDays = 0) {
  const date = new Date(Date.now() + offsetDays * 86400000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}
const filters = reactive({ start: localDate(-90), end: localDate(90), type: 'all', search: '' })
const applied = ref({ ...filters })
const rows = ref([])
const offset = ref(0)
const state = ref('loading')
const error = ref('')
const pageSize = 100

const categories = [
  { id: 'dividend', label: 'Dividen', pattern: /dividen|dividend|cum div|ex div/i },
  { id: 'rights', label: 'HMETD / Rights', pattern: /hmetd|rights issue|right offering|penawaran umum terbatas/i },
  { id: 'split', label: 'Stock Split', pattern: /stock split|reverse split|pemecahan saham|penggabungan saham/i },
  { id: 'warrant', label: 'Waran', pattern: /waran|warrant/i },
  { id: 'listing', label: 'Listing / Delisting', pattern: /ipo|listing|delisting|pencatatan saham tambahan|saham tambahan/i },
  { id: 'meeting', label: 'RUPS', pattern: /rups|rupslb|rapat umum pemegang saham/i },
  { id: 'bond', label: 'Obligasi', pattern: /jatuh tempo obligasi|sukuk|obligasi korporasi/i },
  { id: 'other', label: 'Aksi lainnya', pattern: /merger|penggabungan usaha|akuisisi|tender offer|buyback|pembelian kembali|bonus saham/i },
]

function categoryOf(item) {
  const title = String(item.title || '')
  return categories.find(category => category.pattern.test(title)) || null
}

const visibleRows = computed(() => rows.value.filter(item => {
  const category = categoryOf(item)
  if (!category) return false
  if (applied.value.type !== 'all' && category.id !== applied.value.type) return false
  const query = applied.value.search.trim().toLowerCase()
  return !query || [item.title, item.region, item.source].some(value => String(value || '').toLowerCase().includes(query))
}))

async function load(reset = false) {
  if (reset) {
    applied.value = { ...filters }
    offset.value = 0
  }
  state.value = 'loading'
  error.value = ''
  try {
    rows.value = await getCalendar(applied.value, offset.value, pageSize).then(result => result.data || [])
    state.value = 'ready'
  } catch (err) {
    error.value = err instanceof RangeError ? 'Tanggal tidak valid.' : (err.message || 'Data aksi korporasi tidak dapat dimuat.')
    state.value = err.status === 403 ? 'denied' : 'error'
  }
}

function label(item) {
  return categoryOf(item)?.label || 'Lainnya'
}
function time(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(date)
}
function safeLink(value) {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : ''
  } catch { return '' }
}
onMounted(() => load(true))
</script>

<template>
  <section class="corporate-actions-page">
    <header class="page-heading">
      <div>
        <p class="eyebrow">AKSI EMITEN</p>
        <h1>Corporate Action</h1>
        <p class="intro">Pantau peristiwa perusahaan yang sudah diimpor ke kalender aplikasi, dengan tautan sumber untuk pemeriksaan lebih lanjut.</p>
      </div>
      <a class="corporate-source-link" href="https://www.idx.co.id/id/perusahaan-tercatat/aksi-korporasi" target="_blank" rel="noopener noreferrer">Sumber resmi BEI ↗</a>
    </header>

    <section class="panel">
      <h2>Filter aksi korporasi</h2>
      <form class="form-grid corporate-filters" @submit.prevent="load(true)">
        <label>Dari tanggal<input v-model="filters.start" type="date" :max="filters.end || undefined"></label>
        <label>Sampai tanggal<input v-model="filters.end" type="date" :min="filters.start || undefined"></label>
        <label>Jenis aksi
          <select v-model="filters.type">
            <option value="all">Semua jenis</option>
            <option v-for="category in categories" :key="category.id" :value="category.id">{{ category.label }}</option>
          </select>
        </label>
        <label>Cari emiten / peristiwa<input v-model="filters.search" maxlength="100" placeholder="Nama emiten atau kata kunci"></label>
        <button class="action" type="submit" :disabled="state === 'loading'">Terapkan filter</button>
      </form>
      <p class="corporate-provenance">Data hanya berasal dari kalender yang sudah tersimpan di backend. Klasifikasi jenis aksi dilakukan berdasarkan judul peristiwa; setiap sumber dan tanggal impor ditampilkan agar dapat diverifikasi. Halaman ini tidak mengarang cum date, ex date, rasio, atau nilai yang tidak tersedia.</p>
      <p v-if="state === 'loading'">Memuat data peristiwa...</p>
      <p v-else-if="state === 'denied'" role="alert">Akun ini tidak memiliki izin melihat kalender perusahaan.</p>
      <p v-else-if="state === 'error'" role="alert">{{ error }} <button type="button" @click="load()">Coba lagi</button></p>
      <template v-else>
        <div class="corporate-summary">
          <article><span>Data kalender pada halaman</span><strong>{{ rows.length }}</strong></article>
          <article><span>Aksi yang cocok dengan filter</span><strong>{{ visibleRows.length }}</strong></article>
        </div>
        <p v-if="!visibleRows.length">Tidak ada aksi korporasi terdeteksi pada data kalender di halaman ini. Periksa sumber resmi BEI untuk informasi terbaru.</p>
        <div v-else class="market-table-wrap">
          <table>
            <thead><tr><th>Tanggal</th><th>Jenis</th><th>Peristiwa / Emiten</th><th>Wilayah</th><th>Sumber</th><th>Waktu impor</th></tr></thead>
            <tbody>
              <tr v-for="item in visibleRows" :key="item.id">
                <td>{{ time(item.scheduled_at) }}</td>
                <td><span class="corporate-type">{{ label(item) }}</span></td>
                <td>{{ item.title }}</td>
                <td>{{ item.region || '—' }}</td>
                <td><a v-if="safeLink(item.source_url)" :href="safeLink(item.source_url)" target="_blank" rel="noopener noreferrer">{{ item.source || 'Buka sumber' }} ↗</a><span v-else>{{ item.source || 'Tidak tersedia' }}</span></td>
                <td>{{ time(item.fetched_at) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="favorite-pagination">
          <button v-if="offset > 0" type="button" @click="offset = Math.max(0, offset - pageSize); load()">Sebelumnya</button>
          <button v-if="rows.length === pageSize" type="button" @click="offset += pageSize; load()">Berikutnya</button>
        </div>
      </template>
    </section>
  </section>
</template>

<style scoped>
.corporate-actions-page .page-heading{align-items:center}
.corporate-source-link{flex:none;padding:8px 11px;border:1px solid var(--line);border-radius:8px;color:var(--blue);font-size:.76rem;font-weight:700;text-decoration:none}
.corporate-filters{align-items:end}
.corporate-filters label{display:grid;gap:6px;min-width:150px;flex:1;color:var(--muted);font-size:.76rem;font-weight:650}
.corporate-filters input,.corporate-filters select{width:100%;min-height:38px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);font:inherit}
.corporate-provenance{margin:14px 0;padding:10px 12px;border-left:3px solid var(--blue);background:var(--app-bg);color:var(--muted);font-size:.74rem;line-height:1.5}
.corporate-error{color:var(--error)}
.corporate-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0}
.corporate-summary article{padding:12px;border:1px solid var(--line);border-radius:9px;background:var(--app-bg)}
.corporate-summary span{display:block;color:var(--muted);font-size:.7rem}
.corporate-summary strong{display:block;margin-top:5px;font-size:1.1rem;font-variant-numeric:tabular-nums}
.corporate-type{display:inline-flex;padding:4px 8px;border:1px solid var(--line);border-radius:99px;color:var(--muted);font-size:.68rem;white-space:nowrap}
@media(max-width:700px){.corporate-actions-page .page-heading{align-items:flex-start}.corporate-summary{grid-template-columns:1fr}}
</style>
