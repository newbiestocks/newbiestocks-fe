import { expectedDates } from './marketCalendar.js'

export function jakartaDay(value) {
  if (!value || Number.isNaN(new Date(value).getTime())) return null
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(value)).map(part => [part.type, part.value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function dataMaintenanceTasks(snapshot) {
  if (!snapshot?.maintenance || !snapshot.checked_at) return []
  const now = new Date(snapshot.checked_at)
  const today = jakartaDay(snapshot.checked_at)
  const calendar = expectedDates(now)
  const expected = calendar.dates[0] || null
  const providers = snapshot.providers || []
  const info = snapshot.maintenance
  function market(key) {
    const item = info[key] || {}
    if (!item.has_data) return { status: 'Belum tersedia', tone: 'error', needsAction: true }
    if (item.latest_date > today) return { status: 'Tanggal data perlu diperiksa', tone: 'attention', needsAction: true }
    if (!expected || calendar.unknownYears.includes(today.slice(0, 4))) return { status: 'Tanggal bursa perlu diperiksa', tone: 'muted', needsAction: false }
    return item.latest_date >= expected
      ? { status: 'Sesuai sesi terakhir', tone: 'ready', needsAction: false }
      : { status: key === 'bei' ? 'Perlu impor' : 'Perlu ambil IHSG', tone: 'attention', needsAction: true }
  }
  function dailySync(key, match) {
    const item = info[key] || {}
    const sources = providers.filter(provider => match(provider.provider))
    const successes = [...sources.map(provider => provider.last_success), item.last_import_at].filter(value => value && Number.isFinite(Date.parse(value))).sort((a, b) => Date.parse(b) - Date.parse(a))
    const success = successes[0] || null
    const todaySuccess = jakartaDay(success) === today
    if (sources.some(provider => provider.status === 'running')) return { status: 'Proses terakhir belum selesai', tone: 'muted', needsAction: true, lastChecked: success }
    if (sources.some(provider => provider.status === 'failed' && jakartaDay(provider.last_attempt) === today && (!provider.last_success || Date.parse(provider.last_attempt) >= Date.parse(provider.last_success)))) {
      return { status: 'Ada pengambilan yang gagal', tone: 'error', needsAction: true, lastChecked: success }
    }
    if (todaySuccess) return { status: item.has_data ? 'Sudah diperbarui hari ini' : 'Sudah dicek; belum ada data', tone: 'ready', needsAction: false, lastChecked: success }
    return { status: item.has_data ? 'Belum dicek hari ini' : 'Belum tersedia', tone: item.has_data ? 'attention' : 'error', needsAction: true, lastChecked: success }
  }
  const signal = info.intelligence || {}
  const signalsCurrent = !!signal.has_data && signal.latest_date >= today
  const rows = [
    { key: 'bei', name: 'Data Saham', source: 'BEI EOD', frequency: 'Setiap sesi bursa', path: '/stocks', action: 'Impor BEI', manage: 'role.manage', note: expected ? `Impor file BEI sampai ${expected}; pemeriksaan hari ini dimulai 17.30 WIB.` : 'Periksa tanggal perdagangan sebelum impor.', ...market('bei') },
    { key: 'ihsg', name: 'IHSG', source: 'Yahoo Finance (^JKSE)', frequency: 'Setiap sesi bursa', path: null, action: 'Proses operator', note: 'Pengambilan IHSG dijalankan oleh operator; belum ada tombol pengambilan di menu.', lastChecked: providers.find(item => item.provider === 'yahoo.finance')?.last_success || null, ...market('ihsg') },
    { key: 'news', name: 'Berita', source: 'Sumber berita aktif', frequency: 'Cek harian', path: '/news', action: 'Ambil berita', manage: 'role.manage', note: 'Buka Berita lalu pilih Ambil berita terbaru.', ...dailySync('news', name => name === 'news.manual' || name === 'gdelt' || name.startsWith('rss')) },
    { key: 'calendar', name: 'Kalender ekonomi', source: 'Bank Indonesia / impor', frequency: 'Cek harian', path: '/calendar', action: 'Ambil jadwal', manage: 'role.manage', note: 'Buka Kalender Ekonomi lalu pilih Ambil jadwal terbaru.', ...dailySync('calendar', name => name === 'calendar.bi.rdg') },
    { key: 'intelligence', name: 'Market Intelligence', source: 'Analisis BEI tersimpan', frequency: 'Harian setelah input siap', path: '/intelligence', action: 'Hitung analisis', manage: 'role.manage', note: !info.bei?.has_data ? 'Impor BEI terlebih dahulu sebelum menghitung analisis.' : 'Perbarui BEI dan berita sebelum menghitung analisis; publikasi dibatasi sekali per hari WIB.', status: signalsCurrent ? 'Sudah dihitung hari ini' : !info.bei?.has_data ? 'Menunggu data BEI' : 'Perlu hitung analisis', tone: signalsCurrent ? 'ready' : 'attention', needsAction: !signalsCurrent },
    { key: 'fundamental', name: 'Fundamental', source: 'Laporan keuangan', frequency: 'Saat laporan baru tersedia', path: '/fundamental', action: 'Lihat laporan', note: 'Impor laporan melalui proses operator; tidak wajib diperbarui setiap hari.', status: info.fundamental?.has_data ? 'Laporan tersedia' : 'Belum ada laporan', tone: 'muted', needsAction: false },
  ]
  return rows.map(row => ({ ...row, latestDate: info[row.key]?.latest_date || null, lastImport: info[row.key]?.last_import_at || null }))
}
