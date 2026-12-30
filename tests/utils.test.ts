import { describe, expect, it } from 'vitest'
import { autoFirstMoneyDate, budgetOf, firstIncomeDay, incomeTranches, roundNice } from '~/utils/budget'
import { parseSteps, stepsToText } from '~/utils/cheatSheet'
import { debtDelta, diffFromPlan } from '~/utils/journal'
import { moveItem } from '~/utils/list'
import { state } from './helpers'

describe('бюджет', () => {
  it('на погашение = доход − траты − «оставлять себе»', () => {
    const s = state([], 100_000, { reserve: 5_000 })
    s.expenses = [{ id: 'e', name: 'Жильё', amount: 40_000, day: 1 }]
    expect(budgetOf(s)).toEqual({ income: 100_000, expenses: 40_000, reserve: 5_000, free: 55_000 })
  })

  it('день первого дохода — самый ранний из доходов с суммой', () => {
    expect(firstIncomeDay([{ id: 'a', name: '', amount: 1, day: 25 }, { id: 'b', name: '', amount: 1, day: 10 }, { id: 'c', name: '', amount: 0, day: 2 }])).toBe(10)
    expect(firstIncomeDay([])).toBeNull()
  })

  it('первые деньги по умолчанию — ближайший день дохода, без доходов — сегодня', () => {
    const jan12 = new Date(2027, 0, 12)
    expect(autoFirstMoneyDate([{ id: 'a', name: '', amount: 1, day: 10 }], jan12)).toBe('2027-02-10')
    expect(autoFirstMoneyDate([], jan12)).toBe('2027-01-12')
  })
})

describe('деньги по дням дохода', () => {
  function budget(incomes: [number, number][], expenses: number, reserve = 0) {
    const s = state([], 0, { reserve })
    s.incomes = incomes.map(([day, amount], i) => ({ id: String(i), name: '', amount, day }))
    s.expenses = [{ id: 'e', name: '', amount: expenses, day: 1 }]
    return s
  }

  it('траты делятся между днями дохода поровну, каждый день даёт свой остаток', () => {
    // 126 000 и 85 000, траты 131 000 пополам: 60 500 → 60 000 и остаток 20 000
    expect(incomeTranches(budget([[6, 126_000], [20, 85_000]], 131_000))).toEqual([{ day: 6, amount: 60_000 }, { day: 20, amount: 20_000 }])
  })

  it('в сумме ровно месячная сумма на погашение, остаток — в последний день', () => {
    const t = incomeTranches(budget([[6, 126_000], [20, 85_000]], 130_012))
    expect(t.reduce((s, x) => s + x.amount, 0)).toBe(80_988)
    expect(t[0]!.amount % 10_000).toBe(0)
  })

  it('день, которому не хватает на свою половину трат, берёт недостающее у других', () => {
    // 150 000 и 20 000, траты 100 000: второй день −30 000 → первый 100 000 − 30 000
    expect(incomeTranches(budget([[5, 150_000], [20, 20_000]], 100_000))).toEqual([{ day: 5, amount: 70_000 }, { day: 20, amount: 0 }])
  })

  it('доходы одного дня складываются', () => {
    expect(incomeTranches(budget([[10, 50_000], [10, 30_000]], 20_000))).toEqual([{ day: 10, amount: 60_000 }])
  })

  it('округление в три шкалы: десятки тысяч, тысячи, сотни', () => {
    expect(roundNice(63_298)).toBe(60_000)
    expect(roundNice(4_380)).toBe(4_000)
    expect(roundNice(1_249)).toBe(1_200)
  })
})

describe('шпаргалка', () => {
  it('пронумерованные подряд строки становятся шагами, строки без номера продолжают шаг', () => {
    expect(parseSteps('1. Перевожу\n2) Гашу\nдо 20 числа')?.map(s => s.text)).toEqual(['Перевожу', 'Гашу\nдо 20 числа'])
  })

  it('без нумерации или с пропуском номера — не шаги', () => {
    expect(parseSteps('просто текст')).toBeNull()
    expect(parseSteps('1. раз\n3. три')).toBeNull()
  })

  it('шаги обратно в текст — с номерами по порядку', () => {
    expect(stepsToText([{ id: 'a', text: 'раз' }, { id: 'b', text: 'два' }])).toBe('1. раз\n2. два')
  })
})

describe('записи истории', () => {
  it('платёж уменьшает долг, проценты и начисления — увеличивают', () => {
    expect(debtDelta({ type: 'payment', amount: 100 })).toBe(-100)
    expect(debtDelta({ type: 'interest', amount: 100 })).toBe(100)
    expect(debtDelta({ type: 'charge', amount: 100 })).toBe(100)
  })

  it('разница с планом: null, если плана нет или совпало', () => {
    expect(diffFromPlan(5000, 6000)).toBe(-1000)
    expect(diffFromPlan(5000, 5000)).toBeNull()
    expect(diffFromPlan(5000, undefined)).toBeNull()
  })
})

describe('перестановка в списке', () => {
  it('сдвигает элемент и не выходит за края', () => {
    const list = ['a', 'b', 'c']
    moveItem(list, 0, 1)
    expect(list).toEqual(['b', 'a', 'c'])
    moveItem(list, 2, 1)
    expect(list).toEqual(['b', 'a', 'c'])
  })
})
