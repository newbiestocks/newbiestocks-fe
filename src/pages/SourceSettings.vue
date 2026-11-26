<script setup>
import { onMounted, reactive, ref } from 'vue'
import BaseSelect from '../components/BaseSelect.vue'
import { useSessionStore } from '../stores/session'
import { getMarketSources } from '../services/market'

const session = useSessionStore()
const form = reactive({
  price_source: '', fundamental_source: '',
  primary_provider: 'bei_delayed',
  api_co_id_enabled: false, api_co_id_mode: 'candidate',
  api_co_id_verify: true, api_co_id_auto: true,
  api_co_id_max_candidates: 20,
})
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
    Object.assign(form, session.marketProviderPreferences)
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
    await session.saveMarketProviderPreferences({
      primary_provider: form.primary_provider,
      api_co_id_enabled: form.api_co_id_enabled,
      api_co_id_mode: form.api_co_id_mode,
      api_co_id_verify: form.api_co_id_verify,
      api_co_id_auto: form.api_co_id_auto,
      api_co_id_max_candidates: Number(form.api_co_id_max_candidates),
    })
    message.value = 'Preferensi sumber dan provider berhasil disimpan.'
  } catch (err) {
    error.value = err.message || 'Pengaturan gagal disimpan'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section>
    <header class="page-heading">
      <div>
        <p class="eyebrow">PREFERENSI DATA</p>
        <h1>Pengaturan Sumber Data</h1>
        <p class="intro">Atur sumber utama pasar dan verifikasi kandidat. Preferensi tersimpan di akun; rekap harian tetap memakai konfigurasi jadwal dan sumber yang sudah ada.</p>
      </div>
    </header>

    <section class="panel">
      <h2>Sumber pasar utama</h2>
      <p>BEI delayed menjadi target sumber utama pasar. Data baru boleh ditampilkan setelah koneksi provider, lisensi, dan timestamp feed terverifikasi.</p>
      <label>Sumber utama
        <BaseSelect v-model="form.primary_provider" :disabled="loading || saving" :options="[{ value: 'bei_delayed', label: 'BEI Delayed (target utama)' }]" />
      </label>
    </section>

    <section class="panel">
      <h2>API.co.id · Verifikasi kandidat</h2>
      <p>API.co.id tetap tersimpan sebagai provider tambahan dan nonaktif secara default agar kuota tidak terpakai tanpa persetujuan.</p>
      <label class="setting-check">
        <input v-model="form.api_co_id_enabled" type="checkbox" :disabled="loading || saving">
        <span>Aktifkan API.co.id</span>
      </label>
      <label>Mode penggunaan
        <BaseSelect v-model="form.api_co_id_mode" :disabled="loading || saving" :options="[
          { value: 'candidate', label: 'Hanya saham kandidat (rekomendasi)' },
          { value: 'watchlist', label: 'Hanya saham watchlist' },
          { value: 'all', label: 'Semua emiten' },
          { value: 'manual', label: 'Manual' },
        ]" />
      </label>
      <label class="setting-check">
        <input v-model="form.api_co_id_verify" type="checkbox" :disabled="loading || saving">
        <span>Bandingkan harga BEI dan API.co.id</span>
      </label>
      <label class="setting-check">
        <input v-model="form.api_co_id_auto" type="checkbox" :disabled="loading || saving">
        <span>Otomatis verifikasi saham kandidat</span>
      </label>
      <label>Jumlah maksimal kandidat per siklus
        <BaseSelect v-model.number="form.api_co_id_max_candidates" :disabled="loading || saving" :options="[5, 10, 20, 50].map(value => ({ value, label: String(value) }))" />
      </label>
      <p class="hint">Pengaturan ini menyimpan preferensi. Pemanggilan API otomatis baru berjalan setelah worker kandidat dihubungkan ke pengaturan ini.</p>
    </section>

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
      <button class="action" type="button" :disabled="loading || saving" @click="save">{{ saving ? 'Menyimpan...' : 'Simpan Pengaturan' }}</button>
    </section>
  </section>
</template>
