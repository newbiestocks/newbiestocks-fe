import { cachedQuery, clearQueryCache, invalidateQueries } from './queryCache.js'

export function apiGroup(path) {
  const name = path.replace(/^\/api\/v1\//, '').split('/')[0]
  if (['market', 'stocks', 'screener', 'market-intelligence'].includes(name)) return 'market'
  if (['users', 'roles', 'permissions', 'audit', 'admin'].includes(name)) return 'admin'
  if (['notifications', 'notification-settings'].includes(name)) return 'notifications'
  if (name === 'auth') return 'account'
  return name === 'portfolios' ? 'portfolio' : name
}

export const isReadOnlyApiRequest = (path, method, search) => method === 'POST' && (
  ['/api/v1/screener/run', '/api/v1/screener/bei-eod', '/api/v1/risk/position-size'].includes(path)
  || (path === '/api/v1/market/bei-eod/import' && search?.get('preview') === 'true')
)

const dependencies = {
  market: ['market', 'portfolio', 'paper', 'backtests', 'models', 'system'],
  portfolio: ['portfolio', 'notifications', 'risk', 'system'],
  paper: ['paper', 'notifications', 'risk'],
  models: ['models', 'system'],
  backtests: ['backtests', 'system'],
}

function changed(path, body) {
  const group = apiGroup(path)
  if (group === 'account' || group === 'admin') { clearQueryCache(); return }
  let groups = dependencies[group] || [group]
  if (group === 'settings') {
    let payload
    try { payload = JSON.parse(body) } catch { /* Unknown setting changes invalidate dependencies. */ }
    groups = payload && Object.keys(payload).every(key => key === 'theme')
      ? ['settings'] : ['settings', 'market', 'portfolio', 'paper', 'risk']
  }
  for (const dependency of groups) invalidateQueries(dependency)
}

class UncachedResponse extends Error {
  constructor(response) { super('Response is not cacheable'); this.response = response; this.status = response.status }
}

let installed = false
export function installApiCache() {
  if (installed) return
  installed = true
  const originalFetch = window.fetch.bind(window)
  window.fetch = async (input, options = {}) => {
    const { apiCache = true, ...requestOptions } = options || {}
    const url = new URL(input instanceof Request ? input.url : String(input), window.location.href)
    const method = String(requestOptions.method || (input instanceof Request ? input.method : 'GET')).toUpperCase()
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/v1/')) return originalFetch(input, requestOptions)
    const fetchCurrent = async () => {
      const response = await originalFetch(input, requestOptions)
      if ([401, 403].includes(response.status)) clearQueryCache()
      return response
    }
    const readOnly = isReadOnlyApiRequest(url.pathname, method, url.searchParams)
    if (method !== 'GET' && !readOnly) {
      const response = await fetchCurrent()
      if (response.ok && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) changed(url.pathname, requestOptions.body)
      return response
    }
    const headers = new Headers(requestOptions.headers || (input instanceof Request ? input.headers : undefined))
    // Session verification and explicit background/refresh requests always reach the server.
    const excluded = /^\/api\/v1\/auth\/(me|profile)(\/|$)/.test(url.pathname) || ['/api/v1/ready', '/api/v1/health'].includes(url.pathname)
    if (!apiCache || excluded || headers.has('Authorization') || requestOptions.signal || requestOptions.cache === 'no-store' || (readOnly && typeof requestOptions.body !== 'string')) {
      return fetchCurrent()
    }
    const canonical = new URL(url)
    canonical.searchParams.sort()
    const key = `http:${method}:${canonical.pathname}${canonical.search}:${headers.get('Accept') || ''}:${readOnly ? requestOptions.body : ''}`
    try {
      const saved = await cachedQuery(apiGroup(url.pathname), key, async () => {
        const response = await fetchCurrent()
        if (!response.ok || [204, 205].includes(response.status) || !response.headers.get('content-type')?.includes('application/json') || /no-store/i.test(response.headers.get('cache-control') || '')) throw new UncachedResponse(response)
        const body = await response.text()
        const init = { status: response.status, statusText: response.statusText, headers: [...response.headers] }
        if (body.length > 2_000_000) throw new UncachedResponse(new Response(body, init))
        try { JSON.parse(body) } catch { throw new UncachedResponse(new Response(body, init)) }
        return { body, init }
      }, { ttl: Infinity })
      return new Response(saved.body, saved.init)
    } catch (error) {
      if (error instanceof UncachedResponse) return error.response.clone()
      throw error
    }
  }
}
