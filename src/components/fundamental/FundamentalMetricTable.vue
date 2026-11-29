<script setup>
import { fundamentalMetricLabel, fundamentalValue, fundamentalTime, fundamentalSourceLink } from '../../shared/fundamental'
defineProps({
  rows: { type: Array, default: () => [] },
  history: { type: Boolean, default: false },
  emptyMessage: { type: String, default: 'Belum ada metrik fundamental yang tersedia.' },
  label: { type: String, default: 'Metrik fundamental' },
})
</script>
<template>
  <div class="min-w-0 overflow-x-auto rounded-lg border border-(--line)" role="region" :aria-label="label" tabindex="0">
    <table class="w-full border-collapse text-left text-sm">
      <caption class="sr-only">{{ label }}</caption>
      <thead class="bg-(--app-bg) text-(--muted)">
        <tr>
          <th v-if="history" scope="col" class="px-3 py-3 font-semibold whitespace-nowrap">Saham</th>
          <th scope="col" class="px-3 py-3 font-semibold whitespace-nowrap">Metrik</th>
          <th scope="col" class="px-3 py-3 text-right font-semibold whitespace-nowrap">Nilai</th>
          <th scope="col" class="px-3 py-3 font-semibold whitespace-nowrap">Satuan</th>
          <th scope="col" class="px-3 py-3 font-semibold whitespace-nowrap">Periode laporan</th>
          <th scope="col" class="px-3 py-3 font-semibold whitespace-nowrap">Sumber laporan</th>
          <th scope="col" class="px-3 py-3 font-semibold whitespace-nowrap">Dipublikasikan</th>
          <th v-if="history" scope="col" class="px-3 py-3 font-semibold whitespace-nowrap">Diimpor</th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="!rows.length"><td :colspan="history ? 8 : 6" class="px-4 py-10 text-center text-(--muted)">{{ emptyMessage }}</td></tr>
        <tr v-for="(row, index) in rows" :key="[row.symbol, row.metric, row.fiscal_period, row.source, row.available_at, index].join(':')" class="border-t border-(--line)">
          <td v-if="history" class="px-3 py-3 whitespace-nowrap font-semibold">{{ row.symbol }}</td>
          <th scope="row" class="px-3 py-3 whitespace-nowrap font-medium">{{ fundamentalMetricLabel(row.metric) }}</th>
          <td class="px-3 py-3 text-right whitespace-nowrap tabular-nums">{{ fundamentalValue(row.value) }}</td>
          <td class="px-3 py-3 whitespace-nowrap">{{ row.unit || '?' }}</td>
          <td class="px-3 py-3 whitespace-nowrap">{{ fundamentalTime(row.fiscal_period, true) }}</td>
          <td class="px-3 py-3">
            <a v-if="fundamentalSourceLink(row.source_url)" :href="fundamentalSourceLink(row.source_url)" target="_blank" rel="noopener noreferrer" class="text-(--blue) underline underline-offset-2">{{ row.source }}</a>
            <span v-else>{{ row.source || '?' }}</span>
          </td>
          <td class="px-3 py-3 whitespace-nowrap">{{ fundamentalTime(row.available_at) }}</td>
          <td v-if="history" class="px-3 py-3 whitespace-nowrap">{{ fundamentalTime(row.fetched_at) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
