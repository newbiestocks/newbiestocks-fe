<script setup>
// Backtest multi-strategy ini hanya simulasi research dengan data point-in-time.
import { onMounted, reactive, ref, watch } from 'vue'
import BaseSelect from '../components/BaseSelect.vue'
import EquityCurve from '../components/charts/EquityCurve.vue'
import { confirmAction } from '../shared/alert'
import { backtest } from '../services/backtest'
const form = reactive({ symbol:'', source:'', strategy:'sma_5_20', start:'', end:'', initial_cash:'100000000', buy_fee_fraction:'0.0015', sell_fee_fraction:'0.0025', slippage_fraction:'0.001', risk_fraction:'0.01', max_allocation_fraction:'0.20', stop_fraction:'0.02', lot_size:100, max_liquid_shares:'' })
const state = ref('loading'), error = ref(''), busy = ref(false), runs = ref([]), selected = ref(null), offset = ref(0), tradeOffset = ref(0), requestId = ref(null)
watch(form, () => { requestId.value = null }, { deep: true })
async function load() {
  state.value = 'loading'; error.value = ''
  try { runs.value = await backtest.list(offset.value); state.value = 'ready' }
  catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
async function openRun(id) {
  busy.value = true; error.value = ''
  try { selected.value = await backtest.get(id); tradeOffset.value = 0 }
  catch (err) { error.value = err.message } finally { busy.value = false }
}
async function submit() {
  const answer = await confirmAction('Jalankan backtest?', 'Simulasi memakai data historis point-in-time dan asumsi terbatas, bukan jaminan hasil.', 'Ya, jalankan')
  if (!answer.isConfirmed) return
  busy.value = true; error.value = ''
  try {
    requestId.value ||= crypto.randomUUID()
    const response = await backtest.run({ ...form, request_id:requestId.value, lot_size:Number(form.lot_size), max_liquid_shares:Number(form.max_liquid_shares) })
    selected.value = await backtest.get(response.id); tradeOffset.value = 0; requestId.value = null; await load()
  } catch (err) { error.value = err.message } finally { busy.value = false }
}
onMounted(load)
</script>
<template>
  <section>
    <header class="page-heading">
      <div>
        <p class="eyebrow">SIMULASI HISTORIS</p>
        <h1>Backtest Strategi</h1>
        <p class="intro">Simulasi terbatas, bukan prediksi atau jaminan. Data harus sudah tersedia pada waktu keputusan historis.</p>
      </div>
    </header>
    <section class="panel"><h2>Parameter</h2><p>Pilih salah satu strategi long/cash. Sinyal hanya memakai data yang sudah tersedia sebelum sesi eksekusi. Fill dan biaya adalah asumsi simulasi, bukan eksekusi broker. Data yang baru diimpor sekarang tidak dianggap tersedia di masa lalu. Nilai fraksi 0,01 berarti 1%.</p><form @submit.prevent="submit"><fieldset class="form-grid risk-form" :disabled="busy"><label>Strategi<BaseSelect v-model="form.strategy" :required="true" :options="[{ value: 'sma_5_20', label: 'SMA 5/20 crossover' }, { value: 'ema_9_21', label: 'EMA 9/21 crossover' }, { value: 'rsi_14_reversion', label: 'RSI 14 mean reversion' }]" /></label><label>Simbol<input v-model="form.symbol" maxlength="16" pattern="[A-Za-z0-9.^-]{1,16}" required></label><label>Sumber data<input v-model="form.source" maxlength="100" required></label><label>Dari tanggal<input v-model="form.start" type="date" required></label><label>Sampai tanggal<input v-model="form.end" type="date" required></label><label>Kas awal (Rp)<input v-model="form.initial_cash" inputmode="decimal" required></label><label>Fee beli (fraksi)<input v-model="form.buy_fee_fraction" inputmode="decimal" required></label><label>Fee jual (fraksi)<input v-model="form.sell_fee_fraction" inputmode="decimal" required></label><label>Slippage (fraksi)<input v-model="form.slippage_fraction" inputmode="decimal" required></label><label>Risiko per transaksi<input v-model="form.risk_fraction" inputmode="decimal" required></label><label>Alokasi maksimum<input v-model="form.max_allocation_fraction" inputmode="decimal" required></label><label>Jarak stop (fraksi)<input v-model="form.stop_fraction" inputmode="decimal" required></label><label>Saham per lot<input v-model.number="form.lot_size" type="number" min="1" max="1000000" required></label><label>Batas likuiditas manual (saham)<input v-model.number="form.max_liquid_shares" type="number" min="0" max="1000000000000" required></label><button class="action">{{ busy ? 'Memproses...' : 'Jalankan' }}</button></fieldset></form><p v-if="error" role="alert" class="auth-error">{{ error }}</p></section>
    <section class="panel"><h2>Riwayat backtest</h2><p v-if="state === 'loading'">Memuat riwayat...</p><p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin backtest.</p><p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load">Coba lagi</button></p><template v-else><p v-if="!runs.length">Belum ada backtest pada halaman ini.</p><div v-else class="market-table-wrap"><table><thead><tr><th>Simbol</th><th>Sumber</th><th>Dari</th><th>Sampai</th><th>Aksi</th></tr></thead><tbody><tr v-for="item in runs" :key="item.id"><td>{{ item.parameters.symbol }}</td><td>{{ item.parameters.source }}</td><td>{{ item.parameters.start }}</td><td>{{ item.parameters.end }}</td><td><button :disabled="busy" @click="openRun(item.id)">Buka</button></td></tr></tbody></table></div><div class="favorite-pagination"><button v-if="offset > 0" @click="offset -= 20; load()">Sebelumnya</button><button v-if="runs.length === 20" @click="offset += 20; load()">Berikutnya</button></div></template></section>
    <section v-if="selected" class="panel" aria-live="polite"><h2>Hasil #{{ selected.id }}</h2><p>{{ selected.parameters.symbol }} - {{ selected.parameters.source }} - versi {{ selected.strategy_version }}</p><p v-if="selected.result.status === 'incomplete'" role="status">Data point-in-time belum lengkap atau histori belum cukup; metrik total tidak ditampilkan.</p><template v-else>
      <div class="form-grid">
        <div><strong>Equity akhir</strong><p>Rp {{ selected.result.metrics.ending_equity }}</p></div>
        <div><strong>Total return</strong><p>{{ selected.result.metrics.return_percent }}%</p></div>
        <div><strong>CAGR</strong><p>{{ selected.result.metrics.cagr_percent ?? 'Belum tersedia' }}{{ selected.result.metrics.cagr_percent === null ? '' : '%' }}</p></div>
        <div><strong>Annualized volatility</strong><p>{{ selected.result.metrics.annualized_volatility_percent ?? 'Belum tersedia' }}{{ selected.result.metrics.annualized_volatility_percent === null ? '' : '%' }}</p></div>
        <div><strong>Sharpe (RF 0)</strong><p>{{ selected.result.metrics.sharpe_zero_rf ?? 'Belum tersedia' }}</p></div>
        <div><strong>Maximum drawdown</strong><p>{{ selected.result.metrics.max_drawdown_percent }}%</p></div>
        <div><strong>Buy & hold benchmark</strong><p>{{ selected.result.metrics.benchmark_buy_hold_return_percent ?? 'Belum tersedia' }}{{ selected.result.metrics.benchmark_buy_hold_return_percent === null ? '' : '%' }}</p></div>
        <div><strong>Win rate</strong><p>{{ selected.result.metrics.win_rate_percent ?? 'Belum tersedia' }}{{ selected.result.metrics.win_rate_percent === null ? '' : '%' }}</p></div>
        <div><strong>Profit factor</strong><p>{{ selected.result.metrics.profit_factor ?? 'Belum tersedia' }}</p></div>
        <div><strong>Completed trades</strong><p>{{ selected.result.metrics.completed_trades }}</p></div>
        <div><strong>Rata-rata realized P/L</strong><p>Rp {{ selected.result.metrics.average_realized_pnl_per_trade ?? 'Belum tersedia' }}</p></div>
        <div><strong>Market exposure</strong><p>{{ selected.result.metrics.exposure_percent ?? 'Belum tersedia' }}{{ selected.result.metrics.exposure_percent === null ? '' : '%' }}</p></div>
      </div>
    </template><p>Bar tercatat: {{ selected.result.bars_in_period }} - Tidak tersedia tepat waktu: {{ selected.result.bars_unavailable_point_in_time }} - Hari dengan histori cukup: {{ selected.result.decision_days_with_history }} - Posisi tersisa: {{ selected.result.open_quantity }} saham</p><ul><li v-for="assumption in selected.result.assumptions" :key="assumption">{{ assumption }}</li></ul><h3>Kurva ekuitas</h3><p v-if="!selected.result.equity_curve.length">Belum ada data untuk grafik.</p><template v-else><p>Grafik adalah visualisasi perkiraan; jika status tidak lengkap, grafik hanya mencakup data yang tersedia.</p><EquityCurve :points="selected.result.equity_curve" prefix="Rp " /></template><h3>Transaksi hipotetis</h3><p v-if="!selected.result.trades.length">Tidak ada transaksi pada hasil ini.</p><div v-else class="market-table-wrap"><table><thead><tr><th>Tanggal</th><th>Jenis</th><th>Saham</th><th>Harga referensi</th><th>Fill hipotetis</th><th>Fee</th><th>P/L terealisasi</th></tr></thead><tbody><tr v-for="(item, index) in selected.result.trades.slice(tradeOffset, tradeOffset + 20)" :key="tradeOffset + index"><td>{{ item.date }}</td><td>{{ item.side }}</td><td>{{ item.quantity }}</td><td>{{ item.reference }}</td><td>{{ item.fill }}</td><td>{{ item.fee }}</td><td>{{ item.realized_pnl ?? '?' }}</td></tr></tbody></table></div><div class="favorite-pagination"><button v-if="tradeOffset > 0" @click="tradeOffset -= 20">Sebelumnya</button><button v-if="tradeOffset + 20 < selected.result.trades.length" @click="tradeOffset += 20">Berikutnya</button></div></section>
  </section></template>
