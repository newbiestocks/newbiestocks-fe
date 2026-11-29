// Semua akses notifikasi memakai sesi browser dan dibatasi oleh backend.
async function request(path = '', options = {}) {
  const response = await fetch(`/api/v1/notifications${path}`, { credentials: 'same-origin', ...options })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Notifikasi tidak dapat dimuat')
    error.status = response.status
    throw error
  }
  return response.json()
}
export const notifications = {
  list: (offset = 0, fresh = false) => request(`?limit=10&offset=${offset}`, { apiCache: !fresh }),
  markRead: id => request(`/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => request('/read-all', { method: 'POST' }),
}

async function settingRequest(options = {}) {
  const response = await fetch('/api/v1/notification-settings', { credentials:'same-origin', ...options })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Pengaturan notifikasi gagal')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}
export const notificationSettings = {
  get: () => settingRequest(),
  set: enabled => settingRequest({method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({in_app_enabled:enabled})}),
}
