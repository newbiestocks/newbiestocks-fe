import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse, compileScript } from '@vue/compiler-sfc'
import * as Vue from 'vue'
import * as amounts from '../src/shared/tradeAmounts.js'
import * as pagination from '../src/shared/pagination.js'

// Execute the actual SFC setup with deterministic services, without a browser/real account.
function setup(path, bindings, props = {}) {
  const { descriptor } = parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
  const compiled = compileScript(descriptor, { id: 'menu-regression' })
  const scope = { ...Vue, onMounted() {}, onDeactivated() {}, useSessionStore: () => ({ can: () => false }), getBeiPublicationStatus: async () => ({ published: false }), ...amounts, ...pagination, ...bindings }
  for (const name of Object.keys(compiled.imports)) if (!(name in scope)) scope[name] = {}
  const code = compiled.content.replace(/^import[\s\S]*?from ['"][^'"]+['"];?\s*$/gm, '').replace('export default', 'return')
  for (const key of Object.keys(scope)) if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) || key === 'default') delete scope[key]
  const component = new Function(...Object.keys(scope), code)(...Object.values(scope))
  return component.setup(props, { expose() {}, emit() {} })
}

test('trailing selects an active position and saves with BEI source only once', async () => {
  const calls = []
  let finish
  const api = { trailing: async () => ({ state: null, history: [] }), updateTrailing: (...args) => {
    calls.push(args); return new Promise(resolve => { finish = resolve })
  } }
  const model = setup('../src/components/market/PositionTrailing.vue', { paper: api }, {
    kind: 'paper', accountId: 1, positions: [{ symbol: 'CLOSED', quantity: 0 }, { symbol: 'BBCA', quantity: 100 }],
  })
  await Promise.resolve()
  assert.equal(model.symbol.value, 'BBCA')
  model.peak.value = '125'
  const pending = model.update()
  await model.update()
  assert.deepEqual(calls, [[1, 'BBCA', { source: 'bei.public.eod', peak_price: '125' }]])
  finish(); await pending
  assert.equal(model.busy.value, false)
})

test('trailing ignores a history response from a previously selected account', async () => {
  let finishOld
  const props = Vue.reactive({ kind: 'paper', accountId: 1, positions: [{ symbol: 'BBCA', quantity: 100 }] })
  const model = setup('../src/components/market/PositionTrailing.vue', { paper: { trailing: id => id === 1
    ? new Promise(resolve => { finishOld = resolve }) : Promise.resolve({ state: { peak_price: '200' }, history: [] }) } }, props)
  props.accountId = 2
  await Vue.nextTick(); await Promise.resolve()
  finishOld({ state: { peak_price: '100' }, history: [] })
  await Promise.resolve()
  assert.equal(model.data.value.state.peak_price, '200')
  assert.equal(model.busy.value, false)
})

test('portfolio transaction retry repeats the failed page independently per side', async () => {
  const calls = []
  let fail = true
  const model = setup('../src/components/market/PortfolioTransactions.vue', { portfolio: { transactions: async (id, offset, side) => {
    calls.push({ id, offset, side })
    if (fail) throw new Error('offline')
    return [{ id: 2 }]
  } } }, { account: { id: 1, tradeHistory: { BUY: [{ id: 1 }], SELL: [] } } })
  await model.load('BUY', 10)
  assert.equal(model.current.value.state, 'error')
  assert.equal(model.current.value.offset, 0)
  fail = false
  await model.load(model.tab.value, model.current.value.retryOffset)
  assert.deepEqual(calls.map(row => row.offset), [10, 10])
  assert.equal(model.current.value.offset, 10)
  assert.equal(model.pages.SELL.offset, 0)
})

test('screener retains applied filters across chunk paging and retries the failed chunk', async () => {
  const calls = []
  let fail = false
  const model = setup('../src/pages/Screener.vue', { runBeiScreener: async payload => {
    calls.push(payload)
    if (fail) throw Error('offline')
    return { data: Array.from({ length: 50 }, (_, i) => ({ symbol: `S${payload.offset+i}` })), meta: { has_more: true } }
  } })
  model.form.market_date = '2026-11-26'
  model.form.min_price = '100'
  await model.run(0, true)
  await model.run(10)
  assert.equal(calls.length, 1)
  assert.equal(model.visibleRows.value[0].symbol, 'S10')
  model.form.min_price = '999'
  fail = true
  await model.run(50)
  assert.equal(model.state.value, 'error')
  fail = false
  await model.run(model.retryOffset.value)
  assert.equal(calls.at(-1).offset, 50)
  assert.equal(calls.at(-1).min_price, '100')
  assert.equal(model.visibleRows.value[0].symbol, 'S50')
})

test('dashboard clears a previous profile error after recovery', async () => {
  let fail = true
  const model = setup('../src/pages/Dashboard.vue', {
    useSessionStore: () => ({ loadProfile: async () => { if (fail) throw Error('offline') } }),
    getLatestBeiEod: async () => ({ date: null, rows: [] }),
    getStockHistory: async () => [], getBeiEodDates: async () => [],
  })
  await model.loadDashboard()
  assert.equal(model.profileError.value, 'offline')
  fail = false
  await model.loadDashboard()
  assert.equal(model.profileError.value, '')
  assert.equal(model.state.value, 'ready')
})

test('Data Saham distinguishes denied dates, transient failures and recovery', async () => {
  const saved = globalThis.sessionStorage
  globalThis.sessionStorage = { getItem: () => null, setItem() {} }
  try {
    let status = 403
    const model = setup('../src/pages/Stocks.vue', {
      useSessionStore: () => ({ can: () => true }),
      getBeiEodDates: async () => { if (status) throw Object.assign(Error('failure'), { status }); return ['2026-11-26'] },
    })
    model.eodDates.value = ['2020-01-01']
    await model.loadEodDates()
    assert.equal(model.eodDatesState.value, 'denied')
    assert.deepEqual(model.eodDates.value, [])
    status = 500
    await model.loadEodDates()
    assert.equal(model.eodDatesState.value, 'error')
    status = 0
    await model.loadEodDates()
    assert.equal(model.eodDatesState.value, 'ready')
    assert.deepEqual(model.eodDates.value, ['2026-11-26'])
  } finally { globalThis.sessionStorage = saved }
})


test('login password hints track Caps Lock per field and reset visibility on submit', () => {
  const model = setup('../src/components/auth/AuthForm.vue', {}, { registering: false, busy: false, user: null })
  assert.equal(model.passwordVisible.value, false)
  model.checkCapsLock({ getModifierState: key => key === 'CapsLock' }, 'password')
  assert.equal(model.capsLock.value, true)
  assert.equal(model.capsField.value, 'password')
  model.checkCapsLock({ getModifierState: () => false }, 'password')
  assert.equal(model.capsLock.value, false)
  model.checkCapsLock({ getModifierState: () => true }, 'confirmation')
  assert.equal(model.capsField.value, 'confirmation')
  model.clearCapsLock()
  assert.equal(model.capsLock.value, false)
  model.checkCapsLock({}, 'password')
  assert.equal(model.capsLock.value, false)
  model.passwordVisible.value = true
  model.confirmationVisible.value = true
  model.submitForm()
  assert.equal(model.passwordVisible.value, false)
  assert.equal(model.confirmationVisible.value, false)
  assert.equal(model.capsField.value, '')
})


test('Market Intelligence separates analysis date from imported prices and uses BEI-only reads', async () => {
  const calls = []
  const model = setup('../src/pages/MarketIntelligence.vue', {
    getBeiEodDates: async () => ['2026-11-26'],
    getMarketSignals: async (...args) => { calls.push(['signals', ...args]); return { data: [], meta: { has_more: false } } },
    getMarketCoverage: async (...args) => { calls.push(['coverage', ...args]); return { data: {} } },
    getMarketRegime: async (...args) => { calls.push(['regime', ...args]); return { data: {} } },
  })
  await model.initialize()
  assert.equal(model.selectedDate.value, model.todayWib())
  assert.equal(calls[0][1].source, 'bei.public.eod')
  assert.equal(calls[0][1].latest, true)
  assert.equal(calls[0][1].signal_date, undefined)
  assert.deepEqual(calls[1], ['coverage', model.todayWib(), 'bei.public.eod'])
  assert.deepEqual(calls[2], ['regime', model.todayWib(), 'bei.public.eod'])
  assert.equal(model.rows.value.length, 0)
})

test('Market Intelligence discards stale filter responses', async () => {
  let release
  const delayed = new Promise(resolve => { release = resolve })
  let calls = 0
  const model = setup('../src/pages/MarketIntelligence.vue', {
    getMarketSignals: async () => ++calls === 1 ? delayed : { data: [{ symbol: 'NEW' }], meta: {} },
    getMarketCoverage: async () => ({ data: {} }), getMarketRegime: async () => ({ data: {} }),
  })
  const old = model.load(0)
  await model.load(10)
  release({ data: [{ symbol: 'OLD' }], meta: {} }); await old
  assert.equal(model.rows.value[0].symbol, 'NEW')
  assert.equal(model.offset.value, 10)
})


test('shared pagination follows FDS with five stable page numbers and an exact total', () => {
  const props = Vue.reactive({ offset: 0, pageSize: 10, total: 945, hasMore: true, disabled: false })
  const page = setup('../src/components/BasePagination.vue', {}, props)
  assert.equal(page.totalPages.value, 95)
  assert.deepEqual(page.pages.value, [1, 2, 3, 4, 5])
  props.offset = 20
  assert.deepEqual(page.pages.value, [1, 2, 3, 4, 5])
  props.offset = 40
  assert.equal(page.currentPage.value, 5)
  assert.deepEqual(page.pages.value, [3, 4, 5, 6, 7])
  props.offset = 940
  assert.deepEqual(page.pages.value, [91, 92, 93, 94, 95])
  assert.equal(page.canNext.value, false)
  props.total = 158
  props.offset = 0
  assert.equal(page.totalPages.value, 16)
  props.total = 0
  assert.deepEqual(page.pages.value, [1])
  assert.equal(page.canNext.value, false)
  props.total = null
  assert.deepEqual(page.pages.value, [])
})

test('signal pagination uses filtered totals and resets offset when page size changes', async () => {
  const calls = []
  const model = setup('../src/pages/MarketIntelligence.vue', {
    getMarketSignals: async (...args) => { calls.push(args); return { data: [], meta: { total: 158 } } },
    getMarketCoverage: async () => ({ data: {} }), getMarketRegime: async () => ({ data: {} }),
  })
  model.selectedSignal.value = 'BUY'
  await model.load(20)
  assert.equal(model.totalRows.value, 158)
  assert.equal(calls[0][0].include_total, true)
  await model.changePageSize(25)
  assert.equal(model.offset.value, 0)
  assert.equal(calls.at(-1)[0].signal, 'BUY')
  assert.deepEqual(calls.at(-1).slice(1), [0, 25])
})


test('BEI calculation button blocks double submission and loads the published analysis date', async () => {
  let finish, calls = 0
  const wait = new Promise(resolve => { finish = resolve })
  const model = setup('../src/pages/MarketIntelligence.vue', {
    publishBeiAnalysis: async () => { calls++; return wait }, invalidatePage() {},
    getMarketSignals: async () => ({ data: [], meta: {} }), getMarketCoverage: async () => ({ data: {} }), getMarketRegime: async () => ({ data: {} }),
  })
  const pending = model.publishAnalysis()
  assert.equal(model.publishing.value, true)
  await model.publishAnalysis()
  assert.equal(calls, 1)
  finish({ signal_date: '2026-11-29', total: 945 })
  await pending
  assert.equal(model.selectedDate.value, '2026-11-29')
  assert.equal(model.publicationResult.value.total, 945)
  assert.equal(model.publishing.value, false)
})

test('BEI calculation failure is shown without a false success result', async () => {
  const model = setup('../src/pages/MarketIntelligence.vue', { publishBeiAnalysis: async () => { throw Error('Analisis sedang dihitung') } })
  await model.publishAnalysis()
  assert.equal(model.publicationError.value, 'Analisis sedang dihitung')
  assert.equal(model.publicationResult.value, null)
  assert.equal(model.publishing.value, false)
})


test('BEI calculation cannot run after today has already been published', async () => {
  let calls = 0
  const model = setup('../src/pages/MarketIntelligence.vue', { publishBeiAnalysis: async () => { calls++ } })
  model.dailyPublication.value = { signal_date: model.todayWib(), published: true }
  await model.publishAnalysis()
  assert.equal(calls, 0)
})
