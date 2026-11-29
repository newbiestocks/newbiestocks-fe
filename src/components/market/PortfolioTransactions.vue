<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { portfolio } from '../../services/portfolio'
import { moneyLabel, moneyUnits, profitColor } from '../../shared/tradeAmounts'
const props = defineProps({ account: { type: Object, required: true }, busy: Boolean, canManage: Boolean })
defineEmits(['reverse'])
const tab = ref('BUY')
const pages = reactive({ BUY: { rows: [], state: 'idle', error: '', offset: 0, retryOffset: 0, more: false }, SELL: { rows: [], state: 'idle', error: '', offset: 0, retryOffset: 0, more: false } })
const current = computed(() => pages[tab.value])
let version = 0
async function load(side, offset = 0) {
  const expected = version, id = props.account.id, page = pages[side]
  page.state = 'loading'; page.error = ''; page.retryOffset = offset
  try {
    const rows = await portfolio.transactions(id, offset, side, 11)
    if (expected !== version) return
    page.rows = rows.slice(0, 10); page.more = rows.length > 10; page.offset = offset; page.state = 'ready'
  } catch (err) {
    if (expected !== version) return
    page.error = err.message; page.state = err.status === 403 ? 'denied' : 'error'
  }
}
watch(() => props.account, () => {
  version++
  for (const side of ['BUY', 'SELL']) {
    const prefetched = props.account.tradeHistory?.[side]
    if (Array.isArray(prefetched)) {
      pages[side] = { rows: prefetched.slice(0, 10), more: prefetched.length > 10, offset: 0, retryOffset: 0, state: 'ready', error: '' }
    } else {
      pages[side].rows = []; pages[side].offset = 0; load(side)
    }
  }
}, { immediate: true })
function money(value) {
  if (value == null) return '—'
  const negative = String(value).startsWith('-')
  return `${negative ? '−' : ''}${moneyLabel(moneyUnits(negative ? String(value).slice(1) : value))}`
}
const quantity = value => new Intl.NumberFormat('id-ID').format(value)
const time = value => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(value)) + ' WIB'
</script>
<template>
  <section data-v-ui-257be867 class="min-w-0" aria-label="Riwayat pembelian dan penjualan">
    <div data-v-ui-257be867 class="mb-3 flex flex-wrap gap-2" role="tablist" aria-label="Jenis riwayat">
      <button data-v-ui-257be867 v-for="side in ['BUY', 'SELL']" :key="side" type="button" role="tab" :aria-selected="tab === side" :class="{ active: tab === side }" class="history-tab min-h-(--control-height) px-3 py-1.5 rounded-lg [border:1px_solid_var(--line)] bg-(--surface) text-xs! text-(--muted) no-underline" @click="tab = side">{{ side === 'BUY' ? 'Riwayat pembelian' : 'Riwayat penjualan' }}</button>
    </div>
    <p data-v-ui-257be867 v-if="current.state === 'loading'" role="status" class="text-xs">Memuat riwayat...</p>
    <p data-v-ui-257be867 v-else-if="current.state === 'denied'" role="alert" class="text-xs">Anda tidak memiliki izin melihat riwayat.</p>
    <p data-v-ui-257be867 v-else-if="current.state === 'error'" role="alert" class="text-xs">{{ current.error }} <button data-v-ui-257be867 type="button" @click="load(tab, current.retryOffset)">Coba lagi</button></p>
    <template v-else>
      <div data-v-ui-257be867 class="market-table-wrap overflow-x-auto max-w-[100%]" role="region" :aria-label="tab === 'BUY' ? 'Riwayat pembelian' : 'Riwayat penjualan'" tabindex="0">
        <table data-v-ui-257be867><thead data-v-ui-257be867><tr data-v-ui-257be867><th data-v-ui-257be867>Waktu pencatatan</th><th data-v-ui-257be867>Saham</th><th data-v-ui-257be867>Jumlah</th><th data-v-ui-257be867>Harga</th><th data-v-ui-257be867>Nilai transaksi</th><th data-v-ui-257be867>Fee</th><th data-v-ui-257be867 v-if="tab === 'SELL'">Untung/rugi terealisasi</th><th data-v-ui-257be867>Status</th><th data-v-ui-257be867 v-if="canManage">Aksi</th></tr></thead>
          <tbody data-v-ui-257be867>
            <tr data-v-ui-257be867 v-if="!current.rows.length"><td data-v-ui-257be867 :colspan="(tab === 'SELL' ? 8 : 7) + (canManage ? 1 : 0)" class="text-center text-(--muted)">Belum ada {{ tab === 'BUY' ? 'pembelian' : 'penjualan' }}.</td></tr>
            <tr data-v-ui-257be867 v-for="row in current.rows" :key="row.id" :class="{ 'row-void': row.reversed_by }">
              <td data-v-ui-257be867>{{ time(row.created_at) }}</td><td data-v-ui-257be867>{{ row.symbol }}</td><td data-v-ui-257be867>{{ quantity(row.quantity / 100) }} lot ({{ quantity(row.quantity) }} saham)</td><td data-v-ui-257be867>{{ money(row.price) }}</td><td data-v-ui-257be867>{{ money(row.gross) }}</td><td data-v-ui-257be867>{{ money(row.fee) }}</td><td data-v-ui-257be867 v-if="tab === 'SELL'" :class="profitColor(row.realized_pnl)">{{ money(row.realized_pnl) }}</td>
              <td data-v-ui-257be867>{{ row.reversal_of ? 'Entri pembatalan' : row.reversed_by ? 'Dibatalkan' : 'Aktif' }}</td>
              <td data-v-ui-257be867 v-if="canManage"><BaseButton data-v-ui-257be867 variant="danger" size="compact" v-if="!row.reversal_of && (row.reversible || row.reversed_by)" type="button" :disabled="busy" @click="$emit('reverse', row)">Hapus</BaseButton><span data-v-ui-257be867 v-else>—</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <nav data-v-ui-257be867 v-if="current.offset || current.more" class="favorite-pagination flex gap-[12px]" aria-label="Halaman riwayat">
        <button data-v-ui-257be867 type="button" :disabled="busy || current.offset === 0" @click="load(tab, current.offset - 10)">Sebelumnya</button>
        <span data-v-ui-257be867 class="text-xs text-(--muted)">Halaman {{ current.offset / 10 + 1 }}</span>
        <button data-v-ui-257be867 type="button" :disabled="busy || !current.more" @click="load(tab, current.offset + 10)">Berikutnya</button>
      </nav>
    </template>
  </section>
</template>
