<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
import BasePagination from '../components/BasePagination.vue'
import MarketDatePicker from '../components/market/MarketDatePicker.vue'
// Waktu ditampilkan di WIB; jadwal tanpa jam tetap berupa tanggal sumber.
import { onMounted, reactive, ref } from 'vue'
import { getCalendar, syncCalendar } from '../services/calendar'
import { useSessionStore } from '../stores/session'
import { notify } from '../shared/notifications'
const session = useSessionStore()
const syncing = ref(false)
async function fetchSchedule() {
  if (syncing.value) return
  syncing.value = true
  try {
    const result = await syncCalendar()
    await load(true)
    notify('success','Jadwal berhasil diperbarui',`${result.processed} jadwal diperiksa: ${result.inserted} baru, ${result.updated} diperbarui.`)
  } catch (err) {
    notify(err.status === 429 ? 'warning' : 'error','Jadwal belum dapat diambil',err.message || 'Coba lagi beberapa saat.')
  } finally { syncing.value = false }
}
function scheduleParts(item) {
  const knownTime = Boolean(item.scheduled_at)
  const value = knownTime ? item.scheduled_at : item.scheduled_date ? `${item.scheduled_date}T00:00:00Z` : ''
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) return { date: '\u2014', clock: 'Jadwal belum tersedia' }
  const zone = knownTime ? 'Asia/Jakarta' : 'UTC'
  return {
    date: new Intl.DateTimeFormat('id-ID',{dateStyle:'long',timeZone:zone}).format(date),
    clock: knownTime ? new Intl.DateTimeFormat('id-ID',{timeStyle:'short',timeZone:zone}).format(date) + ' WIB' : 'Jam belum diumumkan',
  }
}
function schedule(item) {
  const parts = scheduleParts(item)
  return `${parts.date} \u2014 ${parts.clock}`
}

const filters = reactive({start:'',end:''}), applied = ref({}), rows = ref([]), offset = ref(0), state = ref('loading'), error = ref('')
const totalRows = ref(null), pageSize = ref(10)
const pageSizes = [10, 20, 25, 50, 100]
const levels = {low:'Rendah',medium:'Sedang',high:'Tinggi'}
async function load(reset = false) {
  if (reset) { applied.value = {...filters}; offset.value = 0 }
  state.value = 'loading'; error.value = ''
  try { const result = await getCalendar(applied.value, offset.value, pageSize.value); rows.value = result.data; totalRows.value = Number.isInteger(result.meta?.total) && result.meta.total >= 0 ? result.meta.total : null; state.value = 'ready' }
  catch (err) { error.value = err instanceof RangeError ? 'Tanggal tidak valid' : err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
async function changePage(nextOffset) {
  if (syncing.value || state.value === 'loading') return
  offset.value = nextOffset
  await load()
}
async function changePageSize(value) {
  if (syncing.value || state.value === 'loading' || !pageSizes.includes(value)) return
  pageSize.value = value
  offset.value = 0
  await load()
}
function time(value) { if (!value || Number.isNaN(new Date(value).getTime())) return '\u2014'; return new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(new Date(value)) + ' WIB' }
function safeLink(value) { try { const url = new URL(value); return ['http:','https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '' } catch { return '' } }
onMounted(() => load(true))
</script>
<template>
  <section class="market-data-page min-w-0">
    <header class="page-heading">
      <div>
        <p class="eyebrow">PERISTIWA</p>
        <h1>Kalender ekonomi</h1>
        <p class="intro">Jadwal RDG Bank Indonesia dari sumber resmi dan peristiwa yang diimpor.</p>
      </div>
      <BaseButton v-if="session.can('role.manage')" variant="primary" type="button" :disabled="syncing || state === 'loading'" @click="fetchSchedule">{{ syncing ? 'Mengambil jadwal...' : 'Ambil jadwal terbaru' }}</BaseButton>
    </header>
    <GlobalNotification />
    <section class="panel min-w-0 bg-(--surface) [border:1px_solid_var(--line)] rounded-[8px] p-[14px] m-[0] max-w-full" aria-labelledby="calendar-events-title">
      <div class="market-panel-heading">
      <h2 id="calendar-events-title">Jadwal peristiwa</h2>
      <p class="intro">Secara default, kalender menampilkan jadwal 90 hari ke depan. Pilih rentang tanggal untuk melihat jadwal lainnya.</p>
      </div>
      <form class="market-table-filters" @submit.prevent="load(true)">
        <fieldset class="form-grid account-form flex flex-wrap [align-items:end] gap-[12px] [border:0] p-[0] m-[0] min-w-[0]" :disabled="state === 'loading' || syncing">
          <label>Dari tanggal<MarketDatePicker v-model="filters.start" label="Dari tanggal" :disabled="state === 'loading' || syncing" /></label>
          <label>Sampai tanggal<MarketDatePicker v-model="filters.end" label="Sampai tanggal" :disabled="state === 'loading' || syncing" /></label>
          <BaseButton variant="primary" class="action">Tampilkan</BaseButton>
        </fieldset>
      </form>
      <p v-if="state === 'loading'" role="status">Memuat kalender...</p>
      <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat kalender.</p>
      <p v-else-if="state === 'error'" role="alert">{{ error }} <BaseButton @click="load()">Coba lagi</BaseButton></p>
      <template v-else>
        <p v-if="!rows.length">Belum ada peristiwa pada rentang ini.</p>
        <div v-else class="market-table-wrap min-w-0 max-w-full overflow-x-auto" role="region" aria-label="Jadwal peristiwa ekonomi" tabindex="0">
          <table>
            <thead>
              <tr>
                <th scope="col">Jadwal (WIB)</th>
                <th scope="col">Peristiwa</th>
                <th scope="col">Wilayah</th>
                <th scope="col">Kepentingan</th>
                <th scope="col">Sumber</th>
                <th scope="col">Diimpor</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in rows" :key="item.id">
                <td>
                  <span class="calendar-schedule">
                    <span>{{ scheduleParts(item).date }}</span>
                    <span aria-hidden="true">&mdash;</span>
                    <span>{{ scheduleParts(item).clock }}</span>
                  </span>
                </td>
                <td>{{ item.title }}</td>
                <td>{{ item.region }}</td>
                <td>{{ levels[item.importance] || '\u2014' }}</td>
                <td>
                  <a v-if="safeLink(item.source_url)" :href="safeLink(item.source_url)" target="_blank" rel="noopener noreferrer">{{ item.source === 'bi.calendar.rdg' ? 'Bank Indonesia' : item.source }}</a>
                  <span v-else>{{ item.source === 'bi.calendar.rdg' ? 'Bank Indonesia' : item.source }}</span>
                </td>
                <td>{{ time(item.fetched_at) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <BasePagination v-if="rows.length || offset" :offset="offset" :page-size="pageSize" :page-sizes="pageSizes" :total="totalRows" :has-more="rows.length === pageSize" :disabled="syncing || state === 'loading'" label="Halaman kalender ekonomi" @change="changePage" @size-change="changePageSize" />
      </template>
    </section>
  </section>
</template>
