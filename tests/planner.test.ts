import { describe, expect, it } from 'vitest'
import { aprOf, buildPlan, DEFAULT_APR, MAX_MONTHS, saveMonthsAfter, savingsAfterPayoff } from '~/utils/planner'
import { firstMoneyDate } from '~/utils/budget'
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
    const s = state([card('a', 100_000, 0)], 0, { startDate: '2027-03-10' })
    s.incomes = [{ id: 'x', name: 'Зарплата', amount: 50_000, day: 15 }]
    const plan = buildPlan(s, TODAY)
    expect(plan.months[0]!.available).toBe(0)
    expect(plan.months[1]!.available).toBe(0)
    expect(plan.months[2]!.schedule[0]!.date).toBe('2027-03-15')
  })

  it('в месяце первых денег считаются только доходы с этой даты', () => {
    // Первые деньги с 20 января: доход 6-го в январе ещё не идёт на погашение
    const s = state([card('a', 1_000_000, 0)], 0, { startDate: '2027-01-20' })
    s.incomes = [{ id: 'x', name: 'Аванс', amount: 126_000, day: 6 }, { id: 'y', name: 'Зарплата', amount: 85_000, day: 20 }]
    s.expenses = [{ id: 'e', name: 'Жильё', amount: 66_000, day: 8 }, { id: 'f', name: 'Продукты', amount: 65_000, day: 21 }]
    const [jan, feb] = buildPlan(s, TODAY).months
    expect(jan!.available).toBe(20_000)
    expect(jan!.schedule.map(x => x.date)).toEqual(['2027-01-20'])
    expect(feb!.available).toBe(80_000)
  })

  it('карта без долга в план не попадает', () => {
    const plan = buildPlan(state([card('a', 100_000, 0), card('empty', 0, 30)], 50_000), TODAY)
    expect(plan.months.flatMap(m => m.schedule).some(x => x.cardId === 'empty')).toBe(false)
  })
})

describe('несколько дней дохода', () => {
  // Доход 6-го — 126 000, 20-го — 85 000
  function twoIncomes() {
    const s = state([card('a', 1_000_000, 0, { nextDue: '2027-01-25' })], 0, { startDate: '' })
    s.incomes = [
      { id: 'x', name: 'Аванс', amount: 126_000, day: 6 },
      { id: 'y', name: 'Зарплата', amount: 85_000, day: 20 },
    ]
    // Траты после аванса и после зарплаты
    s.expenses = [{ id: 'e', name: 'Жильё', amount: 56_000, day: 8 }, { id: 'f', name: 'Продукты', amount: 55_000, day: 21 }]
    return s
  }

  it('каждый месяц — платёж с каждого дня дохода: его доход минус его траты', () => {
    // 126 000 − 56 000 = 70 000 с 6-го, 85 000 − 55 000 = 30 000 с 20-го
    const [early, late] = buildPlan(twoIncomes(), TODAY).months[0]!.schedule
    expect([early!.date, late!.date]).toEqual(['2027-01-06', '2027-01-20'])
    expect([early!.amount, late!.amount]).toEqual([70_000, 30_000])
  })

  it('у платежей с разных дней разные ключи — автозаполнение записывает каждый отдельно', () => {
    const keys = buildPlan(twoIncomes(), TODAY).months[0]!.schedule.map(x => x.key)
    expect(new Set(keys).size).toBe(2)
  })

  it('доход позже даты платежа — платёж к дате платежа', () => {
    const s = twoIncomes()
    s.cards[0]!.nextDue = '2027-01-15'
    expect(buildPlan(s, TODAY).months[0]!.schedule.map(x => x.date)).toEqual(['2027-01-06', '2027-01-15'])
  })
})

describe('сравнение «если отдавать больше»', () => {
  it('добавка к бюджету ускоряет погашение и не сдвигает даты платежей', () => {
    const s = state([card('a', 100_000, 30)], 20_000, { startDate: '' })
    s.incomes = [{ id: 'x', name: 'Зарплата', amount: 20_000, day: 10 }]
    const base = buildPlan(s, TODAY)
    const boosted = buildPlan(s, TODAY, { extraPerMonth: 10_000 })
    expect(boosted.payoffMonth! < base.payoffMonth!).toBe(true)
    expect(boosted.totalInterest).toBeLessThan(base.totalInterest)
    expect(boosted.firstMoney).toBe(base.firstMoney)
    expect(boosted.months[0]!.schedule[0]!.date).toBe(base.months[0]!.schedule[0]!.date)
  })
})

describe('накопления после погашения', () => {
  it('та же сумма каждый месяц до конца года погашения — в каждый день дохода своя часть', () => {
    // 100 000 при 50 000 в месяц без процентов — закрыто в феврале, остаётся 10 месяцев
    const plan = buildPlan(state([card('a', 100_000, 0)], 50_000), TODAY)
    const { monthly, months } = savingsAfterPayoff(plan, [{ day: 6, amount: 30_000 }, { day: 20, amount: 20_000 }])
    expect(monthly).toBe(50_000)
    expect(months).toHaveLength(10)
    expect(months[0]).toEqual({ month: '2027-03', deposits: [{ date: '2027-03-06', amount: 30_000 }, { date: '2027-03-20', amount: 20_000 }], total: 50_000 })
    expect(months.at(-1)!.total).toBe(500_000)
  })

  it('день дохода не выходит за конец месяца', () => {
    const plan = buildPlan(state([card('a', 100_000, 0)], 100_000), TODAY)
    expect(savingsAfterPayoff(plan, [{ day: 31, amount: 100_000 }]).months[0]!.deposits[0]!.date).toBe('2027-02-28')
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
