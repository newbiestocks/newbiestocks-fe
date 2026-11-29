import { moneyUnits, moneyString } from './tradeAmounts.js'
const decimal = (value, label, digits = 16, zero = false) => {
  const text = String(value ?? '').trim().replace(',', '.')
  const match = text.match(/^(\d+)(?:\.(\d{1,2}))?$/)
  const units = match ? moneyUnits(text) : null
  if (units == null || (!zero && units === 0n) || match[1].replace(/^0+/, '').length > digits) throw Error(`${label}: masukkan nominal positif tanpa pemisah ribuan, maksimal 2 desimal.`)
  return moneyString(units)
}
const integer = (value, label, min, max) => {
  const text = String(value ?? '').trim(), number = Number(text)
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(number) || number < min || number > max) throw Error(`${label}: masukkan bilangan bulat antara ${min} dan ${max}.`)
  return number
}
export const paperDefaults = () => ({ name: '', initial_cash: '100000000', buy_fee: '0.15', sell_fee: '0.25', slippage: '0.1', risk_fraction: '1', max_portfolio_risk: '2', max_allocation: '20', lot_size: '100', max_positions: '5' })
export const orderDefaults = () => ({ symbol: '', side: 'BUY', lots: '1', reference_price: '', stop_price: '', liquid_shares: '' })
export function paperAccountPayload(form) {
  const name = form.name.trim()
  if (!name || name.length > 80) throw Error('Nama akun wajib diisi, maksimal 80 karakter.')
  const payload = { name, initial_cash: decimal(form.initial_cash, 'Saldo virtual awal', 22), lot_size: integer(form.lot_size, 'Saham per lot', 1, 1000000), max_positions: integer(form.max_positions, 'Maksimum saham berbeda', 1, 100) }
  for (const key of ['buy_fee', 'sell_fee', 'slippage', 'risk_fraction', 'max_portfolio_risk', 'max_allocation']) {
    const positive = ['risk_fraction', 'max_portfolio_risk', 'max_allocation'].includes(key)
    const match = String(form[key]).trim().replace(',', '.').match(/^(\d{1,3})(?:\.(\d{1,4}))?$/)
    const units = match ? BigInt(match[1]) * 10000n + BigInt((match[2] || '').padEnd(4, '0')) : null
    if (units == null || (positive ? units <= 0n || units > 1000000n : units >= 1000000n)) throw Error('Persentase batas harus lebih dari 0 hingga 100%; biaya/selisih harga dari 0 hingga kurang dari 100%. Maksimal 4 desimal.')
    payload[key] = `${units / 1000000n}.${String(units % 1000000n).padStart(6, '0')}`
  }
  return payload
}
export function paperOrderPayload(input, account) {
  const symbol = input.symbol.trim().toUpperCase()
  if (!/^[A-Z0-9]{1,12}$/.test(symbol)) throw Error('Kode saham tidak valid.')
  if (!['BUY', 'SELL'].includes(input.side)) throw Error('Pilih beli atau jual.')
  const lots = integer(input.lots, 'Jumlah lot', 1, 1000000000)
  const quantity = lots * account.lot_size
  if (!Number.isSafeInteger(quantity) || quantity > 1000000000) throw Error('Jumlah saham terlalu besar.')
  const reference_price = decimal(input.reference_price, 'Harga beli/jual')
  const liquid_shares = integer(input.liquid_shares, 'Batas jumlah saham', 0, 1000000000000)
  if (quantity > liquid_shares) throw Error('Jumlah saham melebihi batas yang kamu masukkan.')
  let stop_price = null
  if (input.side === 'BUY') {
    stop_price = decimal(input.stop_price, 'Harga batas rugi')
    if (moneyUnits(stop_price) >= moneyUnits(reference_price)) throw Error('Harga batas rugi harus lebih rendah dari harga beli.')
  } else if (quantity > Number(account.positions.find(row => row.symbol === symbol)?.quantity || 0)) throw Error('Jumlah lot yang dijual melebihi saham yang dimiliki.')
  return { symbol, side: input.side, quantity, reference_price, stop_price, liquid_shares }
}
