<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
import { queryVersion } from '../shared/queryCache'
// Pencatatan manual: tidak mengirim order atau terhubung ke broker.
import { nextTick, onMounted, ref, watch } from 'vue'
import BaseSelect from '../components/BaseSelect.vue'
import { portfolio } from '../services/portfolio'
import BeiPositionPrices from '../components/market/BeiPositionPrices.vue'
import PortfolioTradeForm from '../components/market/PortfolioTradeForm.vue'
import PortfolioTransactions from '../components/market/PortfolioTransactions.vue'
import { moneyUnits, moneyString, moneyLabel, profitColor, lotsLabel } from '../shared/tradeAmounts'
import { useBeiPositionPrices } from '../composables/useBeiPositionPrices'
import { Undo2, Wallet, Landmark } from 'lucide-vue-next'
import { useSessionStore } from '../stores/session'
const session = useSessionStore()
import { askReason, confirmAction, showSuccess, showSuccessDialog, showErrorDialog } from '../shared/alert'
const accounts = ref([]), account = ref(null), history = ref([]), cashHistory = ref([]), auditLog = ref([])
const state = ref('loading'), detailState = ref('idle'), error = ref(''), busy = ref(false)
const accountsBusy = ref(false)
let detailSequence = 0
const name = ref(''), openingCash = ref('0'), symbol = ref(''), side = ref('BUY'), quantity = ref(100), price = ref(''), fee = ref('0')
const accountOffset = ref(0), historyOffset = ref(0), cashOffset = ref(0), pendingId = ref(null)
const tradeFormVersion = ref(0)
const creationVersion = ref(0), creationError = ref('')
let purchaseRequestId = null, purchaseKey = ''
const deleteNotice = ref('')
const showTradeForm = ref(false), tradeFormPanel = ref(null)
const wallet = ref({ cash: '0', capital: '0' })
const portfolioView = ref('active')
const showCashForm = ref(false)
const createFormMounted = ref(false)
const detailSnapshots = new Map()
const showCreateForm = ref(false), tradeSide = ref('BUY')
function toggleCreateForm() {
  if (portfolioView.value !== 'active') {
    portfolioView.value = 'active'; accountOffset.value = 0; loadAccounts()
  }
  if ((moneyUnits(wallet.value.cash) ?? 0n) <= 0n) {
    showCreateForm.value = false
    showCashForm.value = true
    cashDirection.value = 'DEPOSIT'
    return
  }
  createFormMounted.value = true
  showCreateForm.value = !showCreateForm.value
}
async function togglePortfolio(item) {
  if (busy.value || detailState.value === 'loading') return
  showTradeForm.value = false
  if (account.value?.id === item.id && detailState.value === 'ready') {
    detailSequence++
    account.value = null; detailState.value = 'idle'
  } else await selectAccount(item)
}
function signedMoney(value) {
  if (value == null) return 'Belum lengkap'
  const negative = String(value).startsWith('-')
  return `${negative ? '−' : ''}${moneyLabel(moneyUnits(negative ? String(value).slice(1) : value))}`
}
async function openTradeForm(item, side = 'BUY') {
  await selectAccount(item)
  if (detailState.value !== 'ready' || account.value?.id !== item.id) return
  showTradeForm.value = true
  tradeSide.value = side
  await nextTick()
  tradeFormPanel.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
let pendingTradeKey = ''
const beiPrices = useBeiPositionPrices(account)
const cashDirection = ref('DEPOSIT'), cashAmount = ref(''), cashNote = ref(''), cashRequestId = ref(null)
watch([cashDirection, cashAmount, cashNote], () => { cashRequestId.value = null })
watch([symbol, side, quantity, price, fee], () => { pendingId.value = null })
async function loadAccounts() {
  if (accountsBusy.value) return
  accountsBusy.value = true
  const hadContent = state.value === 'ready'
  if (!hadContent) state.value = 'loading'
  error.value = ''
  try { const [items, balance] = await Promise.all([portfolio.list(accountOffset.value, session.can('market.view'), portfolioView.value), portfolio.wallet()]); accounts.value = items; wallet.value = balance; state.value = 'ready' }
  catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : hadContent ? 'ready' : 'error' }
  finally { accountsBusy.value = false }
}
async function changePortfolioView(view) {
  if (busy.value || accountsBusy.value || portfolioView.value === view) return
  detailSequence++
  portfolioView.value = view; accountOffset.value = 0
  account.value = null; detailState.value = 'idle'; showTradeForm.value = false; showCreateForm.value = false
  history.value = []; cashHistory.value = []; auditLog.value = []
  await loadAccounts()
}
function soldDate(value) {
  if (!value) return 'Belum tersedia'
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(value)) + ' WIB'
}
async function createAccount() {
  busy.value = true; error.value = ''
  try { await portfolio.create(name.value.trim(), openingCash.value); name.value = ''; openingCash.value = '0'; accountOffset.value = 0; await loadAccounts() }
  catch (err) { error.value = err.message } finally { busy.value = false }
}
async function removeAccount(item) {
  if (busy.value) return
  const answer = await confirmAction('Hapus portofolio?', `${item.name} beserta riwayat beli dan jualnya akan dihapus. Saldo dikembalikan dengan membatalkan seluruh transaksi portofolio ini.`, 'Hapus', { compact: true, variant: 'danger' })
  if (!answer.isConfirmed || busy.value) return
  busy.value = true; error.value = ''; deleteNotice.value = ''
  try {
    await portfolio.remove(item.id)
    if (account.value?.id === item.id) {
      account.value = null; history.value = []; cashHistory.value = []; auditLog.value = []
      detailState.value = 'idle'; pendingId.value = null
      cashRequestId.value = null; cashOffset.value = 0; historyOffset.value = 0
    }
    await loadAccounts()
    if (!accounts.value.length && accountOffset.value > 0 && state.value === 'ready') {
      accountOffset.value = Math.max(0, accountOffset.value - 20)
      await loadAccounts()
    }
    deleteNotice.value = 'Portofolio dan riwayat transaksinya dihapus.'
    await showSuccessDialog('Portofolio dihapus')
  } catch (err) { error.value = err.message; await showErrorDialog('Portofolio belum terhapus', err.message) }
  finally { busy.value = false }
}
async function createWithPurchase(payload) {
  if (busy.value) return
  const total = moneyUnits(payload.price) * BigInt(payload.quantity) + moneyUnits(payload.fee)
  const numberFormat = new Intl.NumberFormat('id-ID')
  const details = [
    `Jumlah: ${numberFormat.format(payload.quantity / 100)} lot (${numberFormat.format(payload.quantity)} saham)`,
    `Harga beli: ${moneyLabel(moneyUnits(payload.price))} per saham`,
    `Nilai pembelian: ${moneyLabel(moneyUnits(payload.price) * BigInt(payload.quantity))}`,
    `Fee: ${moneyLabel(moneyUnits(payload.fee))}`,
    '',
    `Total pembelian: ${moneyLabel(total)}`,
  ].join('\n')
  const answer = await confirmAction(`Simpan pembelian ${payload.symbol}?`, details, 'Ya, simpan')
  if (!answer.isConfirmed || busy.value) return
  busy.value = true; creationError.value = ''
  try {
    const key = JSON.stringify(payload)
    if (purchaseKey !== key) { purchaseRequestId = null; purchaseKey = key }
    purchaseRequestId ||= crypto.randomUUID()
    const result = await portfolio.purchase({ ...payload, request_id: purchaseRequestId })
    portfolioView.value = 'active'; accountOffset.value = 0
    await selectAccount({ id: result.portfolio_id, name: result.name })
    await loadAccounts()
    purchaseRequestId = null; purchaseKey = ''
    creationVersion.value++; showCreateForm.value = false
    showSuccess(result.created ? 'Saham ditambahkan' : 'Lot saham ditambahkan')
  } catch (err) { creationError.value = err.message }
  finally { busy.value = false }
}
async function selectAccount(item, offset = 0) {
  const sequence = ++detailSequence
  if (account.value?.id !== item.id) { cashOffset.value = 0; pendingId.value = null; cashRequestId.value = null; showTradeForm.value = false }
  const snapshotKey = `${item.id}:${offset}:${cashOffset.value}`
  const snapshot = detailSnapshots.get(snapshotKey)
  if (snapshot && snapshot.version === queryVersion('portfolio') && snapshot.expires > Date.now()) {
    if (account.value?.id === item.id && detailState.value === 'ready' && historyOffset.value === offset) return
    const saved = structuredClone(snapshot.data)
    account.value = saved.account; history.value = saved.transactions; cashHistory.value = saved.cashEntries; auditLog.value = saved.audit
    historyOffset.value = offset; detailState.value = 'ready'; error.value = ''
    return
  }
  detailState.value = 'loading'; error.value = ''; historyOffset.value = offset
  try {
    const [details, transactions, cashEntries, audit] = await Promise.all([
      portfolio.details(item.id), portfolio.transactions(item.id, offset), portfolio.cashEntries(item.id, cashOffset.value), portfolio.audit(item.id),
    ])
    const [buys, sells] = offset === 0 && transactions.length < 20
      ? [transactions.filter(row => row.side === 'BUY'), transactions.filter(row => row.side === 'SELL')]
      : await Promise.all([portfolio.transactions(item.id, 0, 'BUY', 11), portfolio.transactions(item.id, 0, 'SELL', 11)])
    if (sequence !== detailSequence) return
    const loaded = { ...item, ...details, tradeHistory: { BUY: buys, SELL: sells } }
    detailSnapshots.set(snapshotKey, { version: queryVersion('portfolio'), expires: Infinity, data: structuredClone({ account: loaded, transactions, cashEntries, audit }) })
    if (detailSnapshots.size > 20) detailSnapshots.delete(detailSnapshots.keys().next().value)
    account.value = loaded
    history.value = transactions; cashHistory.value = cashEntries; auditLog.value = audit; detailState.value = 'ready'
  }
  catch (err) { if (sequence !== detailSequence) return; error.value = err.message; detailState.value = 'error' }
}
async function submitTrade(input) {
  if (busy.value) return
  const payload = input?.symbol ? { ...input } : { symbol: symbol.value, side: side.value, quantity: Number(quantity.value), price: price.value, fee: fee.value }
  const accountId = account.value.id
  const confirmation = await confirmAction('Simpan transaksi manual?', `${payload.side} ${payload.quantity} saham ${payload.symbol.toUpperCase()} pada harga ${payload.price}, total biaya Rp ${payload.fee}. Ini hanya pencatatan.`, 'Ya, simpan')
  if (!confirmation.isConfirmed) return
  if (busy.value || account.value?.id !== accountId) return
  busy.value = true; error.value = ''
  try {
    const key = JSON.stringify({ accountId, ...payload })
    if (pendingTradeKey !== key) { pendingId.value = null; pendingTradeKey = key }
    pendingId.value ||= crypto.randomUUID()
    await portfolio.trade(accountId, { request_id: pendingId.value, ...payload })
    pendingId.value = null; symbol.value = ''; price.value = ''; fee.value = '0'; quantity.value = 100
    tradeFormVersion.value++
    showTradeForm.value = false
    await selectAccount(account.value)
    portfolioView.value = payload.side === 'SELL' && account.value.positions.length === 0 ? 'history' : 'active'
    accountOffset.value = 0
    await loadAccounts()
  } catch (err) { error.value = err.message } finally { busy.value = false }
}
async function moveCash() {
  const label = { DEPOSIT: 'Setoran', WITHDRAW: 'Penarikan', DIVIDEND: 'Dividen' }[cashDirection.value]
  const answer = await confirmAction('Simpan mutasi saldo?', `${label} Rp ${cashAmount.value} dicatat pada saldo akun Anda.`, 'Ya, simpan')
  if (!answer.isConfirmed) return
  busy.value = true; error.value = ''
  try {
    cashRequestId.value ||= crypto.randomUUID()
    await portfolio.moveWallet( { request_id: cashRequestId.value, direction: cashDirection.value, amount: cashAmount.value, note: cashNote.value })
    cashRequestId.value = null; cashAmount.value = ''; cashNote.value = ''; cashOffset.value = 0
    if (account.value) await selectAccount(account.value, historyOffset.value); await loadAccounts()
  } catch (err) { error.value = err.message } finally { busy.value = false }
}
// Satu request_id per percobaan: pengulangan klik/retry tidak membuat pembatalan ganda di server.
const reversalIds = {}
const auditLabels = { delete_transaction: 'Hapus transaksi salah input', reverse_transaction: 'Pembatalan transaksi', reverse_cash_entry: 'Pembatalan mutasi saldo' }
async function reverseEntry(kind, item) {
  const isTrade = kind === 'transaction'
  const desc = isTrade ? `${item.side} ${item.quantity} saham ${item.symbol} pada harga ${item.price}` : `${item.direction === 'DEPOSIT' ? 'Setoran' : item.direction === 'DIVIDEND' ? 'Dividen' : 'Penarikan'} Rp ${item.amount}`
  const answer = await askReason(isTrade ? 'Hapus transaksi salah input?' : 'Batalkan pencatatan ini?', isTrade ? `${item.side === 'BUY' ? 'Pembelian' : 'Penjualan'} ${new Intl.NumberFormat('id-ID').format(item.quantity / 100)} lot (${new Intl.NumberFormat('id-ID').format(item.quantity)} saham) ${item.symbol} seharga ${moneyLabel(moneyUnits(item.price))} per saham akan dihapus permanen. Saldo dan jumlah saham dikembalikan seperti sebelum transaksi.` : `${desc}. Riwayat asli tetap tersimpan dan sistem mencatat entri pembalik.`, isTrade ? 'Ya, hapus' : 'Ya, batalkan')
  if (!answer.isConfirmed) return
  const key = `${kind}:${item.id}:${answer.value}`
  busy.value = true; error.value = ''
  try {
    reversalIds[key] ||= crypto.randomUUID()
    const body = { request_id: reversalIds[key], reason: answer.value }
    if (isTrade) {
      const result = await portfolio.deleteTransaction(account.value.id, item.id, body)
      portfolioView.value = 'active'; accountOffset.value = 0
      if (result.portfolio_archived) {
        detailSequence++
        account.value = null; detailState.value = 'idle'; showTradeForm.value = false
        history.value = []; cashHistory.value = []; auditLog.value = []
        historyOffset.value = 0; cashOffset.value = 0; pendingId.value = null
      }
    } else await portfolio.reverseCashEntry(account.value.id, item.id, body)
    delete reversalIds[key]
    if (account.value) await selectAccount(account.value, historyOffset.value)
    await loadAccounts()
    if (!accounts.value.length && accountOffset.value > 0) {
      accountOffset.value = Math.max(0, accountOffset.value - 20)
      await loadAccounts()
    }
    showSuccess(isTrade ? 'Transaksi dihapus' : 'Pembatalan dicatat', isTrade ? '' : 'Saldo dan posisi sudah disesuaikan.')
  } catch (err) { error.value = err.message } finally { busy.value = false }
}
onMounted(loadAccounts)
</script>
<template>
  <section data-v-ui-ebd690ca class="portfolio-page market-data-page min-w-0">
    <header data-v-ui-ebd690ca class="page-heading text-left">
      <div data-v-ui-ebd690ca>
        <p data-v-ui-ebd690ca class="eyebrow">PENCATATAN PRIBADI</p>
        <h1 data-v-ui-ebd690ca>Portofolio</h1>
        <p data-v-ui-ebd690ca class="intro">Catat transaksi secara manual. Fitur ini tidak mengirim order ke broker.</p>
      </div>
    </header>
    <GlobalNotification />
    <p data-v-ui-ebd690ca v-if="state === 'loading'">Memuat portofolio...</p><p data-v-ui-ebd690ca v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin portofolio.</p>
    <div data-v-ui-ebd690ca v-else-if="state === 'error'" role="alert">{{ error }} <BaseButton data-v-ui-ebd690ca @click="loadAccounts">Coba lagi</BaseButton></div>
    <template v-else>
      <section data-v-ui-ebd690ca class="panel portfolio-accounts min-w-0 bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]" aria-labelledby="portfolio-accounts-title">
        <div data-v-ui-ebd690ca class="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 data-v-ui-ebd690ca id="portfolio-accounts-title" class="m-0! mr-auto! text-left text-[.98rem]">{{ portfolioView === 'history' ? 'Riwayat portofolio' : 'Portofolio saya' }}</h2>
          <BaseButton data-v-ui-ebd690ca v-if="session.can('portfolio.manage')" type="button" class="ui-button" :disabled="busy" :aria-expanded="showCashForm" aria-controls="portfolio-cash-settings" @click="showCashForm = !showCashForm">Atur saldo</BaseButton>
          <BaseButton data-v-ui-ebd690ca variant="primary" v-if="session.can('portfolio.manage')" type="button" class="ui-button ui-button-primary" :disabled="busy" :aria-expanded="showCreateForm" @click="toggleCreateForm">{{ showCreateForm ? 'Tutup form' : 'Tambah saham' }}</BaseButton>
        </div>
        <nav class="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Status portofolio">
          <BaseButton type="button" role="tab" :variant="portfolioView === 'active' ? 'primary' : 'default'" :aria-selected="portfolioView === 'active'" :disabled="busy || accountsBusy" @click="changePortfolioView('active')">Portofolio aktif</BaseButton>
          <BaseButton type="button" role="tab" :variant="portfolioView === 'history' ? 'primary' : 'default'" :aria-selected="portfolioView === 'history'" :disabled="busy || accountsBusy" @click="changePortfolioView('history')">Riwayat portofolio</BaseButton>
        </nav>
        <dl class="mb-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2" aria-label="Ringkasan saldo akun" aria-live="polite">
          <div class="flex min-w-0 items-center gap-3 rounded-lg border border-[color-mix(in_srgb,var(--teal)_25%,var(--line))] bg-[color-mix(in_srgb,var(--teal)_6%,var(--surface))] p-3">
            <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--teal)_12%,var(--surface))] text-(--teal)"><Wallet :size="18" aria-hidden="true" /></span>
            <div class="min-w-0"><dt class="text-xs text-(--muted)">Saldo akun</dt><dd class="m-0 mt-1 text-base font-semibold tabular-nums text-(--teal) [overflow-wrap:anywhere]">{{ moneyLabel(moneyUnits(wallet.cash)) }}</dd></div>
          </div>
          <div class="flex min-w-0 items-center gap-3 rounded-lg border border-[color-mix(in_srgb,var(--blue)_25%,var(--line))] bg-[color-mix(in_srgb,var(--blue)_6%,var(--surface))] p-3">
            <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--blue)_12%,var(--surface))] text-(--blue)"><Landmark :size="18" aria-hidden="true" /></span>
            <div class="min-w-0"><dt class="text-xs text-(--muted)">Total modal bersih</dt><dd class="m-0 mt-1 text-base font-semibold tabular-nums text-(--blue) [overflow-wrap:anywhere]">{{ moneyLabel(moneyUnits(wallet.capital)) }}</dd></div>
          </div>
        </dl>
        <p data-v-ui-ebd690ca v-if="session.can('portfolio.manage') && (moneyUnits(wallet.cash) ?? 0n) <= 0n" role="status" class="text-xs!">Isi saldo terlebih dahulu melalui Atur saldo sebelum menambah saham.</p>
        <section data-v-ui-ebd690ca v-if="showCashForm && session.can('portfolio.manage')" id="portfolio-cash-settings" class="mb-4 w-full rounded-lg border border-(--line) p-3">
          <form data-v-ui-ebd690ca class="cash-settings-form flex flex-wrap items-end gap-2" @submit.prevent="moveCash">
            <label data-v-ui-ebd690ca>Jenis<BaseSelect data-v-ui-ebd690ca v-model="cashDirection" :searchable="false" :show-check="false" :disabled="busy" :options="[{ value: 'DEPOSIT', label: 'Tambah saldo' }, { value: 'WITHDRAW', label: 'Tarik saldo' }, { value: 'DIVIDEND', label: 'Dividen' }]" /></label>
            <label data-v-ui-ebd690ca>Nominal (Rp)<BaseInput data-v-ui-ebd690ca v-model="cashAmount" type="text" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" required :disabled="busy" /></label>
            <label data-v-ui-ebd690ca v-if="cashDirection === 'DIVIDEND'">Referensi dividen<BaseInput data-v-ui-ebd690ca v-model="cashNote" minlength="3" maxlength="200" required :disabled="busy" /></label>
            <BaseButton data-v-ui-ebd690ca variant="primary" class="action" :disabled="busy">Simpan</BaseButton>
          </form>
        </section>
        <div data-v-ui-ebd690ca v-if="createFormMounted" v-show="showCreateForm" class="portfolio-create mb-4">
      <PortfolioTradeForm data-v-ui-ebd690ca v-if="session.can('portfolio.manage') && session.can('market.view')" :key="`create-${creationVersion}`" creation-mode :cash="wallet.cash" :busy="busy" @submit="createWithPurchase" />
      <p data-v-ui-ebd690ca v-if="creationError" role="alert" class="text-(--error)">{{ creationError }}</p>
      <section data-v-ui-ebd690ca v-if="session.can('portfolio.manage') && !session.can('market.view')" class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]"><h2 data-v-ui-ebd690ca>Buat portofolio</h2><p data-v-ui-ebd690ca>Saldo awal dicatat dalam rupiah.</p><form data-v-ui-ebd690ca class="form-grid flex flex-wrap [align-items:end] gap-[12px]" @submit.prevent="createAccount"><label data-v-ui-ebd690ca>Nama<BaseInput data-v-ui-ebd690ca v-model="name" maxlength="80" required :disabled="busy" /></label><label data-v-ui-ebd690ca>Saldo awal (Rp)<BaseInput data-v-ui-ebd690ca v-model="openingCash" type="text" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" required :disabled="busy" /></label><BaseButton data-v-ui-ebd690ca variant="primary" class="action" :disabled="busy">Buat</BaseButton></form></section>
        </div>
        <p data-v-ui-ebd690ca v-if="deleteNotice" role="status" class="text-xs! text-(--muted)">{{ deleteNotice }}</p>
        <div data-v-ui-ebd690ca class="market-table-wrap overflow-x-auto max-w-[100%]" role="region" aria-label="Daftar portofolio" tabindex="0">
          <table data-v-ui-ebd690ca>
            <caption data-v-ui-ebd690ca class="sr-only">Daftar portofolio pribadi</caption>
            <thead><tr><th scope="col">Nama portofolio</th><template v-if="portfolioView === 'history'"><th>Total lot</th><th>Lot sisa</th><th>Lot terjual</th><th>Total pembelian</th><th>Hasil penjualan</th><th>Untung/rugi</th><th>Tanggal jual</th></template><template v-else><th scope="col" class="text-left">Total lot</th><th scope="col" class="text-left">Lot sisa</th><th scope="col" class="text-left">Lot terjual</th><th data-v-ui-ebd690ca v-if="session.can('market.view')" scope="col" class="text-left">Rata-rata beli</th><th data-v-ui-ebd690ca v-if="session.can('market.view')" scope="col" class="text-left">Harga penutupan</th><th data-v-ui-ebd690ca v-if="session.can('market.view')" scope="col" class="text-left">Modal posisi</th><th data-v-ui-ebd690ca v-if="session.can('market.view')" scope="col" class="text-left">Nilai saham</th><th data-v-ui-ebd690ca v-if="session.can('market.view')" scope="col" class="text-left">Untung/rugi berjalan</th><th data-v-ui-ebd690ca v-if="session.can('market.view')" scope="col" class="text-left">Untung/rugi (%)</th></template><th scope="col">Aksi</th></tr></thead>
            <tbody data-v-ui-ebd690ca>
              <tr data-v-ui-ebd690ca v-if="!accounts.length"><td data-v-ui-ebd690ca :colspan="portfolioView === 'history' ? 9 : session.can('market.view') ? 11 : 5" class="text-center text-(--muted)">{{ portfolioView === 'history' ? 'Belum ada portofolio yang selesai dijual.' : 'Belum ada portofolio aktif.' }}</td></tr>
              <tr data-v-ui-ebd690ca v-for="item in accounts" :key="item.id" class="cursor-pointer" tabindex="0" :aria-expanded="account?.id === item.id && detailState === 'ready'" :aria-controls="`portfolio-details-${item.id}`" @click="togglePortfolio(item)" @keydown.enter.self.prevent="togglePortfolio(item)" @keydown.space.self.prevent="togglePortfolio(item)">
                <td data-v-ui-ebd690ca class="font-semibold">{{ item.name }}</td>
                <template v-if="portfolioView === 'history'">
                  <td class="tabular-nums">{{ lotsLabel(item.bought_quantity) }}</td>
                  <td class="tabular-nums">{{ lotsLabel(item.remaining_quantity) }}</td>
                  <td class="tabular-nums">{{ lotsLabel(item.sold_quantity) }}</td>
                  <td class="tabular-nums">{{ signedMoney(item.total_purchase_cost) }}</td>
                  <td class="tabular-nums">{{ signedMoney(item.total_sale_proceeds) }}</td>
                  <td class="tabular-nums" :class="profitColor(item.realized_pnl)">{{ signedMoney(item.realized_pnl) }}</td>
                  <td>{{ soldDate(item.sold_at) }}</td>
                </template>
                <template v-else>
                <td class="text-left tabular-nums">{{ lotsLabel(item.bought_quantity) }}</td><td class="text-left tabular-nums">{{ lotsLabel(item.remaining_quantity) }}</td><td class="text-left tabular-nums">{{ lotsLabel(item.sold_quantity) }}</td><td data-v-ui-ebd690ca v-if="session.can('market.view')" class="text-left tabular-nums">{{ item.average_buy_price == null ? 'Belum tersedia' : signedMoney(item.average_buy_price) }}</td><td data-v-ui-ebd690ca v-if="session.can('market.view')" class="text-left tabular-nums">{{ item.closing_price == null ? 'Belum tersedia' : signedMoney(item.closing_price) }}</td><td data-v-ui-ebd690ca v-if="session.can('market.view')" class="text-left tabular-nums">{{ signedMoney(item.invested_cost) }}</td>
                <td data-v-ui-ebd690ca v-if="session.can('market.view')" class="text-left tabular-nums">{{ signedMoney(item.market_value) }}</td>
                <td data-v-ui-ebd690ca v-if="session.can('market.view')" class="text-left tabular-nums" :class="profitColor(item.unrealized_pnl)">{{ signedMoney(item.unrealized_pnl) }}</td>
                <td data-v-ui-ebd690ca v-if="session.can('market.view')" class="text-left tabular-nums" :class="profitColor(item.unrealized_pnl_percent)">{{ item.unrealized_pnl_percent == null ? 'Belum tersedia' : new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' }).format(Number(item.unrealized_pnl_percent)) + '%' }}</td>
                </template>
                <td data-v-ui-ebd690ca><div data-v-ui-ebd690ca class="flex items-center gap-2" @click.stop @keydown.stop><template v-if="portfolioView === 'active' && session.can('portfolio.manage') && session.can('market.view')"><BaseButton data-v-ui-ebd690ca variant="buy" size="compact" type="button" class="ui-button ui-button-buy ui-button-compact" :disabled="busy || detailState === 'loading'" @click="openTradeForm(item, 'BUY')">Tambah Lot</BaseButton><BaseButton data-v-ui-ebd690ca variant="sell" size="compact" type="button" class="ui-button ui-button-sell ui-button-compact" :disabled="busy || detailState === 'loading'" @click="openTradeForm(item, 'SELL')">Jual</BaseButton></template><BaseButton data-v-ui-ebd690ca variant="danger" size="compact" v-if="session.can('portfolio.manage')" type="button" class="ui-button ui-button-danger ui-button-compact portfolio-delete" :disabled="busy" @click="removeAccount(item)">Hapus</BaseButton></div></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p data-v-ui-ebd690ca v-if="portfolioView === 'active' && session.can('market.view') && accounts.length" class="text-xs! text-(--muted)">Nilai memakai penutupan BEI EOD {{ accounts[0].market_date || 'yang belum tersedia' }}. Untung/rugi berjalan = nilai saham − modal posisi, termasuk fee beli dan belum dikurangi fee jual.</p>
        <p v-if="portfolioView === 'history'" class="text-xs text-(--muted)">Hasil penjualan sudah dikurangi fee. Untung/rugi dihitung dari transaksi beli dan jual yang tercatat.</p>
        <nav data-v-ui-ebd690ca v-if="accountOffset > 0 || accounts.length === 20" class="favorite-pagination flex gap-[12px]" aria-label="Halaman portofolio">
          <BaseButton data-v-ui-ebd690ca type="button" :disabled="busy || accountOffset === 0" @click="accountOffset -= 20; loadAccounts()">Sebelumnya</BaseButton>
          <BaseButton data-v-ui-ebd690ca type="button" :disabled="busy || accounts.length < 20" @click="accountOffset += 20; loadAccounts()">Berikutnya</BaseButton>
        </nav>
      <p data-v-ui-ebd690ca v-if="error" role="alert" class="auth-error">{{ error }}</p>
      <div data-v-ui-ebd690ca v-if="detailState === 'loading' && !account" class="portfolio-detail-skeleton mt-4 flex min-h-[220px] flex-col gap-5 rounded-lg bg-(--surface) p-[14px]" role="status"><span data-v-ui-ebd690ca class="sr-only">Memuat rincian...</span><div data-v-ui-ebd690ca v-for="line in 5" :key="line" class="h-4 rounded bg-(--line) motion-safe:animate-pulse"></div></div>
      <div data-v-ui-ebd690ca v-if="detailState === 'error'" role="alert" class="text-xs">Rincian tidak dapat dimuat. <BaseButton data-v-ui-ebd690ca v-if="account" @click="selectAccount(account, historyOffset)">Coba lagi</BaseButton></div>
      <div data-v-ui-ebd690ca v-if="account" :id="`portfolio-details-${account.id}`" class="portfolio-details" ref="tradeFormPanel" :aria-busy="detailState === 'loading'" :inert="detailState === 'loading' || detailState === 'error'">
        <div data-v-ui-ebd690ca v-if="detailState === 'loading' || detailState === 'error'" class="portfolio-detail-cover absolute inset-0 z-20 bg-(--surface)" aria-hidden="true"><div data-v-ui-ebd690ca class="portfolio-detail-skeleton mt-4 flex min-h-[220px] flex-col gap-5 rounded-lg bg-(--surface) p-[14px]"><div data-v-ui-ebd690ca v-for="line in 5" :key="line" class="h-4 rounded bg-(--line) motion-safe:animate-pulse"></div></div></div>
        <div data-v-ui-ebd690ca class="flex flex-wrap items-center justify-between gap-3"><h3 data-v-ui-ebd690ca class="m-0! text-sm">{{ account.name }}</h3><BaseButton data-v-ui-ebd690ca type="button" class="portfolio-close" :disabled="busy" @click="account = null; detailState = 'idle'; showTradeForm = false">Tutup rincian</BaseButton></div>
        <PortfolioTradeForm data-v-ui-ebd690ca v-if="showTradeForm && session.can('portfolio.manage') && session.can('market.view')" :key="`${account.id}-${tradeFormVersion}-${tradeSide}`" :initial-side="tradeSide" :fixed-symbol="account.positions?.[0]?.symbol || account.name" account-ready :account-name="account.name" :cash="wallet.cash" :positions="account.positions" :busy="busy" @submit="submitTrade" />
        <PortfolioTransactions data-v-ui-ebd690ca :account="account" :busy="busy" :can-manage="session.can('portfolio.manage')" @reverse="reverseEntry('transaction', $event)" />
        <details data-v-ui-ebd690ca class="portfolio-analysis min-w-0 border-t border-(--line) pt-3 w-full max-w-full"><summary data-v-ui-ebd690ca class="cursor-pointer text-xs font-bold">Posisi dan catatan</summary>
        <div data-v-ui-ebd690ca class="portfolio-analysis-content">
        <BeiPositionPrices data-v-ui-ebd690ca v-if="session.can('market.view')" :rows="beiPrices.rows.value" :state="beiPrices.state.value" :error="beiPrices.error.value" @load="beiPrices.load" />
        <section data-v-ui-ebd690ca class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]"><h2 data-v-ui-ebd690ca>{{ account.name }}</h2><h3 data-v-ui-ebd690ca>Posisi tercatat</h3><p data-v-ui-ebd690ca v-if="!account.positions.length">Belum ada posisi.</p><div data-v-ui-ebd690ca v-else class="market-table-wrap overflow-x-auto max-w-[100%]"><table data-v-ui-ebd690ca><thead data-v-ui-ebd690ca><tr data-v-ui-ebd690ca><th data-v-ui-ebd690ca>Kode bursa</th><th data-v-ui-ebd690ca>Jumlah saham</th><th data-v-ui-ebd690ca>Biaya perolehan total (Rp)</th></tr></thead><tbody data-v-ui-ebd690ca><tr data-v-ui-ebd690ca v-for="item in account.positions" :key="item.symbol"><td data-v-ui-ebd690ca>{{ item.symbol }}</td><td data-v-ui-ebd690ca>{{ item.quantity }}</td><td data-v-ui-ebd690ca>{{ item.cost_basis }}</td></tr></tbody></table></div></section>
        <section data-v-ui-ebd690ca v-if="session.can('portfolio.manage') && !session.can('market.view')" class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]"><h2 data-v-ui-ebd690ca>Catat transaksi</h2><p data-v-ui-ebd690ca>Gunakan nominal dan fee sebenarnya. Harga pasar belum tersedia otomatis.</p><form data-v-ui-ebd690ca class="form-grid flex flex-wrap [align-items:end] gap-[12px]" @submit.prevent="submitTrade"><label data-v-ui-ebd690ca>Kode bursa<BaseInput data-v-ui-ebd690ca :value="symbol" @input="symbol = $event.target.value.toUpperCase(); $event.target.value = symbol" maxlength="12" pattern="[A-Za-z0-9]{1,12}" required :disabled="busy" /></label><label data-v-ui-ebd690ca>Jenis<BaseSelect data-v-ui-ebd690ca v-model="side" :disabled="busy" :options="[{ value: 'BUY', label: 'Beli' }, { value: 'SELL', label: 'Jual' }]" /></label><label data-v-ui-ebd690ca>Jumlah saham<BaseInput data-v-ui-ebd690ca v-model="quantity" type="number" min="1" max="1000000000" step="1" required :disabled="busy" /></label><label data-v-ui-ebd690ca>Harga per saham (Rp)<BaseInput data-v-ui-ebd690ca v-model="price" type="text" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" required :disabled="busy" /></label><label data-v-ui-ebd690ca>Fee total (Rp)<BaseInput data-v-ui-ebd690ca v-model="fee" type="text" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" required :disabled="busy" /></label><BaseButton data-v-ui-ebd690ca variant="primary" class="action" :disabled="busy">Simpan transaksi</BaseButton></form></section>
        <section data-v-ui-ebd690ca v-if="auditLog.length" class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]"><h2 data-v-ui-ebd690ca>Jejak pembatalan</h2><p data-v-ui-ebd690ca>20 catatan terbaru. Setiap pembatalan menyimpan alasan dan waktu.</p><div data-v-ui-ebd690ca class="market-table-wrap overflow-x-auto max-w-[100%]"><table data-v-ui-ebd690ca><thead data-v-ui-ebd690ca><tr data-v-ui-ebd690ca><th data-v-ui-ebd690ca>Waktu</th><th data-v-ui-ebd690ca>Aksi</th><th data-v-ui-ebd690ca>Alasan</th></tr></thead><tbody data-v-ui-ebd690ca><tr data-v-ui-ebd690ca v-for="log in auditLog" :key="log.id"><td data-v-ui-ebd690ca>{{ new Date(log.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) }} WIB</td><td data-v-ui-ebd690ca>{{ auditLabels[log.action] ?? log.action }}</td><td data-v-ui-ebd690ca>{{ log.details?.reason ?? '-' }}</td></tr></tbody></table></div></section>
        </div>
        </details>
      </div>
      </section>
    </template>
  </section></template>
