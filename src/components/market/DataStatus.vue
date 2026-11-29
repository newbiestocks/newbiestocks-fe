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
function providerStatus(value) {
  if (value === 'ok') return 'Berhasil'
  if (value === 'failed') return 'Gagal'
  if (value === 'running') return 'Sedang berjalan'
  return value || 'Belum pernah'
}
onMounted(load)
</script>
<template>
  <section data-v-ui-e11efe83 class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]"><h2 data-v-ui-e11efe83>Status data</h2><p data-v-ui-e11efe83>Waktu di bawah menunjukkan kapan catatan disimpan, bukan waktu harga realtime.</p><p data-v-ui-e11efe83 v-if="state === 'loading'">Memuat status...</p><p data-v-ui-e11efe83 v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat status data.</p><p data-v-ui-e11efe83 v-else-if="state === 'error'" role="alert">{{ error }} <button data-v-ui-e11efe83 @click="load">Coba lagi</button></p><dl data-v-ui-e11efe83 v-else class="data-status grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-[14px] m-[0]"><div data-v-ui-e11efe83><dt data-v-ui-e11efe83>Harga historis</dt><dd data-v-ui-e11efe83>{{ time(status.latest_import.market) }}</dd></div><div data-v-ui-e11efe83><dt data-v-ui-e11efe83>Fundamental</dt><dd data-v-ui-e11efe83>{{ time(status.latest_import.fundamental) }}</dd></div><div data-v-ui-e11efe83><dt data-v-ui-e11efe83>Kalender</dt><dd data-v-ui-e11efe83>{{ time(status.latest_import.calendar) }}</dd></div><div data-v-ui-e11efe83 v-for="provider in status.providers || []" :key="provider.provider"><dt data-v-ui-e11efe83>{{ provider.provider }}</dt><dd data-v-ui-e11efe83 :class="'provider-status-' + provider.status">{{ providerStatus(provider.status) }}<template v-if="provider.last_success"> · {{ time(provider.last_success) }}</template><small data-v-ui-e11efe83 v-if="provider.last_attempt">Percobaan terakhir {{ time(provider.last_attempt) }}</small></dd></div>
      <div data-v-ui-e11efe83 v-if="!status.providers?.length"><dt data-v-ui-e11efe83>Status provider</dt><dd data-v-ui-e11efe83>Belum ada sinkronisasi provider yang tercatat.</dd></div></dl></section>
</template>
