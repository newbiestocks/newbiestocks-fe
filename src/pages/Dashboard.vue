<script setup>
// Dashboard membaca profil dari server dan menangani status akses secara eksplisit.
import { onMounted, ref } from 'vue'
import { useSessionStore } from '../stores/session'
import FavoriteList from '../components/favorites/FavoriteList.vue'
import MarketOverview from '../components/market/MarketOverview.vue'
import DataStatus from '../components/market/DataStatus.vue'
import PriceChartPanel from '../components/market/PriceChartPanel.vue'
import PortfolioSummary from '../components/portfolio/PortfolioSummary.vue'
const session = useSessionStore()
const state = ref('loading')
const error = ref('')
const selection = ref(null) // Simbol dan sumber yang digambar pada grafik.
const marketRows = ref([])
async function loadProfile() {
  state.value = 'loading'; error.value = ''
  try { await session.loadProfile(); state.value = 'ready' }
  catch (err) { state.value = err.status === 403 ? 'denied' : 'error'; error.value = err.message }
}
onMounted(loadProfile)
</script>
<template>
    <section class="dashboard-content">
      <header class="dash-head">
        <div><p class="eyebrow">RINGKASAN</p><h1>Dashboard</h1><p class="dash-description">Pantau portofolio dan data pasar dalam satu tempat.</p></div>
      </header>
      <p v-if="state === 'loading'" class="intro">Memuat akun...</p>
      <div v-else-if="state === 'denied'" role="alert"><p>Akses ke informasi akun tidak diizinkan.</p></div>
      <div v-else-if="state === 'error'" role="alert"><p>{{ error }}</p><button @click="loadProfile">Coba lagi</button></div>
      <div v-if="state === 'ready'" class="dashboard-grid">
        <section v-if="marketRows.length" class="stock-strip span-all" aria-labelledby="stock-strip-heading">
          <h2 id="stock-strip-heading">Saham historis</h2>
          <p>Geser untuk melihat saham pada halaman data pasar. Harga bukan realtime.</p>
          <div class="stock-strip-scroll" tabindex="0" aria-label="Daftar saham historis, geser untuk melihat lainnya">
            <button v-for="row in marketRows" :key="row.symbol + ':' + row.source" class="stock-strip-card" :aria-pressed="selection?.symbol === row.symbol && selection?.source === row.source" @click="selection = { symbol: row.symbol, source: row.source }">
              <strong>{{ row.symbol }}</strong><span class="stock-strip-price">{{ row.close_price }}</span><small>{{ row.source }} · {{ row.market_date }} · Historis</small>
            </button>
          </div>
        </section>
        <PortfolioSummary class="span-all" />
        <PriceChartPanel class="dashboard-chart" :selection="selection" />
        <DataStatus class="dashboard-status" />
        <MarketOverview class="span-all" :selected="selection" @select="selection = $event" @rows="marketRows = $event" />
        <FavoriteList class="span-all" />
      </div>

      <p v-if="error && state === 'ready'" role="alert" class="auth-error">{{ error }}</p>
    </section>
</template>
