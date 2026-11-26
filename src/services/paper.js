// Semua order di endpoint ini adalah simulasi, bukan transaksi broker.
async function request(path = '', options = {}) {
  const response = await fetch(`/api/v1/paper/accounts${path}`, { credentials: 'same-origin', ...options })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Periksa isian simulasi')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}
const post = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
export const paper = {
  list: (offset = 0) => request(`?limit=20&offset=${offset}`),
  create: body => request('', post(body)),
  account: id => request(`/${id}`),
  orders: (id, offset = 0) => request(`/${id}/orders?limit=20&offset=${offset}`),
  submit: (id, body) => request(`/${id}/orders`, post(body)),
  trailing: (id, symbol) => request(`/${id}/positions/${encodeURIComponent(symbol)}/trailing`),
  updateTrailing: (id, symbol, body) => request(`/${id}/positions/${encodeURIComponent(symbol)}/trailing`, post(body)),
}
