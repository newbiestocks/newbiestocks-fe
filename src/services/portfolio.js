// Semua nilai uang dikirim sebagai string agar presisi desimal tetap terjaga.
async function request(path = '', options = {}) {
  const response = await fetch(`/api/v1/portfolios${path}`, { credentials: 'same-origin', ...options })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const err = new Error(typeof body.detail === 'string' ? body.detail : 'Permintaan tidak berhasil. Periksa isian Anda.')
    err.status = response.status
    throw err
  }
  return (await response.json()).data
}
const json = (body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
export const portfolio = {
  list: (offset = 0) => request(`?limit=20&offset=${offset}`),
  create: (name, opening_cash) => request('', json({ name, opening_cash })),
  details: id => request(`/${id}`),
  valuation: (id, source) => request(`/${id}/valuation?${new URLSearchParams({ source })}`),
  analytics: (id, source) => request(`/${id}/analytics?${new URLSearchParams({ source })}`),
  performance: (id, source, limit = 250) => request(`/${id}/performance?${new URLSearchParams({ source, limit: String(limit) })}`),
  risk: (id, source, lookback = 250) => request(`/${id}/risk?${new URLSearchParams({ source, lookback: String(lookback) })}`),
  transactions: (id, offset = 0) => request(`/${id}/transactions?limit=20&offset=${offset}`),
  journalEntries: (id, offset = 0) => request(`/${id}/journal?limit=20&offset=${offset}`),
  saveJournalEntry: (id, transactionId, body) => request(`/${id}/transactions/${transactionId}/journal`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  deleteJournalEntry: (id, transactionId) => request(`/${id}/transactions/${transactionId}/journal`, { method: 'DELETE' }),
  trade: (id, body) => request(`/${id}/transactions`, json(body)),
  cashEntries: (id, offset = 0) => request(`/${id}/cash-entries?limit=20&offset=${offset}`),
  moveCash: (id, body) => request(`/${id}/cash-entries`, json(body)),
  // Pembatalan membuat entri pembalik di server; riwayat asli tidak dihapus.
  reverseTransaction: (id, transactionId, body) => request(`/${id}/transactions/${transactionId}/reversal`, json(body)),
  reverseCashEntry: (id, entryId, body) => request(`/${id}/cash-entries/${entryId}/reversal`, json(body)),
  audit: (id) => request(`/${id}/audit?limit=20&offset=0`),
}
