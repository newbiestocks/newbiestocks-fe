<script setup>
import { computed, ref, watch } from 'vue'
import BaseSelect from '../BaseSelect.vue'
import MarketDatePicker from './MarketDatePicker.vue'
import { useTradeMarket } from '../../composables/useTradeMarket'
import { moneyLabel, moneyUnits, moneyString, stockbitFee, tradeAmounts } from '../../shared/tradeAmounts'
const props = defineProps({ creationMode: Boolean, fixedSymbol: { type: String, default: '' }, initialSide: { type: String, default: 'BUY' }, busy: Boolean, accountReady: Boolean, accountName: { type: String, default: '' }, cash: { type: [String, Number], default: '0' }, positions: { type: Array, default: () => [] } })
const emit = defineEmits(['submit'])
const { dates, date, symbol, rows, selected, dateState, state, error, loadDates, loadRows } = useTradeMarket()
watch([() => props.fixedSymbol, rows], () => { if (!props.creationMode) symbol.value = props.fixedSymbol }, { immediate: true })
const side = ref(props.creationMode ? 'BUY' : props.initialSide), price = ref(''), lots = ref('')
const automaticFee = computed(() => stockbitFee(price.value, lots.value, side.value))
const fee = computed(() => automaticFee.value == null ? '0.00' : moneyString(automaticFee.value))
const submitted = ref(false)
watch([date, symbol], () => { price.value = ''; submitted.value = false })
const options = computed(() => rows.value.filter(row => /^[A-Z0-9]{1,12}$/.test(row.symbol)).map(row => ({ value: row.symbol, label: row.symbol })))
const amounts = computed(() => tradeAmounts(price.value, lots.value, fee.value, side.value, selected.value?.low_price, selected.value?.high_price))
const validation = computed(() => {
  if (String(price.value).length > 5) return 'Harga maksimal 5 karakter.'
  if (amounts.value.error) return amounts.value.error
  if (side.value === 'BUY' && (moneyUnits(props.cash) == null || amounts.value.total > moneyUnits(props.cash))) return 'Saldo tersedia tidak cukup untuk pembelian beserta biaya.'
  if (props.accountReady && side.value === 'SELL' && amounts.value.quantity > Number(props.positions.find(row => row.symbol === symbol.value)?.quantity || 0)) return 'Jumlah saham yang dijual melebihi posisi tercatat.'
  return ''
})
function submit() {
  submitted.value = true
  if ((!props.creationMode && !props.accountReady) || props.busy || state.value !== 'ready' || !selected.value || validation.value) return
  emit('submit', { symbol: symbol.value, side: side.value, quantity: amounts.value.quantity, price: price.value, fee: fee.value })
}
</script>
<template>
  <section data-v-ui-34e63b93 class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]">
    <h2 data-v-ui-34e63b93>{{ creationMode ? 'Tambah saham' : side === 'BUY' ? 'Tambah Lot' : 'Jual saham / lot' }}</h2>
    <p data-v-ui-34e63b93 v-if="!creationMode && accountReady" class="text-xs!">Portofolio: {{ accountName }} · Saldo tersedia: {{ moneyLabel(moneyUnits(cash)) }}</p>
    <p data-v-ui-34e63b93 v-else-if="!creationMode" class="text-xs!" role="status">Pilih Buka pada Portofolio saya untuk menentukan tempat pencatatan transaksi.</p>
    <p data-v-ui-34e63b93 class="text-xs!">{{ creationMode ? 'Pilih tanggal dan saham, lalu isi harga sesuai rentang bursa.' : 'Pilih tanggal dan isi harga sesuai rentang bursa.' }} 1 lot = 100 saham.</p>
    <p data-v-ui-34e63b93 v-if="!creationMode" class="text-xs!">Saham: {{ fixedSymbol }} · {{ side === 'BUY' ? 'Beli' : 'Jual' }}</p>
    <p data-v-ui-34e63b93 v-if="dateState === 'loading'" role="status">Memuat tanggal perdagangan...</p>
    <p data-v-ui-34e63b93 v-else-if="dateState === 'denied' || state === 'denied'" role="alert">Anda tidak memiliki izin melihat data pasar.</p>
    <p data-v-ui-34e63b93 v-else-if="dateState === 'error'" role="alert">{{ error }} <button data-v-ui-34e63b93 type="button" @click="loadDates">Coba lagi</button></p>
    <p data-v-ui-34e63b93 v-else-if="!dates.length">Belum ada data perdagangan BEI. Impor data melalui menu Data Saham.</p>
    <form data-v-ui-34e63b93 class="trade-form" @submit.prevent="submit">
      <div data-v-ui-34e63b93 class="trade-fields grid w-full min-w-0 grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-5" :class="{ 'creation-fields': creationMode }">
      <label data-v-ui-34e63b93>Tanggal acuan harga
        <MarketDatePicker data-v-ui-34e63b93 v-model="date" :available-dates="dates" :availability-state="dateState" :disabled="busy" class="[&_.market-date-popup]:left-0! [&_.market-date-popup]:right-auto!" label="Tanggal acuan harga" />
      </label>
      <label data-v-ui-34e63b93 v-if="creationMode">Saham<BaseSelect data-v-ui-34e63b93 v-model="symbol" :options="options" placeholder="Pilih kode saham" :disabled="busy || state !== 'ready'" required /></label>
      <label data-v-ui-34e63b93>Harga {{ side === 'BUY' ? 'beli' : 'jual' }} per saham (Rp)<BaseInput data-v-ui-34e63b93 :value="price" @input="price = $event.target.value" type="text" inputmode="decimal" maxlength="5" pattern="[0-9]+([.][0-9]{1,2})?" required :disabled="busy || !selected" :placeholder="selected?.low_price ? `Contoh: ${Number(selected.low_price)}` : 'Pilih saham terlebih dahulu'" /></label>
      <label data-v-ui-34e63b93>Jumlah lot<BaseInput data-v-ui-34e63b93 v-model="lots" type="number" min="1" max="10000000" step="1" required :disabled="busy || !selected" placeholder="Contoh: 1 lot" /></label>
      <label data-v-ui-34e63b93>Fee · {{ side === 'BUY' ? '0,15%' : '0,25%' }}<BaseInput data-v-ui-34e63b93 :value="moneyLabel(automaticFee)" type="text" readonly aria-describedby="trade-fee-note" /></label>
      <BaseButton data-v-ui-34e63b93 variant="primary" class="action" type="submit" :disabled="(!creationMode && !accountReady) || busy || state !== 'ready' || !selected || !!validation">{{ busy ? 'Menyimpan...' : creationMode ? 'Simpan pembelian' : 'Simpan transaksi' }}</BaseButton>
      </div>
      <p data-v-ui-34e63b93 v-if="state === 'loading'" role="status" class="col-span-full text-xs!">Memuat saham pada tanggal pilihan...</p>
      <p data-v-ui-34e63b93 v-else-if="state === 'error'" role="alert" class="col-span-full">{{ error }} <button data-v-ui-34e63b93 type="button" @click="loadRows">Coba lagi</button></p>
      <p data-v-ui-34e63b93 v-if="!creationMode && state === 'ready' && !selected" role="alert" class="text-xs!">Data harga {{ fixedSymbol }} tidak tersedia pada tanggal ini. Pilih tanggal lain.</p>
      <p data-v-ui-34e63b93 v-else-if="state === 'ready' && !rows.length" class="col-span-full">Tidak ada data saham pada tanggal ini.</p>
      <section data-v-ui-34e63b93 v-if="selected" class="trade-market-info col-span-full min-w-0 rounded-lg [border:1px_solid_var(--line)] bg-(--app-bg) p-[14px]" aria-label="Informasi harga saham pilihan" aria-live="polite">
        <div data-v-ui-34e63b93 class="trade-market-heading flex flex-wrap items-center gap-3 border-b border-(--line) pb-3 text-xs"><strong data-v-ui-34e63b93>{{ selected.symbol }}</strong><span data-v-ui-34e63b93>{{ new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${selected.market_date}T00:00:00Z`)) }}</span></div>
        <dl data-v-ui-34e63b93 class="trade-market-metrics m-0 grid grid-cols-1 gap-4 pt-3 sm:grid-cols-2 xl:grid-cols-3">
          <div data-v-ui-34e63b93><dt data-v-ui-34e63b93>Rentang harga</dt><dd data-v-ui-34e63b93>{{ moneyLabel(moneyUnits(selected.low_price)) }} – {{ moneyLabel(moneyUnits(selected.high_price)) }}</dd></div>
          <div data-v-ui-34e63b93><dt data-v-ui-34e63b93>Penutupan</dt><dd data-v-ui-34e63b93>{{ moneyLabel(moneyUnits(selected.close_price)) }}</dd></div>
          <div data-v-ui-34e63b93><dt data-v-ui-34e63b93>Sumber</dt><dd data-v-ui-34e63b93>{{ !selected.source || selected.source === 'bei.public.eod' ? 'BEI EOD' : selected.source }}</dd></div>
        </dl>
      </section>
      <p data-v-ui-34e63b93 id="trade-fee-note" class="col-span-full text-xs!">Fee beli 0,15%; fee jual 0,25% sudah termasuk PPh final 0,1%. Dihitung otomatis dari nilai transaksi.</p>
      <dl data-v-ui-34e63b93 v-if="!amounts.error" class="trade-summary col-span-full m-0 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-live="polite">
        <div data-v-ui-34e63b93 class="trade-summary-item flex min-w-0 flex-col justify-between gap-2 rounded-lg [border:1px_solid_var(--line)] bg-(--app-bg) p-[14px]"><dt data-v-ui-34e63b93>Jumlah saham</dt><dd data-v-ui-34e63b93>{{ new Intl.NumberFormat('id-ID').format(amounts.quantity) }} <span data-v-ui-34e63b93 class="trade-summary-unit text-xs font-normal text-(--muted)">saham</span></dd></div>
        <div data-v-ui-34e63b93 class="trade-summary-item flex min-w-0 flex-col justify-between gap-2 rounded-lg [border:1px_solid_var(--line)] bg-(--app-bg) p-[14px]"><dt data-v-ui-34e63b93>Nilai transaksi</dt><dd data-v-ui-34e63b93>{{ moneyLabel(amounts.gross) }}</dd></div>
        <div data-v-ui-34e63b93 class="trade-summary-item flex min-w-0 flex-col justify-between gap-2 rounded-lg [border:1px_solid_var(--line)] bg-(--app-bg) p-[14px]"><dt data-v-ui-34e63b93>Total biaya</dt><dd data-v-ui-34e63b93>{{ moneyLabel(amounts.fee) }}</dd></div>
        <div data-v-ui-34e63b93 class="trade-summary-item flex min-w-0 flex-col justify-between gap-2 rounded-lg [border:1px_solid_var(--line)] bg-(--app-bg) p-[14px]"><dt data-v-ui-34e63b93>{{ side === 'BUY' ? 'Total potongan saldo' : 'Hasil bersih penjualan' }}</dt><dd data-v-ui-34e63b93>{{ moneyLabel(amounts.total) }}</dd></div>
      </dl>
      <p data-v-ui-34e63b93 v-if="validation && (submitted || price && lots)" role="alert" class="col-span-full text-xs! text-(--error)!">{{ validation }}</p>
      <p data-v-ui-34e63b93 class="col-span-full text-xs!">Tanggal pilihan hanya menjadi acuan harga. Transaksi dicatat pada waktu penyimpanan.</p>
    </form>
  </section>
</template>
