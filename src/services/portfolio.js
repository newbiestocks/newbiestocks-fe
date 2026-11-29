import { cachedQuery, invalidateQueries, clearQueryCache } from '../shared/queryCache'
import { completePortfolioRow, completePortfolioLots } from '../shared/portfolioRows'
// Semua nilai uang dikirim sebagai string agar presisi desimal tetap terjaga.
async function fetchPortfolio(path = '', options = {}) {
  const response = await fetch(`/api/v1/portfolios${path}`, { credentials: 'same-origin', ...options })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const err = new Error(typeof body.detail === 'string' ? body.detail : 'Permintaan tidak berhasil. Periksa isian Anda.')
    err.status = response.status
    if ([401, 403].includes(response.status)) clearQueryCache()
    throw err
  }
  const data = (await response.json()).data
  if (options.method && options.method !== 'GET') invalidateQueries('portfolio')
  return data
}
function request(path = '', options = {}) {
  return !options.method || options.method === 'GET'
    ? cachedQuery('portfolio', path, () => fetchPortfolio(path, options), { ttl: Infinity })
    : fetchPortfolio(path, options)
}
const json = (body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
export const portfolio = {
  wallet: () => request('/wallet'),
  moveWallet: body => request('/wallet/cash-entries', json(body)),
  list: async (offset = 0, withMarket = false, view = 'all') => {
    const rows = await request(`?limit=20&offset=${offset}&view=${encodeURIComponent(view)}${withMarket && view !== 'history' ? '&with_market=true' : ''}`)
    const result = [...rows]
    for (let start = 0; start < rows.length; start += 4) {
      await Promise.all(rows.slice(start, start + 4).map(async (row, index) => {
        const needsMarket = withMarket && view !== 'history' && ['total_quantity', 'average_buy_price', 'closing_price', 'unrealized_pnl_percent'].some(key => row[key] === undefined)
        const needsLots = ['bought_quantity', 'sold_quantity', 'remaining_quantity'].some(key => row[key] === undefined)
        if (!needsMarket && !needsLots) return
        const details = await request(`/${row.id}`, { globalLoading: false })
        let completed = needsMarket ? completePortfolioRow(row, details.positions) : row
        if (needsLots) {
          const transactions = []
          while (true) {
            const page = await request(`/${row.id}/transactions?limit=100&offset=${transactions.length}`, { globalLoading: false })
            transactions.push(...page)
            if (page.length < 100) break
          }
          completed = completePortfolioLots(completed, details.positions, transactions)
        }
        result[start + index] = completed
      }))
    }
    return result
  },
  purchase: body => request('/purchases', json(body)),
  create: (name, opening_cash) => request('', json({ name, opening_cash })),
  remove: id => request(`/${id}`, { method: 'DELETE' }),
  details: id => request(`/${id}`, { globalLoading: false }),
  valuation: (id, source) => request(`/${id}/valuation?${new URLSearchParams({ source })}`),
  analytics: (id, source) => request(`/${id}/analytics?${new URLSearchParams({ source })}`),
  performance: (id, source, limit = 250) => request(`/${id}/performance?${new URLSearchParams({ source, limit: String(limit) })}`),
  risk: (id, source, lookback = 250) => request(`/${id}/risk?${new URLSearchParams({ source, lookback: String(lookback) })}`),
  transactions: (id, offset = 0, side = '', limit = 20) => request(`/${id}/transactions?limit=${limit}&offset=${offset}${side ? `&side=${side}` : ''}`, { globalLoading: false }),
  trade: (id, body) => request(`/${id}/transactions`, json(body)),
  trailing: (id, symbol) => request(`/${id}/positions/${encodeURIComponent(symbol)}/trailing`),
  updateTrailing: (id, symbol, body) => request(`/${id}/positions/${encodeURIComponent(symbol)}/trailing`, json(body)),
  cashEntries: (id, offset = 0) => request(`/${id}/cash-entries?limit=20&offset=${offset}`, { globalLoading: false }),
  moveCash: (id, body) => request(`/${id}/cash-entries`, json(body)),
  // Pembatalan membuat entri pembalik di server; riwayat asli tidak dihapus.
  deleteTransaction: (id, transactionId, body) => request(`/${id}/transactions/${transactionId}`, { ...json(body), method: 'DELETE' }),
  reverseTransaction: (id, transactionId, body) => request(`/${id}/transactions/${transactionId}/reversal`, json(body)),
  reverseCashEntry: (id, entryId, body) => request(`/${id}/cash-entries/${entryId}/reversal`, json(body)),
  audit: (id) => request(`/${id}/audit?limit=20&offset=0`, { globalLoading: false }),
}
