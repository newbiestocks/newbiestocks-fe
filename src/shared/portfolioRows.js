import { moneyString, moneyUnits } from './tradeAmounts.js'

export function completePortfolioLots(row, positions, transactions) {
  const effective = transactions.filter(transaction => !transaction.reversal_of && !transaction.reversed_by)
  const total = side => String(effective.filter(transaction => transaction.side === side).reduce((sum, transaction) => sum + BigInt(transaction.quantity), 0n))
  return {
    ...row,
    bought_quantity: row.bought_quantity === undefined ? total('BUY') : row.bought_quantity,
    sold_quantity: row.sold_quantity === undefined ? total('SELL') : row.sold_quantity,
    remaining_quantity: row.remaining_quantity === undefined ? String(positions.reduce((sum, position) => sum + BigInt(position.quantity), 0n)) : row.remaining_quantity,
  }
}

function ratio(amount, divisor) {
  const absolute = amount < 0n ? -amount : amount
  const rounded = (absolute + divisor / 2n) / divisor
  return `${amount < 0n && rounded !== 0n ? '-' : ''}${moneyString(rounded)}`
}

// Older list responses can be completed from the owner's existing positions.
export function completePortfolioRow(row, positions) {
  const active = positions.filter(position => Number(position.quantity) > 0)
  const quantity = active.reduce((total, position) => total + BigInt(position.quantity), 0n)
  const cost = moneyUnits(row.invested_cost)
  const value = moneyUnits(row.market_value)
  const single = active.length === 1 && quantity > 0n
  return {
    ...row,
    total_quantity: row.total_quantity === undefined ? String(quantity) : row.total_quantity,
    position_count: row.position_count === undefined ? active.length : row.position_count,
    average_buy_price: row.average_buy_price === undefined ? (single && cost != null ? ratio(cost, quantity) : null) : row.average_buy_price,
    closing_price: row.closing_price === undefined ? (single && value != null ? ratio(value, quantity) : null) : row.closing_price,
    unrealized_pnl_percent: row.unrealized_pnl_percent === undefined ? (value != null && cost > 0n ? ratio((value - cost) * 10000n, cost) : null) : row.unrealized_pnl_percent,
  }
}
