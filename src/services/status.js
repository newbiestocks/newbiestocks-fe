// Endpoint readiness memeriksa koneksi database di backend.
export async function getStatus() {
  const response = await fetch('/api/v1/ready')
  if (!response.ok) throw new Error('Backend atau database belum siap')
  return response.json()
}
