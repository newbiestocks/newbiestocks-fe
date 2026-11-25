// Pengaturan akun disimpan di backend, tidak mengambil identitas dari browser.
async function request(options = {}) {
  const response = await fetch('/api/v1/settings', {credentials:'same-origin',...options})
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const error = new Error(typeof body.detail === 'string' ? body.detail : 'Pengaturan tidak dapat disimpan')
    error.status = response.status
    throw error
  }
  return (await response.json()).data
}
export const settings = {
  get: () => request(),
  setTheme: theme => request({method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({theme})}),
  setSourcePreferences: preferences => request({method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(preferences)}),
}
