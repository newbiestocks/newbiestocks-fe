<script setup>
// Sandi hanya disimpan sementara di form dan dikirim melalui sesi aktif.
import { ref } from 'vue'
import NotificationPreferences from '../components/notification/NotificationPreferences.vue'
import SessionList from '../components/auth/SessionList.vue'
import { confirmAction, showSuccess } from '../shared/alert'
import { auth } from '../services/auth'
const currentPassword = ref(''), newPassword = ref(''), repeatPassword = ref(''), busy = ref(false), error = ref('')
async function submit() {
  error.value = ''
  if (newPassword.value !== repeatPassword.value) { error.value = 'Konfirmasi sandi tidak cocok'; return }
  const answer = await confirmAction('Ganti sandi?', 'Sesi lain akan dikeluarkan setelah sandi berhasil diubah.', 'Ya, ganti')
  if (!answer.isConfirmed) return
  busy.value = true
  try { await auth.changePassword(currentPassword.value, newPassword.value); currentPassword.value = ''; newPassword.value = ''; repeatPassword.value = ''; await showSuccess('Sandi berhasil diubah', 'Sesi lain telah dikeluarkan.') }
  catch (err) { error.value = err.message } finally { busy.value = false }
}
</script>
<template>
  <section>
    <header class="page-heading">
      <div>
        <p class="eyebrow">PENGATURAN</p>
        <h1>Keamanan akun</h1>
        <p class="intro">Ubah sandi akun yang sedang digunakan.</p>
      </div>
    </header><section class="panel"><h2>Ganti sandi</h2><p>Sandi baru minimal 8 karakter. Sesi pada perangkat lain akan dikeluarkan.</p><form autocomplete="off" @submit.prevent="submit"><fieldset class="form-grid account-form" :disabled="busy"><label>Sandi saat ini<input v-model="currentPassword" type="password" autocomplete="off" required></label><label>Sandi baru<input v-model="newPassword" type="password" autocomplete="off" minlength="8" maxlength="1024" required></label><label>Ulangi sandi baru<input v-model="repeatPassword" type="password" autocomplete="off" minlength="8" maxlength="1024" required></label><button class="action">{{ busy ? 'Memproses...' : 'Ganti sandi' }}</button></fieldset></form><p v-if="error" role="alert" class="auth-error">{{ error }}</p></section><SessionList /><NotificationPreferences /></section></template>
