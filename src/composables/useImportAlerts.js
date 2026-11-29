import { computed, onMounted, ref } from 'vue'
import { getBeiEodDates, getStockHistory } from '../services/market'

// Kalender BEI 2026 dan 2027. Perubahan harus diperiksa secara manual.
const holidays = new Set([
  '2026-01-01', '2026-01-16', '2026-02-16', '2026-02-17',
  '2026-03-18', '2026-03-19', '2026-03-20', '2026-03-23', '2026-03-24',
  '2026-04-03', '2026-05-01', '2026-05-14', '2026-05-15', '2026-05-27',
  '2026-05-28', '2026-06-01', '2026-06-16', '2026-08-17', '2026-08-25',
  '2026-12-24', '2026-12-25', '2026-12-31',
  '2027-01-01', '2027-01-05', '2027-02-05', '2027-03-08', '2027-03-09',
  '2027-03-10', '2027-03-11', '2027-03-12', '2027-03-15', '2027-03-25',
  '2027-03-26', '2027-05-06', '2027-05-17', '2027-05-18', '2027-05-19',
  '2027-05-20', '2027-06-01', '2027-08-17', '2027-12-24', '2027-12-31',
])
const supportedYears = new Set(['2026', '2027'])

function expectedDates(now) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map(part => [part.type, part.value]))
  const today = `${parts.year}-${parts.month}-${parts.day}`
  const todayUtc = Date.parse(`${today}T00:00:00Z`)
  const afterCutoff = Number(parts.hour) * 60 + Number(parts.minute) >= 17 * 60 + 30
  const dates = []
  const unknownYears = new Set()
  for (let offset = 0; offset < 30; offset++) {
    if (offset === 0 && !afterCutoff) continue
    const date = new Date(todayUtc - offset * 86400000)
    const day = date.getUTCDay()
    const value = date.toISOString().slice(0, 10)
    if (day === 0 || day === 6) continue
    if (!supportedYears.has(value.slice(0, 4))) { unknownYears.add(value.slice(0, 4)); continue }
    if (!holidays.has(value)) dates.push(value)
  }
  return { dates, unknownYears: [...unknownYears] }
}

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
