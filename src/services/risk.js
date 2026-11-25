// Simulasi selalu dihitung backend; browser hanya mengirim parameter.
export async function positionSize(payload) {
  const response = await fetch('/api/v1/risk/position-size', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Periksa semua nilai yang diisi')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}
