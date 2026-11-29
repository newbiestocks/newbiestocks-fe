import { computed, ref } from 'vue'

const pending = ref(0)
export const isGloballyLoading = computed(() => pending.value > 0)
export function beginLoading() {
  pending.value++
  let finished = false
  return () => {
    if (finished) return
    finished = true
    pending.value = Math.max(0, pending.value - 1)
  }
}

let installed = false
export function installApiLoading() {
  if (installed) return
  installed = true
  const originalFetch = window.fetch.bind(window)
  window.fetch = async (input, options) => {
    const { globalLoading: _legacyGlobalLoading, ...requestOptions } = options || {}
    const url = new URL(input instanceof Request ? input.url : String(input), window.location.href)
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/')) return originalFetch(input, requestOptions)
    // Track all initial data, including requests that previously opted out of the overlay.
    // After a page is ready this counter never blocks interaction or replaces its content.
    const finish = beginLoading()
    try {
      const response = await originalFetch(input, requestOptions)
      // Parsing data juga bagian loading; header diterima belum berarti data siap.
      for (const method of ['json', 'text', 'blob', 'arrayBuffer', 'formData']) {
        const readBody = response[method].bind(response)
        response[method] = async (...args) => {
          const finishBody = beginLoading()
          try { return await readBody(...args) }
          finally { finishBody() }
        }
      }
      return response
    }
    finally { finish() }
  }
}
