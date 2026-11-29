// Baca sinyal Market Intelligence yang sudah dipublikasikan backend.
export async function getMarketSignals(filters = {}, offset = 0, limit = 200) {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) })
  if (filters.signal_date) params.set('signal_date', filters.signal_date)
  if (filters.signal) params.set('signal', filters.signal)
  if (filters.source) params.set('source', filters.source)
  if (filters.latest) params.set('latest', 'true')
  if (filters.include_total) params.set('include_total', 'true')
  const response = await fetch(`/api/v1/market-intelligence/signals?${params}`, { credentials: 'same-origin' })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Market Intelligence tidak dapat dimuat')
    error.status = response.status
    throw error
  }
  return response.json()
}

// Market breadth and sector participation from the selected stored price source.
export async function getMarketRegime(signalDate = '', source = '') {
  const params = new URLSearchParams()
  if (source) params.set('source', source)
  if (signalDate) params.set('signal_date', signalDate)
  const response = await fetch(`/api/v1/market-intelligence/market-regime?${params}`, { credentials: 'same-origin' })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Kondisi pasar tidak dapat dimuat')
    error.status = response.status
    throw error
  }
  return response.json()
}


// Coverage is factual metadata from the stored issuer universe and ingestion records.
export async function getMarketCoverage(signalDate = '', source = '') {
  const params = new URLSearchParams()
  if (signalDate) params.set('signal_date', signalDate)
  if (source) params.set('source', source)
  const query = params.toString()
  const response = await fetch(`/api/v1/market-intelligence/coverage${query ? `?${query}` : ''}`, { credentials: 'same-origin' })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Cakupan data pasar tidak dapat dimuat')
    error.status = response.status
    throw error
  }
  return response.json()
}


// Calculate an ATR-based risk plan from stored OHLC history; never places an order.
export async function createTradingPlan(symbol, source, payload) {
  const params = new URLSearchParams({ source })
  const response = await fetch(`/api/v1/stocks/${encodeURIComponent(symbol)}/trading-plan?${params}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Trading plan tidak dapat dihitung')
    error.status = response.status
    throw error
  }
  return response.json()
}


// Local monthly Api.co.id request meter; this is not the provider's billing counter.
export async function getProviderQuota() {
  const response = await fetch('/api/v1/market/provider-quota', { credentials: 'same-origin' })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Status kuota API tidak dapat dimuat')
    error.status = response.status
    throw error
  }
  return response.json()
}


export async function publishBeiAnalysis() {
  const response = await fetch('/api/v1/market-intelligence/publish', { method: 'POST', credentials: 'same-origin', globalLoading: false, globalNotification: false })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Analisis belum dapat dihitung. Perbarui hasil sebelum mencoba lagi.')
    error.status = response.status
    throw error
  }
  return body.data
}


export async function getBeiPublicationStatus() {
  const response = await fetch('/api/v1/market-intelligence/publication-status', { credentials: 'same-origin', apiCache: false })
  if (!response.ok) throw new Error('Status analisis hari ini belum dapat dimuat.')
  return (await response.json()).data
}
