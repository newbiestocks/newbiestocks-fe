<script setup>
// Props menampilkan state; emit melaporkan input dan tindakan ke halaman.
import { ref, watch } from 'vue'
import { Eye, EyeOff } from 'lucide-vue-next'
const passwordVisible = ref(false), confirmationVisible = ref(false), capsLock = ref(false), capsField = ref('')
function checkCapsLock(event, field) {
  capsField.value = field
  capsLock.value = event.getModifierState?.('CapsLock') === true
}
function clearCapsLock() { capsField.value = ''; capsLock.value = false }
function resetPasswordHints() { passwordVisible.value = false; confirmationVisible.value = false; clearCapsLock() }
function submitForm() { resetPasswordHints(); emit('submit') }
const props = defineProps({ user: Object, registering: Boolean, email: String, password: String, confirmationPassword: String, busy: Boolean, authError: String })
const emit = defineEmits(['update:email', 'update:password', 'update:confirmationPassword', 'submit', 'toggle', 'logout'])
watch([() => props.registering, () => props.user, () => props.busy], resetPasswordHints)
</script>
<template>
    <section class="login-card" aria-label="Akun pengguna">
      <template v-if="user">
        <h2>Selamat datang</h2><p>Login sebagai {{ user.email }}</p>
        <BaseButton variant="primary" class="action" :disabled="busy" @click="$emit('logout')">Keluar</BaseButton>
      </template>
      <form v-else autocomplete="off" @submit.prevent="submitForm">
        <h2>{{ registering ? 'Buat akun baru' : 'Masuk ke akun' }}</h2><p>{{ registering ? 'Isi data untuk mulai menggunakan Newbie Stocks.' : 'Masukkan email dan password Anda.' }}</p>
        <div class="mt-3">
          <label for="login-email" class="m-0! mb-1.5!">Email</label>
          <BaseInput id="login-email" :value="email" @input="emit('update:email', $event.target.value)" type="email" autocomplete="off" class="mt-0!" :disabled="busy" required />
        </div>
        <div class="mt-3">
          <label for="login-password" class="m-0! mb-1.5!">Password</label>
          <div class="input-with-action relative min-w-0">
            <BaseInput id="login-password" :value="password" @input="emit('update:password', $event.target.value)" :type="passwordVisible ? 'text' : 'password'" autocomplete="off" :minlength="registering ? 8 : 1" :disabled="busy" :aria-describedby="capsLock && capsField === 'password' ? 'login-password-caps' : undefined" class="mt-0! w-full" required @keydown="checkCapsLock($event, 'password')" @keyup="checkCapsLock($event, 'password')" @focus="checkCapsLock($event, 'password')" @blur="clearCapsLock" />
            <BaseButton type="button" class="input-with-action__button" :disabled="busy" :aria-label="passwordVisible ? 'Sembunyikan password' : 'Tampilkan password'" :title="passwordVisible ? 'Sembunyikan password' : 'Tampilkan password'" :aria-pressed="passwordVisible" aria-controls="login-password" @click="passwordVisible = !passwordVisible"><component :is="passwordVisible ? EyeOff : Eye" :size="16" aria-hidden="true" /></BaseButton>
          </div>
          <p v-if="capsLock && capsField === 'password'" id="login-password-caps" role="status" class="password-caps-warning">Caps Lock aktif.</p>
        </div>
        <div v-if="registering" class="mt-3">
          <label for="login-confirmation-password" class="m-0! mb-1.5!">Konfirmasi password</label>
          <div class="input-with-action relative min-w-0">
            <BaseInput id="login-confirmation-password" :value="confirmationPassword" @input="emit('update:confirmationPassword', $event.target.value)" :type="confirmationVisible ? 'text' : 'password'" autocomplete="off" minlength="8" :disabled="busy" :aria-describedby="capsLock && capsField === 'confirmation' ? 'login-confirmation-caps' : undefined" class="mt-0! w-full" required @keydown="checkCapsLock($event, 'confirmation')" @keyup="checkCapsLock($event, 'confirmation')" @focus="checkCapsLock($event, 'confirmation')" @blur="clearCapsLock" />
            <BaseButton type="button" class="input-with-action__button" :disabled="busy" :aria-label="confirmationVisible ? 'Sembunyikan konfirmasi password' : 'Tampilkan konfirmasi password'" :aria-pressed="confirmationVisible" aria-controls="login-confirmation-password" @click="confirmationVisible = !confirmationVisible"><component :is="confirmationVisible ? EyeOff : Eye" :size="16" aria-hidden="true" /></BaseButton>
          </div>
          <p v-if="capsLock && capsField === 'confirmation'" id="login-confirmation-caps" role="status" class="password-caps-warning">Caps Lock aktif.</p>
        </div>
        <div class="mt-4 flex w-full flex-col gap-2">
          <BaseButton variant="primary" type="submit" class="w-full" :disabled="busy">{{ busy ? 'Memproses...' : (registering ? 'Daftar' : 'Masuk') }}</BaseButton>
          <BaseButton type="button" class="w-full" :disabled="busy" @click="$emit('toggle')">{{ registering ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar' }}</BaseButton>
        </div>
      </form>
      <p v-if="authError" role="alert" class="auth-error">{{ authError }}</p>
    </section>
</template>
