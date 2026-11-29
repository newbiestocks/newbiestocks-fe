import { reactive, ref, watch } from 'vue'
import { positionSize } from '../services/risk.js'
import { riskDefaults, riskPayload } from '../shared/riskInput.js'

export function useRiskCalculator() {
  const input = reactive(riskDefaults())
  const result = ref(null), error = ref(''), errors = ref({}), busy = ref(false), state = ref('idle')
  let version = 0
  watch(input, () => { version++; result.value = null; error.value = ''; errors.value = {}; state.value = 'idle' }, { deep: true, flush: 'sync' })
  async function calculate() {
    if (busy.value) return
    result.value = null; error.value = ''
    const checked = riskPayload(input)
    errors.value = checked.errors
    if (!checked.payload) { state.value = 'invalid'; return }
    const expected = version
    busy.value = true; state.value = 'loading'
    try {
      const data = await positionSize(checked.payload)
      if (expected !== version) return
      result.value = data; state.value = 'ready'
    } catch (err) {
      if (expected !== version) return
      error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error'
    } finally { busy.value = false }
  }
  function reset() {
    if (busy.value) return
    Object.assign(input, riskDefaults())
    version++; result.value = null; error.value = ''; errors.value = {}; state.value = 'idle'
  }
  return { input, result, error, errors, busy, state, calculate, reset }
}
