<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useSessionStore } from '../stores/session'
import { getMarketSources } from '../services/market'

const session = useSessionStore()
const form = reactive({ price_source: '', fundamental_source: '' })
const priceSources = ref([])
const fundamentalSources = ref([])
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const message = ref('')

onMounted(async () => {
  loading.value = true
  error.value = ''
  try {
    await session.loadTheme()
    form.price_source = session.sourcePreferences.price_source || ''
    form.fundamental_source = session.sourcePreferences.fundamental_source || ''
    const [prices, fundamentals] = await Promise.all([
      getMarketSources('prices'),
      getMarketSources('fundamentals'),
    ])
    priceSources.value = prices
    fundamentalSources.value = fundamentals
  } catch (err) {
    error.value = err.message || 'Pengaturan sumber tidak dapat dimuat'
  } finally {
    loading.value = false
  }
})

async function save() {
  saving.value = true
  error.value = ''
  message.value = ''
  try {
    await session.saveSourcePreferences({
      price_source: form.price_source || null,
      fundamental_source: form.fundamental_source || null,
    })
    message.value = 'Preferensi sumber berhasil disimpan.'
  } catch (err) {
    error.value = err.message || 'Preferensi sumber gagal disimpan'
  } finally {
    saving.value = false
  }
}
import BaseSelect from '../components/BaseSelect.vue'
</script>

<template>
  <section>
    <p class="eyebrow">PREFERENSI DATA</p>
    <h1>Pengaturan Sumber Data</h1>
    <p class="intro">Tentukan sumber default yang digunakan saat membuka halaman Data Saham, Screener, dan Fundamental. Pilihan ini tersimpan di akun dan dapat diubah langsung pada masing-masing halaman.</p>

    <section class="panel">
      <h2>Sumber harga dan teknikal</h2>
      <p>Dipakai sebagai pilihan awal untuk riwayat harga dan Stock Screener. Indikator tetap dihitung terpisah untuk setiap sumber.</p>
      <label>Sumber harga
        <BaseSelect v-model="form.price_source" :disabled="loading || saving" :options="[{ value: '', label: 'Tidak ada default (pilih manual)' }, ...priceSources.map(item => ({ value: item.id, label: `${item.label} · ${item.records} observasi` }))]" />
      </label>
    </section>

    <section class="panel">
      <h2>Sumber fundamental</h2>
      <p>Dipakai sebagai pilihan awal pada pencarian metrik fundamental. Sumber yang tersedia berasal dari laporan yang benar-benar sudah diimpor.</p>
      <label>Sumber fundamental
        <BaseSelect v-model="form.fundamental_source" :disabled="loading || saving" :options="[{ value: '', label: 'Semua sumber (tanpa default)' }, ...fundamentalSources.map(item => ({ value: item.id, label: `${item.label} · ${item.records} observasi` }))]" />
      </label>
    </section>

    <section class="panel">
      <p v-if="loading">Memuat pengaturan dan daftar sumber...</p>
      <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
      <p v-if="message" role="status">{{ message }}</p>
      <button class="action" type="button" :disabled="loading || saving" @click="save">{{ saving ? 'Menyimpan...' : 'Simpan Preferensi' }}</button>
    </section>
  </section>
</template>
