import { describe, expect, it } from 'vitest'
import { aprOf, buildPlan, DEFAULT_APR, firstMoneyDate, MAX_MONTHS, saveMonthsAfter } from '~/utils/planner'
import { card, state, TODAY } from './helpers'

describe('buildPlan', () => {
  it('без процентов: долг делится на ежемесячные платежи', () => {
    const plan = buildPlan(state([card('a', 100_000, 0)], 50_000), TODAY)
    expect(plan.payoffMonth).toBe('2027-02')
    expect(plan.totalInterest).toBe(0)
    expect(plan.months.map(m => m.totalEnd)).toEqual([50_000, 0])
  })

  it('проценты месяца — от долга на начало месяца по годовой ставке', () => {
    const plan = buildPlan(state([card('a', 100_000, 12)], 50_000), TODAY)
    // 100 000 × 12% / 12 = 1 000 ₽ за январь
    expect(plan.months[0]!.interest).toBe(1_000)
    expect(plan.months[0]!.totalEnd).toBe(100_000 + 1_000 - 50_000)
    expect(plan.payoffMonth).toBe('2027-03')
  })

  it('в каждом месяце долг на конец = на начало + проценты − платежи', () => {
    const plan = buildPlan(state([card('hi', 50_000, 40), card('lo', 30_000, 10)], 20_000), TODAY)
    for (const m of plan.months) {
      const paid = m.schedule.reduce((s, x) => s + x.amount, 0)
      expect(m.totalEnd).toBe(m.totalStart + m.interest - paid)
    }
  })

  it('платежи по плану не превышают денег на погашение в месяце', () => {
    const plan = buildPlan(state([card('hi', 50_000, 40), card('lo', 30_000, 10)], 20_000), TODAY)
    for (const m of plan.months) {
      expect(m.schedule.reduce((s, x) => s + x.amount, 0)).toBeLessThanOrEqual(m.available)
    }
  })

  it('«сначала дорогие»: свободные деньги идут на карту с большей ставкой', () => {
    const plan = buildPlan(state([card('hi', 50_000, 40), card('lo', 30_000, 10)], 20_000), TODAY)
    expect(plan.months[0]!.cards.hi!.pay).toBe(20_000)
    expect(plan.months[0]!.cards.lo!.pay).toBe(0)
  })

  it('«сначала маленькие»: свободные деньги идут на карту с меньшим долгом', () => {
    const plan = buildPlan(state([card('hi', 50_000, 40), card('lo', 30_000, 10)], 20_000, { strategy: 'snowball' }), TODAY)
    expect(plan.months[0]!.cards.lo!.pay).toBe(20_000)
    expect(plan.months[0]!.cards.hi!.pay).toBe(0)
  })

  it('«сначала дорогие» выходит не дороже по процентам, чем «сначала маленькие»', () => {
    const cards = () => [card('hi', 50_000, 40), card('lo', 30_000, 10)]
    const avalanche = buildPlan(state(cards(), 20_000), TODAY)
    const snowball = buildPlan(state(cards(), 20_000, { strategy: 'snowball' }), TODAY)
    expect(avalanche.totalInterest).toBeLessThanOrEqual(snowball.totalInterest)
  })

  it('если денег не хватает даже на проценты, дата погашения не находится', () => {
    // 1 000 000 × 60% / 12 = 50 000 ₽ процентов в месяц при 1 000 ₽ на погашение
    const plan = buildPlan(state([card('a', 1_000_000, 60)], 1_000), TODAY)
    expect(plan.payoffMonth).toBeNull()
    expect(plan.months).toHaveLength(MAX_MONTHS)
  })

  it('до даты первых денег план ничего не платит', () => {
    const plan = buildPlan(state([card('a', 100_000, 0)], 50_000, { startDate: '2027-03-10' }), TODAY)
    expect(plan.months[0]!.available).toBe(0)
    expect(plan.months[1]!.available).toBe(0)
    expect(plan.months[2]!.schedule[0]!.date).toBe('2027-03-10')
  })

  it('карта без долга в план не попадает', () => {
    const plan = buildPlan(state([card('a', 100_000, 0), card('empty', 0, 30)], 50_000), TODAY)
    expect(plan.months.flatMap(m => m.schedule).some(x => x.cardId === 'empty')).toBe(false)
  })
})

describe('вспомогательные расчёты', () => {
  it('ставка не указана — берём типичную для кредиток', () => {
    expect(aprOf(card('a', 1, null))).toBe(DEFAULT_APR)
    expect(aprOf(card('a', 1, 0))).toBe(0)
    expect(aprOf(card('a', 1, 29.9))).toBe(29.9)
  })

  it('накопления после погашения показываем до конца того же года', () => {
    expect(saveMonthsAfter('2027-10')).toBe(2)
    expect(saveMonthsAfter('2027-12')).toBe(0)
  })

  it('первые деньги: дата из настроек важнее дня дохода', () => {
    expect(firstMoneyDate(state([], 10_000, { startDate: '2027-02-15' }), TODAY)).toEqual({ date: '2027-02-15', manual: true })
  })

  it('первые деньги: без даты в настройках — ближайший день дохода', () => {
    const s = state([], 10_000, { startDate: '' })
    s.incomes = [{ id: 'x', name: 'Зарплата', amount: 10_000, day: 10 }]
    expect(firstMoneyDate(s, TODAY)).toEqual({ date: '2027-01-10', manual: false })
  })
})
