// Baca sinyal Market Intelligence yang sudah dipublikasikan backend.
export async function getMarketSignals(filters = {}, offset = 0) {
  const params = new URLSearchParams({ limit: '200', offset: String(offset) })
  if (filters.signal_date) params.set('signal_date', filters.signal_date)
  if (filters.signal) params.set('signal', filters.signal)
  const response = await fetch(`/api/v1/market-intelligence/signals?${params}`, { credentials: 'same-origin' })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Market Intelligence tidak dapat dimuat')
    error.status = response.status
    throw error
  }
  return response.json()
}
