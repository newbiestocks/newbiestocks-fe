<script setup>
import { ref, watch } from 'vue'
import { positionTrailing } from '../services/positionTrailing'

const props = defineProps({
  kind: { type: String, required: true },
  accountId: { type: Number, required: true },
  positions: { type: Array, default: () => [] },
  defaultSource: { type: String, default: '' },
})
const symbol = ref(props.positions[0]?.symbol ?? '')
const source = ref(props.defaultSource ?? '')
const peakPrice = ref('')
const data = ref(null)
const state = ref('idle')
const error = ref('')
const busy = ref(false)

watch(() => props.defaultSource, value => {
  if (value && !source.value) source.value = value
})
watch(() => [props.accountId, props.positions.map(position => position.symbol).join(',')], () => {
  if (!props.positions.some(position => position.symbol === symbol.value)) {
    symbol.value = props.positions[0]?.symbol ?? ''
  }
}, { immediate: true })
watch(() => [props.accountId, symbol.value], async ([accountId, selected]) => {
  data.value = null
  peakPrice.value = ''
  error.value = ''
  if (!selected) { state.value = 'idle'; return }
  state.value = 'loading'
  try {
    data.value = await positionTrailing.read(props.kind, accountId, selected)
    if (data.value?.state) {
      peakPrice.value = data.value.state.peak_price
      source.value = source.value || data.value.state.source
    }
    state.value = 'ready'
  } catch (err) {
    error.value = err.message
    state.value = err.status === 403 ? 'denied' : 'error'
  }
}, { immediate: true })

async function save() {
  if (!symbol.value || !source.value.trim() || !peakPrice.value) return
  busy.value = true
  error.value = ''
  try {
    await positionTrailing.update(props.kind, props.accountId, symbol.value, {
      source: source.value.trim(),
      peak_price: String(peakPrice.value),
    })
    data.value = await positionTrailing.read(props.kind, props.accountId, symbol.value)
    peakPrice.value = data.value?.state?.peak_price ?? peakPrice.value
    state.value = 'ready'
  } catch (err) {
    error.value = err.message
    state.value = err.status === 403 ? 'denied' : 'error'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="panel">
    <h2>Trailing stop berbasis ATR 14</h2>
    <p>Masukkan peak price tertinggi yang sudah tercapai dan sumber OHLCV. Sistem menghitung stop dari histori tersimpan, menjaga stop agar tidak turun, serta menyimpan riwayat setiap pembaruan. Ini hanya level pantauan: tidak mengeksekusi jual otomatis.</p>
    <form class="form-grid" @submit.prevent="save">
      <label>Posisi aktif
        <select v-model="symbol" :disabled="busy || !positions.length" required>
          <option v-for="position in positions" :key="position.symbol" :value="position.symbol">{{ position.symbol }} ({{ position.quantity }} saham)</option>
        </select>
      </label>
      <label>Sumber OHLCV
        <input v-model="source" maxlength="100" required :disabled="busy">
      </label>
      <label>Peak price (Rp)
        <input v-model="peakPrice" type="number" min="0.01" step="0.01" inputmode="decimal" required :disabled="busy || !symbol">
      </label>
      <button class="action" type="submit" :disabled="busy || !symbol || !source.trim() || !peakPrice">{{ busy ? 'Menghitung...' : 'Hitung & simpan stop' }}</button>
    </form>
    <p v-if="!positions.length" class="muted-note">Belum ada posisi aktif untuk dihitung.</p>
    <p v-else-if="state === 'loading'">Memuat state trailing stop...</p>
    <p v-if="state === 'denied'" role="alert">Anda tidak memiliki izin mengakses trailing stop.</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <template v-if="data?.state">
      <div class="form-grid">
        <div><strong>Peak tersimpan</strong><p>Rp {{ data.state.peak_price }}</p></div>
        <div><strong>ATR 14</strong><p>Rp {{ data.state.atr }}</p></div>
        <div><strong>Trailing stop</strong><p>Rp {{ data.state.stop_price }}</p></div>
        <div><strong>Fraksi harga</strong><p>Rp {{ data.state.tick_size }}</p></div>
      </div>
      <p class="muted-note">Sumber: {{ data.state.source }} · Tanggal pasar: {{ data.state.market_date }} · Diperbarui: {{ data.state.updated_at ? new Date(data.state.updated_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB' : '-' }}</p>
    </template>
    <template v-else-if="state === 'ready' && symbol">
      <p class="muted-note">Belum ada state trailing stop untuk posisi ini. Simpan peak price untuk membuat siklus pertama.</p>
    </template>
    <div v-if="data?.history?.length" class="market-table-wrap">
      <h3>Riwayat perubahan stop</h3>
      <table>
        <thead><tr><th>Tanggal pasar</th><th>Peak</th><th>ATR 14</th><th>Stop</th><th>Sumber</th></tr></thead>
        <tbody>
          <tr v-for="(item, index) in data.history.slice(0, 10)" :key="item.cycle_id + '-' + index">
            <td>{{ item.market_date }}</td><td>{{ item.peak_price }}</td><td>{{ item.atr }}</td><td>{{ item.stop_price }}</td><td>{{ item.source }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="muted-note">Perhitungan memerlukan minimal 15 candle OHLC valid untuk ATR 14. Stop tidak menjadi perintah transaksi dan perlu diverifikasi terhadap fraksi harga serta kondisi pasar aktual.</p>
  </section>
</template>
