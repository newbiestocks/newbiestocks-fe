// Backtest disimpan di backend berdasarkan pengguna yang login.
async function request(path = '', options = {}) {
  const response = await fetch(`/api/v1/backtests${path}`, { credentials: 'same-origin', ...options })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Periksa parameter backtest')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}
export const backtest = {
  run: payload => request('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }),
  list: (offset = 0) => request(`?limit=20&offset=${offset}`),
  get: id => request(`/${id}`),
}
