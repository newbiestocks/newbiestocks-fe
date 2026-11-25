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
function time(value) { return value ? new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(new Date(value)) + ' WIB' : 'Belum ada data' }
onMounted(load)
</script>
<template>
  <section class="panel"><h2>Status data</h2><p>Waktu di bawah menunjukkan kapan catatan disimpan, bukan waktu harga realtime.</p><p v-if="state === 'loading'">Memuat status...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat status data.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load">Coba lagi</button></p><dl v-else class="data-status"><div><dt>Harga historis</dt><dd>{{ time(status.latest_import.market) }}</dd></div><div><dt>Fundamental</dt><dd>{{ time(status.latest_import.fundamental) }}</dd></div><div><dt>Kalender</dt><dd>{{ time(status.latest_import.calendar) }}</dd></div><div><dt>Sinkronisasi GDELT</dt><dd>{{ status.gdelt ? (status.gdelt.status === 'ok' ? 'Berhasil' : status.gdelt.status === 'failed' ? 'Gagal' : 'Sedang berjalan') : 'Belum pernah' }}<template v-if="status.gdelt?.last_success"> - {{ time(status.gdelt.last_success) }}</template></dd></div></dl></section>
</template>
