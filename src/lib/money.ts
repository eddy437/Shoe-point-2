export type ProfitInput = {
  revenue: number
  costOfGoods: number
  discounts: number
  deliveryCost: number
  expenses: number
}

export type ProfitReport = ProfitInput & {
  grossProfit: number
  netProfit: number
  margin: number
}

export function calculateProfit(input: ProfitInput): ProfitReport {
  const values = Object.values(input)
  if (values.some((value) => !Number.isSafeInteger(value) || value < 0)) {
    throw new RangeError('Profit inputs must be non-negative safe integers in minor currency units')
  }
  const grossProfit = input.revenue - input.costOfGoods - input.discounts - input.deliveryCost
  const netProfit = grossProfit - input.expenses
  return {
    ...input,
    grossProfit,
    netProfit,
    margin: input.revenue === 0 ? 0 : Math.round((netProfit / input.revenue) * 10000) / 100,
  }
}

export function lineTotal(unitPrice: number, quantity: number): number {
  if (!Number.isSafeInteger(unitPrice) || unitPrice < 0 || !Number.isSafeInteger(quantity) || quantity < 1) {
    throw new RangeError('Price and quantity must be valid non-negative integers')
  }
  const total = unitPrice * quantity
  if (!Number.isSafeInteger(total)) throw new RangeError('Line total exceeds the supported range')
  return total
}
