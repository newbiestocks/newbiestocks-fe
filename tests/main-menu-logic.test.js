import test from 'node:test'
import assert from 'node:assert/strict'
import { createPinia, setActivePinia } from 'pinia'
import { fundamentalAsOf } from '../src/shared/fundamental.js'
import { getFundamentals, getFundamentalSummary, getFundamentalScore } from '../src/services/market.js'
import { moneyUnits, stockbitFee, tradeAmounts, lotsLabel } from '../src/shared/tradeAmounts.js'
import { completePortfolioRow, completePortfolioLots } from '../src/shared/portfolioRows.js'
import { cachedQuery, clearQueryCache, queryVersion } from '../src/shared/queryCache.js'

test('fundamental minute, second and fractional-second inputs preserve WIB instants', () => {
  assert.equal(fundamentalAsOf('2026-11-29T10:30'), '2026-11-29T03:30:00.000Z')
  assert.equal(fundamentalAsOf('2026-11-29T10:30:45'), '2026-11-29T03:30:45.000Z')
  assert.equal(fundamentalAsOf('2026-11-29T00:00:00.123'), '2026-11-28T17:00:00.123Z')
  assert.throws(() => fundamentalAsOf('not-a-date'), RangeError)
})

test('all fundamental endpoints send the same UTC cutoff and keep pagination', async t => {
  const original = globalThis.fetch
  t.after(() => { globalThis.fetch = original })
  const calls = []
  globalThis.fetch = async url => { calls.push(new URL(url, 'http://localhost')); return { ok: true, json: async () => ({ data: [] }) } }
  const filters = { source: 'filing', as_of: '2026-11-29T10:30:45' }
  await getFundamentals('BBCA', filters, 20)
  await getFundamentalSummary('BBCA', filters)
  await getFundamentalScore('BBCA', filters)
  for (const call of calls) {
    assert.equal(call.searchParams.get('as_of'), '2026-11-29T03:30:45.000Z')
    assert.equal(call.searchParams.get('source'), 'filing')
  }
  assert.equal(calls[0].searchParams.get('offset'), '20')
})

test('trade fees, cash debit and sale proceeds keep exact decimal amounts', () => {
  assert.equal(stockbitFee('1234.50', '2', 'BUY'), 37035n)
  assert.equal(stockbitFee('1234.50', '2', 'SELL'), 61725n)
  const buy = tradeAmounts('1234.50', 2, '370.35', 'BUY', '1200', '1300')
  const sell = tradeAmounts('1234.50', 2, '617.25', 'SELL', '1200', '1300')
  assert.equal(buy.quantity, 200)
  assert.equal(buy.total, moneyUnits('247270.35'))
  assert.equal(sell.total, moneyUnits('246282.75'))
  assert.ok(tradeAmounts('1199', 2, '0', 'BUY', '1200', '1300').error)
  assert.ok(tradeAmounts('1234.50', '1.5', '0', 'BUY', '1200', '1300').error)
  assert.equal(lotsLabel('150'), '1,5')
})

test('portfolio fallback excludes reversed trades and preserves missing market values', () => {
  const positions = [{ symbol: 'BBCA', quantity: 100 }]
  const lots = completePortfolioLots({}, positions, [
    { side: 'BUY', quantity: 200 }, { side: 'SELL', quantity: 100 },
    { side: 'BUY', quantity: 500, reversed_by: 'r' }, { side: 'SELL', quantity: 500, reversal_of: 'b' },
  ])
  assert.deepEqual(lots, { bought_quantity: '200', sold_quantity: '100', remaining_quantity: '100' })
  const row = completePortfolioRow({ invested_cost: '10000.00', market_value: '9000.00' }, positions)
  assert.equal(row.average_buy_price, '100.00')
  assert.equal(row.closing_price, '90.00')
  assert.equal(row.unrealized_pnl_percent, '-10.00')
  assert.equal(completePortfolioRow({ invested_cost: '10000', market_value: null }, positions).unrealized_pnl_percent, null)
})

test('forced profile checks preserve menu caches; changed permissions and identity discard them', async t => {
  const originalFetch = globalThis.fetch, originalWindow = globalThis.window, originalStorage = globalThis.localStorage
  t.after(() => { globalThis.fetch = originalFetch; globalThis.window = originalWindow; globalThis.localStorage = originalStorage; clearQueryCache() })
  globalThis.localStorage = { getItem: () => null, setItem() {} }
  globalThis.window = { matchMedia: () => ({ matches: false }) }
  const { useSessionStore } = await import('../src/stores/session.js')
  setActivePinia(createPinia())
  const session = useSessionStore()
  let profile = { id: 1, permissions: ['market.view', 'portfolio.view'] }
  let calls = 0
  globalThis.fetch = async () => { calls++; return { ok: true, json: async () => ({ data: structuredClone(profile) }) } }
  await session.loadProfile()
  await cachedQuery('market', 'retained', async () => ['BBCA'])
  const version = queryVersion('market')
  profile.permissions.reverse()
  await session.loadProfile(true)
  assert.equal(calls, 2)
  assert.equal(queryVersion('market'), version)
  assert.deepEqual(await cachedQuery('market', 'retained', () => { throw Error('Unexpected refetch') }), ['BBCA'])
  profile.permissions = ['market.view']
  await session.loadProfile(true)
  assert.notEqual(queryVersion('market'), version)
  const changed = queryVersion('market')
  profile.id = 2
  await session.loadProfile(true)
  assert.notEqual(queryVersion('market'), changed)
})
