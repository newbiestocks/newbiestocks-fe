<script setup>
// Paper trading hanya simulasi menggunakan input manual, tanpa koneksi broker.
import { onMounted, reactive, ref, watch } from 'vue'
import { confirmAction } from '../shared/alert'
import { paper } from '../services/paper'
import PositionTrailing from '../components/market/PositionTrailing.vue'
const accounts = ref([]), selected = ref(null), orders = ref([]), state = ref('loading'), detailState = ref('idle'), error = ref(''), busy = ref(false)
const accountOffset = ref(0), orderOffset = ref(0), requestId = ref(null)
const settings = reactive({ name: '', initial_cash: '100000000', buy_fee: '0.0015', sell_fee: '0.0025', slippage: '0.001', risk_fraction: '0.01', max_portfolio_risk: '0.02', max_allocation: '0.20', lot_size: 100, max_positions: 5 })
const input = reactive({ symbol: '', side: 'BUY', quantity: 100, reference_price: '', stop_price: '', liquid_shares: '' })
watch(input, () => { requestId.value = null }, { deep: true })
async function loadAccounts() {
  state.value = 'loading'; error.value = ''
  try { accounts.value = await paper.list(accountOffset.value); state.value = 'ready' }
  catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
async function createAccount() {
  const answer = await confirmAction('Buat akun simulasi?', 'Saldo, fee, slippage dan batas risiko hanya untuk simulasi; pengaturan belum dapat diubah setelah dibuat.', 'Ya, buat')
  if (!answer.isConfirmed) return
  busy.value = true; error.value = ''
  try { await paper.create({ ...settings, lot_size: Number(settings.lot_size), max_positions: Number(settings.max_positions) }); settings.name = ''; accountOffset.value = 0; await loadAccounts() }
  catch (err) { error.value = err.message } finally { busy.value = false }
}
async function selectAccount(item, offset = 0) {
  if (selected.value?.id !== item.id) requestId.value = null
  detailState.value = 'loading'; orderOffset.value = offset; error.value = ''
  try { const [account, history] = await Promise.all([paper.account(item.id), paper.orders(item.id, offset)]); selected.value = account; orders.value = history; detailState.value = 'ready' }
  catch (err) { error.value = err.message; detailState.value = 'error' }
}
async function submit() {
  const answer = await confirmAction('Jalankan simulasi?', `${input.side} ${input.quantity} saham ${input.symbol.toUpperCase()} memakai harga manual. Ini bukan order broker.`, 'Ya, simulasi')
  if (!answer.isConfirmed) return
  busy.value = true; error.value = ''
  try {
    requestId.value ||= crypto.randomUUID()
    const payload = { request_id: requestId.value, symbol: input.symbol, side: input.side, quantity: Number(input.quantity), reference_price: input.reference_price, stop_price: input.side === 'BUY' ? input.stop_price : null, liquid_shares: Number(input.liquid_shares) }
    await paper.submit(selected.value.id, payload)
    requestId.value = null; input.symbol = ''; input.reference_price = ''; input.stop_price = ''; input.liquid_shares = ''; input.quantity = selected.value.lot_size
    await selectAccount(selected.value); await loadAccounts()
  } catch (err) { error.value = err.message } finally { busy.value = false }
}
onMounted(loadAccounts)
</script>
<template>
  <section>
    <header class="page-heading">
      <div>
        <p class="eyebrow">SIMULASI SAJA</p>
        <h1>Paper trading</h1>
        <p class="intro">Latihan menggunakan kas virtual dan harga manual. Tidak ada order broker atau transaksi uang sungguhan.</p>
      </div>
    </header>
    <p v-if="state === 'loading'">Memuat akun simulasi...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin paper trading.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="loadAccounts">Coba lagi</button></p>
    <template v-else><section class="panel"><h2>Buat akun simulasi</h2><p>Fraksi 0,01 berarti 1%. Angka bawaan hanya contoh, bukan tarif broker. Pengaturan akun belum dapat diubah setelah dibuat.</p><form @submit.prevent="createAccount"><fieldset class="form-grid risk-form" :disabled="busy"><label>Nama<input v-model="settings.name" maxlength="80" required></label><label>Kas virtual awal (Rp)<input v-model="settings.initial_cash" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" required></label><label>Fraksi fee beli<input v-model="settings.buy_fee" inputmode="decimal" required></label><label>Fraksi fee jual<input v-model="settings.sell_fee" inputmode="decimal" required></label><label>Fraksi slippage<input v-model="settings.slippage" inputmode="decimal" required></label><label>Fraksi risiko per transaksi<input v-model="settings.risk_fraction" inputmode="decimal" required></label><label>Fraksi risiko total<input v-model="settings.max_portfolio_risk" inputmode="decimal" required></label><label>Fraksi alokasi per saham<input v-model="settings.max_allocation" inputmode="decimal" required></label><label>Saham per lot<input v-model.number="settings.lot_size" type="number" min="1" max="1000000" step="1" required></label><label>Maksimum posisi<input v-model.number="settings.max_positions" type="number" min="1" max="100" step="1" required></label><button class="action">Buat akun</button></fieldset></form></section>
    <section class="panel"><h2>Akun simulasi</h2><p v-if="!accounts.length">Belum ada akun pada halaman ini.</p><div v-else class="market-table-wrap"><table><thead><tr><th>Nama</th><th>Kas virtual (Rp)</th><th>Aksi</th></tr></thead><tbody><tr v-for="item in accounts" :key="item.id"><td>{{ item.name }}</td><td>{{ item.cash }}</td><td><button :disabled="busy" @click="selectAccount(item)">Buka</button></td></tr></tbody></table></div><div class="favorite-pagination"><button v-if="accountOffset > 0" @click="accountOffset -= 20; loadAccounts()">Sebelumnya</button><button v-if="accounts.length === 20" @click="accountOffset += 20; loadAccounts()">Berikutnya</button></div></section>
    <p v-if="error" role="alert" class="auth-error">{{ error }}</p><p v-if="detailState === 'loading'">Memuat rincian...</p><p v-else-if="detailState === 'error'" role="alert">Rincian gagal dimuat.</p>
    <template v-else-if="detailState === 'ready' && selected"><PositionTrailing :key="`paper-${selected.id}`" kind="paper" :account-id="selected.id" :positions="selected.positions" /><section class="panel"><h2>{{ selected.name }}</h2><p>Kas virtual: Rp {{ selected.cash }} - Lot: {{ selected.lot_size }} saham - Maksimum posisi: {{ selected.max_positions }}</p><p>Fee beli {{ selected.buy_fee }}, fee jual {{ selected.sell_fee }}, slippage {{ selected.slippage }}, risiko transaksi {{ selected.risk_fraction }}, risiko total {{ selected.max_portfolio_risk }}, alokasi {{ selected.max_allocation }}.</p><p>Batas menggunakan ekuitas berdasarkan biaya perolehan, bukan nilai pasar. Stop hanya dasar perhitungan risiko, tidak dieksekusi otomatis. Tidak ada jaminan kerugian aktual sesuai estimasi.</p><h3>Posisi simulasi</h3><p v-if="!selected.positions.length">Belum ada posisi.</p><div v-else class="market-table-wrap"><table><thead><tr><th>Simbol</th><th>Saham</th><th>Biaya perolehan</th><th>Stop manual</th><th>Risiko pada stop</th></tr></thead><tbody><tr v-for="row in selected.positions" :key="row.symbol"><td>{{ row.symbol }}</td><td>{{ row.quantity }}</td><td>{{ row.cost_basis }}</td><td>{{ row.stop_price }}</td><td>{{ row.risk_at_stop }}</td></tr></tbody></table></div></section>
      <section class="panel"><h2>Simulasikan order</h2><p>Harga dan batas likuiditas dimasukkan manual; bukan data dari bursa. Beli hanya dapat membuka satu posisi per simbol dan harus memenuhi batas risiko akun. Eksekusi simulasi langsung; order tertunda dan pembatalan belum tersedia.</p><form @submit.prevent="submit"><fieldset class="form-grid risk-form" :disabled="busy"><label>Simbol<input v-model="input.symbol" maxlength="12" pattern="[A-Za-z0-9]{1,12}" required></label><label>Jenis<select v-model="input.side"><option value="BUY">Beli</option><option value="SELL">Jual</option></select></label><label>Jumlah saham<input v-model.number="input.quantity" type="number" min="1" max="1000000000" step="1" required></label><label>Harga referensi manual (Rp)<input v-model="input.reference_price" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" required></label><label v-if="input.side === 'BUY'">Stop manual (Rp)<input v-model="input.stop_price" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" required></label><label>Batas likuiditas manual (saham)<input v-model.number="input.liquid_shares" type="number" min="0" max="1000000000000" step="1" required></label><button class="action">Simulasikan</button></fieldset></form></section>
      <section class="panel"><h2>Riwayat simulasi</h2><p v-if="!orders.length">Belum ada order pada halaman ini.</p><div v-else class="market-table-wrap"><table><thead><tr><th>Waktu</th><th>Simbol</th><th>Jenis</th><th>Saham</th><th>Harga manual</th><th>Harga simulasi</th><th>Fee</th><th>P/L terealisasi</th></tr></thead><tbody><tr v-for="row in orders" :key="row.id"><td>{{ new Date(row.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) }} WIB</td><td>{{ row.symbol }}</td><td>{{ row.side }}</td><td>{{ row.quantity }}</td><td>{{ row.reference_price }}</td><td>{{ row.fill_price }}</td><td>{{ row.fee }}</td><td>{{ row.realized_pnl }}</td></tr></tbody></table></div><div class="favorite-pagination"><button v-if="orderOffset > 0" @click="selectAccount(selected, orderOffset - 20)">Sebelumnya</button><button v-if="orders.length === 20" @click="selectAccount(selected, orderOffset + 20)">Berikutnya</button></div></section></template>
    </template></section></template>
