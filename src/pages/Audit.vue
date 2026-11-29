<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
import BasePagination from '../components/BasePagination.vue'
import BaseSelect from '../components/BaseSelect.vue'
import { ChevronDown } from 'lucide-vue-next'
import { onActivated, onMounted, reactive, ref } from 'vue'
import { admin } from '../services/admin'
const rows = ref([]), offset = ref(0), pageSize = ref(10), total = ref(null)
const state = ref('idle'), error = ref('')
const expanded = ref(null)
const detailLabels = { category: 'Jenis aktivitas', method: 'Metode', path: 'Endpoint', status_code: 'Status HTTP', outcome: 'Hasil', duration_ms: 'Durasi', resource_ids: 'ID data', before: 'Sebelum', after: 'Sesudah', role: 'Role', reason: 'Alasan' }
function detailValue(key, value) {
  if (value === null || value === undefined) return '-'
  if (key === 'duration_ms') return `${value} ms`
  if (key === 'outcome') return value === 'success' ? 'Berhasil' : value === 'failure' ? 'Gagal' : value
  if (key === 'category') return categories.find(item => item.value === value)?.label || value
  return typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value)
}
const filters = reactive({ method: '' }), applied = ref({})
const methods = ['', 'GET', 'POST', 'PUT', 'UPDATE', 'DELETE'].map(value => ({ value, label: value || 'Semua metode' }))
const categories = [
  { value: '', label: 'Semua aktivitas' }, { value: 'read', label: 'Ambil / lihat data' },
  { value: 'create', label: 'Tambah data' }, { value: 'update', label: 'Ubah data' },
  { value: 'delete', label: 'Hapus data' }, { value: 'process', label: 'Impor / proses data' },
  { value: 'access', label: 'Akses akun' },
]
const labels = { audit_retention: 'Pembersihan audit lama', assign_roles: 'Ubah role pengguna', set_permissions: 'Ubah permission role', bootstrap_super_admin: 'Tetapkan Super Admin', user_status: 'Ubah status akun', review_issuer_classification: 'Review klasifikasi sektor' }
const modules = { auth: 'Akun', market: 'Data pasar', stocks: 'Data saham', screener: 'Screener', 'market-intelligence': 'Market Intelligence', portfolios: 'Portofolio', paper: 'Latihan Trading', news: 'Berita', calendar: 'Kalender ekonomi', users: 'Pengguna', roles: 'Role', permissions: 'Permission', settings: 'Pengaturan', favorites: 'Daftar pantauan', backtests: 'Backtest', models: 'Model', notifications: 'Notifikasi', 'notification-settings': 'Notifikasi' }
function activity(row) {
  if (labels[row.action]) return labels[row.action]
  if (row.action !== 'request_activity') return row.action
  const category = categories.find(item => item.value === row.details?.category)?.label || 'Aktivitas'
  const resource = row.details?.path?.replace(/^\/api\/v1\//, '').split('/')[0]
  return category + ' - ' + (modules[resource] || resource || 'Aplikasi')
}
function result(row) { return row.details?.outcome === 'failure' || Number(row.details?.status_code) >= 400 ? 'Gagal' : 'Berhasil' }
function toggleDetails(id) { expanded.value = expanded.value === id ? null : id }
function target(row) { return row.target_email || row.details?.path || row.details?.role || '-' }
function time(value) {
  const date = new Date(value)
  return value && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(date) + ' WIB' : '-'
}
async function load(reset = false) {
  if (state.value === 'loading') return
  if (reset) { applied.value = { ...filters }; offset.value = 0 }
  state.value = 'loading'; error.value = ''; expanded.value = null
  try {
    const response = await admin.auditPage(applied.value, offset.value, pageSize.value)
    rows.value = response.data
    total.value = Number.isInteger(response.meta?.total) ? response.meta.total : null
    state.value = 'ready'
  } catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
function changePage(value) { if (state.value === 'loading') return; offset.value = value; load() }
function changeSize(value) { if (state.value === 'loading') return; pageSize.value = value; offset.value = 0; load() }
onMounted(() => load(true))
onActivated(() => load())
</script>
<template>
  <section class="market-data-page min-w-0">
    <header class="page-heading">
      <div><p class="eyebrow">ADMINISTRASI</p><h1>Audit Trail</h1><p class="intro">Jejak aktivitas pengguna, pengambilan data, dan perubahan melalui aplikasi.</p></div>
      <BaseButton variant="primary" type="button" :disabled="state === 'loading'" @click="load()">{{ state === 'loading' ? 'Memuat...' : 'Perbarui' }}</BaseButton>
    </header>
    <GlobalNotification />
    <section class="panel min-w-0 bg-(--surface) [border:1px_solid_var(--line)]" aria-labelledby="audit-history-title">
      <div class="market-panel-heading"><p class="eyebrow">RIWAYAT AKTIVITAS</p><h2 id="audit-history-title">Audit Trail</h2><p class="intro">Catatan disimpan selama 90 hari. Klik baris untuk melihat rincian.</p></div>
      <form class="market-table-filters" @submit.prevent="load(true)">
        <fieldset class="flex flex-wrap items-end gap-3 border-0 p-0 m-0 min-w-0" :disabled="state === 'loading'">
          <label class="grid gap-1.5 w-[180px] max-w-full min-w-0 text-(--muted)">Metode<BaseSelect v-model="filters.method" :options="methods" :searchable="false" :disabled="state === 'loading'" /></label>
          <BaseButton variant="primary" type="submit">Tampilkan</BaseButton>
        </fieldset>
      </form>
      <p v-if="state === 'loading'" role="status">Memuat Audit Trail...</p>
      <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat Audit Trail.</p>
      <p v-else-if="state === 'error'" role="alert">{{ error }} <BaseButton type="button" @click="load()">Coba lagi</BaseButton></p>
      <template v-else>
        <p v-if="!rows.length">Tidak ada aktivitas yang sesuai dengan filter.</p>
        <div v-else class="market-table-wrap min-w-0 max-w-full overflow-x-auto" role="region" aria-label="Audit Trail" tabindex="0">
          <table>
            <thead><tr><th scope="col">Waktu (WIB)</th><th scope="col">Aktivitas</th><th scope="col">Pengguna</th><th scope="col">Target</th><th scope="col">Hasil</th></tr></thead>
            <tbody>
              <template v-for="row in rows" :key="row.id">
              <tr tabindex="0" class="cursor-pointer hover:bg-(--accent-soft) focus-visible:outline-2 focus-visible:outline-(--blue) focus-visible:outline-offset-[-2px]" :aria-expanded="expanded === row.id" :aria-controls="expanded === row.id ? 'audit-detail-' + row.id : undefined" @click="toggleDetails(row.id)" @keydown.enter="toggleDetails(row.id)" @keydown.space.prevent="toggleDetails(row.id)">
                <td>{{ time(row.created_at) }}</td><td>{{ activity(row) }}</td><td>{{ row.actor_email || 'Tanpa sesi' }}</td><td>{{ target(row) }}</td>
                <td><span class="flex items-center justify-between gap-4"><span><span :class="result(row) === 'Gagal' ? 'text-(--error)' : 'text-(--teal)'">{{ result(row) }}</span><span v-if="row.details?.status_code"> ({{ row.details.status_code }})</span></span><ChevronDown :size="14" class="shrink-0" :class="{ 'rotate-180': expanded === row.id }" aria-hidden="true" /></span></td>
              </tr>
              <tr v-if="expanded === row.id" :id="'audit-detail-' + row.id">
                <td colspan="5" class="whitespace-normal! bg-(--app-bg)">
                  <dl v-if="Object.keys(row.details || {}).length" class="m-0 grid min-w-0 grid-cols-1 gap-4 p-2 sm:grid-cols-2 xl:grid-cols-3">
                    <div v-for="(value, key) in row.details" :key="key" class="min-w-0">
                      <dt class="mb-1 font-semibold text-(--muted)">{{ detailLabels[key] || key }}</dt>
                      <dd class="m-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{{ detailValue(key, value) }}</dd>
                    </div>
                  </dl>
                  <p v-else class="m-0">Tidak ada rincian tambahan.</p>
                </td>
              </tr>
              </template>
            </tbody>
          </table>
        </div>
        <BasePagination v-if="rows.length || offset" :offset="offset" :page-size="pageSize" :total="total" :has-more="rows.length === pageSize" :disabled="state === 'loading'" label="Halaman Audit Trail" @change="changePage" @size-change="changeSize" />
      </template>
    </section>
  </section>
</template>
