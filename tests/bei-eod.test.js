import test from 'node:test'
import { clearQueryCache } from '../src/shared/queryCache.js'

test.beforeEach(() => clearQueryCache())
import assert from 'node:assert/strict'
import { eodComparison, getBeiEodChunk, getBeiEodDates, getBeiEodPage, getFavoriteBeiEodRows, getLatestBeiEod, getStockIssuers, searchBeiEod } from '../src/services/market.js'
import { hasReachedEnd } from '../src/components/market/scroll.js'
import { chunkPage, chunkPageNumbers } from '../src/shared/pagination.js'

test('favorite rows use only requested codes and keep missing data explicit', async (t) => {
  const original = globalThis.fetch
  t.after(() => { globalThis.fetch = original })
  const requested = []
  globalThis.fetch = async url => {
    const parsed = new URL(url, 'http://localhost')
    const symbol = parsed.searchParams.get('symbol')
    requested.push(symbol)
    assert.equal(parsed.searchParams.get('start'), '2026-11-26')
    return { ok: true, json: async () => ({ data: symbol === 'BBCA' ? [{ symbol, close_price: '100' }] : [] }) }
  }
  const rows = await getFavoriteBeiEodRows(['BBCA', 'TLKM'], '2026-11-26')
  assert.deepEqual(requested, ['BBCA', 'TLKM'])
  assert.equal(rows[0].close_price, '100')
  assert.equal(rows[1].symbol, 'TLKM')
  assert.equal(rows[1].missing, true)
})

test('available EOD dates load all pages', async (t) => {
  const original = globalThis.fetch
  t.after(() => { globalThis.fetch = original })
  const offsets = []
  globalThis.fetch = async url => {
    const offset = Number(new URL(url, 'http://localhost').searchParams.get('offset'))
    offsets.push(offset)
    return { ok: true, json: async () => ({ data: offset === 0 ? Array.from({ length: 500 }, (_, i) => `date-${i}`) : ['last'] }) }
  }
  const dates = await getBeiEodDates()
  assert.equal(dates.length, 501)
  assert.deepEqual(offsets, [0, 500])
})

test('dashboard fetches only first page of the latest EOD date', async (t) => {
  const original = globalThis.fetch
  t.after(() => { globalThis.fetch = original })
  const calls = []
  globalThis.fetch = async (url) => {
    calls.push(new URL(url, 'http://localhost'))
    const limit = calls.at(-1).searchParams.get('limit')
    return { ok: true, json: async () => ({ data: limit === '1'
      ? [{ market_date: '2026-11-25' }]
      : Array.from({ length: 50 }, (_, i) => ({ symbol: `S${i}`, market_date: '2026-11-25' })) }) }
  }
  const result = await getLatestBeiEod()
  assert.equal(result.rows.length, 50)
  assert.equal(calls.length, 2)
  assert.equal(calls[1].searchParams.get('start'), '2026-11-25')
  assert.equal(calls[1].searchParams.get('end'), '2026-11-25')
  assert.equal(calls[1].searchParams.get('limit'), '50')
  await getBeiEodPage({ start: result.date, end: result.date, limit: 50, offset: 50 })
  assert.equal(calls[2].searchParams.get('offset'), '50')
})

test('empty EOD does not fetch a second page and errors propagate', async (t) => {
  const original = globalThis.fetch
  t.after(() => { globalThis.fetch = original })
  let count = 0
  globalThis.fetch = async () => { count++; return { ok: true, json: async () => ({ data: [] }) } }
  assert.deepEqual(await getLatestBeiEod(), { date: null, rows: [] })
  assert.equal(count, 1)
  clearQueryCache() // Simulate a new read rather than reuse the previous empty result.
  globalThis.fetch = async () => ({ ok: false, status: 403, json: async () => ({ detail: 'Akses ditolak' }) })
  await assert.rejects(getLatestBeiEod(), { message: 'Akses ditolak', status: 403 })
})

test('more cards are requested only at the end of the horizontal track', () => {
  assert.equal(hasReachedEnd({ scrollLeft: 200, clientWidth: 300, scrollWidth: 1000 }), false)
  assert.equal(hasReachedEnd({ scrollLeft: 700, clientWidth: 300, scrollWidth: 1000 }), true)
})

test('chart uses the reported EOD change and does not invent missing prices', () => {
  assert.deepEqual(eodComparison({ close_price: '110', change_value: '10', market_date: '2026-11-25' }), [
    { date: 'Sebelumnya', close_price: 100 }, { date: '2026-11-25', close_price: 110 },
  ])
  assert.deepEqual(eodComparison({ close_price: '90', change_value: '-10', market_date: '2026-11-25' }), [
    { date: 'Sebelumnya', close_price: 100 }, { date: '2026-11-25', close_price: 90 },
  ])
  assert.deepEqual(eodComparison({ close_price: '90', change_value: null }), [])
})

test('issuer search and EOD lookup use BEI endpoints with pagination', async (t) => {
  const original = globalThis.fetch
  t.after(() => { globalThis.fetch = original })
  const calls = []
  globalThis.fetch = async url => { calls.push(new URL(url, 'http://localhost')); return { ok: true, json: async () => ({ data: [] }) } }
  await getStockIssuers(20, ' TLKM ')
  await getBeiEodPage({ symbol: 'TLKM', limit: 20, offset: 0 })
  assert.equal(calls[0].pathname, '/api/v1/market/issuers')
  assert.equal(calls[0].searchParams.get('q'), 'TLKM')
  assert.equal(calls[0].searchParams.get('offset'), '20')
  assert.equal(calls[1].pathname, '/api/v1/market/bei-eod')
  assert.equal(calls[1].searchParams.get('symbol'), 'TLKM')
})

test('issuer lookup falls back to the existing BEI endpoint before backend reload', async (t) => {
  const original = globalThis.fetch
  t.after(() => { globalThis.fetch = original })
  const calls = []
  globalThis.fetch = async url => {
    const parsed = new URL(url, 'http://localhost'); calls.push(parsed)
    if (parsed.pathname.endsWith('/issuers')) return { ok: false, status: 404 }
    return { ok: true, json: async () => ({ data: [{ symbol: 'TLKM', market_date: '2026-11-25' }] }) }
  }
  const result = await getStockIssuers(0, 'tlkm')
  assert.equal(result[0].symbol, 'TLKM')
  assert.equal(calls.length, 3)
  assert.equal(calls[2].pathname, '/api/v1/market/bei-eod')
  assert.equal(calls[2].searchParams.get('symbol'), 'TLKM')
  assert.equal(calls[2].searchParams.get('start'), '2026-11-25')
})

test('dashboard searches a code across EOD even when it is not in the loaded page', async (t) => {
  const original = globalThis.fetch
  t.after(() => { globalThis.fetch = original })
  let request
  globalThis.fetch = async url => {
    request = new URL(url, 'http://localhost')
    return { ok: true, json: async () => ({ data: [{ symbol: 'TLKM', market_date: '2026-11-25' }] }) }
  }
  const rows = await searchBeiEod(' tlkm ', '2026-11-25')
  assert.equal(rows[0].symbol, 'TLKM')
  assert.equal(request.searchParams.get('symbol'), 'TLKM')
  assert.equal(request.searchParams.get('start'), '2026-11-25')
  assert.equal(request.searchParams.get('end'), '2026-11-25')
  assert.equal(request.searchParams.get('limit'), '20')
})

test('pagination loads 100 rows and displays 10 per page', async (t) => {
  const original = globalThis.fetch
  t.after(() => { globalThis.fetch = original })
  const requests = []
  globalThis.fetch = async url => {
    const parsed = new URL(url, 'http://localhost'); requests.push(parsed)
    const limit = Number(parsed.searchParams.get('limit'))
    const offset = Number(parsed.searchParams.get('offset'))
    return { ok: true, json: async () => ({ data: Array.from({ length: limit }, (_, i) => ({ symbol: `S${offset + i}` })) }) }
  }
  const chunk = await getBeiEodChunk({ marketDate: '2026-11-25' })
  assert.equal(chunk.rows.length, 100)
  assert.equal(requests[0].searchParams.get('limit'), '100')
  assert.equal(requests[1].searchParams.get('limit'), '1')
  assert.equal(requests[1].searchParams.get('offset'), '100')
  assert.deepEqual(chunkPageNumbers(chunk.rows, 0), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  assert.equal(chunkPage(chunk.rows, 0, 10).length, 10)
  assert.equal(chunkPage(chunk.rows, 0, 10)[0].symbol, 'S10')
  assert.deepEqual(chunkPageNumbers(chunk.rows.slice(0, 15), 100), [11, 12])
})
