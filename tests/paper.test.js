import test from 'node:test'
import assert from 'node:assert/strict'
import { usePaperTrading } from '../src/composables/usePaperTrading.js'
import { paperDefaults, orderDefaults, paperAccountPayload, paperOrderPayload } from '../src/shared/paperInput.js'
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
const account = id => ({ id, name: `Account ${id}`, lot_size: 100, positions: [] })
const valid = () => ({ ...orderDefaults(), symbol: ' bbca ', lots: '2', reference_price: '1000,50', stop_price: '950', liquid_shares: '1000' })
const service = () => ({ list: async () => [], account: async id => account(id), orders: async () => [], submit: async () => ({}) })

test('paper account converts percentages exactly and preserves custom lot size', () => {
  const p = paperAccountPayload({ ...paperDefaults(), name: ' Test ', buy_fee: '0,15', lot_size: '50' })
  assert.equal(p.name, 'Test')
  assert.equal(p.buy_fee, '0.001500')
  assert.equal(p.risk_fraction, '0.010000')
  assert.equal(p.max_portfolio_risk, '0.020000')
  assert.equal(p.lot_size, 50)
  assert.throws(() => paperAccountPayload({ ...paperDefaults(), name: 'Test', buy_fee: '100' }))
  assert.throws(() => paperAccountPayload({ ...paperDefaults(), name: 'Test', risk_fraction: '0' }))
})

test('paper orders convert lots to shares and validate sale holdings, stop and liquidity', () => {
  const p = paperOrderPayload(valid(), account(1))
  assert.equal(p.symbol, 'BBCA'); assert.equal(p.quantity, 200); assert.equal(p.reference_price, '1000.50')
  assert.equal(paperOrderPayload(valid(), { ...account(1), lot_size: 50 }).quantity, 100)
  for (const override of [{ lots: '1.5' }, { liquid_shares: '199' }, { stop_price: '1001' }, { reference_price: '1.000.000' }, { lots: '0' }]) assert.throws(() => paperOrderPayload({ ...valid(), ...override }, account(1)))
  assert.throws(() => paperOrderPayload({ ...valid(), side: 'SELL' }, account(1)))
  const sell = paperOrderPayload({ ...valid(), side: 'SELL', stop_price: 'ignored' }, { ...account(1), positions: [{ symbol: 'BBCA', quantity: 200 }] })
  assert.equal(sell.stop_price, null)
})

test('rapid account selection ignores late responses and late errors', async () => {
  const first = deferred(), api = service()
  api.account = id => id === 1 ? first.promise : Promise.resolve(account(id))
  const model = usePaperTrading({ service: api })
  const pending = model.selectAccount({ id: 1 })
  await model.selectAccount({ id: 2 })
  first.reject(Error('old failure'))
  await pending
  assert.equal(model.selected.value.id, 2)
  assert.equal(model.detailState.value, 'ready'); assert.equal(model.error.value, '')
})

test('failed history page retries its requested account and offset', async () => {
  let fail = true; const calls = [], api = service()
  api.orders = async (id, offset) => { calls.push([id, offset]); if (fail) throw Error('offline'); return [] }
  const model = usePaperTrading({ service: api })
  await model.selectAccount({ id: 3 }, 20)
  fail = false
  await model.retryDetail()
  assert.deepEqual(calls, [[3, 20], [3, 20]])
  assert.equal(model.orderOffset.value, 20)
})

test('confirmation locks selection, prevents double submit, and sends the captured payload', async () => {
  const dialog = deferred(), api = service(), calls = []
  api.submit = async (id, payload) => { calls.push([id, payload]) }
  const model = usePaperTrading({ service: api, confirm: () => dialog.promise })
  await model.selectAccount({ id: 1 })
  Object.assign(model.input, valid())
  const pending = model.submit()
  assert.equal(model.busy.value, true)
  await model.selectAccount({ id: 2 })
  await model.submit()
  model.input.symbol = 'TLKM' // Even programmatic changes cannot change the confirmed request.
  dialog.resolve({ isConfirmed: true })
  await pending
  assert.equal(calls.length, 1); assert.equal(calls[0][0], 1); assert.equal(calls[0][1].symbol, 'BBCA')
  assert.equal(calls[0][1].quantity, 200)
  assert.equal(model.busy.value, false)
})

test('identical order retry reuses request id after an uncertain response', async () => {
  const api = service(), ids = []
  api.submit = async (id, payload) => { ids.push(payload.request_id); if (ids.length === 1) throw Error('timeout') }
  const model = usePaperTrading({ service: api, confirm: async () => ({ isConfirmed: true }) })
  await model.selectAccount({ id: 1 }); Object.assign(model.input, valid())
  await model.submit(); await model.submit()
  assert.equal(ids.length, 2); assert.equal(ids[0], ids[1])
})

test('cancelling or invalid input sends no order; account creation is locked before confirmation', async () => {
  const api = service(); let orders = 0, creates = 0
  api.submit = async () => { orders++ }; api.create = async () => { creates++ }
  const dialog = deferred()
  const model = usePaperTrading({ service: api, confirm: () => dialog.promise })
  await model.selectAccount({ id: 1 })
  await model.submit()
  assert.equal(orders, 0); assert.ok(model.error.value)
  model.settings.name = 'Training'
  const pending = model.createAccount()
  await model.createAccount()
  dialog.resolve({ isConfirmed: false }); await pending
  assert.equal(creates, 0); assert.equal(model.busy.value, false)
})


test('late successful account response cannot replace the latest selection', async () => {
  const first = deferred(), api = service()
  api.account = id => id === 1 ? first.promise : Promise.resolve(account(id))
  const model = usePaperTrading({ service: api })
  const pending = model.selectAccount({ id: 1 })
  await model.selectAccount({ id: 2 })
  first.resolve(account(1)); await pending
  assert.equal(model.selected.value.id, 2)
})

test('list pagination commits only the latest response and creates a captured account', async () => {
  const first = deferred(), dialog = deferred(), api = service(), payloads = []
  api.list = offset => offset === 0 ? first.promise : Promise.resolve([account(2)])
  const model = usePaperTrading({ service: api, confirm: () => dialog.promise })
  const pending = model.loadAccounts(0)
  await model.loadAccounts(20)
  first.resolve([account(1)]); await pending
  assert.equal(model.accountOffset.value, 20); assert.equal(model.accounts.value[0].id, 2)
  api.create = async payload => payloads.push(payload)
  api.list = async () => []
  model.settings.name = 'Captured'
  const creation = model.createAccount()
  model.settings.name = 'Changed'
  await model.createAccount()
  dialog.resolve({ isConfirmed: true }); await creation
  assert.equal(payloads.length, 1); assert.equal(payloads[0].name, 'Captured')
})


test('cancelling another payload does not discard the id of an uncertain order', async () => {
  const api = service(), ids = []
  let confirmed = true
  api.submit = async (id, payload) => { ids.push(payload.request_id); if (ids.length === 1) throw Error('timeout') }
  const model = usePaperTrading({ service: api, confirm: async () => ({ isConfirmed: confirmed }) })
  await model.selectAccount({ id: 1 }); Object.assign(model.input, valid())
  await model.submit()
  model.input.symbol = 'TLKM'; confirmed = false
  await model.submit()
  Object.assign(model.input, valid()); confirmed = true
  await model.submit()
  assert.equal(ids.length, 2); assert.equal(ids[0], ids[1])
})
