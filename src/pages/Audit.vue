<script setup>
// Riwayat audit hanya tersedia untuk pemegang permission system.audit.
import { onMounted, ref } from 'vue'
import { admin } from '../services/admin'
const rows = ref([]), offset = ref(0), state = ref('loading'), error = ref('')
const labels = { assign_roles: 'Ubah role pengguna', set_permissions: 'Ubah permission role', bootstrap_super_admin: 'Bootstrap Super Admin', user_status: 'Ubah status akun' }
async function load() {
  state.value = 'loading'; error.value = ''
  try { rows.value = await admin.audit(offset.value); state.value = 'ready' }
  catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
onMounted(load)
</script>
<template>
  <section>
    <header class="page-heading">
      <div>
        <p class="eyebrow">ADMINISTRASI</p>
        <h1>Audit akses</h1>
        <p class="intro">Riwayat perubahan role, permission dan status akun.</p>
      </div>
    </header><section class="panel"><p v-if="state === 'loading'">Memuat audit...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat audit.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load">Coba lagi</button></p><template v-else><p v-if="!rows.length">Belum ada audit pada halaman ini.</p><div v-else class="market-table-wrap"><table><thead><tr><th>Waktu</th><th>Tindakan</th><th>Pelaku</th><th>Target</th><th>Rincian</th></tr></thead><tbody><tr v-for="row in rows" :key="row.id"><td>{{ new Date(row.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) }} WIB</td><td>{{ labels[row.action] || row.action }}</td><td>{{ row.actor_email || 'Tidak tersedia' }}</td><td>{{ row.target_email || 'Role / tidak tersedia' }}</td><td>{{ JSON.stringify(row.details) }}</td></tr></tbody></table></div><div class="favorite-pagination"><button v-if="offset > 0" @click="offset -= 20; load()">Sebelumnya</button><button v-if="rows.length === 20" @click="offset += 20; load()">Berikutnya</button></div></template></section></section></template>
