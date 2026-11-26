// Kalender dibaca dari data yang sudah diimpor pada backend.
export async function getCalendar(filters = {}, offset = 0, limit = 20) {
  const params = new URLSearchParams({limit:String(Math.min(100, Math.max(1, limit))),offset:String(offset)})
  if (filters.start) params.set('start', new Date(`${filters.start}T00:00:00+07:00`).toISOString())
  if (filters.end) { const date = new Date(`${filters.end}T00:00:00+07:00`); date.setUTCDate(date.getUTCDate()+1); params.set('end',date.toISOString()) }
  const response = await fetch(`/api/v1/calendar?${params}`, { credentials:'same-origin' })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Periksa rentang kalender')
    error.status = response.status
    throw error
  }
  return response.json()
}
