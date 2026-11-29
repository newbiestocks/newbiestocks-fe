<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
import { computed, onMounted, ref, watch } from 'vue'
import BaseSelect from '../components/BaseSelect.vue'
import { usePaperTrading } from '../composables/usePaperTrading.js'
import { useSessionStore } from '../stores/session'
import { useBeiPositionPrices } from '../composables/useBeiPositionPrices'
import { moneyLabel, moneyUnits, profitColor } from '../shared/tradeAmounts.js'
import PositionTrailing from '../components/market/PositionTrailing.vue'
import BeiPositionPrices from '../components/market/BeiPositionPrices.vue'
const session = useSessionStore()
const { accounts, selected, orders, state, detailState, error, busy, accountOffset, orderOffset, settings, input, loadAccounts, selectAccount, retryDetail, createAccount, submit } = usePaperTrading()
const beiPrices = useBeiPositionPrices(selected)
const showCreate = ref(false), advancedOpen = ref(false)
const accountFields = [
  { key: 'name', label: 'Nama akun latihan', text: true, placeholder: 'Contoh: Latihan pertama' },
  { key: 'initial_cash', label: 'Saldo virtual awal (Rp)' },
]
const advancedFields = [
  { key: 'buy_fee', label: 'Biaya beli (%)' }, { key: 'sell_fee', label: 'Biaya jual (%)' },
  { key: 'slippage', label: 'Perkiraan selisih harga (%)' },
  { key: 'risk_fraction', label: 'Batas rugi per transaksi (%)' },
  { key: 'max_portfolio_risk', label: 'Batas rugi total akun (%)' },
  { key: 'max_allocation', label: 'Maksimal modal per saham (%)' },
  { key: 'lot_size', label: 'Saham per lot', integer: true },
  { key: 'max_positions', label: 'Maksimum saham berbeda', integer: true },
]
watch(error, value => { if (value && showCreate.value) advancedOpen.value = true })
const shares = computed(() => /^\d+$/.test(String(input.lots)) ? Number(input.lots) * (selected.value?.lot_size || 100) : 0)
const money = value => moneyLabel(moneyUnits(value))
const number = value => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 6 }).format(value)
const percent = value => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 4 }).format(Number(value) * 100) + '%'
const pnl = value => String(value).startsWith('-') ? '-' + money(String(value).slice(1)) : money(value)
onMounted(() => loadAccounts())
</script>
<template>
  <section class="market-data-page min-w-0">
    <header class="page-heading"><div><p class="eyebrow">SIMULASI SAJA</p><h1>Latihan Trading</h1><p class="intro">Latihan beli dan jual saham dengan saldo virtual serta harga manual. Tidak ada transaksi uang sungguhan.</p></div></header>
    <GlobalNotification />
    <p v-if="state === 'loading'" role="status">Memuat akun latihan...</p>
    <p v-else-if="state === 'denied'" role="alert">Kamu tidak memiliki izin melihat akun latihan.</p>
    <div v-else-if="state === 'error'" role="alert">{{ error }} <BaseButton :disabled="busy" @click="loadAccounts()">Coba lagi</BaseButton></div>
    <template v-else>
      <p v-if="error" role="alert" class="text-sm text-(--error)">{{ error }}</p>
      <section class="panel min-w-0 max-w-[960px] rounded-[14px] border border-(--line) bg-(--surface) p-[22px] my-5">
        <div class="flex flex-wrap items-center justify-between gap-3"><h2>Akun latihan</h2><BaseButton v-if="session.can('trading.paper')" :disabled="busy" :aria-expanded="showCreate" aria-controls="paper-create" @click="showCreate = !showCreate">{{ showCreate ? 'Tutup form' : 'Buat akun latihan' }}</BaseButton></div>
        <form v-if="showCreate && session.can('trading.paper')" id="paper-create" class="mb-5 border-b border-(--line) pb-5" @submit.prevent="createAccount" @invalid.capture="advancedOpen = true">
          <p class="text-xs! text-(--muted)">Saldo ini hanya untuk latihan. Pengaturan akun belum dapat diubah setelah dibuat. Nominal tanpa pemisah ribuan; titik atau koma untuk desimal.</p>
          <fieldset :disabled="busy" class="m-0 min-w-0 border-0 p-0">
            <div class="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
              <label v-for="field in accountFields" :key="field.key" class="flex min-w-0 flex-col gap-1.5 text-xs font-semibold">{{ field.label }}<BaseInput v-model="settings[field.key]" :inputmode="field.text ? 'text' : 'decimal'" :maxlength="field.text ? 80 : 26" :placeholder="field.placeholder" required /></label>
            </div>
            <details :open="advancedOpen" class="my-4" @toggle="advancedOpen = $event.target.open">
              <summary class="cursor-pointer text-sm font-semibold">Pengaturan lanjutan</summary>
              <p class="text-xs! text-(--muted)">Isi persen: 1 berarti 1%. Nilai awal adalah contoh simulasi. Batas dihitung dari saldo dan biaya perolehan saham, bukan nilai pasar.</p>
              <div class="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <label v-for="field in advancedFields" :key="field.key" class="flex min-w-0 flex-col gap-1.5 text-xs font-semibold">{{ field.label }}<BaseInput v-model="settings[field.key]" :inputmode="field.integer ? 'numeric' : 'decimal'" required /></label>
              </div>
            </details>
            <BaseButton variant="primary" type="submit">{{ busy ? 'Memproses...' : 'Buat akun' }}</BaseButton>
          </fieldset>
        </form>
        <p v-if="!accounts.length" class="text-sm text-(--muted)">Belum ada akun latihan pada halaman ini.</p>
        <div v-else class="max-w-full overflow-x-auto"><table><thead><tr><th>Nama akun</th><th>Saldo virtual</th><th>Aksi</th></tr></thead><tbody><tr v-for="item in accounts" :key="item.id"><td>{{ item.name }}</td><td>{{ money(item.cash) }}</td><td><BaseButton size="compact" :disabled="busy" @click="selectAccount(item)">{{ selected?.id === item.id ? 'Dipilih' : 'Buka' }}</BaseButton></td></tr></tbody></table></div>
        <nav class="mt-3 flex gap-3" aria-label="Halaman akun latihan"><BaseButton v-if="accountOffset > 0" :disabled="busy" @click="loadAccounts(accountOffset - 20)">Sebelumnya</BaseButton><BaseButton v-if="accounts.length === 20" :disabled="busy" @click="loadAccounts(accountOffset + 20)">Berikutnya</BaseButton></nav>
      </section>
      <p v-if="detailState === 'loading'" role="status">Memuat rincian akun...</p>
      <p v-else-if="detailState === 'denied'" role="alert">Kamu tidak memiliki izin membuka akun ini.</p>
      <p v-else-if="detailState === 'error'" role="alert">Rincian akun gagal dimuat. <BaseButton :disabled="busy" @click="retryDetail">Coba lagi</BaseButton></p>
      <template v-else-if="detailState === 'ready' && selected">
        <section class="panel min-w-0 max-w-[960px] rounded-[14px] border border-(--line) bg-(--surface) p-[22px] my-5">
          <h2>{{ selected.name }}</h2><p class="font-semibold">Saldo virtual: {{ money(selected.cash) }}</p>
          <p class="text-xs! text-(--muted)">Risiko per transaksi {{ percent(selected.risk_fraction) }}, risiko total {{ percent(selected.max_portfolio_risk) }}, modal per saham {{ percent(selected.max_allocation) }}. Maksimum {{ selected.max_positions }} saham berbeda.</p>
          <h3>Saham yang dimiliki</h3><p v-if="!selected.positions.length" class="text-sm text-(--muted)">Belum ada saham. Catat pembelian latihan di bawah.</p>
          <div v-else class="max-w-full overflow-x-auto"><table><thead><tr><th>Saham</th><th>Jumlah</th><th>Total biaya beli</th><th>Harga batas rugi</th><th>Estimasi rugi pada batas</th></tr></thead><tbody><tr v-for="row in selected.positions" :key="row.symbol"><td>{{ row.symbol }}</td><td>{{ number(row.quantity / selected.lot_size) }} lot / {{ number(row.quantity) }} saham</td><td>{{ money(row.cost_basis) }}</td><td>{{ money(row.stop_price) }}</td><td>{{ money(row.risk_at_stop) }}</td></tr></tbody></table></div>
          <p class="text-xs! text-(--muted)">Harga batas rugi hanya acuan perhitungan; penjualan tidak dijalankan otomatis.</p>
        </section>
        <section v-if="session.can('trading.paper')" class="panel min-w-0 max-w-[960px] rounded-[14px] border border-(--line) bg-(--surface) p-[22px] my-5">
          <h2>Latihan beli / jual</h2><p class="text-xs! text-(--muted)">Akun: {{ selected.name }}. Harga dan batas jumlah saham diisi manual. Pembelian baru untuk kode yang masih dimiliki belum didukung. Nominal tanpa pemisah ribuan; titik atau koma untuk desimal.</p>
          <form @submit.prevent="submit"><fieldset :disabled="busy" class="m-0 min-w-0 border-0 p-0">
            <div class="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <label class="flex min-w-0 flex-col gap-1.5 text-xs font-semibold">Kode saham<BaseInput v-model="input.symbol" maxlength="12" placeholder="Contoh: BBCA" required /></label>
              <label class="flex min-w-0 flex-col gap-1.5 text-xs font-semibold">Beli atau jual<BaseSelect v-model="input.side" :disabled="busy" :options="[{ value: 'BUY', label: 'Beli' }, { value: 'SELL', label: 'Jual' }]" /></label>
              <label class="flex min-w-0 flex-col gap-1.5 text-xs font-semibold">Jumlah lot<BaseInput v-model="input.lots" inputmode="numeric" required /><span class="font-normal text-(--muted)">1 lot = {{ selected.lot_size }} saham. Total: {{ number(shares) }} saham.</span></label>
              <label class="flex min-w-0 flex-col gap-1.5 text-xs font-semibold">Rencana harga {{ input.side === 'BUY' ? 'beli' : 'jual' }} (Rp/saham)<BaseInput v-model="input.reference_price" inputmode="decimal" placeholder="Contoh: 1000" required /></label>
              <label v-if="input.side === 'BUY'" class="flex min-w-0 flex-col gap-1.5 text-xs font-semibold">Harga batas rugi (Rp/saham)<BaseInput v-model="input.stop_price" inputmode="decimal" placeholder="Contoh: 950" required /></label>
              <label class="flex min-w-0 flex-col gap-1.5 text-xs font-semibold">Batas jumlah saham yang bisa ditransaksikan<BaseInput v-model="input.liquid_shares" inputmode="numeric" placeholder="Contoh: 10000" required /><span class="font-normal text-(--muted)">Dalam saham, bukan lot. Ini asumsi latihan, bukan volume pasar.</span></label>
            </div>
            <p class="text-xs! text-(--muted)">Biaya beli {{ percent(selected.buy_fee) }}, biaya jual {{ percent(selected.sell_fee) }}, selisih harga {{ percent(selected.slippage) }}.</p>
            <BaseButton variant="primary" type="submit">{{ busy ? 'Memproses...' : 'Catat transaksi latihan' }}</BaseButton>
          </fieldset></form>
        </section>
        <section class="panel min-w-0 max-w-[960px] rounded-[14px] border border-(--line) bg-(--surface) p-[22px] my-5">
          <h2>Riwayat latihan</h2><p v-if="!orders.length" class="text-sm text-(--muted)">Belum ada transaksi pada halaman ini.</p>
          <div v-else class="max-w-full overflow-x-auto"><table><thead><tr><th>Waktu (WIB)</th><th>Saham</th><th>Jenis</th><th>Jumlah saham</th><th>Harga manual</th><th>Harga simulasi</th><th>Biaya</th><th>Untung/rugi</th></tr></thead><tbody><tr v-for="row in orders" :key="row.id"><td>{{ new Date(row.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) }}</td><td>{{ row.symbol }}</td><td>{{ row.side === 'BUY' ? 'Beli' : 'Jual' }}</td><td>{{ number(row.quantity) }}</td><td>{{ money(row.reference_price) }}</td><td>{{ money(row.fill_price) }}</td><td>{{ money(row.fee) }}</td><td :class="profitColor(row.realized_pnl)">{{ pnl(row.realized_pnl) }}</td></tr></tbody></table></div>
          <nav class="mt-3 flex gap-3" aria-label="Halaman riwayat latihan"><BaseButton v-if="orderOffset > 0" :disabled="busy" @click="selectAccount(selected, orderOffset - 20)">Sebelumnya</BaseButton><BaseButton v-if="orders.length === 20" :disabled="busy" @click="selectAccount(selected, orderOffset + 20)">Berikutnya</BaseButton></nav>
        </section>
        <details class="max-w-[960px] min-w-0"><summary class="cursor-pointer text-sm font-semibold">Harga BEI dan alat tambahan</summary>
          <PositionTrailing v-if="session.can('trading.paper') && session.can('market.view')" :key="`paper-${selected.id}`" kind="paper" :account-id="selected.id" :positions="selected.positions" />
          <BeiPositionPrices v-if="session.can('market.view')" :rows="beiPrices.rows.value" :state="beiPrices.state.value" :error="beiPrices.error.value" @load="beiPrices.load" />
        </details>
      </template>
    </template>
  </section>
</template>
