<script setup>
import { computed, onMounted, ref } from 'vue'
import { getModelReadiness } from '../../services/models'
const data = ref(null), state = ref('loading'), error = ref('')
const number = value => new Intl.NumberFormat('id-ID').format(value || 0)
const items = computed(() => {
  if (!data.value) return []
  const value = data.value
  return [
    { name: 'Histori harga saham BEI', available: value.bei.rows > 0, status: value.bei.rows ? 'Tersedia' : 'Belum tersedia', detail: `${number(value.bei.rows)} baris, ${number(value.bei.sessions)} sesi perdagangan. ${number(value.bei.symbols_with_min_sessions)} saham memiliki minimal ${value.bei.min_sessions} sesi.` },
    { name: 'Data BEI untuk training', available: value.bei_training_connected, status: value.bei_training_connected ? 'Terhubung' : 'Belum terhubung', detail: value.bei_training_connected ? 'Data BEI sudah terhubung ke jalur training.' : 'Histori BEI belum dibaca trainer. Jalur training saat ini masih membaca tabel harga terpisah; data harus dihubungkan dan disaring berdasarkan waktu ketersediaannya.' },
    { name: 'IHSG dari Yahoo Finance', available: value.ihsg.rows > 0, status: value.ihsg.rows ? 'Tersedia' : 'Belum tersedia', detail: `${number(value.ihsg.rows)} baris penutupan IHSG. Data indeks tersedia sebagai bahan konteks pasar.` },
    { name: 'Dataset saham pada jalur training', available: value.training_stocks.symbols_with_min_sessions > 0, status: value.training_stocks.symbols_with_min_sessions ? 'Tersedia untuk diperiksa' : 'Belum tersedia', detail: `${number(value.training_stocks.symbols_with_min_sessions)} saham memiliki minimal ${value.training_stocks.min_sessions} sesi pada jalur training saat ini. IHSG tidak dihitung sebagai dataset saham.` },
    { name: 'Model terlatih', available: value.models.rows > 0, status: value.models.rows ? 'Tersedia' : 'Belum dilatih', detail: `${number(value.models.rows)} model tersimpan. ${value.models.rows ? 'Periksa evaluasi masing-masing model di bawah.' : 'Training dan evaluasi perlu dijalankan setelah dataset saham siap.'}` },
    { name: 'Berita', available: value.news.rows > 0, status: value.news.rows ? 'Tersedia' : 'Belum tersedia', detail: `${number(value.news.rows)} artikel. Pelengkap sentimen; ${value.news_training_connected ? 'sudah' : 'belum'} menjadi fitur training.` },
    { name: 'Kalender ekonomi', available: value.calendar.rows > 0, status: value.calendar.rows ? 'Tersedia' : 'Belum tersedia', detail: `${number(value.calendar.rows)} peristiwa. Pelengkap konteks peristiwa; ${value.calendar_training_connected ? 'sudah' : 'belum'} menjadi fitur training.` },
    { name: 'Fundamental', available: value.fundamentals.rows > 0, status: value.fundamentals.rows ? 'Tersedia' : 'Belum tersedia', detail: `${number(value.fundamentals.rows)} metrik. Diperlukan untuk analisis fundamental/valuasi; bukan syarat wajib model teknikal.` },
  ]
})
async function load() {
  state.value = 'loading'; error.value = ''
  try { data.value = await getModelReadiness(); state.value = 'ready' }
  catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
onMounted(load)
</script>
<template>
  <section class="panel min-w-0 bg-(--surface) [border:1px_solid_var(--line)]" aria-labelledby="model-data-readiness-title">
    <div class="market-panel-heading">
      <p class="eyebrow">KESIAPAN MODEL</p>
      <h2 id="model-data-readiness-title">Ketersediaan data dan kebutuhan model</h2>
      <p class="intro">Data yang tersedia, integrasi yang belum selesai, dan pelengkap analisis.</p>
    </div>
    <p v-if="state === 'loading'" role="status">Memeriksa kesiapan data model...</p>
    <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat kesiapan model.</p>
    <p v-else-if="state === 'error'" role="alert">{{ error }} <BaseButton type="button" @click="load">Coba lagi</BaseButton></p>
    <template v-else>
      <div class="market-table-wrap overflow-x-auto max-w-full mt-4" role="region" aria-label="Ketersediaan data model" tabindex="0">
        <table>
          <thead><tr><th scope="col">Data / kebutuhan</th><th scope="col">Status</th><th scope="col">Keterangan</th></tr></thead>
          <tbody><tr v-for="item in items" :key="item.name"><td>{{ item.name }}</td><td :class="item.available ? 'text-(--teal)' : 'text-(--muted)'">{{ item.status }}</td><td class="whitespace-normal! min-w-[240px]">{{ item.detail }}</td></tr></tbody>
        </table>
      </div>
      <p>Jumlah sesi adalah pemeriksaan awal. Dataset tetap perlu lolos pemeriksaan waktu ketersediaan, kelengkapan harga, dan pemisahan periode training/pengujian.</p>
      <p>Setelah training, model perlu dievaluasi pada periode terpisah, dibandingkan dengan baseline, serta diperiksa biaya transaksi dan kalibrasinya sebelum digunakan.</p>
      <p v-if="!data.models.rows">Yang perlu diselesaikan: hubungkan histori saham BEI ke trainer, siapkan dataset, lalu jalankan training dan evaluasi pada periode terpisah. Setelah itu periksa biaya transaksi dan kalibrasi sebelum hasil dipakai sebagai probabilitas.</p>
    </template>
  </section>
</template>
