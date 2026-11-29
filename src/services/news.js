// Berita dibaca dari cache backend, bukan request provider per halaman.
export async function getNews(offset = 0) {
  const response = await fetch(`/api/v1/news?limit=20&offset=${offset}`, { credentials: 'same-origin', apiCache: false })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Berita tidak dapat dimuat')
    error.status = response.status
    throw error
  }
  return response.json()
}


export async function syncNews() {
  const response = await fetch('/api/v1/news/sync', { method: 'POST', credentials: 'same-origin', globalLoading: false, globalNotification: false })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Berita terbaru belum dapat diambil.')
    error.status = response.status
    throw error
  }
  return body.data
}
