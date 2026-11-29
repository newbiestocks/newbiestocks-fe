<script setup>
import { ref } from 'vue'
import StockEodDetail from './StockEodDetail.vue'

defineProps({ rows: { type: Array, default: () => [] }, loading: Boolean, error: { type: String, default: '' }, hasMore: Boolean, title: { type: String, default: 'Data saham favorit' }, emptyMessage: { type: String, default: 'Belum ada saham favorit. Tambahkan melalui bintang di Data Saham.' }, moreLabel: { type: String, default: 'Muat favorit berikutnya' }, linkLabel: { type: String, default: 'Kelola favorit di Data Saham →' } })
defineEmits(['load-more', 'refresh'])
const selectedStock = ref(null)

function number(value) {
  if (value == null || value === '') return '—'
  const parsed = Number(value)
  return Number.isFinite(parsed) ? new Intl.NumberFormat('id-ID', { maximumFractionDigits: 4 }).format(parsed) : '—'
}
function timestamp(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(date) + ' WIB'
}
</script>

<template>
  <section data-v-ui-386afe71 class="bei-eod-card" :aria-busy="loading" aria-labelledby="bei-eod-heading">
    <header data-v-ui-386afe71 class="bei-eod-head flex items-start justify-between gap-[12px] mb-[12px]">
      <div data-v-ui-386afe71>
        <h2 data-v-ui-386afe71 id="bei-eod-heading">{{ title }}</h2>
        <p data-v-ui-386afe71>Data perdagangan {{ rows[0]?.market_date || 'terbaru' }} · Historis, bukan realtime.</p>
      </div>
      <div data-v-ui-386afe71 class="bei-eod-actions flex items-center gap-[8px] [flex:none]"><span data-v-ui-386afe71 class="bei-eod-source text-[.68rem] font-[750] text-(--blue) bg-(--accent-soft) p-[4px_8px] rounded-[7px] whitespace-nowrap">BEI EOD</span><BaseButton data-v-ui-386afe71 variant="primary" type="button" class="whitespace-nowrap" :disabled="loading" @click="$emit('refresh')">{{ loading ? 'Memuat...' : 'Perbarui' }}</BaseButton></div>
    </header>
    <div data-v-ui-386afe71 v-if="error" class="bei-eod-error text-[.78rem] text-(--error)" role="alert">{{ error }} <button data-v-ui-386afe71 type="button" @click="$emit('refresh')">Coba lagi</button></div>
    <p data-v-ui-386afe71 v-else-if="loading && !rows.length" class="bei-eod-muted" role="status">Memuat data BEI EOD...</p>
    <p data-v-ui-386afe71 v-else-if="!rows.length" class="bei-eod-muted">{{ emptyMessage }}</p>
    <div data-v-ui-386afe71 v-else class="bei-eod-table-wrap market-table-wrap min-w-0 max-w-full overflow-x-auto" role="region" :aria-label="title" tabindex="0">
      <table data-v-ui-386afe71>
        <thead data-v-ui-386afe71><tr data-v-ui-386afe71><th data-v-ui-386afe71 scope="col">Emiten</th><th data-v-ui-386afe71 scope="col">Open (Rp)</th><th data-v-ui-386afe71 scope="col">Tertinggi (Rp)</th><th data-v-ui-386afe71 scope="col">Terendah (Rp)</th><th data-v-ui-386afe71 scope="col">Penutupan (Rp)</th><th data-v-ui-386afe71 scope="col">Selisih (Rp)</th><th data-v-ui-386afe71 scope="col">Volume (saham)</th><th data-v-ui-386afe71 scope="col">Nilai transaksi (Rp)</th><th data-v-ui-386afe71 scope="col">Frekuensi (kali)</th><th data-v-ui-386afe71 scope="col">Diimpor</th></tr></thead>
        <tbody data-v-ui-386afe71>
          <tr data-v-ui-386afe71 v-for="row in rows" :key="row.symbol + ':' + row.market_date + ':' + row.source" :class="{ 'bei-eod-row': !row.missing }" @click="!row.missing && (selectedStock = row)">
            <td data-v-ui-386afe71><BaseButton data-v-ui-386afe71 size="compact" v-if="!row.missing" type="button" class="bei-eod-detail text-(--blue) font-[700] [text-decoration:none]" :aria-label="`Lihat detail ${row.symbol}`" @click.stop="selectedStock = row">{{ row.symbol }}</BaseButton><span data-v-ui-386afe71 v-else :title="'Data BEI EOD belum tersedia'">{{ row.symbol }}</span></td>
            <td data-v-ui-386afe71>{{ number(row.open_price) }}</td>
            <td data-v-ui-386afe71>{{ number(row.high_price) }}</td>
            <td data-v-ui-386afe71>{{ number(row.low_price) }}</td>
            <td data-v-ui-386afe71>{{ number(row.close_price) }}</td>
            <td data-v-ui-386afe71 :class="Number(row.change_value) > 0 ? 'positive' : Number(row.change_value) < 0 ? 'negative' : ''">{{ number(row.change_value) }}</td>
            <td data-v-ui-386afe71>{{ number(row.volume) }}</td>
            <td data-v-ui-386afe71>{{ number(row.transaction_value) }}</td>
            <td data-v-ui-386afe71>{{ number(row.frequency) }}</td>
            <td data-v-ui-386afe71>{{ timestamp(row.fetched_at) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p data-v-ui-386afe71 v-if="rows.some(row => row.missing)" class="bei-eod-muted">Tanda — berarti data BEI EOD pada tanggal terbaru belum tersedia untuk kode tersebut.</p>
    <button data-v-ui-386afe71 v-if="hasMore && !error" type="button" class="bei-eod-all inline-block mt-[12px] text-(--blue) text-[.75rem] font-[600] [text-decoration:none]" :disabled="loading" @click="$emit('load-more')">{{ loading ? 'Memuat...' : moreLabel }}</button>
    <RouterLink data-v-ui-386afe71 to="/stocks" class="bei-eod-all inline-block mt-[12px] text-(--blue) text-[.75rem] font-[600] [text-decoration:none]">{{ linkLabel }}</RouterLink>
    <StockEodDetail data-v-ui-386afe71 v-if="selectedStock" :stock="selectedStock" @close="selectedStock = null" />
  </section>
</template>
