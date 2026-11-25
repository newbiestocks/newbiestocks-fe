<script setup>
// Waktu indeks GDELT bukan waktu publikasi artikel.
import { onMounted, ref } from 'vue'
import { getNews } from '../services/news'
const rows = ref([]), status = ref(null), offset = ref(0), state = ref('loading'), error = ref('')
async function load() {
  state.value = 'loading'; error.value = ''
  try { const result = await getNews(offset.value); rows.value = result.data; status.value = result.meta.provider_status; state.value = 'ready' }
  catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
function time(value) { return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(value)) + ' WIB' }
function safeLink(value) { try { const parsed = new URL(value); return ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password ? parsed.href : '' } catch { return '' } }
onMounted(load)
</script>
<template>
  <section><p class="eyebrow">INFORMASI</p><h1>Berita terindeks</h1><p class="intro">Judul dan tautan sumber untuk membantu penelusuran. Berita tidak menjadi rekomendasi transaksi.</p><section class="panel"><p>Data: <a href="https://www.gdeltproject.org/" target="_blank" rel="noopener noreferrer">The GDELT Project</a>. Waktu indeks adalah waktu teramati oleh GDELT, bukan waktu publikasi; data dapat tertunda atau tidak lengkap.</p><p v-if="state === 'loading'">Memuat berita...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat berita.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load">Coba lagi</button></p><template v-else><p v-if="!status">Belum ada sinkronisasi berita.</p><p v-else>Status sinkronisasi: {{ status.status === 'ok' ? 'berhasil' : status.status === 'failed' ? 'gagal' : 'sedang berjalan' }} - Terakhir berhasil: {{ status.last_success ? time(status.last_success) : 'belum ada' }}</p><p v-if="!rows.length">Belum ada berita pada halaman ini.</p><ul v-else class="news-list"><li v-for="item in rows" :key="item.id"><a v-if="safeLink(item.url)" :href="safeLink(item.url)" target="_blank" rel="noopener noreferrer">{{ item.title }}</a><span v-else>{{ item.title }}</span><small>{{ item.publisher }} - {{ item.language || 'Bahasa tidak diketahui' }} - Terindeks {{ time(item.source_seen_at) }} - Diambil {{ time(item.fetched_at) }}</small></li></ul><div class="favorite-pagination"><button v-if="offset > 0" @click="offset -= 20; load()">Sebelumnya</button><button v-if="rows.length === 20" @click="offset += 20; load()">Berikutnya</button></div></template></section></section></template>
