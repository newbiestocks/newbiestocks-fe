<script setup>
// Pencatatan manual: tidak mengirim order atau terhubung ke broker.
import { onMounted, ref, watch } from 'vue'
import BaseSelect from '../components/BaseSelect.vue'
import { portfolio } from '../services/portfolio'
import PositionTrailing from '../components/market/PositionTrailing.vue'
import { Undo2 } from 'lucide-vue-next'
import { askReason, confirmAction, showSuccess } from '../shared/alert'
const accounts = ref([]), account = ref(null), history = ref([]), cashHistory = ref([]), auditLog = ref([])
const state = ref('loading'), detailState = ref('idle'), error = ref(''), busy = ref(false)
const name = ref(''), openingCash = ref('0'), symbol = ref(''), side = ref('BUY'), quantity = ref(100), price = ref(''), fee = ref('0')
const accountOffset = ref(0), historyOffset = ref(0), cashOffset = ref(0), pendingId = ref(null)
const valuation = ref(null), valuationSource = ref(''), valuationState = ref('idle'), valuationError = ref('')
const analytics = ref(null), performance = ref(null), risk = ref(null)
let valuationSequence = 0  // Abaikan respons lama jika portofolio atau sumber berubah.
watch(valuationSource, () => { valuationSequence++; valuation.value = null; analytics.value = null; performance.value = null; risk.value = null; valuationState.value = 'idle' })
const cashDirection = ref('DEPOSIT'), cashAmount = ref(''), cashNote = ref(''), cashRequestId = ref(null)
watch([cashDirection, cashAmount, cashNote], () => { cashRequestId.value = null })
watch([symbol, side, quantity, price, fee], () => { pendingId.value = null })
async function loadAccounts() {
  state.value = 'loading'; error.value = ''
  try { accounts.value = await portfolio.list(accountOffset.value); state.value = 'ready' }
  catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
async function createAccount() {
  busy.value = true; error.value = ''
  try { await portfolio.create(name.value.trim(), openingCash.value); name.value = ''; openingCash.value = '0'; accountOffset.value = 0; await loadAccounts() }
  catch (err) { error.value = err.message } finally { busy.value = false }
}
async function selectAccount(item, offset = 0) {
  if (account.value?.id !== item.id) { cashOffset.value = 0; pendingId.value = null; cashRequestId.value = null }
  valuationSequence++; valuation.value = null; analytics.value = null; performance.value = null; risk.value = null; valuationState.value = 'idle'
  detailState.value = 'loading'; error.value = ''; historyOffset.value = offset
  try { const [details, transactions, cashEntries, audit] = await Promise.all([portfolio.details(item.id), portfolio.transactions(item.id, offset), portfolio.cashEntries(item.id, cashOffset.value), portfolio.audit(item.id)]); account.value = { ...item, ...details }; history.value = transactions; cashHistory.value = cashEntries; auditLog.value = audit; detailState.value = 'ready' }
  catch (err) { error.value = err.message; detailState.value = 'error' }
}
async function submitTrade() {
  const confirmation = await confirmAction('Simpan transaksi manual?', `${side.value} ${quantity.value} saham ${symbol.value.toUpperCase()} pada harga ${price.value}. Ini hanya pencatatan.`, 'Ya, simpan')
  if (!confirmation.isConfirmed) return
  busy.value = true; error.value = ''
  try {
    pendingId.value ||= crypto.randomUUID()
    await portfolio.trade(account.value.id, { request_id: pendingId.value, symbol: symbol.value, side: side.value, quantity: Number(quantity.value), price: price.value, fee: fee.value })
    pendingId.value = null; symbol.value = ''; price.value = ''; fee.value = '0'; quantity.value = 100
    await selectAccount(account.value); await loadAccounts()
  } catch (err) { error.value = err.message } finally { busy.value = false }
}
async function loadValuation() {
  const sequence = ++valuationSequence
  valuationState.value = 'loading'; valuationError.value = ''
  try {
    const [data, analyticsData, performanceData, riskData] = await Promise.all([
      portfolio.valuation(account.value.id, valuationSource.value.trim()),
      portfolio.analytics(account.value.id, valuationSource.value.trim()),
      portfolio.performance(account.value.id, valuationSource.value.trim(), 250),
      portfolio.risk(account.value.id, valuationSource.value.trim(), 250),
    ])
    if (sequence === valuationSequence) {
      valuation.value = data
      analytics.value = analyticsData
      performance.value = performanceData
      risk.value = riskData
      valuationState.value = 'ready'
    }
  } catch (err) {
    if (sequence === valuationSequence) {
      valuationError.value = err.message
      valuationState.value = err.status === 403 ? 'denied' : 'error'
    }
  }
}
async function moveCash() {
  const label = { DEPOSIT: 'Setoran', WITHDRAW: 'Penarikan', DIVIDEND: 'Dividen' }[cashDirection.value]
  const answer = await confirmAction('Simpan mutasi kas?', `${label} Rp ${cashAmount.value} dicatat pada portofolio ini.`, 'Ya, simpan')
  if (!answer.isConfirmed) return
  busy.value = true; error.value = ''
  try {
    cashRequestId.value ||= crypto.randomUUID()
    await portfolio.moveCash(account.value.id, { request_id: cashRequestId.value, direction: cashDirection.value, amount: cashAmount.value, note: cashNote.value })
    cashRequestId.value = null; cashAmount.value = ''; cashNote.value = ''; cashOffset.value = 0
    await selectAccount(account.value, historyOffset.value); await loadAccounts()
  } catch (err) { error.value = err.message } finally { busy.value = false }
}
// Satu request_id per percobaan: pengulangan klik/retry tidak membuat pembatalan ganda di server.
const reversalIds = {}
const auditLabels = { reverse_transaction: 'Pembatalan transaksi', reverse_cash_entry: 'Pembatalan mutasi kas' }
async function reverseEntry(kind, item) {
  const isTrade = kind === 'transaction'
  const desc = isTrade ? `${item.side} ${item.quantity} saham ${item.symbol} pada harga ${item.price}` : `${item.direction === 'DEPOSIT' ? 'Setoran' : item.direction === 'DIVIDEND' ? 'Dividen' : 'Penarikan'} Rp ${item.amount}`
  const answer = await askReason('Batalkan pencatatan ini?', `${desc}. Riwayat asli tetap tersimpan dan sistem mencatat entri pembalik. Ini hanya pencatatan, bukan order broker.`, 'Ya, batalkan')
  if (!answer.isConfirmed) return
  const key = `${kind}:${item.id}:${answer.value}`
  busy.value = true; error.value = ''
  try {
    reversalIds[key] ||= crypto.randomUUID()
    const body = { request_id: reversalIds[key], reason: answer.value }
    if (isTrade) await portfolio.reverseTransaction(account.value.id, item.id, body)
    else await portfolio.reverseCashEntry(account.value.id, item.id, body)
    delete reversalIds[key]
    await selectAccount(account.value, historyOffset.value); await loadAccounts()
    showSuccess('Pembatalan dicatat', 'Kas dan posisi sudah disesuaikan.')
  } catch (err) { error.value = err.message } finally { busy.value = false }
}
onMounted(loadAccounts)
</script>
<template>
  <section class="portfolio-page">
    <header class="page-heading">
      <div>
        <p class="eyebrow">PENCATATAN PRIBADI</p>
        <h1>Portofolio</h1>
        <p class="intro">Catat transaksi secara manual. Fitur ini tidak mengirim order ke broker.</p>
      </div>
    </header>
    <p v-if="state === 'loading'">Memuat portofolio...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin portofolio.</p>
    <div v-else-if="state === 'error'" role="alert">{{ error }} <button @click="loadAccounts">Coba lagi</button></div>
    <template v-else>
      <section class="panel"><h2>Buat portofolio</h2><p>Saldo awal adalah kas yang dicatat dalam rupiah.</p><form class="form-grid" @submit.prevent="createAccount"><label>Nama<input v-model="name" maxlength="80" required :disabled="busy"></label><label>Saldo awal (Rp)<input v-model="openingCash" type="text" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" required :disabled="busy"></label><button class="action" :disabled="busy">Buat</button></form></section>
      <section class="panel"><h2>Portofolio saya</h2><p v-if="!accounts.length">Belum ada portofolio pada halaman ini.</p><div v-else class="market-table-wrap"><table><thead><tr><th>Nama</th><th>Kas (Rp)</th><th>Aksi</th></tr></thead><tbody><tr v-for="item in accounts" :key="item.id"><td>{{ item.name }}</td><td>{{ item.cash }}</td><td><button :disabled="busy" @click="selectAccount(item)">Buka</button></td></tr></tbody></table></div><div class="favorite-pagination"><button v-if="accountOffset > 0" @click="accountOffset -= 20; loadAccounts()">Sebelumnya</button><button v-if="accounts.length === 20" @click="accountOffset += 20; loadAccounts()">Berikutnya</button></div></section>
      <p v-if="error" role="alert" class="auth-error">{{ error }}</p>
      <p v-if="detailState === 'loading'">Memuat rincian...</p><div v-else-if="detailState === 'error'" role="alert">Rincian tidak dapat dimuat. <button v-if="account" @click="selectAccount(account, historyOffset)">Coba lagi</button></div>
      <template v-else-if="detailState === 'ready' && account">
        <PositionTrailing :key="`portfolio-${account.id}`" kind="portfolio" :account-id="account.id" :positions="account.positions" />
        <section class="panel"><h2>{{ account.name }}</h2><p>Kas tersedia: Rp {{ account.cash }}</p><h3>Posisi tercatat</h3><p v-if="!account.positions.length">Belum ada posisi.</p><div v-else class="market-table-wrap"><table><thead><tr><th>Simbol</th><th>Jumlah saham</th><th>Biaya perolehan total (Rp)</th></tr></thead><tbody><tr v-for="item in account.positions" :key="item.symbol"><td>{{ item.symbol }}</td><td>{{ item.quantity }}</td><td>{{ item.cost_basis }}</td></tr></tbody></table></div></section>
        <section class="panel"><h2>Estimasi nilai historis</h2><p>Masukkan nama sumber yang sama seperti pada data impor. Pastikan harganya dalam rupiah dan simbol cocok; mata uang serta emiten belum diverifikasi. Nilai memakai penutupan historis terbaru per posisi, bukan harga realtime, dan belum mengurangi fee jual.</p><form class="form-grid" @submit.prevent="loadValuation"><label>Sumber data<input v-model="valuationSource" maxlength="100" required :disabled="valuationState === 'loading' || busy"></label><button class="action" :disabled="valuationState === 'loading' || busy">Hitung valuasi & analitik</button></form><p v-if="valuationState === 'loading'">Memuat valuasi...</p><p v-else-if="valuationState === 'denied'" role="alert">Anda tidak memiliki izin melihat data pasar.</p><p v-else-if="valuationState === 'error'" role="alert">{{ valuationError }}</p><template v-else-if="valuationState === 'ready'"><p v-if="!valuation.complete">Sebagian harga tidak ditemukan; total tidak dihitung.</p><p v-else>Nilai posisi historis: Rp {{ valuation.total_market_value }} - P/L belum terealisasi: Rp {{ valuation.total_unrealized_pnl }} - Estimasi nilai termasuk kas: Rp {{ valuation.estimated_equity }}</p><p v-if="!valuation.positions.length">Belum ada posisi untuk dinilai.</p><div v-else class="market-table-wrap"><table><thead><tr><th>Simbol</th><th>Harga penutupan</th><th>Tanggal pasar</th><th>Waktu sumber</th><th>Diimpor</th><th>Nilai</th><th>P/L belum terealisasi</th></tr></thead><tbody><tr v-for="item in valuation.positions" :key="item.symbol"><td>{{ item.symbol }}</td><td>{{ item.close_price ?? 'Tidak tersedia' }}</td><td>{{ item.market_date ?? '?' }}</td><td>{{ item.source_timestamp ? new Date(item.source_timestamp).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB' : '?' }}</td><td>{{ item.fetched_at ? new Date(item.fetched_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB' : '?' }}</td><td>{{ item.market_value ?? '?' }}</td><td>{{ item.unrealized_pnl ?? '?' }}</td></tr></tbody></table></div></template></section>
        <section v-if="analytics || performance || risk" class="panel">
          <h2>Portfolio Intelligence</h2>
          <p>Ringkasan dihitung dari ledger portofolio dan harga historis sumber terpilih. Ini bukan laporan broker atau data realtime.</p>
          <template v-if="analytics">
            <div class="form-grid">
              <div><strong>Equity</strong><p>Rp {{ analytics.equity ?? 'Belum lengkap' }}</p></div>
              <div><strong>Total P/L</strong><p>Rp {{ analytics.total_pnl ?? 'Belum lengkap' }}</p></div>
              <div><strong>Return atas modal bersih</strong><p>{{ analytics.return_pct === null ? 'Belum tersedia' : analytics.return_pct + '%' }}</p></div>
              <div><strong>Realized P/L</strong><p>Rp {{ analytics.realized_pnl }}</p></div>
              <div><strong>Unrealized P/L</strong><p>Rp {{ analytics.unrealized_pnl ?? 'Belum lengkap' }}</p></div>
              <div><strong>Fee transaksi aktif</strong><p>Rp {{ analytics.fees_paid }}</p></div>
              <div><strong>Dividen tunai tercatat</strong><p>Rp {{ analytics.dividends.cash_received ?? '0' }}</p></div>
              <div><strong>Top-5 concentration</strong><p>{{ analytics.concentration.top_5_positions_weight_pct ?? 'Belum tersedia' }}{{ analytics.concentration.top_5_positions_weight_pct === null ? '' : '%' }}</p></div>
              <div><strong>Effective positions</strong><p>{{ analytics.concentration.effective_number_of_positions ?? 'Belum tersedia' }}</p></div>
            </div>
            <section class="model-evaluation">
              <h3>Alokasi sektor IDX-IC</h3>
              <p v-if="analytics.sector_allocation.status === 'unavailable'">Belum ada klasifikasi IDX-IC approved yang efektif pada tanggal valuasi. Posisi tidak diklasifikasikan secara otomatis.</p>
              <p v-else-if="analytics.sector_allocation.status === 'partial'" role="status">Sebagian posisi belum memiliki klasifikasi approved atau memiliki konflik evidence. Nilai yang belum terklasifikasi ditampilkan terpisah.</p>
              <div v-if="analytics.sector_allocation.sectors.length" class="market-table-wrap">
                <table><thead><tr><th>Kode</th><th>Sektor</th><th>Nilai pasar</th><th>Bobot saham</th></tr></thead>
                  <tbody><tr v-for="sector in analytics.sector_allocation.sectors" :key="sector.sector_code">
                    <td>{{ sector.sector_code }}</td><td>{{ sector.sector_name }}</td><td>{{ sector.market_value }}</td><td>{{ sector.weight_pct ?? '-' }}{{ sector.weight_pct === null ? '' : '%' }}</td>
                  </tr></tbody>
                </table>
              </div>
              <p v-if="analytics.sector_allocation.unclassified_symbols?.length">Belum terklasifikasi: {{ analytics.sector_allocation.unclassified_symbols.join(', ') }}</p>
              <p v-if="analytics.sector_allocation.conflicting_symbols?.length" role="alert">Konflik klasifikasi: {{ analytics.sector_allocation.conflicting_symbols.join(', ') }}</p>
            </section>
            <p v-if="!analytics.market_data_complete" role="status">Valuasi belum lengkap karena sebagian posisi tidak memiliki harga dari sumber ini.</p>
          </template>
          <template v-if="performance">
            <h3>Performa historis</h3>
            <div class="form-grid">
              <div><strong>Time-weighted return</strong><p>{{ performance.time_weighted_return_pct === null ? 'Belum tersedia' : performance.time_weighted_return_pct + '%' }}</p></div>
              <div><strong>Volatilitas tahunan</strong><p>{{ performance.annualized_volatility_pct === null ? 'Belum tersedia' : performance.annualized_volatility_pct + '%' }}</p></div>
              <div><strong>Maximum drawdown</strong><p>{{ performance.maximum_drawdown_pct === null ? 'Belum tersedia' : performance.maximum_drawdown_pct + '%' }}</p></div>
              <div><strong>Coverage sesi</strong><p>{{ performance.coverage.complete_sessions }} / {{ performance.coverage.sessions }}</p></div>
            </div>
            <p v-if="!performance.coverage.complete" role="status">Ada sesi tanpa harga lengkap. TWR, volatilitas, dan drawdown ditahan agar tidak memberi angka yang menyesatkan.</p>
            <div v-if="performance.points.length" class="market-table-wrap">
              <table><thead><tr><th>Tanggal</th><th>Equity</th><th>Arus kas eksternal</th><th>Return harian</th><th>Posisi</th><th>Status</th></tr></thead>
                <tbody><tr v-for="point in [...performance.points].reverse().slice(0, 20)" :key="point.market_date">
                  <td>{{ point.market_date }}</td><td>{{ point.equity ?? 'Tidak lengkap' }}</td><td>{{ point.external_cash_flow }}</td><td>{{ point.daily_return_pct === null ? '-' : point.daily_return_pct + '%' }}</td><td>{{ point.held_positions }}</td><td>{{ point.complete ? 'Lengkap' : 'Harga hilang' }}</td>
                </tr></tbody>
              </table>
            </div>
            <p v-else>Belum ada histori harga yang cocok dengan transaksi dan sumber ini.</p>
          </template>
          <template v-if="risk">
            <h3>Risk exposure historis</h3>
            <div class="form-grid">
              <div><strong>Historical VaR 95%</strong><p>{{ risk.historical_var_95_pct === null ? 'Belum tersedia' : risk.historical_var_95_pct + '%' }}</p></div>
              <div><strong>Historical VaR 99%</strong><p>{{ risk.historical_var_99_pct === null ? 'Belum tersedia' : risk.historical_var_99_pct + '%' }}</p></div>
              <div><strong>Expected shortfall 95%</strong><p>{{ risk.expected_shortfall_95_pct === null ? 'Belum tersedia' : risk.expected_shortfall_95_pct + '%' }}</p></div>
              <div><strong>Volatilitas saham tahunan</strong><p>{{ risk.annualized_volatility_pct === null ? 'Belum tersedia' : risk.annualized_volatility_pct + '%' }}</p></div>
              <div><strong>Observasi bersama</strong><p>{{ risk.coverage.common_return_sessions }} / {{ risk.coverage.required_return_sessions }} minimum</p></div>
            </div>
            <p v-if="risk.status !== 'historical_risk_review'" role="status">Data historis belum cukup atau belum lengkap untuk menghitung metrik risiko.</p>
            <div v-if="risk.stock_weights?.length" class="market-table-wrap">
              <table><thead><tr><th>Saham</th><th>Nilai pasar</th><th>Bobot saham</th></tr></thead>
                <tbody><tr v-for="position in risk.stock_weights" :key="position.symbol">
                  <td>{{ position.symbol }}</td><td>{{ position.market_value }}</td><td>{{ position.weight_pct }}%</td>
                </tr></tbody>
              </table>
            </div>
            <p class="muted-note">VaR/ES adalah estimasi historis berdasarkan bobot saham saat ini, bukan prediksi atau jaminan batas kerugian. Kas tidak dimasukkan ke bobot risiko saham.</p>
          </template>
          <p class="muted-note">Rekonstruksi memakai tanggal kalender Asia/Jakarta. Corporate action otomatis, dividen yang tidak dicatat manual, ticker berubah, dan delisting belum dihitung. Detail batasan tersedia di dokumentasi backend.</p>
        </section>
        <section class="panel"><h2>Mutasi kas</h2><p>Setoran, penarikan, dan dividen hanya mencatat ledger kas; tidak memindahkan dana sungguhan. Dividen bukan tambahan modal dan masuk ke hasil investasi.</p><form class="form-grid" @submit.prevent="moveCash"><label>Jenis<BaseSelect v-model="cashDirection" :disabled="busy" :options="[{ value: 'DEPOSIT', label: 'Setoran' }, { value: 'WITHDRAW', label: 'Penarikan' }, { value: 'DIVIDEND', label: 'Dividen tunai' }]" /></label><label>Jumlah (Rp)<input v-model="cashAmount" type="text" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" required :disabled="busy"></label><label>Catatan / referensi bukti<input v-model="cashNote" maxlength="200" minlength="3" :required="cashDirection === 'DIVIDEND'" :disabled="busy"></label><button class="action" :disabled="busy">Simpan mutasi</button></form><h3>Riwayat mutasi kas</h3><p v-if="!cashHistory.length">Belum ada mutasi pada halaman ini.</p><div v-else class="market-table-wrap"><table><thead><tr><th>Waktu</th><th>Jenis</th><th>Jumlah (Rp)</th><th>Catatan</th><th>Status</th><th>Aksi</th></tr></thead><tbody><tr v-for="entry in cashHistory" :key="entry.id" :class="{ 'row-void': entry.reversed_by }"><td>{{ new Date(entry.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) }} WIB</td><td>{{ entry.direction === 'DEPOSIT' ? 'Setoran' : entry.direction === 'DIVIDEND' ? 'Dividen' : 'Penarikan' }}</td><td>{{ entry.amount }}</td><td>{{ entry.note || '?' }}</td><td><span v-if="entry.reversal_of" class="badge badge-reversal" :title="entry.reversal_reason">Pembatalan #{{ entry.reversal_of }}</span><span v-else-if="entry.reversed_by" class="badge badge-void">Dibatalkan</span><span v-else>Aktif</span></td><td><button v-if="entry.reversible" class="reverse-btn" :disabled="busy" @click="reverseEntry('cash', entry)"><Undo2 :size="14" aria-hidden="true" /> Batalkan</button></td></tr></tbody></table></div><div class="favorite-pagination"><button v-if="cashOffset > 0" @click="cashOffset -= 20; selectAccount(account, historyOffset)">Sebelumnya</button><button v-if="cashHistory.length === 20" @click="cashOffset += 20; selectAccount(account, historyOffset)">Berikutnya</button></div></section>
        <section class="panel"><h2>Catat transaksi</h2><p>Gunakan nominal dan fee sebenarnya. Harga pasar belum tersedia otomatis.</p><form class="form-grid" @submit.prevent="submitTrade"><label>Kode saham<input v-model="symbol" maxlength="12" pattern="[A-Za-z0-9]{1,12}" required :disabled="busy"></label><label>Jenis<BaseSelect v-model="side" :disabled="busy" :options="[{ value: 'BUY', label: 'Beli' }, { value: 'SELL', label: 'Jual' }]" /></label><label>Jumlah saham<input v-model="quantity" type="number" min="1" max="1000000000" step="1" required :disabled="busy"></label><label>Harga per saham (Rp)<input v-model="price" type="text" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" required :disabled="busy"></label><label>Fee total (Rp)<input v-model="fee" type="text" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" required :disabled="busy"></label><button class="action" :disabled="busy">Simpan transaksi</button></form></section>
        <section class="panel"><h2>Riwayat transaksi</h2><p v-if="!history.length">Belum ada transaksi pada halaman ini.</p><div v-else class="market-table-wrap"><table><thead><tr><th>Waktu</th><th>Simbol</th><th>Jenis</th><th>Jumlah</th><th>Harga</th><th>Fee</th><th>Realisasi P/L</th><th>Status</th><th>Aksi</th></tr></thead><tbody><tr v-for="item in history" :key="item.id" :class="{ 'row-void': item.reversed_by }"><td>{{ new Date(item.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) }} WIB</td><td>{{ item.symbol }}</td><td>{{ item.side }}</td><td>{{ item.quantity }}</td><td>{{ item.price }}</td><td>{{ item.fee }}</td><td>{{ item.realized_pnl }}</td><td><span v-if="item.reversal_of" class="badge badge-reversal" :title="item.reversal_reason">Pembatalan #{{ item.reversal_of }}</span><span v-else-if="item.reversed_by" class="badge badge-void">Dibatalkan</span><span v-else>Aktif</span></td><td><button v-if="item.reversible" class="reverse-btn" :disabled="busy" @click="reverseEntry('transaction', item)"><Undo2 :size="14" aria-hidden="true" /> Batalkan</button><span v-else-if="!item.reversal_of && !item.reversed_by" class="muted-note">Batalkan transaksi yang lebih baru dulu</span></td></tr></tbody></table></div><div class="favorite-pagination"><button v-if="historyOffset > 0" @click="selectAccount(account, historyOffset - 20)">Sebelumnya</button><button v-if="history.length === 20" @click="selectAccount(account, historyOffset + 20)">Berikutnya</button></div></section>
        <section v-if="auditLog.length" class="panel"><h2>Jejak pembatalan</h2><p>20 catatan terbaru. Setiap pembatalan menyimpan alasan dan waktu.</p><div class="market-table-wrap"><table><thead><tr><th>Waktu</th><th>Aksi</th><th>Alasan</th></tr></thead><tbody><tr v-for="log in auditLog" :key="log.id"><td>{{ new Date(log.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) }} WIB</td><td>{{ auditLabels[log.action] ?? log.action }}</td><td>{{ log.details?.reason ?? '-' }}</td></tr></tbody></table></div></section>
      </template>
    </template>
  </section></template>
