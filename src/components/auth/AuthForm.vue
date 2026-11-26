<script setup>
// Props menampilkan state; emit melaporkan input dan tindakan ke halaman.
defineProps({ user: Object, registering: Boolean, email: String, password: String, confirmationPassword: String, busy: Boolean, authError: String })
const emit = defineEmits(['update:email', 'update:password', 'update:confirmationPassword', 'submit', 'toggle', 'logout'])
</script>
<template>
    <section class="login-card" aria-label="Akun pengguna">
      <template v-if="user">
        <h2>Selamat datang</h2><p>Login sebagai {{ user.email }}</p>
        <button class="action" :disabled="busy" @click="$emit('logout')">Keluar</button>
      </template>
      <form v-else autocomplete="off" @submit.prevent="$emit('submit')">
        <h2>{{ registering ? 'Buat akun baru' : 'Masuk ke akun' }}</h2><p>{{ registering ? 'Isi data untuk mulai menggunakan Newbie Stocks.' : 'Masukkan email dan password Anda.' }}</p>
        <label>Email<input :value="email" @input="emit('update:email', $event.target.value)" type="email" autocomplete="off" required></label>
        <label>Password<input :value="password" @input="emit('update:password', $event.target.value)" type="password" autocomplete="off" :minlength="registering ? 8 : 1" required></label>
        <label v-if="registering">Konfirmasi password<input :value="confirmationPassword" @input="emit('update:confirmationPassword', $event.target.value)" type="password" autocomplete="off" minlength="8" required></label>
        <button class="action" :disabled="busy">{{ busy ? 'Memproses...' : (registering ? 'Daftar' : 'Masuk') }}</button>
        <button type="button" :disabled="busy" @click="$emit('toggle')">{{ registering ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar' }}</button>
      </form>
      <p v-if="authError" role="alert" class="auth-error">{{ authError }}</p>
    </section>
</template>
