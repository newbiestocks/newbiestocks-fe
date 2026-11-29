import { isReadOnlyApiRequest } from './apiCache.js'
import { readonly, ref } from 'vue'

const current = ref(null)
export const notification = readonly(current)
let revision = 0
let timer
let resolveCurrent
let remaining = 3600
let startedAt = 0
let paused = false

export const notificationRevision = () => revision

export function dismissNotification(reason = 'close') {
  clearTimeout(timer)
  current.value = null
  resolveCurrent?.({ isConfirmed: false, isDismissed: true, dismiss: reason })
  resolveCurrent = undefined
}

export function resumeNotification() {
  clearTimeout(timer)
  if (!current.value) return
  paused = false
  startedAt = Date.now()
  timer = setTimeout(() => dismissNotification('timer'), remaining)
}

export function pauseNotification() {
  if (paused || !current.value) return
  paused = true
  clearTimeout(timer)
  remaining = Math.max(0, remaining - (Date.now() - startedAt))
}

export function notify(type, title, text = '') {
  dismissNotification('replaced')
  current.value = { id: ++revision, type, title, text }
  remaining = type === 'error' ? 6000 : 3600
  const result = new Promise(resolve => { resolveCurrent = resolve })
  resumeNotification()
  return result
}

let installed = false
export function installApiNotifications() {
  if (installed) return
  installed = true
  const originalFetch = window.fetch.bind(window)
  let latestMutation = 0
  window.fetch = async (input, options = {}) => {
    const { globalNotification = true, ...requestOptions } = options || {}
    const url = new URL(input instanceof Request ? input.url : String(input), window.location.href)
    const method = String(requestOptions.method || (input instanceof Request ? input.method : 'GET')).toUpperCase()
    const enabled = globalNotification && url.origin === window.location.origin && url.pathname.startsWith('/api/') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
    if (!enabled) return originalFetch(input, requestOptions)
    const ticket = ++latestMutation
    const initialRevision = revision
    const present = (type, title, message = '') => setTimeout(() => {
      if (ticket === latestMutation && revision === initialRevision) notify(type, title, message)
    }, 180)
    try {
      const response = await originalFetch(input, requestOptions)
      if (response.ok) {
        if (!isReadOnlyApiRequest(url.pathname, method, url.searchParams) && !/\/(login|logout|refresh|csrf|preview|evaluate|simulate|calculate|search)(\/|$)/.test(url.pathname)) {
          present('success', method === 'DELETE' ? 'Data berhasil dihapus' : method === 'POST' ? 'Data berhasil disimpan' : 'Perubahan berhasil disimpan')
        }
      } else {
        const body = await response.clone().json().catch(() => ({}))
        const warning = [400, 409, 422, 429].includes(response.status)
        const message = response.status >= 500 ? 'Coba lagi beberapa saat.' : typeof body.detail === 'string' ? body.detail.slice(0, 200) : 'Periksa isian dan izin akun Anda.'
        present(warning ? 'warning' : 'error', warning ? 'Periksa data Anda' : 'Proses gagal', message)
      }
      return response
    } catch (error) {
      if (error.name !== 'AbortError') present('error', 'Koneksi gagal', 'Periksa koneksi lalu coba lagi.')
      throw error
    }
  }
}
