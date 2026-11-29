<script setup>
// Ringkasan portofolio terbaru di dashboard: kartu angka dan komposisi biaya perolehan.
// Data berasal dari catatan manual pengguna; ini bukan nilai pasar dan bukan harga realtime.
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { portfolio } from '../../services/portfolio'
import BarChart from '../charts/BarChart.vue'
import { Wallet, BriefcaseBusiness, Layers3 } from 'lucide-vue-next'
const account = ref(null), state = ref('loading'), error = ref('')
// Uang dijumlah sebagai sen (BigInt) agar tidak terkena kesalahan pembulatan floating point.
const cents = value => { const [whole, frac = ''] = String(value).split('.'); return BigInt(whole + (frac + '00').slice(0, 2)) }
const rupiah = value => `Rp ${new Intl.NumberFormat('id-ID').format(value / 100n)}`
const positions = computed(() => account.value?.positions ?? [])
const cashCents = computed(() => cents(account.value?.cash ?? '0'))
const costCents = computed(() => positions.value.reduce((sum, item) => sum + cents(item.cost_basis), 0n))
const totalCents = computed(() => cashCents.value + costCents.value)
// Persentase hanya untuk label tampilan.
const share = value => (totalCents.value > 0n ? `${(Number(value * 1000n / totalCents.value) / 10).toFixed(1)}%` : '0%')
const bars = computed(() => {
  const rows = positions.value.map(item => ({ label: item.symbol, value: String(item.cost_basis), cents: cents(item.cost_basis), tone: 'primary' }))
  rows.push({ label: 'Kas', value: String(account.value?.cash ?? '0'), cents: cashCents.value, tone: 'accent' })
  return rows.sort((a, b) => (b.cents > a.cents ? 1 : b.cents < a.cents ? -1 : 0)).map(row => ({ ...row, text: `${rupiah(row.cents)} (${share(row.cents)})` }))
})
async function load() {
  state.value = 'loading'; error.value = ''
  try {
    const list = await portfolio.list(0) // Urutan terbaru dulu.
    if (!list.length) { account.value = null; state.value = 'empty'; return }
    account.value = { ...list[0], ...(await portfolio.details(list[0].id)) }
    state.value = 'ready'
  } catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
onMounted(load)
</script>
<template>
  <section class="panel summary-panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]" aria-labelledby="summary-heading">
    <div class="chart-panel-head flex flex-wrap items-center justify-between gap-[8px]"><h2 id="summary-heading">Ringkasan portofolio</h2><span v-if="account" class="chart-chip bg-(--accent-soft) text-(--blue) rounded-[99px] p-[4px_12px] text-[.78rem] font-[700]">{{ account.name }}</span></div>
    <p v-if="state === 'loading'">Memuat ringkasan...</p>
    <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin melihat portofolio.</p>
    <p v-else-if="state === 'error'" role="alert">{{ error }} <button @click="load">Coba lagi</button></p>
    <p v-else-if="state === 'empty'">Belum ada portofolio. <RouterLink to="/portfolios">Buat portofolio</RouterLink></p>
    <template v-else>
      <dl class="kpi-row grid grid-cols-[repeat(auto-fit,minmax(min(100%,170px),1fr))] gap-[12px] m-[0]">
        <div class="kpi p-[14px] [border:1px_solid_var(--line)] rounded-[10px] bg-(--app-bg)"><span class="kpi-icon"><Wallet :size="20" aria-hidden="true" /></span><div><dt>Kas</dt><dd>{{ rupiah(cashCents) }}</dd></div></div>
        <div class="kpi p-[14px] [border:1px_solid_var(--line)] rounded-[10px] bg-(--app-bg)"><span class="kpi-icon"><BriefcaseBusiness :size="20" aria-hidden="true" /></span><div><dt>Biaya perolehan posisi</dt><dd>{{ rupiah(costCents) }}</dd></div></div>
        <div class="kpi p-[14px] [border:1px_solid_var(--line)] rounded-[10px] bg-(--app-bg)"><span class="kpi-icon"><Layers3 :size="20" aria-hidden="true" /></span><div><dt>Jumlah posisi</dt><dd>{{ positions.length }}</dd></div></div>
      </dl>
      <h3 class="summary-sub m-[18px_0_10px] text-[.9rem] text-(--muted)">Komposisi (kas dan biaya perolehan)</h3>
      <BarChart :items="bars" label="Komposisi portofolio berdasarkan biaya perolehan" />
      <p class="summary-note m-[12px_0_0] text-[.78rem]">Berdasarkan catatan manual dan biaya perolehan, bukan nilai pasar. Untuk estimasi nilai historis, buka halaman Portofolio.</p>
    </template>
  </section>
</template>
