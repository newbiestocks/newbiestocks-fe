<script setup>
defineProps({ rows: { type: Array, default: () => [] }, state: { type: String, default: 'idle' }, error: { type: String, default: '' } })
defineEmits(['load'])
function time(value) {
  if (!value) return 'Tidak tersedia'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? 'Tidak tersedia' : new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(parsed) + ' WIB'
}
</script>
<template>
  <section class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]">
    <h2>Harga penutupan posisi · BEI EOD</h2>
    <p>Referensi historis pada tanggal BEI terbaru yang tersimpan; bukan harga realtime dan tidak mengubah valuasi atau harga transaksi.</p>
    <button type="button" :disabled="state === 'loading'" @click="$emit('load')">{{ state === 'loading' ? 'Memuat...' : 'Muat harga BEI' }}</button>
    <p v-if="state === 'empty'">Belum ada posisi.</p>
    <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat data pasar.</p>
    <p v-else-if="state === 'error'" role="alert">{{ error }}</p>
    <div v-else-if="state === 'ready'" class="market-table-wrap overflow-x-auto max-w-[100%]">
      <table><thead><tr><th>Kode bursa</th><th>Penutupan (Rp)</th><th>Tanggal pasar</th><th>Diimpor</th><th>Sumber</th></tr></thead>
        <tbody><tr v-for="row in rows" :key="row.symbol"><td>{{ row.symbol }}</td><td>{{ row.close_price ?? 'Tidak tersedia' }}</td><td>{{ row.missing ? 'Tidak tersedia' : row.market_date }}</td><td>{{ time(row.fetched_at) }}</td><td>BEI EOD</td></tr></tbody>
      </table>
    </div>
  </section>
</template>
