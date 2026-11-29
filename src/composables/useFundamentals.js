import { computed, reactive, ref } from 'vue'
import { getFundamentals, getFundamentalSummary, getFundamentalScore, getMarketSources } from '../services/market'
import { useSessionStore } from '../stores/session'

export function useFundamentals() {
  const session = useSessionStore()
  const form = reactive({ symbol: '', source: '', as_of: '' })
  const applied = ref(null)
  const sources = ref([])
  const sourceState = ref('loading')
  const sourceError = ref('')
  const rows = ref([])
  const summary = ref(null)
  const scores = ref(null)
  const offset = ref(0)
  const state = ref('idle')
  const error = ref('')
  const hasMore = ref(false)
  const canSearch = computed(() => sourceState.value === 'ready' && sources.value.length > 0)
  let requestId = 0
  let retryOffset = 0
  let retryReset = true

  async function loadSources() {
    sourceState.value = 'loading'; sourceError.value = ''
    try {
      await session.loadTheme()
      sources.value = await getMarketSources('fundamentals')
      const preferred = session.sourcePreferences.fundamental_source
      if (!form.source && sources.value.some(item => item.id === preferred)) form.source = preferred
      sourceState.value = 'ready'
    } catch (err) {
      sources.value = []
      sourceError.value = err.message || 'Daftar laporan tidak dapat dimuat.'
      sourceState.value = err.status === 403 ? 'denied' : 'error'
    }
  }

  async function load(reset = true, nextOffset = 0, retryApplied = false) {
    if (!canSearch.value || state.value === 'loading') return
    if (reset) {
      if (!retryApplied) applied.value = { ...form, symbol: form.symbol.trim().toUpperCase(), source: form.source.trim() }
      offset.value = 0; rows.value = []; summary.value = null; scores.value = null; hasMore.value = false
    }
    if (!applied.value?.symbol) return
    const id = ++requestId
    retryOffset = nextOffset; retryReset = reset
    state.value = 'loading'; error.value = ''
    try {
      const [items, latest, scoring] = await Promise.all([
        getFundamentals(applied.value.symbol, applied.value, nextOffset),
        reset ? getFundamentalSummary(applied.value.symbol, applied.value) : summary.value,
        reset ? getFundamentalScore(applied.value.symbol, applied.value) : scores.value,
      ])
      if (id !== requestId) return
      rows.value = items; summary.value = latest; scores.value = scoring
      offset.value = nextOffset; hasMore.value = items.length === 20; state.value = 'ready'
    } catch (err) {
      if (id !== requestId) return
      error.value = err instanceof RangeError ? 'Waktu acuan tidak valid.' : err.message || 'Data fundamental tidak dapat dimuat.'
      state.value = err.status === 403 ? 'denied' : 'error'
    }
  }

  function resetForm() {
    requestId++
    Object.assign(form, { symbol: '', source: '', as_of: '' })
    applied.value = null; rows.value = []; summary.value = null; scores.value = null
    offset.value = 0; hasMore.value = false; state.value = 'idle'; error.value = ''
  }

  return { form, applied, sources, sourceState, sourceError, rows, summary, scores, offset, state,
    error, hasMore, canSearch, loadSources, load, resetForm, retry: () => load(retryReset, retryOffset, true) }
}
