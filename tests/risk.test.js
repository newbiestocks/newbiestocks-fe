import test from 'node:test'
import assert from 'node:assert/strict'
import { riskDefaults, riskPayload } from '../src/shared/riskInput.js'
import { useRiskCalculator } from '../src/composables/useRiskCalculator.js'
const valid = () => ({ ...riskDefaults(), equity: '1000000', cash: '500000', entry: '1000', stop: '900', max_liquid_shares: '1000' })
const reply = { lots: 1, shares: 100, estimated_entry_cost: '100000.00' }

test('risk form converts human percentages exactly and keeps financial values as strings', () => {
  const { payload, errors } = riskPayload({ ...valid(), entry: '1000,50', risk_percent: '1,2345', buy_fee_percent: '0,15' })
  assert.deepEqual(errors, {})
  assert.equal(payload.entry, '1000.50')
  assert.equal(payload.risk_fraction, '0.012345')
  assert.equal(payload.buy_fee_fraction, '0.001500')
  assert.equal(payload.max_allocation_fraction, '0.200000')
  assert.equal(payload.lot_size, 100)
  assert.equal(payload.max_liquid_shares, 1000)
})

test('risk form rejects empty, grouped, negative and excessive-precision money', () => {
  for (const equity of ['', '-1', '1.000.000', '1,000,000', '1.123', '1e6', '1000000000000000000']) {
    const checked = riskPayload({ ...valid(), equity })
    assert.equal(checked.payload, null, equity)
    assert.ok(checked.errors.equity, equity)
  }
  assert.ok(riskPayload({ ...valid(), stop: '1000' }).errors.stop)
  assert.ok(riskPayload({ ...valid(), stop: '1001' }).errors.stop)
  assert.equal(riskPayload({ ...valid(), cash: '0', max_liquid_shares: '0' }).payload.cash, '0.00')
})

test('risk percentages follow backend limits including inclusive risk and exclusive fee bounds', () => {
  for (const key of ['risk_percent', 'allocation_percent']) {
    assert.ok(riskPayload({ ...valid(), [key]: '0' }).errors[key])
    assert.ok(riskPayload({ ...valid(), [key]: '100.0001' }).errors[key])
    assert.ok(riskPayload({ ...valid(), [key]: '100' }).payload)
  }
  for (const key of ['buy_fee_percent', 'sell_fee_percent', 'slippage_percent']) {
    assert.ok(riskPayload({ ...valid(), [key]: '100' }).errors[key])
    assert.ok(riskPayload({ ...valid(), [key]: '0' }).payload)
    assert.ok(riskPayload({ ...valid(), [key]: '0.00001' }).errors[key])
    assert.ok(riskPayload({ ...valid(), [key]: '99.9999' }).payload)
  }
  for (const key of ['lot_size', 'max_liquid_shares']) {
    assert.ok(riskPayload({ ...valid(), [key]: '1.5' }).errors[key])
    assert.ok(riskPayload({ ...valid(), [key]: '' }).errors[key])
  }
  assert.ok(riskPayload({ ...valid(), lot_size: '0' }).errors.lot_size)
  assert.ok(riskPayload({ ...valid(), max_liquid_shares: '1000000000001' }).errors.max_liquid_shares)
})

test('calculator blocks invalid calls and duplicate submission; edits discard an old response', async t => {
  const original = globalThis.fetch
  t.after(() => { globalThis.fetch = original })
  const model = useRiskCalculator()
  let calls = 0, release
  globalThis.fetch = async (url, options) => {
    calls++
    assert.equal(url, '/api/v1/risk/position-size')
    assert.equal(JSON.parse(options.body).risk_fraction, '0.010000')
    await new Promise(resolve => { release = resolve })
    return { ok: true, json: async () => ({ data: reply }) }
  }
  await model.calculate()
  assert.equal(calls, 0)
  assert.equal(model.state.value, 'invalid')
  Object.assign(model.input, valid())
  const pending = model.calculate()
  await model.calculate()
  assert.equal(calls, 1)
  model.input.entry = '1100'
  release()
  await pending
  assert.equal(model.result.value, null)
  assert.equal(model.state.value, 'idle')
  assert.equal(model.busy.value, false)
})

test('calculator reports permission errors, recovers and resets without retaining results', async t => {
  const original = globalThis.fetch
  t.after(() => { globalThis.fetch = original })
  const model = useRiskCalculator()
  Object.assign(model.input, valid())
  globalThis.fetch = async () => ({ ok: false, status: 403, json: async () => ({ detail: 'Tidak memiliki izin' }) })
  await model.calculate()
  assert.equal(model.state.value, 'denied')
  assert.equal(model.result.value, null)
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ data: reply }) })
  await model.calculate()
  assert.equal(model.state.value, 'ready')
  assert.deepEqual(model.result.value, reply)
  model.input.cash = '0'
  assert.equal(model.result.value, null)
  assert.equal(model.error.value, '')
  model.reset()
  assert.deepEqual({ ...model.input }, riskDefaults())
})
