import { ref, watch } from 'vue'
import { getBeiEodPage, getFavoriteBeiEodRows } from '../services/market'
export function useBeiPositionPrices(account) {
  const rows = ref([]), state = ref('idle'), error = ref('')
  let sequence = 0
  watch(account, () => { sequence++; rows.value = []; state.value = 'idle'; error.value = '' })
  async function load() {
    const current = ++sequence
    const symbols = [...new Set((account.value?.positions || []).map(item => item.symbol).filter(Boolean))]
    rows.value = []; error.value = ''
    if (!symbols.length) { state.value = 'empty'; return }
    state.value = 'loading'
    try {
      const latest = await getBeiEodPage({ limit: 1 })
      const result = []
      for (let index = 0; index < symbols.length; index += 20) {
        result.push(...await getFavoriteBeiEodRows(symbols.slice(index, index + 20), latest[0]?.market_date))
        if (current !== sequence) return
      }
      if (current !== sequence) return
      rows.value = result; state.value = 'ready'
    } catch (err) {
      if (current !== sequence) return
      error.value = err.message || 'Harga BEI EOD tidak dapat dimuat.'
      state.value = err.status === 403 ? 'denied' : 'error'
    }
  }
  return { rows, state, error, load }
}
