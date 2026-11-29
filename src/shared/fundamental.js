const metricLabels = {
  revenue: 'Pendapatan', net_income: 'Laba bersih', assets: 'Total aset',
  liabilities: 'Total liabilitas', equity: 'Ekuitas', eps: 'Laba per saham (EPS)',
  per: 'PER', pbv: 'PBV', roe: 'ROE', der: 'DER',
  revenue_growth: 'Pertumbuhan pendapatan', earnings_growth: 'Pertumbuhan laba', dividend: 'Dividen',
}
export const fundamentalMetricLabel = value => metricLabels[value] || value || '?'
export function fundamentalValue(value) {
  if (value == null || value === '') return '?'
  if (value === null || value === undefined || value === '') return '?'
  const match = String(value).match(/^(-?)(\d+)(?:\.(\d+))?$/)
  if (!match) return String(value)
  const grouped = match[2].replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${match[1]}${grouped}${match[3] ? ',' + match[3] : ''}`
}
export function fundamentalTime(value, dateOnly = false) {
  if (!value) return '?'
  const date = new Date(dateOnly ? `${value}T12:00:00+07:00` : value)
  if (!Number.isFinite(date.getTime())) return '?'
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium', ...(dateOnly ? {} : { timeStyle: 'short' }), timeZone: 'Asia/Jakarta',
  }).format(date) + (dateOnly ? '' : ' WIB')
}
export function fundamentalSourceLink(value) {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : ''
  } catch { return '' }
}

// datetime-local has no zone; interpret both minute and second precision as WIB.
export function fundamentalAsOf(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(value)) throw new RangeError('Waktu acuan tidak valid.')
  return new Date(`${value}+07:00`).toISOString()
}
