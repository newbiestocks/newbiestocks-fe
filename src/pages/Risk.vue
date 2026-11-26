<script setup>
// Form menggunakan string untuk nilai finansial agar tidak berubah menjadi float.
import { reactive, ref, watch } from 'vue'
import { positionSize } from '../services/risk'
const input = reactive({ equity: '', cash: '', entry: '', stop: '', risk_fraction: '0.01', max_allocation_fraction: '0.20', buy_fee_fraction: '0.0015', sell_fee_fraction: '0.0025', slippage_fraction: '0.001', lot_size: 100, max_liquid_shares: '' })
const result = ref(null), error = ref(''), busy = ref(false)
watch(input, () => { result.value = null }, { deep: true })  // Hapus hasil lama ketika parameter berubah.
const limits = { risk: 'Risiko', cash: 'Kas', allocation: 'Alokasi', liquidity: 'Likuiditas' }
async function calculate() {
  busy.value = true; error.value = ''; result.value = null
  try { result.value = await positionSize({ ...input, lot_size: Number(input.lot_size), max_liquid_shares: Number(input.max_liquid_shares) }) }
  catch (err) { error.value = err.message } finally { busy.value = false }
}
</script>
<template>
  <section>
    <header class="page-heading">
      <div>
        <p class="eyebrow">SIMULASI</p>
        <h1>Kalkulator risiko</h1>
        <p class="intro">Perkiraan ukuran posisi long berdasarkan parameter yang Anda masukkan. Tidak membuat order.</p>
      </div>
    </header>
    <section class="panel"><h2>Parameter posisi</h2><p>Fraksi 0,01 berarti 1%. Batas alokasi dihitung dari total ekuitas dan belum memperhitungkan posisi atau paparan yang sudah ada. Likuiditas adalah batas jumlah saham yang Anda tentukan sendiri.</p>
      <form @submit.prevent="calculate"><fieldset class="form-grid risk-form" :disabled="busy">
        <label>Ekuitas (Rp)<input v-model="input.equity" type="text" inputmode="decimal" required></label>
        <label>Kas tersedia (Rp)<input v-model="input.cash" type="text" inputmode="decimal" required></label>
        <label>Harga masuk (Rp)<input v-model="input.entry" type="text" inputmode="decimal" required></label>
        <label>Stop loss (Rp)<input v-model="input.stop" type="text" inputmode="decimal" required></label>
        <label>Fraksi risiko<input v-model="input.risk_fraction" type="text" inputmode="decimal" required></label>
        <label>Fraksi batas alokasi<input v-model="input.max_allocation_fraction" type="text" inputmode="decimal" required></label>
        <label>Fraksi fee beli<input v-model="input.buy_fee_fraction" type="text" inputmode="decimal" required></label>
        <label>Fraksi fee jual<input v-model="input.sell_fee_fraction" type="text" inputmode="decimal" required></label>
        <label>Fraksi slippage<input v-model="input.slippage_fraction" type="text" inputmode="decimal" required></label>
        <label>Saham per lot<input v-model.number="input.lot_size" type="number" min="1" max="1000000" step="1" required></label>
        <label>Batas likuiditas (saham)<input v-model.number="input.max_liquid_shares" type="number" min="0" max="1000000000000" step="1" required></label>
        <button class="action" :disabled="busy">{{ busy ? 'Menghitung...' : 'Hitung estimasi' }}</button>
      </fieldset></form><p v-if="error" role="alert" class="auth-error">{{ error }}</p></section>
    <section v-if="result" class="panel" aria-live="polite"><h2>Hasil estimasi</h2><p><strong>{{ result.lots }} lot ? {{ result.shares }} saham</strong></p><p>Perkiraan biaya masuk: Rp {{ result.estimated_entry_cost }}<br>Perkiraan kerugian pada stop: Rp {{ result.estimated_loss_at_stop }}<br>Anggaran risiko: Rp {{ result.risk_budget }}</p><p>Batas yang menentukan: {{ result.limiting_factors.map(item => limits[item]).join(', ') }}</p><p>{{ result.assumptions }} Perhitungan ini belum memasukkan paparan, konsentrasi sektor, gap harga, atau kondisi pasar aktual.</p></section>
  </section></template>
