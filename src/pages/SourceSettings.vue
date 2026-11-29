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
  <section class="market-data-page min-w-0">
    <header class="page-heading"><div><p class="eyebrow">PENGATURAN DATA</p><h1>Sumber Data</h1><p class="intro">Sumber harga ditetapkan sesuai jenis data.</p></div></header>
    <GlobalNotification />
    <section class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]"><h2>Saham: BEI EOD</h2><p>Ringkasan perdagangan historis dari file BEI yang diimpor melalui menu Data Saham.</p></section>
    <section class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]"><h2>IHSG: Yahoo Finance</h2><p>Hanya penutupan historis indeks IHSG (^JKSE). Data ini bukan realtime.</p></section>
    <section class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]">
      <h2>Sumber fundamental</h2>
      <p v-if="state === 'loading'" role="status">Memuat sumber...</p>
      <p v-else-if="state === 'denied'" role="alert">Anda tidak memiliki izin pengaturan.</p>
      <template v-else>
        <p v-if="!sources.length">Belum ada laporan fundamental yang diimpor.</p>
        <label v-else>Sumber laporan<BaseSelect v-model="fundamental" :disabled="state === 'saving'" :options="[{ value: '', label: 'Semua laporan' }, ...sources.map(item => ({ value: item.id, label: item.label }))]" /></label>
        <BaseButton variant="primary" class="action" type="button" :disabled="state === 'saving' || !sources.length" @click="save">{{ state === 'saving' ? 'Menyimpan...' : 'Simpan' }}</BaseButton>
      </template>
      <p v-if="error" role="alert">{{ error }} <BaseButton v-if="state === 'error'" type="button" @click="load">Coba lagi</BaseButton></p>
      <p v-if="message" role="status">{{ message }}</p>
    </section>
  </section>
</template>
