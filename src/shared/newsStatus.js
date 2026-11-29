export function summarizeNewsProviders(providers = [], fallback = null) {
  const sources = providers.length ? providers : fallback ? [fallback] : []
  const ok = sources.filter(item => item.status === 'ok').length
  const failed = sources.some(item => item.status === 'failed')
  const running = sources.some(item => item.status === 'running')
  const successes = sources.map(item => item.last_success).filter(value => value && Number.isFinite(Date.parse(value)))
  successes.sort((a, b) => Date.parse(b) - Date.parse(a))
  const label = running ? 'Sinkronisasi berjalan' : ok ? (failed ? 'Sebagian sumber berhasil' : 'Sinkronisasi berhasil') : failed ? 'Sinkronisasi terakhir gagal' : 'Belum pernah sinkron'
  return { label, lastSuccess: successes[0] || null }
}
