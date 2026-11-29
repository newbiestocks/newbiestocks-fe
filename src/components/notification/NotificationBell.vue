<script setup>
import { invalidateQueries } from '../../shared/queryCache'
// WebSocket memberi sinyal perubahan; REST memulihkan data saat tersambung kembali.
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { notifications } from '../../services/notifications'
import { Bell, X } from 'lucide-vue-next'
import { confirmAction } from '../../shared/alert'
const open = ref(false), items = ref([]), unread = ref(0), offset = ref(0), state = ref('loading'), error = ref(''), busy = ref(false)
const container = ref(null), trigger = ref(null)
let timer, socket, reconnectTimer, stopped = false, delay = 1000, sequence = 0
async function load(silent = false) {
  const current = ++sequence
  if (!silent) state.value = 'loading'
  try { const data = await notifications.list(offset.value, silent); if (current === sequence) { if (silent && (unread.value !== data.meta.unread_count || JSON.stringify(items.value) !== JSON.stringify(data.data))) invalidateQueries('notifications'); items.value = data.data; unread.value = data.meta.unread_count; state.value = 'ready'; error.value = '' } }
  catch (err) { if (current === sequence) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' } }
}
function connect() {
  if (stopped) return
  try {
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:'
    socket = new WebSocket(`${scheme}//${location.host}/api/v1/ws/notifications`)
    socket.onopen = () => { delay = 1000; load(true) }  // Pulihkan event yang terlewat lewat REST.
    socket.onmessage = (event) => { try { if (JSON.parse(event.data).type === 'changed') load(true) } catch { /* Abaikan pesan tidak dikenal. */ } }
    socket.onerror = () => socket?.close()
    socket.onclose = () => { if (!stopped) { reconnectTimer = setTimeout(connect, delay); delay = Math.min(delay * 2, 30000) } }
  } catch { if (!stopped) { reconnectTimer = setTimeout(connect, delay); delay = Math.min(delay * 2, 30000) } }
}
async function markRead(item) {
  if (item.read_at) return
  try { await notifications.markRead(item.id); await load(true) } catch (err) { error.value = err.message; state.value = 'error' }
}
async function markAllRead() {
  const result = await confirmAction('Tandai semua dibaca?', 'Semua notifikasi akun ini akan ditandai sebagai dibaca.', 'Ya, tandai')
  if (!result.isConfirmed) return
  busy.value = true; error.value = ''
  try { await notifications.markAllRead(); await load(true) } catch (err) { error.value = err.message; state.value = 'error' } finally { busy.value = false }
}
function changePage(amount) { offset.value = Math.max(0, offset.value + amount); load() }
function keydown(event) { if (event.key === 'Escape' && open.value) { open.value = false; trigger.value?.focus() } }
function outside(event) { if (open.value && !container.value?.contains(event.target)) open.value = false }
onMounted(() => { load(); connect(); timer = setInterval(() => { if (!document.hidden && socket?.readyState !== WebSocket.OPEN) load(true) }, 30000); window.addEventListener('keydown', keydown); document.addEventListener('pointerdown', outside) })
onBeforeUnmount(() => { stopped = true; clearInterval(timer); clearTimeout(reconnectTimer); socket?.close(); window.removeEventListener('keydown', keydown); document.removeEventListener('pointerdown', outside) })
</script>
<template>
  <div ref="container" class="notification-wrap relative">
    <button ref="trigger" class="icon-button notification-button relative" type="button" aria-label="Notifikasi" :aria-expanded="open" @click="open = !open; if (open && state !== 'ready') load()"><Bell :size="19" aria-hidden="true" /><span v-if="unread" class="notification-count absolute top-[-6px] right-[-6px] bg-(--error) text-(--surface) rounded-[99px] p-[2px_5px] min-w-[17px] text-[.65rem] leading-[1.1]">{{ unread > 99 ? '99+' : unread }}</span></button>
    <section v-if="open" class="notification-popover absolute z-[40] right-[0] top-[48px] w-[min(360px,calc(100vw_-_32px))] max-h-[min(70vh,520px)] overflow-auto bg-(--surface) [border:1px_solid_var(--line)] rounded-[12px] shadow-[0_14px_36px_rgba(0,0,0,.16)] p-[16px] text-[.85rem] font-[400]" aria-label="Daftar notifikasi"><div class="notification-header flex items-center justify-between"><strong>Notifikasi</strong><button aria-label="Tutup notifikasi" @click="open = false"><X :size="18" aria-hidden="true" /></button></div><p v-if="state === 'loading'">Memuat notifikasi...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin notifikasi.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load()">Coba lagi</button></p><template v-else><button v-if="unread" :disabled="busy" @click="markAllRead">Tandai semua dibaca ({{ unread }})</button><p v-if="!items.length">Tidak ada notifikasi pada halaman ini.</p><ul v-else><li v-for="item in items" :key="item.id" :class="{ unread: !item.read_at }"><button @click="markRead(item)"><span>{{ item.message }}</span><small>{{ new Date(item.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) }} WIB - {{ item.read_at ? 'Dibaca' : 'Belum dibaca' }}</small></button></li></ul><div class="notification-paging flex gap-[12px] m-[10px_0]"><button v-if="offset > 0" @click="changePage(-10)">Sebelumnya</button><button v-if="items.length === 10" @click="changePage(10)">Berikutnya</button></div><small>WebSocket memeriksa perubahan sekitar tiap 10 detik; REST memulihkan data saat tersambung kembali dan memeriksa berkala saat halaman aktif.</small></template></section>
  </div>
</template>
