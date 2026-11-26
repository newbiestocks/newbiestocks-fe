<script setup>
// Waktu impor berbeda dari waktu asli data dan bukan indikasi realtime.
import { onMounted, ref } from 'vue'
import { getDataStatus } from '../../services/system'
const status = ref(null), state = ref('loading'), error = ref('')
async function load() {
  state.value = 'loading'; error.value = ''
  try { status.value = await getDataStatus(); state.value = 'ready' }
  catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
function time(value) {
  if (!value) return 'Belum ada data'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(date) + ' WIB'
}
function providerStatus(value) {
  if (value === 'ok') return 'Berhasil'
  if (value === 'failed') return 'Gagal'
  if (value === 'running') return 'Sedang berjalan'
  if (typeof value === 'string' && /<<<<<<<|=======|>>>>>>>/.test(value)) return 'Status tidak valid'
  if (value === null || value === undefined || value === '') return 'Belum pernah'
  return 'Status tidak valid'
}
onMounted(load)
</script>
<template>
  <section class="panel"><h2>Status data</h2><p>Waktu di bawah menunjukkan kapan catatan disimpan, bukan waktu harga realtime.</p><p v-if="state === 'loading'">Memuat status...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat status data.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load">Coba lagi</button></p><dl v-else class="data-status"><div><dt>Harga historis</dt><dd>{{ time(status.latest_import.market) }}</dd></div><div><dt>Fundamental</dt><dd>{{ time(status.latest_import.fundamental) }}</dd></div><div><dt>Kalender</dt><dd>{{ time(status.latest_import.calendar) }}</dd></div><div v-for="provider in status.providers || []" :key="provider.provider"><dt>{{ provider.provider }}</dt><dd :class="'provider-status-' + provider.status">{{ providerStatus(provider.status) }}<template v-if="provider.last_success"> · {{ time(provider.last_success) }}</template><small v-if="provider.last_attempt">Percobaan terakhir {{ time(provider.last_attempt) }}</small></dd></div>
      <div v-if="!status.providers?.length"><dt>Status provider</dt><dd>Belum ada sinkronisasi provider yang tercatat.</dd></div></dl></section>
</template>

<style scoped>
.data-status dd small{display:block;margin-top:4px;color:var(--muted);font-size:.67rem;line-height:1.4}
.provider-status-ok{color:#16a34a}
.provider-status-failed{color:var(--error)}
.provider-status-running{color:#d97706}
</style>
