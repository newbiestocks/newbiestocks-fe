import test from 'node:test'
import assert from 'node:assert/strict'
import { getMarketSignals, getMarketCoverage, getMarketRegime } from '../src/services/intelligence.js'

test('intelligence requests scope signals, coverage and breadth to the same BEI source/date', async t => {
  const saved = globalThis.fetch
  t.after(() => { globalThis.fetch = saved })
  const calls = []
  globalThis.fetch = async url => { calls.push(new URL(url, 'http://localhost')); return { ok: true, json: async () => ({ data: [] }) } }
  await getMarketSignals({ signal_date: '2026-11-26', signal: 'NO SIGNAL', source: 'bei.public.eod' }, 20, 10)
  await getMarketCoverage('2026-11-26', 'bei.public.eod')
  await getMarketRegime('2026-11-26', 'bei.public.eod')
  for (const url of calls) {
    assert.equal(url.searchParams.get('source'), 'bei.public.eod')
    assert.equal(url.searchParams.get('signal_date'), '2026-11-26')
  }
  assert.equal(calls[0].searchParams.get('offset'), '20')
  assert.equal(calls[0].searchParams.get('limit'), '10')
  assert.equal(calls[0].searchParams.get('signal'), 'NO SIGNAL')
})


test('latest BEI results query does not require a daily snapshot date', async t => {
  const saved = globalThis.fetch
  t.after(() => { globalThis.fetch = saved })
  let url
  globalThis.fetch = async target => { url = new URL(target, 'http://localhost'); return { ok: true, json: async () => ({ data: [] }) } }
  await getMarketSignals({ source: 'bei.public.eod', latest: true, include_total: true })
  assert.equal(url.searchParams.get('latest'), 'true')
  assert.equal(url.searchParams.get('include_total'), 'true')
  assert.equal(url.searchParams.has('signal_date'), false)
})
