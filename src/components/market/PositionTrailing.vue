<script setup>
import { ref, watch } from 'vue'
import { paper } from '../../services/paper'
import { portfolio } from '../../services/portfolio'

const props = defineProps({ kind: { type: String, required: true }, accountId: { type: Number, required: true }, positions: { type: Array, required: true } })
const symbol = ref(''), source = ref(''), peak = ref(''), data = ref(null), error = ref(''), busy = ref(false)
const service = props.kind === 'paper' ? paper : portfolio
watch(symbol, async (value) => {
  data.value = null; error.value = ''
  if (!value) return
  busy.value = true
  try { data.value = await service.trailing(props.accountId, value) }
  catch (err) { error.value = err.message }
  finally { busy.value = false }
})
async function update() {
  busy.value = true; error.value = ''
  try {
    await service.updateTrailing(props.accountId, symbol.value, { source: source.value.trim(), peak_price: peak.value })
    data.value = await service.trailing(props.accountId, symbol.value)
  } catch (err) { error.value = err.message }
  finally { busy.value = false }
}
</script>

<template>
  <section class="panel">
    <h2>Trailing stop posisi</h2>
    <p>Perhitungan memakai histori tersimpan dan peak yang Anda masukkan. Ini hanya rencana; tidak mengirim atau mengeksekusi order.</p>
    <p v-if="!positions.length">Belum ada posisi aktif.</p>
    <template v-else>
      <form class="form-grid" @submit.prevent="update">
        <label>Posisi<select v-model="symbol" required :disabled="busy"><option value="">Pilih saham</option><option v-for="position in positions" :key="position.symbol" :value="position.symbol">{{ position.symbol }}</option></select></label>
        <label>Sumber histori<input v-model="source" maxlength="100" required :disabled="busy"></label>
        <label>Peak harga (Rp)<input v-model="peak" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" required :disabled="busy"></label>
        <button class="action" :disabled="busy || !symbol">{{ busy ? 'Memproses...' : 'Hitung dan simpan' }}</button>
      </form>
      <p v-if="error" role="alert" class="auth-error">{{ error }}</p>
      <template v-if="data">
        <p v-if="!data.state">Belum ada trailing untuk posisi ini.</p>
        <p v-else>Peak Rp {{ data.state.peak_price }} · ATR {{ data.state.atr }} · Trailing Rp {{ data.state.stop_price }}<br>Sumber {{ data.state.source ?? 'tidak tercatat' }} · tanggal {{ data.state.market_date ?? 'tidak tercatat' }} · fraksi Rp {{ data.state.tick_size ?? 'tidak tercatat' }}</p>
        <details v-if="data.history.length"><summary>Riwayat perhitungan</summary><div class="market-table-wrap"><table><thead><tr><th>Waktu</th><th>Posisi</th><th>Peak</th><th>ATR</th><th>Trailing</th><th>Sumber dan tanggal</th></tr></thead><tbody><tr v-for="(item, index) in data.history" :key="index"><td>{{ new Date(item.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) }} WIB</td><td>{{ item.cycle_id === data.state?.cycle_id ? 'Saat ini' : 'Sebelumnya' }}</td><td>{{ item.peak_price }}</td><td>{{ item.atr }}</td><td>{{ item.stop_price }}</td><td>{{ item.source ?? 'Tidak tercatat' }} · {{ item.market_date ?? 'Tidak tercatat' }}</td></tr></tbody></table></div></details>
      </template>
    </template>
  </section>
</template>
