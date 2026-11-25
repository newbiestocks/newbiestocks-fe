<script setup>
// Dashboard hanya menampilkan ringkasan pasar dan watchlist.
// Pengelolaan aset dan performa portofolio tersedia pada halaman Portofolio.
import { onMounted, ref } from 'vue'
import { useSessionStore } from '../stores/session'
import FavoriteList from '../components/favorites/FavoriteList.vue'
import MarketOverview from '../components/market/MarketOverview.vue'
import DataStatus from '../components/market/DataStatus.vue'

const session = useSessionStore()
const state = ref('loading')
const error = ref('')

async function loadProfile() {
  state.value = 'loading'
  error.value = ''
  try {
    await session.loadProfile()
    state.value = 'ready'
  } catch (err) {
    state.value = err.status === 403 ? 'denied' : 'error'
    error.value = err.message
  }
}

onMounted(loadProfile)
</script>

<template>
  <section class="dashboard-content">
    <header class="dash-head">
      <div>
        <p class="eyebrow">RINGKASAN</p>
        <h1>Dashboard</h1>
        <p class="dash-description">Pantau kondisi pasar dan saham favorit Anda.</p>
      </div>
    </header>

    <p v-if="state === 'loading'" class="intro">Memuat akun...</p>
    <div v-else-if="state === 'denied'" role="alert">
      <p>Akses ke informasi akun tidak diizinkan.</p>
    </div>
    <div v-else-if="state === 'error'" role="alert">
      <p>{{ error }}</p>
      <button @click="loadProfile">Coba lagi</button>
    </div>

    <div v-if="state === 'ready'" class="dashboard-grid">
      <MarketOverview class="span-all" />
      <FavoriteList class="span-all" />
      <DataStatus class="span-all" />
    </div>

    <p v-if="error && state === 'ready'" role="alert" class="auth-error">{{ error }}</p>
  </section>
</template>
