// Ambil observasi yang tersimpan, tanpa menghubungi provider dari browser.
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
export function getStockSymbols(offset = 0) { return fetchStock(`?limit=20&offset=${offset}`) }
export function getStockHistory(symbol, filters = {}, offset = 0) {
  const params = new URLSearchParams({ limit: String(filters.limit || 20), offset: String(offset) })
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
  if (filters.as_of) params.set('as_of', new Date(`${filters.as_of}:00+07:00`).toISOString())
  return fetchStock(`/${encodeURIComponent(symbol)}/fundamentals?${params}`)
}

export function getFundamentalSummary(symbol, filters = {}) {
  const params = new URLSearchParams()
  if (filters.source) params.set('source', filters.source)
  if (filters.as_of) params.set('as_of', new Date(`${filters.as_of}:00+07:00`).toISOString())
  const query = params.toString()
  return fetchStock(`/${encodeURIComponent(symbol)}/fundamentals/summary${query ? `?${query}` : ''}`)
}

export function getFundamentalScore(symbol, filters = {}) {
  const params = new URLSearchParams()
  if (filters.source) params.set('source', filters.source)
  if (filters.as_of) params.set('as_of', new Date(`${filters.as_of}:00+07:00`).toISOString())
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


export async function createTradingPlan(symbol, source, payload) {
  const params = new URLSearchParams({ source })
  const response = await fetch(`/api/v1/stocks/${encodeURIComponent(symbol)}/trading-plan?${params}`, {
    method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Trade plan tidak dapat dihitung')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}
