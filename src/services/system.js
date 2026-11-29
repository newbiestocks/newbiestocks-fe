// Status berasal dari data tersimpan, bukan permintaan langsung ke provider.
export async function getDataStatus() {
  const response = await fetch('/api/v1/system/data-status', { credentials: 'same-origin', apiCache: false })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Status data tidak dapat dimuat')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}
