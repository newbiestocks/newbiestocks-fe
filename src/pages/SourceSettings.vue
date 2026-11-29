<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
import { onMounted, ref } from 'vue'
import BaseSelect from '../components/BaseSelect.vue'
import { useSessionStore } from '../stores/session'
import { getMarketSources } from '../services/market'
const session = useSessionStore()
const sources = ref([])
const fundamental = ref('')
const state = ref('loading')
const error = ref('')
const message = ref('')
async function load() {
  state.value = 'loading'
  error.value = ''
  try {
    await session.loadTheme()
    sources.value = await getMarketSources('fundamentals')
    fundamental.value = session.sourcePreferences.fundamental_source || ''
    state.value = 'ready'
  } catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
onMounted(load)
async function save() {
  state.value = 'saving'
  error.value = ''; message.value = ''
  try {
    await session.saveSourcePreferences({ price_source: null, fundamental_source: fundamental.value || null })
    message.value = 'Pengaturan disimpan.'
    state.value = 'ready'
  } catch (err) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' }
}
</script>
<template>
  <section class="market-data-page source-settings-page min-w-0">
    <header class="page-heading"><div><p class="eyebrow">PENGATURAN DATA</p><h1>Sumber Data</h1><p class="intro">Sumber harga ditetapkan sesuai jenis data.</p></div></header>
    <GlobalNotification />
    <section class="panel min-w-0" aria-labelledby="price-sources-title">
      <div class="market-panel-heading">
        <p class="eyebrow">DATA HISTORIS</p>
        <h2 id="price-sources-title">Sumber harga</h2>
        <p class="intro">Sumber harga saham dan indeks yang digunakan aplikasi.</p>
      </div>
      <div class="market-table-wrap" role="region" aria-label="Sumber harga" tabindex="0">
        <table>
          <thead><tr><th scope="col">Jenis data</th><th scope="col">Sumber</th><th scope="col">Status</th><th scope="col">Keterangan</th></tr></thead>
          <tbody>
            <tr><td>Saham</td><td>BEI EOD</td><td>Historis</td><td>Ringkasan perdagangan dari file BEI yang diimpor melalui menu Data Saham.</td></tr>
            <tr><td>IHSG (^JKSE)</td><td>Yahoo Finance</td><td>Historis</td><td>Harga penutupan indeks IHSG, bukan data realtime.</td></tr>
          </tbody>
        </table>
      </div>
    </section>
    <section class="panel min-w-0" aria-labelledby="fundamental-source-title">
      <div class="market-panel-heading">
        <p class="eyebrow">LAPORAN KEUANGAN</p>
        <h2 id="fundamental-source-title">Sumber fundamental</h2>
        <p class="intro">Pilih sumber laporan fundamental untuk akun Anda.</p>
      </div>
      <p v-if="state === 'loading'" role="status">Memuat sumber...</p>
      <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin pengaturan.</p>
      <template v-else>
        <p v-if="!sources.length">Belum ada laporan fundamental yang diimpor.</p>
        <form v-else class="market-table-filters source-settings-form" @submit.prevent="save">
          <label>Sumber laporan<BaseSelect v-model="fundamental" :disabled="state === 'saving'" :options="[{ value: '', label: 'Semua laporan' }, ...sources.map(item => ({ value: item.id, label: item.label }))]" /></label>
          <BaseButton variant="primary" type="submit" :disabled="state === 'saving'">{{ state === 'saving' ? 'Menyimpan...' : 'Simpan pengaturan' }}</BaseButton>
        </form>
      </template>
      <p v-if="error" role="alert">{{ error }} <BaseButton v-if="state === 'error'" type="button" @click="load">Coba lagi</BaseButton></p>
      <p v-if="message" role="status">{{ message }}</p>
    </section>
  </section>
</template>
