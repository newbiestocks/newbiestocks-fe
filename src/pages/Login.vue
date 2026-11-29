<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
// Halaman ini hanya menampilkan status fondasi, bukan data pasar.
import { ref, onMounted } from 'vue'
import AuthIntro from '../components/auth/AuthIntro.vue'
import AuthForm from '../components/auth/AuthForm.vue'
import { getStatus } from '../services/status'
import { auth } from '../services/auth'
import { useSessionStore } from '../stores/session'
import { useRouter } from 'vue-router'
import { confirmAction, showSuccess } from '../shared/alert'
const router = useRouter()
const session = useSessionStore()
const user = ref(null)
const registering = ref(false)
const confirmationPassword = ref('')
const email = ref('')
const password = ref('')
const authError = ref('')
const busy = ref(false)
function toggleForm() { registering.value = !registering.value; authError.value = ''; password.value = ''; confirmationPassword.value = '' }
async function register() {
  authError.value = ''
  if (password.value !== confirmationPassword.value) { authError.value = 'Konfirmasi password tidak cocok'; return }
  const confirm = await confirmAction('Buat akun?', `Daftar menggunakan ${email.value}`, 'Ya, daftar')
  if (!confirm.isConfirmed) return
  busy.value = true
  try {
    await auth.register(email.value, password.value)
    password.value = ''; confirmationPassword.value = ''; registering.value = false
    await showSuccess('Akun berhasil dibuat', 'Silakan masuk menggunakan akun Anda.')
  } catch (error) { authError.value = error.message }
  finally { busy.value = false }
}
async function login() {
  busy.value = true; authError.value = ''
  try { user.value = await auth.login(email.value, password.value); session.clear(); password.value = ''; await router.push('/') }
  catch (error) { authError.value = error.message }
  finally { busy.value = false }
}
async function logout() {
  const confirmation = await confirmAction('Keluar dari akun?', 'Anda dapat masuk kembali kapan saja.', 'Ya, keluar')
  if (!confirmation.isConfirmed) return
  busy.value = true; authError.value = ''
  try { await auth.logout(); session.clear(); user.value = null }
  catch (error) { authError.value = error.message }
  finally { busy.value = false }
}
async function restoreSession() { try { await auth.me(); await router.replace('/') } catch { user.value = null } }
const status = ref('loading')
async function checkStatus() {
  status.value = 'loading'
  try { await getStatus(); status.value = 'ready' } catch { status.value = 'error' }
}
onMounted(() => { checkStatus(); restoreSession() })
</script>
<template>
  <main class="page relative">
    <div class="absolute inset-x-4 top-4 z-[60]"><GlobalNotification /></div>
    <header class="header"><span class="brand-mark">N</span><strong>Newbie Stocks</strong><span class="tag">FONDASI</span></header>
    <AuthIntro :status="status" @retry="checkStatus" />
    <AuthForm v-model:email="email" v-model:password="password" v-model:confirmation-password="confirmationPassword" :user="user" :registering="registering" :busy="busy" :auth-error="authError" @submit="registering ? register() : login()" @toggle="toggleForm" @logout="logout" />
    <footer>Newbie Stocks - Dibangun untuk membantu proses belajar, bukan menjamin hasil investasi.</footer>
  </main>
</template>
