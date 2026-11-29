<script setup>
// Setiap akun memilih sendiri apakah ingin menerima notifikasi baru.
import { onMounted, ref } from 'vue'
import { notificationSettings } from '../../services/notifications'
import { confirmAction } from '../../shared/alert'
const state = ref('loading'), enabled = ref(false), busy = ref(false), error = ref('')
async function load() {
  state.value = 'loading'; error.value = ''
  try { enabled.value = (await notificationSettings.get()).in_app_enabled; state.value = 'ready' }
  catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
async function toggle() {
  const next = !enabled.value
  const answer = await confirmAction(next ? 'Aktifkan notifikasi?' : 'Matikan notifikasi?', next ? 'Notifikasi dalam aplikasi akan dibuat untuk aktivitas yang didukung.' : 'Notifikasi baru tidak akan dibuat; riwayat tetap tersimpan.', next ? 'Ya, aktifkan' : 'Ya, matikan')
  if (!answer.isConfirmed) return
  busy.value = true; error.value = ''
  try { enabled.value = (await notificationSettings.set(next)).in_app_enabled }
  catch (err) { error.value = err.message } finally { busy.value = false }
}
onMounted(load)
</script>
<template>
  <section class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]"><h2>Notifikasi dalam aplikasi</h2><p>Aktifkan jika ingin menerima notifikasi aktivitas yang didukung. Riwayat lama tetap ada ketika dimatikan; channel lain belum tersedia.</p><p v-if="state === 'loading'">Memuat pengaturan...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin notifikasi.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load">Coba lagi</button></p><template v-else><p>Status: <strong>{{ enabled ? 'Aktif' : 'Belum aktif' }}</strong></p><BaseButton variant="primary" class="action pref-button bg-(--blue) text-(--button-text) [text-decoration:none]" :disabled="busy" @click="toggle">{{ enabled ? 'Matikan notifikasi' : 'Aktifkan notifikasi' }}</BaseButton><p v-if="error" role="alert" class="auth-error">{{ error }}</p></template></section>
</template>
