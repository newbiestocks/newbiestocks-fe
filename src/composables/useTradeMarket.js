import { computed, onMounted, ref, watch } from 'vue'
import { getBeiEodDates, peekBeiEodDates, getTradeDay, peekTradeDay } from '../services/market'

export function useTradeMarket() {
  const savedDates = peekBeiEodDates()
  const initialDate = savedDates?.[0] || ''
  const savedRows = initialDate ? peekTradeDay(initialDate) : undefined
  const dates = ref(savedDates || []), date = ref(initialDate), symbol = ref(''), rows = ref(savedRows || [])
  const dateState = ref(savedDates ? 'ready' : 'loading'), state = ref(savedRows ? 'ready' : 'idle'), error = ref('')
  let sequence = 0
  const selected = computed(() => rows.value.find(row => row.symbol === symbol.value))
  async function loadRows() {
    const id = ++sequence
    symbol.value = ''; error.value = ''
    if (!date.value) { rows.value = []; state.value = 'idle'; return }
    const saved = peekTradeDay(date.value)
    if (saved) { rows.value = saved; state.value = 'ready'; return }
    rows.value = []; state.value = 'loading'
    try {
      const items = await getTradeDay(date.value)
      if (id !== sequence) return
      rows.value = items; state.value = 'ready'
    } catch (err) {
      if (id !== sequence) return
      error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error'
    }
  }
  async function loadDates() {
    if (!dates.value.length) dateState.value = 'loading'
    error.value = ''
    try {
      const previous = date.value
      dates.value = await getBeiEodDates()
      dateState.value = 'ready'
      if (!date.value && dates.value.length) date.value = dates.value[0]
      else if (date.value === previous && date.value && state.value !== 'ready') await loadRows()
    } catch (err) {
      dateState.value = err.status === 403 ? 'denied' : 'error'; error.value = err.message
    }
  }
  watch(date, loadRows)
  onMounted(loadDates)
  return { dates, date, symbol, rows, selected, dateState, state, error, loadDates, loadRows }
}
