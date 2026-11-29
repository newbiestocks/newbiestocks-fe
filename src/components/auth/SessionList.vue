<script setup>
// Identitas sesi berupa UUID; token tidak pernah ditampilkan.
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { auth } from '../../services/auth'
import { confirmAction } from '../../shared/alert'
const router = useRouter()
const rows = ref([]), offset = ref(0), state = ref('loading'), error = ref(''), busy = ref(false)
async function load() {
  state.value = 'loading'; error.value = ''
  try { rows.value = await auth.sessions(offset.value); state.value = 'ready' }
  catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
async function revoke(row) {
  const answer = await confirmAction('Cabut sesi?', row.is_current ? 'Anda akan keluar dari sesi saat ini.' : 'Sesi ini akan dikeluarkan.', 'Ya, cabut')
  if (!answer.isConfirmed) return
  busy.value = true; error.value = ''
  try { const result = await auth.revokeSession(row.session_id); if (result.current) { await router.replace('/login'); return }; if (rows.value.length === 1 && offset.value > 0) offset.value -= 20; await load() }
  catch (err) { error.value = err.message } finally { busy.value = false }
}
function time(value) { return new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(new Date(value)) + ' WIB' }
onMounted(load)
</script>
<template>
  <section class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]"><h2>Sesi login</h2><p>Hanya sesi aktif akun ini yang ditampilkan. Informasi perangkat belum tersedia.</p><p v-if="state === 'loading'">Memuat sesi...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat sesi.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load">Coba lagi</button></p><template v-else><p v-if="error" role="alert" class="auth-error">{{ error }}</p><p v-if="!rows.length">Tidak ada sesi pada halaman ini.</p><ul v-else class="favorite-list [list-style:none] m-[18px_0_0] p-[0]"><li v-for="row in rows" :key="row.session_id"><span>{{ row.is_current ? 'Sesi saat ini' : 'Sesi lain' }} - dibuat {{ time(row.created_at) }} - berakhir {{ time(row.expires_at) }}</span><button :disabled="busy" @click="revoke(row)">Cabut</button></li></ul><div class="favorite-pagination flex gap-[12px]"><button v-if="offset > 0" @click="offset -= 20; load()">Sebelumnya</button><button v-if="rows.length === 20" @click="offset += 20; load()">Berikutnya</button></div></template></section>
</template>
