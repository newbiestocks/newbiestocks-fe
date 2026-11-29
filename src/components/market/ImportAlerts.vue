<script setup>
import { computed } from 'vue'
import { useImportAlerts } from '../../composables/useImportAlerts'

const { state, results, calendar, hasMissing, load } = useImportAlerts()
const hasError = computed(() => results.value.some(item => item.error) || calendar.value.unknownYears.length > 0)
const label = computed(() => {
  if (state.value === 'loading') return 'Memeriksa impor...'
  if (hasMissing.value) return 'Data belum diimpor'
  if (hasError.value) return 'Status impor belum pasti'
  return 'Data impor tersedia'
})
const formatDate = value => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))
</script>

<template>
  <details data-v-ui-8a23b938 v-if="state === 'ready' && (hasMissing || hasError)" class="import-alert min-w-[0] [justify-self:start] max-w-[100%]">
    <summary data-v-ui-8a23b938 :class="{ warning: hasMissing, uncertain: hasError && !hasMissing, ready: state === 'ready' && !hasMissing && !hasError }">
      <span data-v-ui-8a23b938 aria-hidden="true" class="badge-dot w-[7px] h-[7px] [flex:none] rounded-[50%] [background:currentColor]"></span>{{ label }} <span data-v-ui-8a23b938 aria-hidden="true">▾</span>
    </summary>
    <div data-v-ui-8a23b938 class="import-details max-w-[700px] mt-[8px] p-[12px] [border:1px_solid_var(--line)] rounded-[10px] bg-(--surface)">
      <p data-v-ui-8a23b938>Hari bursa 30 hari terakhir; data hari ini diperiksa setelah 17.30 WIB.</p>
      <p data-v-ui-8a23b938 v-if="state === 'loading'" role="status">Memeriksa data tersimpan...</p>
      <template v-else>
        <p data-v-ui-8a23b938 v-for="item in results" :key="item.name"><strong data-v-ui-8a23b938>{{ item.name }}:</strong> <template v-if="item.error">{{ item.error }}</template><template v-else-if="item.missing.length">Belum ada data {{ item.missing.map(formatDate).join(', ') }}.</template><template v-else-if="calendar.dates.length">Data tersedia pada tanggal yang diperiksa.</template><template v-else>Belum ada tanggal yang dapat diperiksa.</template></p>
        <p data-v-ui-8a23b938 v-if="calendar.unknownYears.length">Kalender {{ calendar.unknownYears.join(', ') }} belum tersedia; tanggal tersebut belum diperiksa.</p>
        <p data-v-ui-8a23b938>Keberadaan tanggal belum memastikan seluruh baris impor lengkap. Kalender 2026–2027 perlu diperbarui manual jika ada perubahan libur.</p>
        <button data-v-ui-8a23b938 type="button" @click="load">Periksa lagi</button>
      </template>
    </div>
  </details>
</template>
