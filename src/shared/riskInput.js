import { moneyUnits, moneyString } from './tradeAmounts.js'

export const riskDefaults = () => ({ equity: '', cash: '', entry: '', stop: '', risk_percent: '1', allocation_percent: '20', buy_fee_percent: '0.15', sell_fee_percent: '0.25', slippage_percent: '0.1', lot_size: '100', max_liquid_shares: '' })

// No grouping separators: accept a dot or comma as the decimal separator.
export function riskPayload(input) {
  const errors = {}, payload = {}
  for (const [key, label, digits, allowZero] of [
    ['equity', 'Ekuitas', 18, false], ['cash', 'Kas tersedia', 18, true],
    ['entry', 'Harga masuk', 16, false], ['stop', 'Stop loss', 16, false],
  ]) {
    const text = String(input[key] ?? '').trim().replace(',', '.')
    const match = text.match(/^(\d+)(?:\.(\d{1,2}))?$/)
    const amount = match ? moneyUnits(text) : null
    if (amount == null || (amount === 0n && !allowZero) || (match && match[1].replace(/^0+/, '').length > digits)) {
      errors[key] = `${label} harus ${allowZero ? 'nol atau positif' : 'positif'}, maksimal ${digits} digit sebelum desimal dan 2 desimal.`
    } else payload[key] = moneyString(amount)
  }
  if (!errors.entry && !errors.stop && moneyUnits(payload.stop) >= moneyUnits(payload.entry)) errors.stop = 'Stop loss harus lebih rendah dari harga masuk.'
  for (const [key, target, label, positive] of [
    ['risk_percent', 'risk_fraction', 'Risiko per transaksi', true],
    ['allocation_percent', 'max_allocation_fraction', 'Batas alokasi', true],
    ['buy_fee_percent', 'buy_fee_fraction', 'Fee beli', false],
    ['sell_fee_percent', 'sell_fee_fraction', 'Fee jual', false],
    ['slippage_percent', 'slippage_fraction', 'Slippage', false],
  ]) {
    const match = String(input[key] ?? '').trim().replace(',', '.').match(/^(\d{1,3})(?:\.(\d{1,4}))?$/)
    const units = match ? BigInt(match[1]) * 10000n + BigInt((match[2] || '').padEnd(4, '0')) : null
    if (units == null || (positive ? units <= 0n || units > 1000000n : units >= 1000000n)) {
      errors[key] = `${label} harus ${positive ? 'lebih dari 0% hingga 100%' : '0% hingga kurang dari 100%'}, maksimal 4 desimal.`
    } else payload[target] = `${units / 1000000n}.${String(units % 1000000n).padStart(6, '0')}`
  }
  for (const [key, label, min, max] of [
    ['lot_size', 'Saham per lot', 1, 1000000], ['max_liquid_shares', 'Batas likuiditas', 0, 1000000000000],
  ]) {
    const text = String(input[key] ?? '').trim()
    const value = /^\d+$/.test(text) ? Number(text) : NaN
    if (!Number.isSafeInteger(value) || value < min || value > max) errors[key] = `${label} harus bilangan bulat antara ${min} dan ${max}.`
    else payload[key] = value
  }
  return { payload: Object.keys(errors).length ? null : payload, errors }
}
