// Administrasi hanya dapat dipanggil dengan permission di backend.
async function request(path, options = {}, includeMeta = false) {
  const response = await fetch(`/api/v1${path}`, { credentials: 'same-origin', ...options })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Permintaan administrasi gagal')
    error.status = response.status
    throw error
  }
  const result = await response.json()
  return includeMeta ? result : result.data
}
export const admin = {
  users: (offset = 0) => request(`/users?limit=20&offset=${offset}`),
  updateStatus: (id, is_active) => request(`/users/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_active }) }),
  audit: (offset = 0) => request(`/system/audit?limit=20&offset=${offset}`),
  auditPage: (filters = {}, offset = 0, limit = 10) => {
    const query = new URLSearchParams({ limit: String(limit), offset: String(offset), include_total: 'true' })
    for (const key of ['method', 'category', 'outcome', 'search']) if (filters[key]) query.set(key, filters[key])
    return request(`/system/audit?${query}`, { apiCache: false }, true)
  },
  roles: () => request('/roles'),
  permissions: () => request('/permissions'),
  setPermissions: (role, permissions) => request(`/roles/${encodeURIComponent(role)}/permissions`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ permissions }) }),
  assign: (id, roles) => request(`/users/${id}/roles`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ roles }) }),
  issuerClassifications: (status = 'pending', offset = 0) => request(`/issuer-classifications?status=${encodeURIComponent(status)}&limit=20&offset=${offset}`),
  reviewIssuerClassification: (id, review_status, review_note) => request(`/issuer-classifications/${id}/review`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ review_status, review_note }) }),
}
