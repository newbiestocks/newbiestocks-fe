<script setup>
import { onMounted, reactive, ref } from 'vue'
import { admin } from '../services/admin'

const form = reactive({
  enabled: false,
  schedule_time: '18:30',
  timezone: 'Asia/Jakarta',
  provider: 'api.co.id',
  api_co_id_enabled: false,
  yahoo_enabled: false,
  max_symbols: 0,
  expected_symbol_count: null,
  max_pages: 1,
  retries: 2,
  retry_delay_seconds: 5,
  symbol_timeout_seconds: 900,
  pause_seconds: 1,
  health_check_enabled: true,
  health_max_age_minutes: 1500,
})
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const message = ref('')
const lastRun = ref(null)
const updatedAt = ref(null)

onMounted(load)
async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await admin.marketSyncConfig()
    Object.assign(form, data, {
      expected_symbol_count: data.expected_symbol_count ?? '',
      retry_delay_seconds: Number(data.retry_delay_seconds),
      pause_seconds: Number(data.pause_seconds),
    })
    lastRun.value = data.last_run_status
      ? { status: data.last_run_status, at: data.last_run_at, date: data.last_run_local_date }
      : null
    updatedAt.value = data.updated_at
  } catch (err) {
    error.value = err.message || 'Konfigurasi tidak dapat dimuat'
  } finally {
    loading.value = false
  }
}

async function save() {
  error.value = ''
  const integerRules = [
    ['max_symbols', 0, 2000, 'Jumlah emiten per proses'],
    ['max_pages', 1, 20, 'Halaman data per emiten'],
    ['retries', 0, 10, 'Jumlah retry'],
    ['symbol_timeout_seconds', 30, 7200, 'Timeout per emiten'],
    ['health_max_age_minutes', 60, 10080, 'Batas umur laporan'],
  ]
  for (const [key, min, max, label] of integerRules) {
    const value = Number(form[key])
    if (!Number.isInteger(value) || value < min || value > max) {
      error.value = `${label} harus bilangan bulat antara ${min} dan ${max}.`
      return
    }
  }
  for (const [key, min, max, label] of [
    ['retry_delay_seconds', 0, 3600, 'Jeda retry'],
    ['pause_seconds', 0, 300, 'Jeda antar-emiten'],
  ]) {
    const value = Number(form[key])
    if (!Number.isFinite(value) || value < min || value > max) {
      error.value = `${label} harus antara ${min} dan ${max} detik.`
      return
    }
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.schedule_time)) {
    error.value = 'Jam update harus menggunakan format HH:MM.'
    return
  }
  if (form.expected_symbol_count !== '' && form.expected_symbol_count != null) {
    const count = Number(form.expected_symbol_count)
    if (!Number.isInteger(count) || count < 1 || count > 2000) {
      error.value = 'Jumlah emiten yang diharapkan harus bilangan bulat 1–2000.'
      return
    }
  }
  if (form.enabled && form.provider === 'api.co.id' && !form.api_co_id_enabled) {
    error.value = 'Aktifkan persetujuan API.co.id sebelum mengaktifkan sinkronisasi.'
    return
  }
  if (form.enabled && form.provider === 'yahoo.finance' && !form.yahoo_enabled) {
    error.value = 'Aktifkan persetujuan Yahoo Finance sebelum mengaktifkan sinkronisasi.'
    return
  }
  saving.value = true
  error.value = ''
  message.value = ''
  try {
    const payload = {
      enabled: form.enabled,
      schedule_time: form.schedule_time,
      timezone: form.timezone,
      provider: form.provider,
      api_co_id_enabled: form.api_co_id_enabled,
      yahoo_enabled: form.yahoo_enabled,
      max_symbols: Number(form.max_symbols),
      expected_symbol_count: form.expected_symbol_count === '' || form.expected_symbol_count == null
        ? null : Number(form.expected_symbol_count),
      max_pages: Number(form.max_pages),
      retries: Number(form.retries),
      retry_delay_seconds: Number(form.retry_delay_seconds),
      symbol_timeout_seconds: Number(form.symbol_timeout_seconds),
      pause_seconds: Number(form.pause_seconds),
      health_check_enabled: form.health_check_enabled,
      health_max_age_minutes: Number(form.health_max_age_minutes),
    }
    const data = await admin.updateMarketSyncConfig(payload)
    Object.assign(form, data, {
      expected_symbol_count: data.expected_symbol_count ?? '',
      retry_delay_seconds: Number(data.retry_delay_seconds),
      pause_seconds: Number(data.pause_seconds),
    })
    updatedAt.value = data.updated_at
    message.value = 'Konfigurasi berhasil disimpan. Perubahan jadwal akan dibaca scheduler pada polling berikutnya.'
  } catch (err) {
    error.value = err.message || 'Konfigurasi gagal disimpan'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="market-sync-settings-page">
    <header class="page-heading">
      <div>
        <p class="eyebrow">ADMINISTRASI SISTEM</p>
        <h1>Pengaturan Sinkronisasi Pasar</h1>
        <p class="intro">Atur jadwal dan perilaku sinkronisasi tanpa mengubah kode atau membangun ulang aplikasi. Konfigurasi disimpan di database dan dibaca scheduler setiap lima menit.</p>
      </div>
    </header>

    <section class="panel">
      <h2>Jadwal dan sumber data</h2>
      <div class="form-grid">
        <label class="check-field"><input v-model="form.enabled" type="checkbox" :disabled="loading || saving"> Aktifkan sinkronisasi terjadwal</label>
        <label>Jam update
          <input v-model="form.schedule_time" type="time" required :disabled="loading || saving">
        </label>
        <label>Zona waktu
          <select v-model="form.timezone" :disabled="loading || saving">
            <option value="Asia/Jakarta">WIB · Asia/Jakarta</option>
            <option value="Asia/Makassar">WITA · Asia/Makassar</option>
            <option value="Asia/Jayapura">WIT · Asia/Jayapura</option>
            <option value="UTC">UTC</option>
          </select>
        </label>
        <label>Provider
          <select v-model="form.provider" :disabled="loading || saving">
            <option value="api.co.id">API.co.id</option>
            <option value="yahoo.finance">Yahoo Finance (unofficial)</option>
          </select>
        </label>
      </div>
      <div class="setting-toggles">
        <label><input v-model="form.api_co_id_enabled" type="checkbox" :disabled="loading || saving"> Izinkan penggunaan API.co.id</label>
        <label><input v-model="form.yahoo_enabled" type="checkbox" :disabled="loading || saving"> Izinkan Yahoo Finance (riset, bukan sumber resmi)</label>
      </div>
      <p class="hint">API key tidak ditampilkan atau disimpan di sini. Kredensial tetap berada di environment server. BEI EOD tetap terpisah dan tidak digantikan provider pembanding.</p>
    </section>

    <section class="panel">
      <h2>Parameter batch</h2>
      <div class="form-grid">
        <label>Jumlah emiten per proses
          <input v-model.number="form.max_symbols" type="number" min="0" max="2000" :disabled="loading || saving">
          <small>0 = seluruh emiten aktif</small>
        </label>
        <label>Jumlah emiten yang diharapkan
          <input v-model.number="form.expected_symbol_count" type="number" min="1" max="2000" placeholder="Kosongkan jika belum diverifikasi" :disabled="loading || saving">
        </label>
        <label>Halaman data per emiten
          <input v-model.number="form.max_pages" type="number" min="1" max="20" :disabled="loading || saving">
        </label>
        <label>Jumlah retry
          <input v-model.number="form.retries" type="number" min="0" max="10" :disabled="loading || saving">
        </label>
        <label>Jeda retry (detik)
          <input v-model.number="form.retry_delay_seconds" type="number" min="0" max="3600" step="0.5" :disabled="loading || saving">
        </label>
        <label>Timeout per emiten (detik)
          <input v-model.number="form.symbol_timeout_seconds" type="number" min="30" max="7200" :disabled="loading || saving">
        </label>
        <label>Jeda antar-emiten (detik)
          <input v-model.number="form.pause_seconds" type="number" min="0" max="300" step="0.5" :disabled="loading || saving">
        </label>
      </div>
    </section>

    <section class="panel">
      <h2>Pemeriksaan kesehatan data</h2>
      <div class="form-grid">
        <label class="check-field"><input v-model="form.health_check_enabled" type="checkbox" :disabled="loading || saving"> Aktifkan pemeriksaan laporan</label>
        <label>Batas umur laporan (menit)
          <input v-model.number="form.health_max_age_minutes" type="number" min="60" max="10080" :disabled="loading || saving || !form.health_check_enabled">
        </label>
      </div>
    </section>

    <section class="panel">
      <h2>Status konfigurasi</h2>
      <p v-if="lastRun">Eksekusi terakhir: <strong>{{ lastRun.status }}</strong> · {{ lastRun.date || '—' }} · {{ lastRun.at || '—' }}</p>
      <p v-else>Belum ada eksekusi terjadwal yang tercatat.</p>
      <p v-if="updatedAt">Terakhir diubah: {{ updatedAt }}</p>
      <p v-if="loading">Memuat konfigurasi...</p>
      <p v-if="error" class="auth-error" role="alert" aria-live="assertive">{{ error }}</p>
      <p v-if="message" class="success-message" role="status" aria-live="polite">{{ message }}</p>
      <div class="form-grid">
        <button class="action" type="button" :disabled="loading || saving" @click="save">{{ saving ? 'Menyimpan...' : 'Simpan Konfigurasi' }}</button>
        <button type="button" :disabled="loading || saving" @click="load">Muat Ulang</button>
      </div>
    </section>
  </section>
</template>

<style scoped>
.setting-toggles{display:flex;flex-wrap:wrap;gap:18px;margin:16px 0}
.setting-toggles label,.check-field{display:flex!important;align-items:center;gap:8px;min-width:0!important;flex:none!important}
.setting-toggles input,.check-field input{width:auto!important}
.form-grid small,.hint{color:var(--muted);font-weight:400;font-size:.78rem}
.success-message{color:var(--teal)!important}
</style>
