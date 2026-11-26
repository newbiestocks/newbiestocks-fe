// Trailing stop advisory per posisi; tidak pernah mengirim order ke broker.
async function request(path, options = {}) {
  const response = await fetch(path, { credentials: 'same-origin', ...options })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Gagal memuat trailing stop')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}
export const positionTrailing = {
  read: (kind, accountId, symbol) => request(
    kind === 'paper'
      ? `/api/v1/paper/accounts/${accountId}/positions/${encodeURIComponent(symbol)}/trailing`
      : `/api/v1/portfolios/${accountId}/positions/${encodeURIComponent(symbol)}/trailing`
  ),
  update: (kind, accountId, symbol, payload) => request(
    kind === 'paper'
      ? `/api/v1/paper/accounts/${accountId}/positions/${encodeURIComponent(symbol)}/trailing`
      : `/api/v1/portfolios/${accountId}/positions/${encodeURIComponent(symbol)}/trailing`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }
  ),
}
