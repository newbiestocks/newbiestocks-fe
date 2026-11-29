<script setup>
// Angka adalah hasil impor historis; sumber dan waktu ditampilkan bersama data.
import { onMounted, ref } from 'vue'
import { getMarketOverview } from '../../services/market'
const props = defineProps({ selected: { type: Object, default: null } })
const emit = defineEmits(['select', 'rows'])
const rows = ref([])
const state = ref('loading')
const error = ref('')
const offset = ref(0)
async function load() {
  state.value = 'loading'
  try {
    rows.value = await getMarketOverview(offset.value); emit('rows', rows.value); state.value = 'ready'
    // Pilih baris pertama otomatis agar grafik dashboard langsung terisi.
    if (!props.selected && rows.value.length) emit('select', { symbol: rows.value[0].symbol, source: rows.value[0].source })
  }
  catch (err) { emit('rows', []); error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
function time(value) { return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(value)) + ' WIB' }
function page(delta) { offset.value = Math.max(0, offset.value + delta); load() }
onMounted(load)
</script>
<template>
  <section class="market-panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[16px] p-[24px] m-[28px_0] max-w-[100%]" aria-labelledby="market-heading">
    <h2 id="market-heading">Data pasar historis</h2>
    <p>Penutupan terakhir yang tersimpan untuk setiap simbol dan sumber. Data ini bukan harga realtime.</p>
    <p v-if="state === 'loading'">Memuat data pasar...</p>
    <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat data pasar.</p>
    <div v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load">Coba lagi</button></div>
    <p v-else-if="rows.length === 0 && offset === 0">Belum ada data pasar yang diimpor.</p>
    <template v-else>
      <p v-if="rows.length === 0">Tidak ada data pada halaman ini.</p>
      <div v-else class="market-table-wrap overflow-x-auto max-w-[100%]"><table><thead><tr><th>Kode bursa</th><th>Tanggal pasar</th><th>Penutupan</th><th>Sumber</th><th>Waktu sumber</th><th>Diimpor</th><th>Status</th><th>Grafik</th></tr></thead><tbody><tr v-for="row in rows" :key="row.symbol + ':' + row.source"><td>{{ row.symbol }}</td><td>{{ row.market_date }}</td><td>{{ row.close_price }}</td><td>{{ row.source }}</td><td>{{ time(row.source_timestamp) }}</td><td>{{ time(row.fetched_at) }}</td><td>Historis</td><td><BaseButton size="compact" :aria-pressed="selected?.symbol === row.symbol && selected?.source === row.source" @click="emit('select', { symbol: row.symbol, source: row.source })">{{ selected?.symbol === row.symbol && selected?.source === row.source ? 'Ditampilkan' : 'Lihat' }}</BaseButton></td></tr></tbody></table></div>
      <div class="favorite-pagination flex gap-[12px]"><button v-if="offset > 0" @click="page(-20)">Sebelumnya</button><button v-if="rows.length === 20" @click="page(20)">Berikutnya</button></div>
    </template>
  </section>
</template>
