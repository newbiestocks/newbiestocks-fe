import { reactive, ref } from 'vue'
import { paper } from '../services/paper.js'
import { confirmAction } from '../shared/alert.js'
import { paperDefaults, orderDefaults, paperAccountPayload, paperOrderPayload } from '../shared/paperInput.js'

export function usePaperTrading({ service = paper, confirm = confirmAction } = {}) {
  const accounts = ref([]), selected = ref(null), orders = ref([]), state = ref('loading'), detailState = ref('idle'), error = ref(''), busy = ref(false)
  const accountOffset = ref(0), orderOffset = ref(0)
  const settings = reactive(paperDefaults()), input = reactive(orderDefaults())
  let listVersion = 0, detailVersion = 0, lastTarget = null
  const pending = new Map()
  async function loadAccounts(offset = accountOffset.value) {
    const expected = ++listVersion
    error.value = ''
    try {
      const rows = await service.list(offset)
      if (expected !== listVersion) return
      accounts.value = rows; accountOffset.value = offset; state.value = 'ready'
    } catch (err) { if (expected === listVersion) { error.value = err.message; state.value = err.status === 403 ? 'denied' : 'error' } }
  }
  async function selectAccount(item, offset = 0, internal = false) {
    if (busy.value && !internal) return
    const expected = ++detailVersion
    const changed = selected.value?.id !== item.id
    lastTarget = { id: item.id, offset }
    if (changed) { selected.value = null; orders.value = []; Object.assign(input, orderDefaults()) }
    detailState.value = 'loading'; error.value = ''
    try {
      const [account, history] = await Promise.all([service.account(item.id), service.orders(item.id, offset)])
      if (expected !== detailVersion) return
      selected.value = account; orders.value = history; orderOffset.value = offset; detailState.value = 'ready'
    } catch (err) { if (expected === detailVersion) { error.value = err.message; detailState.value = err.status === 403 ? 'denied' : 'error' } }
  }
  async function createAccount() {
    if (busy.value) return
    busy.value = true; error.value = ''
    try {
      const payload = paperAccountPayload(settings)
      const answer = await confirm('Buat akun latihan?', 'Saldo virtual dan pengaturan ini hanya untuk latihan. Pengaturan akun belum dapat diubah setelah dibuat.', 'Buat akun')
      if (!answer.isConfirmed) return
      await service.create(payload)
      settings.name = ''
      await loadAccounts(0)
    } catch (err) { error.value = err.message }
    finally { busy.value = false }
  }
  async function submit() {
    if (busy.value || detailState.value !== 'ready' || !selected.value) return
    busy.value = true; error.value = ''
    try {
      const accountId = selected.value.id
      const payload = paperOrderPayload(input, selected.value)
      const key = JSON.stringify([accountId, payload])
      const request = { ...payload, request_id: pending.get(key) || crypto.randomUUID() }
      const answer = await confirm('Catat transaksi latihan?', `${selected.value.name}: ${payload.side === 'BUY' ? 'Beli' : 'Jual'} ${input.lots} lot ${payload.symbol} (${payload.quantity} saham), harga manual Rp ${payload.reference_price}. Hanya saldo virtual.`, 'Ya, catat')
      if (!answer.isConfirmed) return
      pending.set(key, request.request_id)
      await service.submit(accountId, request)
      pending.delete(key); Object.assign(input, orderDefaults())
      await selectAccount({ id: accountId }, 0, true)
      await loadAccounts()
    } catch (err) { error.value = err.message }
    finally { busy.value = false }
  }
  const retryDetail = () => lastTarget && selectAccount({ id: lastTarget.id }, lastTarget.offset)
  return { accounts, selected, orders, state, detailState, error, busy, accountOffset, orderOffset, settings, input, loadAccounts, selectAccount, retryDetail, createAccount, submit }
}
