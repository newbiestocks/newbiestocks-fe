// Registry hanya menampilkan metadata evaluasi model riset.
export async function getModelReadiness() {
  const response = await fetch('/api/v1/models/readiness', { credentials: 'same-origin', apiCache: false })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Kesiapan data model tidak dapat dimuat')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}

export async function getModels(offset = 0) {
  const response = await fetch(`/api/v1/models?limit=20&offset=${offset}`, { credentials:'same-origin' })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Registry model tidak dapat dimuat')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}

export async function previewModel(id, asOf = null) {
  const query = asOf ? '?as_of=' + encodeURIComponent(asOf) : ''
  const response = await fetch('/api/v1/models/' + id + '/preview' + query, { credentials: 'same-origin' })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Preview model tidak dapat dijalankan')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}
