import { fundamentalAsOf } from '../shared/fundamental.js'
import { cachedQuery, peekQuery, invalidateQueries } from '../shared/queryCache.js'
// Ambil observasi yang tersimpan, tanpa menghubungi provider dari browser.
export async function importBeiEod(file, date, preview = true) {
  const extension = file.name.split('.').pop().toLowerCase()
  const params = new URLSearchParams({ extension, preview: String(preview) })
  if (date) params.set('market_date', date)
  const response = await fetch(`/api/v1/market/bei-eod/import?${params}`, {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/octet-stream' }, body: file,
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail = typeof body.detail === 'string' ? body.detail
      : Array.isArray(body.detail) ? body.detail.map(item => `${(item.loc || []).slice(1).join('.') || 'file'}: ${item.msg || 'tidak valid'}`).join('; ')
        : `Server tidak dapat memproses file (HTTP ${response.status}).`
    const error = new Error(detail)
    error.status = response.status
    throw error
  }
  if (!preview) { invalidateQueries('market'); invalidateQueries('portfolio') }
  return body.data
}

async function fetchBeiEodDates() {
  const dates = []
  const limit = 500
  while (true) {
    const response = await fetch(`/api/v1/market/bei-eod/dates?limit=${limit}&offset=${dates.length}`, { credentials: 'same-origin' })
    if (!response.ok) {
      const body = await response.json().catch(() => ({}))
      const error = new Error(typeof body.detail === 'string' ? body.detail : 'Tanggal BEI EOD tidak dapat dimuat')
      error.status = response.status
      throw error
    }
    const page = (await response.json()).data
    dates.push(...page)
    if (page.length < limit) return dates
  }
}

export const peekBeiEodDates = () => peekQuery('market', 'dates')
export const getBeiEodDates = () => cachedQuery('market', 'dates', fetchBeiEodDates, { ttl: Infinity })

export function eodComparison(row) {
  if (row.close_price == null || row.change_value == null || row.close_price === '' || row.change_value === '') return []
  const close = Number(row.close_price)
  const change = Number(row.change_value)
  const previous = Number((close - change).toFixed(6))
  if (!Number.isFinite(close) || !Number.isFinite(change) || close <= 0 || previous <= 0) return []
  return [{ date: 'Sebelumnya', close_price: previous }, { date: row.market_date, close_price: close }]
}

async function fetchBeiEodPage({ symbol, start, end, limit = 500, offset = 0 } = {}) {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) })
  if (symbol) params.set('symbol', symbol)
  if (start) params.set('start', start)
  if (end) params.set('end', end)
  const response = await fetch(`/api/v1/market/bei-eod?${params}`, { credentials: 'same-origin' })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Ringkasan BEI EOD tidak dapat dimuat')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}

export function getBeiEodPage(params = {}) {
  const key = JSON.stringify([params.symbol || '', params.start || '', params.end || '', params.limit ?? 500, params.offset ?? 0])
  return cachedQuery('market', key, () => fetchBeiEodPage(params), { ttl: Infinity })
}
export const peekTradeDay = date => peekQuery('market', `trade-day:${date}`)
export function getTradeDay(date) {
  return cachedQuery('market', `trade-day:${date}`, async () => {
    const rows = []
    while (true) {
      const page = await getBeiEodPage({ start: date, end: date, limit: 500, offset: rows.length })
      rows.push(...page)
      if (page.length < 500) return rows
    }
  }, { ttl: Infinity })
}

export async function getFavoriteBeiEodRows(codes, date) {
  const missing = symbol => ({ symbol, source: 'bei.public.eod', market_date: date || null, missing: true })
  if (!date) return codes.map(missing)
  return Promise.all(codes.map(async symbol => {
    const rows = await getBeiEodPage({ symbol, start: date, end: date, limit: 1 })
    return rows[0] || missing(symbol)
  }))
}

export async function getLatestBeiEod(limit = 50) {
  const first = await getBeiEodPage({ limit: 1 })
  if (!first.length) return { date: null, rows: [] }
  const date = first[0].market_date
  const rows = await getBeiEodPage({ start: date, end: date, limit, offset: 0 })
  return { date, rows }
}

export function searchBeiEod(code, marketDate) {
  const symbol = code.trim().toUpperCase()
  return getBeiEodPage({ symbol, start: marketDate, end: marketDate, limit: 20 })
}

export async function getBeiEodChunk({ marketDate, symbol = '', offset = 0, initialRows = null }) {
  const rows = initialRows ?? await getBeiEodPage({ symbol, start: marketDate, end: marketDate, limit: 100, offset })
  const next = rows.length === 100
    ? await getBeiEodPage({ symbol, start: marketDate, end: marketDate, limit: 1, offset: offset + 100 })
    : []
  return { rows, hasMore: next.length > 0 }
}

export async function getMarketOverview(offset = 0, limit = 20) {
  const response = await fetch(`/api/v1/market/overview?limit=${limit}&offset=${offset}`, { credentials: 'same-origin' })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Data pasar tidak dapat dimuat')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}

export async function getStockIssuers(offset = 0, query = '') {
  const params = new URLSearchParams({ limit: '20', offset: String(offset) })
  if (query.trim()) params.set('q', query.trim())
  const response = await fetch(`/api/v1/market/issuers?${params}`, { credentials: 'same-origin' })
  // A backend that has not yet reloaded can still serve the existing BEI EOD API.
  if (response.status === 404) {
    const code = query.trim().toUpperCase()
    if (code && !/^[A-Z0-9.^-]{1,16}$/.test(code)) return []
    const latest = await getBeiEodPage({ limit: 1 })
    if (!latest.length) return []
    const day = latest[0].market_date
    const rows = await getBeiEodPage({ symbol: code, start: day, end: day, limit: 20, offset })
    return rows.map(row => ({ symbol: row.symbol, issuer_name: null }))
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Master emiten tidak dapat dimuat')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}

async function fetchStock(path) {
  const response = await fetch(`/api/v1/stocks${path}`, { credentials: 'same-origin' })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Data tidak dapat dimuat')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}
export function getStockSymbols(offset = 0) { return fetchStock(`?limit=21&offset=${offset}`) }
export function getStockHistory(symbol, filters = {}, offset = 0) {
  const params = new URLSearchParams({ limit: String(filters.limit || 21), offset: String(offset) })
  for (const key of ['start', 'end', 'source']) if (filters[key]) params.set(key, filters[key])
  return fetchStock(`/${encodeURIComponent(symbol)}/prices?${params}`)
}

export function getStockIndicators(symbol, source) {
  const params = new URLSearchParams({ source })
  return fetchStock(`/${encodeURIComponent(symbol)}/indicators?${params}`)
}

export function getFundamentals(symbol, filters, offset = 0) {
  const params = new URLSearchParams({limit:'20', offset:String(offset)})
  if (filters.source) params.set('source', filters.source)
  if (filters.as_of) params.set('as_of', fundamentalAsOf(filters.as_of))
  return fetchStock(`/${encodeURIComponent(symbol)}/fundamentals?${params}`)
}

export function getFundamentalSummary(symbol, filters = {}) {
  const params = new URLSearchParams()
  if (filters.source) params.set('source', filters.source)
  if (filters.as_of) params.set('as_of', fundamentalAsOf(filters.as_of))
  const query = params.toString()
  return fetchStock(`/${encodeURIComponent(symbol)}/fundamentals/summary${query ? `?${query}` : ''}`)
}

export function getFundamentalScore(symbol, filters = {}) {
  const params = new URLSearchParams()
  if (filters.source) params.set('source', filters.source)
  if (filters.as_of) params.set('as_of', fundamentalAsOf(filters.as_of))
  const query = params.toString()
  return fetchStock(`/${encodeURIComponent(symbol)}/fundamentals/score${query ? `?${query}` : ''}`)
}


export async function getMarketSources(dataType = 'prices') {
  const params = new URLSearchParams({ data_type: dataType })
  const response = await fetch(`/api/v1/market/sources?${params}`, { credentials: 'same-origin' })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Daftar sumber tidak dapat dimuat')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}

export function compareMarketSources(symbol, filters = {}) {
  const params = new URLSearchParams({
    source_a: filters.source_a,
    source_b: filters.source_b,
    limit: '250',
  })
  if (filters.start) params.set('start', filters.start)
  if (filters.end) params.set('end', filters.end)
  return fetchStock(`/${encodeURIComponent(symbol)}/prices/compare?${params}`)
}

export async function getBeiEodSummary(filters = {}) {
  const params = new URLSearchParams({ limit: String(filters.limit || 100), offset: String(filters.offset || 0) })
  if (filters.symbol) params.set('symbol', filters.symbol)
  if (filters.start) params.set('start', filters.start)
  if (filters.end) params.set('end', filters.end)
  const response = await fetch(`/api/v1/market/bei-eod?${params}`, { credentials: 'same-origin' })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Ringkasan BEI tidak dapat dimuat')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}
