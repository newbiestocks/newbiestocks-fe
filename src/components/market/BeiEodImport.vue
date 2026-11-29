<script setup>
import { ref, watch } from 'vue'
import { importBeiEod } from '../../services/market'

const props = defineProps({ date: { type: String, default: '' }, disabled: Boolean })
const emit = defineEmits(['imported'])
const input = ref(null)
const file = ref(null)
const preview = ref(null)
const result = ref(null)
const error = ref('')
const busy = ref(false)
const displayDate = value => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))
let generation = 0
watch(() => props.date, () => {
  generation++
  file.value = null
  preview.value = null
  result.value = null
  error.value = ''
  if (input.value) input.value.value = ''
})
function chooseFile() {
  const weekday = new Date(`${props.date}T00:00:00Z`).getUTCDay()
  if (weekday === 0 || weekday === 6) {
    file.value = null
    preview.value = null
    result.value = null
    error.value = 'Sabtu dan Minggu adalah hari libur bursa. Pilih tanggal bursa untuk import.'
    return
  }
  input.value.value = ''
  input.value.click()
}
function closeResult() {
  error.value = ''
  preview.value = null
  result.value = null
  file.value = null
}
async function changed(event) {
  file.value = event.target.files?.[0] || null
  preview.value = null
  result.value = null
  error.value = ''
  if (file.value) await submit(true)
}
async function submit(isPreview) {
  if (!file.value || !props.date || busy.value) return
  const current = generation
  const selectedFile = file.value
  const selectedDate = props.date
  error.value = ''
  busy.value = true
  try {
    const data = await importBeiEod(selectedFile, selectedDate, isPreview)
    if (current !== generation) return
    if (isPreview) preview.value = data
    else { result.value = data; preview.value = null; emit('imported', selectedDate) }
  } catch (err) {
    if (current === generation) error.value = err.message || 'Impor gagal.'
  } finally { busy.value = false }
}
</script>

<template>
  <div data-v-ui-65247437 class="bei-import relative [flex:none]">
    <button data-v-ui-65247437 class="import-trigger" type="button" :disabled="disabled || busy || !date" title="Pilih file CSV atau XLSX BEI untuk tanggal ini" @click="chooseFile">{{ busy ? 'Memproses...' : 'Import' }}</button>
    <input data-v-ui-65247437 ref="input" class="file-input hidden" type="file" accept=".csv,.xlsx" @change="changed">
    <Transition name="fade-slide">
    <div data-v-ui-65247437 v-if="error || preview || result" class="import-result absolute z-[19] right-[0] top-[calc(100%_+_8px)] w-[min(360px,calc(100vw_-_48px))] max-h-[60vh] overflow-auto p-[16px] [border:1px_solid_var(--line)] rounded-[10px] bg-(--surface) shadow-[0_8px_24px_var(--overlay)]" role="status">
      <button data-v-ui-65247437 class="import-close" type="button" aria-label="Tutup pesan import" :disabled="busy" @click="closeResult">×</button>
      <p data-v-ui-65247437 v-if="error" class="import-error" role="alert">{{ error }}</p>
      <template v-if="preview">
        <strong data-v-ui-65247437 class="import-title text-(--ink) text-[.86rem]">Hasil pemeriksaan</strong>
        <dl data-v-ui-65247437 class="import-summary grid gap-[8px] m-[12px_0] p-[10px_0] [border-top:1px_solid_var(--line)] [border-bottom:1px_solid_var(--line)] text-[.78rem]">
          <div data-v-ui-65247437><dt data-v-ui-65247437>Tanggal perdagangan</dt><dd data-v-ui-65247437>{{ displayDate(date) }}</dd></div>
          <div data-v-ui-65247437><dt data-v-ui-65247437>Baris valid</dt><dd data-v-ui-65247437>{{ preview.valid }}</dd></div>
          <div data-v-ui-65247437><dt data-v-ui-65247437>Baris ditolak</dt><dd data-v-ui-65247437>{{ preview.rejected }}</dd></div>
        </dl>
        <ul data-v-ui-65247437 v-if="preview.errors.length"><li data-v-ui-65247437 v-for="item in preview.errors" :key="item.line">Baris {{ item.line }}: {{ item.reason }}</li></ul>
        <p data-v-ui-65247437 v-if="preview.rejected">Perbaiki baris yang ditolak sebelum mengimpor.</p>
        <p data-v-ui-65247437 v-else>Data yang sudah tersimpan tidak akan ditimpa.</p>
        <button data-v-ui-65247437 class="import-save" type="button" :disabled="busy || preview.rejected > 0" @click="submit(false)">{{ busy ? 'Menyimpan...' : 'Simpan data' }}</button>
      </template>
      <p data-v-ui-65247437 v-if="result">Impor selesai: {{ result.inserted }} baris baru, {{ result.skipped }} sudah ada dan dilewati.</p>
    </div>
    </Transition>
  </div>
</template>
