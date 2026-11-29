<script setup>
import { computed, onActivated, onMounted, ref } from 'vue'
import { getDataStatus } from '../../services/system'
import { dataMaintenanceTasks } from '../../shared/dataMaintenance'
import { canOpenPage } from '../../shared/pagePermissions'
import { useSessionStore } from '../../stores/session'
const session = useSessionStore()
const status = ref(null), state = ref('idle'), error = ref('')
const busy = ref(false)
const tasks = computed(() => dataMaintenanceTasks(status.value))
const attention = computed(() => tasks.value.filter(item => item.needsAction).length)
async function load() {
  if (busy.value) return
  busy.value = true
  if (!status.value) state.value = 'loading'
  error.value = ''
  try { status.value = await getDataStatus(); state.value = 'ready' }
  catch (err) {
    error.value = err.message
    if (err.status === 403) { status.value = null; state.value = 'denied' }
    else if (!status.value) state.value = 'error'
  } finally { busy.value = false }
}
function time(value) {
  return value && !Number.isNaN(new Date(value).getTime()) ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(value)) + ' WIB' : 'Belum tercatat'
}
function date(value) {
  if (!value) return 'Belum tersedia'
  const parsed = new Date(value + 'T00:00:00Z')
  return Number.isNaN(parsed.getTime()) ? 'Belum tersedia' : new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'UTC' }).format(parsed)
}
const tones = { ready: 'text-(--teal)', attention: 'text-(--blue)', error: 'text-(--error)', muted: 'text-(--muted)' }
defineExpose({ load })
onMounted(load)
onActivated(load)
</script>
<template>
  <section class="panel min-w-0 max-w-full m-0 p-[14px] rounded-[8px] bg-(--surface) [border:1px_solid_var(--line)]" aria-labelledby="daily-data-status-title">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="market-panel-heading"><p class="eyebrow">PEMBARUAN DATA</p><h2 id="daily-data-status-title">Data yang perlu diperbarui</h2><p class="intro">Periksa impor dan pengambilan data sebelum menggunakan analisis.</p></div>
      <BaseButton type="button" :disabled="busy" @click="load">{{ busy ? 'Memeriksa...' : 'Periksa status' }}</BaseButton>
    </div>
    <p v-if="state === 'idle' || state === 'loading'" role="status">Memeriksa pembaruan data...</p>
    <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat status data.</p>
    <p v-else-if="state === 'error'" role="alert">{{ error }} <BaseButton type="button" @click="load">Coba lagi</BaseButton></p>
    <template v-else-if="state === 'ready' && status">
      <p v-if="error" role="alert">{{ error }} Data sebelumnya tetap ditampilkan.</p>
      <p role="status">{{ attention ? `${attention} sumber / proses perlu ditindaklanjuti.` : tasks.length ? 'Tidak ada pembaruan harian yang tertunda pada pemeriksaan ini.' : 'Status pembaruan belum dapat ditentukan.' }}</p>
      <div v-if="tasks.length" class="market-table-wrap min-w-0 max-w-full overflow-x-auto" role="region" aria-label="Pembaruan sumber data" tabindex="0">
        <table>
          <thead><tr><th scope="col">Menu / data</th><th scope="col">Frekuensi</th><th scope="col">Status</th><th scope="col">Tanggal data terakhir</th><th scope="col">Pembaruan berhasil terakhir</th><th scope="col">Tindak lanjut</th></tr></thead>
          <tbody>
            <tr v-for="item in tasks" :key="item.key">
              <td><strong>{{ item.name }}</strong><small class="block text-(--muted)">{{ item.source }}</small></td>
              <td>{{ item.frequency }}</td>
              <td :class="tones[item.tone]">{{ item.status }}</td>
              <td>{{ date(item.latestDate) }}</td>
              <td>{{ time(item.lastChecked || item.lastImport) }}</td>
              <td class="whitespace-normal! min-w-[220px]">
                <RouterLink v-if="item.path && canOpenPage(session, item.path)" :to="item.path" class="inline-flex items-center font-semibold text-(--blue) no-underline hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--blue)">{{ item.manage && !session.can(item.manage) ? 'Lihat menu' : item.action }}</RouterLink>
                <span v-else>{{ item.path ? 'Akses menu tidak tersedia' : item.action }}</span>
                <small class="block max-w-[360px] mt-1 text-(--muted)">{{ item.note }}<template v-if="item.manage && !session.can(item.manage)"> Pembaruan memerlukan operator dengan izin yang sesuai.</template></small>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else>Rincian pembaruan belum tersedia. Coba periksa kembali.</p>
      <p class="mb-0">Diperiksa {{ time(status.checked_at) }}. Tanggal data berbeda dari waktu data disimpan; keberadaan tanggal belum memastikan seluruh saham lengkap.</p>
    </template>
  </section>
</template>
