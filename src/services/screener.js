// Screener membaca snapshot indikator yang telah disimpan backend.
export async function runScreener(payload) {
  const response = await fetch('/api/v1/screener/run', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Periksa filter screener')
    error.status = response.status
    throw error
  }
  return response.json()
}

export async function runBeiScreener(payload) {
  const response = await fetch('/api/v1/screener/bei-eod', {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Filter tidak valid atau screener gagal dimuat.')
    error.status = response.status
    throw error
  }
  return body
}
