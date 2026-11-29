<script setup>
// Komponen mengelola daftar milik sesi aktif tanpa menerima ID pengguna.
import { onMounted, ref } from 'vue'
import { favorites } from '../../services/favorites'
import { confirmAction } from '../../shared/alert'
const items = ref([])
const symbol = ref('')
const state = ref('loading')
const error = ref('')
const busy = ref(false)
const offset = ref(0)
async function load() {
  state.value = 'loading'; error.value = ''
  try { items.value = await favorites.list(offset.value); state.value = 'ready' }
  catch (err) { state.value = err.status === 403 ? 'denied' : 'error'; error.value = err.message }
}
async function add() {
  busy.value = true; error.value = ''
  try { await favorites.add(symbol.value.trim().toUpperCase()); symbol.value = ''; offset.value = 0; await load() }
  catch (err) { error.value = err.message }
  finally { busy.value = false }
}
async function remove(item) {
  const answer = await confirmAction('Hapus dari pantauan?', `Hapus ${item.symbol} dari daftar Anda.`, 'Ya, hapus')
  if (!answer.isConfirmed) return
  busy.value = true; error.value = ''
  try { await favorites.remove(item.symbol); if (items.value.length === 1 && offset.value > 0) offset.value -= 20; await load() }
  catch (err) { error.value = err.message }
  finally { busy.value = false }
}
function changePage(step) { offset.value = Math.max(0, offset.value + step); load() }
onMounted(load)
</script>
<template>
  <section class="favorite-panel max-w-[680px] bg-(--surface) [border:1px_solid_var(--line)] rounded-[16px] p-[24px] m-[28px_0]" aria-labelledby="favorite-heading">
    <h2 id="favorite-heading">Daftar pantauan</h2>
    <p>Simpan kode saham yang ingin Anda pantau. Harga dan validasi emiten belum tersedia.</p>
    <p v-if="state === 'loading'">Memuat daftar...</p>
    <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin mengelola daftar pantauan.</p>
    <div v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load">Coba lagi</button></div>
    <template v-else>
      <form class="favorite-form flex flex-wrap items-center gap-[10px]" @submit.prevent="add"><label for="symbol">Kode bursa</label><BaseInput id="symbol" :value="symbol" @input="symbol = $event.target.value.toUpperCase(); $event.target.value = symbol" maxlength="12" pattern="[A-Za-z0-9]{1,12}" placeholder="Contoh: BBCA" required /><BaseButton variant="primary" class="action" :disabled="busy">Tambah</BaseButton></form>
      <p v-if="error" role="alert" class="auth-error">{{ error }}</p>
      <p v-if="!items.length">Belum ada saham di daftar pantauan.</p>
      <ul v-else class="favorite-list [list-style:none] m-[18px_0_0] p-[0]"><li v-for="item in items" :key="item.symbol"><strong>{{ item.symbol }}</strong><button :disabled="busy" @click="remove(item)">Hapus</button></li></ul>
      <div class="favorite-pagination flex gap-[12px]"><button v-if="offset > 0" :disabled="busy" @click="changePage(-20)">Sebelumnya</button><button v-if="items.length === 20" :disabled="busy" @click="changePage(20)">Berikutnya</button></div>
    </template>
  </section>
</template>
