import { clearQueryCache } from '../shared/queryCache.js'
// Semua request sesi menggunakan origin yang sama melalui proxy Vite.
async function request(path, options = {}) {
  if (options.method && options.method !== 'GET') clearQueryCache()
  const response = await fetch(`/api/v1/auth/${path}`, { ...options, credentials: 'same-origin' })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Tidak dapat menghubungi server')
    error.status = response.status
    if ([401, 403].includes(response.status)) clearQueryCache()
    throw error
  }
  const data = (await response.json()).data
  if (options.method && options.method !== 'GET') clearQueryCache()
  return data
}
export const auth = {
  me: () => request('me'),
  profile: () => request('profile'),
  sessions: (offset = 0) => request(`sessions?limit=20&offset=${offset}`),
  revokeSession: id => request(`sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  register: (email, password) => request('register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }),
  login: (email, password) => request('login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }),
  logout: () => request('logout', { method: 'POST' }),
  changePassword: (current_password, new_password) => request('password/change', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ current_password, new_password }) }),
}
