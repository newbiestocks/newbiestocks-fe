import { computed, onMounted, ref } from 'vue'
import { getBeiEodDates, getStockHistory } from '../services/market'

import { expectedDates } from '../shared/marketCalendar'

export function useImportAlerts() {
  const state = ref('loading')
  const results = ref([])
  const calendar = ref({ dates: [], unknownYears: [] })
  const hasMissing = computed(() => results.value.some(item => item.missing?.length))

  async function load() {
    state.value = 'loading'
    calendar.value = expectedDates(new Date())
    const responses = await Promise.allSettled([
      getBeiEodDates(),
      getStockHistory('^JKSE', { source: 'yahoo.finance', limit: 100 }),
    ])
    results.value = responses.map((response, index) => {
      const name = index === 0 ? 'Saham BEI EOD' : 'IHSG Yahoo Finance'
      if (response.status === 'rejected') return { name, error: response.reason?.status === 403 ? 'Tidak memiliki izin melihat data.' : 'Status data tidak dapat dimuat.' }
      const dates = new Set(index === 0 ? response.value : response.value.map(row => row.market_date))
      return { name, missing: calendar.value.dates.filter(date => !dates.has(date)) }
    })
    state.value = 'ready'
  }
  onMounted(load)
  return { state, results, calendar, hasMissing, load }
}
