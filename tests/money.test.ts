import { describe, expect, it } from 'vitest'
import { calculateProfit, lineTotal } from '../src/lib/money'

describe('money calculations', () => {
  it('calculates gross and net profit from fixture rupee amounts in minor units', () => {
    expect(calculateProfit({ revenue: 2500000, costOfGoods: 1200000, discounts: 100000, deliveryCost: 50000, expenses: 200000 })).toEqual({
      revenue: 2500000,
      costOfGoods: 1200000,
      discounts: 100000,
      deliveryCost: 50000,
      expenses: 200000,
      grossProfit: 1150000,
      netProfit: 950000,
      margin: 38,
    })
  })

  it('returns a zero margin for a period with no revenue', () => {
    expect(calculateProfit({ revenue: 0, costOfGoods: 0, discounts: 0, deliveryCost: 0, expenses: 0 }).margin).toBe(0)
  })

  it('rejects fractional and negative currency values', () => {
    expect(() => calculateProfit({ revenue: 10.5, costOfGoods: 0, discounts: 0, deliveryCost: 0, expenses: 0 })).toThrow(RangeError)
    expect(() => calculateProfit({ revenue: -1, costOfGoods: 0, discounts: 0, deliveryCost: 0, expenses: 0 })).toThrow(RangeError)
  })

  it('multiplies line totals using safe integer arithmetic', () => {
    expect(lineTotal(129900, 3)).toBe(389700)
    expect(() => lineTotal(100, 0)).toThrow(RangeError)
    expect(() => lineTotal(Number.MAX_SAFE_INTEGER, 2)).toThrow(RangeError)
  })
})
