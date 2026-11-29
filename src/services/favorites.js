// Komunikasi daftar pantauan melalui API backend yang terautentikasi.
async function request(path = '', options = {}) {
  const response = await fetch(`/api/v1/favorites${path}`, { credentials: 'same-origin', ...options })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Permintaan tidak berhasil')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}
export const favorites = {
  list: (offset = 0, limit = 20) => request(`?limit=${limit}&offset=${offset}`),
  async listAll() {
    const result = []
    while (true) {
      const page = await request(`?limit=100&offset=${result.length}`)
      result.push(...page)
      if (page.length < 100) return result
    }
  },
  add: (symbol) => request('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbol }) }),
  remove: (symbol) => request(`/${encodeURIComponent(symbol)}`, { method: 'DELETE' }),
}
