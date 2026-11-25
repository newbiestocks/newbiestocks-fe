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
const user = ref(null)
const state = ref('loading')
const error = ref('')
const selection = ref(null) // Simbol dan sumber yang digambar pada grafik.
async function loadProfile() {
  state.value = 'loading'; error.value = ''
  try { user.value = await session.loadProfile(); state.value = 'ready' }
  catch (err) { state.value = err.status === 403 ? 'denied' : 'error'; error.value = err.message }
}
onMounted(loadProfile)
</script>
<template>
    <section class="dashboard-content">
      <header class="dash-head">
        <div><p class="eyebrow">DASHBOARD</p><h1>Selamat datang di newbiestocks.</h1></div>
        <p v-if="state === 'ready'" class="dash-user"><span>{{ user.email }}</span><span class="chart-chip">{{ user.roles.length ? user.roles.map(role => role.name).join(', ') : 'Belum ada peran' }}</span></p>
      </header>
      <p v-if="state === 'loading'" class="intro">Memuat akun...</p>
      <div v-else-if="state === 'denied'" role="alert"><p>Akses ke informasi akun tidak diizinkan.</p></div>
      <div v-else-if="state === 'error'" role="alert"><p>{{ error }}</p><button @click="loadProfile">Coba lagi</button></div>
      <div v-if="state === 'ready'" class="dashboard-grid">
        <PortfolioSummary class="span-all" />
        <PriceChartPanel class="span-all" :selection="selection" />
        <MarketOverview class="span-all" :selected="selection" @select="selection = $event" />
        <DataStatus />
        <FavoriteList />
      </div>

      <p v-if="error && state === 'ready'" role="alert" class="auth-error">{{ error }}</p>
    </section>
</template>
