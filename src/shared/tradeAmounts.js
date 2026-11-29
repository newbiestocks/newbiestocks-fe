// Hitung nominal dua desimal tanpa floating point.
export function moneyUnits(value) {
  const normalized = String(value ?? '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
  const match = normalized.match(/^(\d+)(?:\.(\d{1,2}))?$/)
  if (!match || match[1].length > 24) return null
  return BigInt(match[1]) * 100n + BigInt((match[2] || '').padEnd(2, '0'))
}
export function moneyString(value) {
  return `${value / 100n}.${String(value % 100n).padStart(2, '0')}`
}
export function moneyLabel(value) {
  if (value == null) return '—'
  const [whole, fraction] = moneyString(value).split('.')
  return `Rp ${whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${fraction}`
}
// Tarif Stockbit sesuai konfigurasi yang diminta pengguna; fee jual sudah termasuk PPh.
export function stockbitFee(price, lots, side) {
  const p = moneyUnits(price)
  if (p == null || p <= 0n || !/^\d+$/.test(String(lots)) || !Number.isSafeInteger(Number(lots)) || Number(lots) < 1 || Number(lots) > 10000000) return null
  const gross = p * BigInt(Number(lots) * 100)
  const basisPoints = side === 'SELL' ? 25n : 15n
  // Pembulatan half-up ke dua desimal rupiah.
  return (gross * basisPoints + 5000n) / 10000n
}
export function tradeAmounts(price, lots, fee, side, low, high) {
  const p = moneyUnits(price), cost = moneyUnits(fee)
  const lower = moneyUnits(low), upper = moneyUnits(high)
  if (lower == null || upper == null || lower <= 0n || upper < lower) return { error: 'Rentang harga saham belum tersedia.' }
  if (p == null || p <= 0n) return { error: 'Masukkan harga transaksi dengan maksimal dua desimal.' }
  if (p < lower || p > upper) return { error: 'Harga transaksi harus berada dalam rentang harga tanggal pilihan.' }
  if (!/^\d+$/.test(String(lots)) || !Number.isSafeInteger(Number(lots)) || Number(lots) < 1 || Number(lots) > 10000000) return { error: 'Jumlah lot harus bilangan bulat antara 1 dan 10.000.000.' }
  if (cost == null) return { error: 'Masukkan total biaya yang valid dengan maksimal dua desimal.' }
  const quantity = Number(lots) * 100
  const gross = p * BigInt(quantity)
  if (side === 'SELL' && cost > gross) return { error: 'Biaya tidak boleh melebihi nilai penjualan.' }
  return { quantity, gross, fee: cost, total: side === 'BUY' ? gross + cost : gross - cost }
}

// Shared financial result colors; important utilities keep table styles from overriding them.
export function profitColor(value) {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return 'text-(--muted)!'
  return Number(value) > 0 ? 'text-(--market-up)!' : Number(value) < 0 ? 'text-(--market-down)!' : 'text-(--ink)!'
}

export function lotsLabel(quantity) {
  const value = String(quantity ?? '').replace(/\.0+$/, '')
  if (!/^\d+$/.test(value)) return 'Belum tersedia'
  const shares = BigInt(value)
  const whole = new Intl.NumberFormat('id-ID').format(shares / 100n)
  const fraction = String(shares % 100n).padStart(2, '0').replace(/0+$/, '')
  return fraction ? `${whole},${fraction}` : whole
}
