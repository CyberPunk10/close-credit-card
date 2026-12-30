import type { AppState, Flow } from './types'
import { isoDate, nextDayOfMonth } from './format'

export const sumAmounts = (xs: { amount: number }[]) => xs.reduce((s, x) => s + (Number(x.amount) || 0), 0)

/** Доход − траты − «оставлять себе» = сколько каждый месяц уходит на карты */
export function budgetOf(state: Pick<AppState, 'incomes' | 'expenses' | 'settings'>) {
  const income = sumAmounts(state.incomes)
  const expenses = sumAmounts(state.expenses)
  const reserve = Math.max(0, Number(state.settings.reserve) || 0)
  return { income, expenses, reserve, free: income - expenses - reserve }
}

const paidIncomes = (incomes: Flow[]) => incomes.filter(x => Number(x.amount) > 0)

/** Самое раннее число месяца, когда приходит доход; null — доходов нет */
export function firstIncomeDay(incomes: Flow[]): number | null {
  const days = paidIncomes(incomes).map(x => x.day || 1)
  return days.length ? Math.min(...days) : null
}

/** Ближайший день дохода (сегодня или позже); без доходов — сегодня */
export function autoFirstMoneyDate(incomes: Flow[], today = new Date()) {
  const days = paidIncomes(incomes).map(x => x.day || 1)
  return days.length ? days.map(d => nextDayOfMonth(d, today)).sort()[0]! : isoDate(today)
}

/** Когда появятся первые деньги на погашение: из настроек или ближайший день дохода */
export function firstMoneyDate(state: Pick<AppState, 'incomes' | 'settings'>, today = new Date()) {
  if (state.settings.startDate) return { date: state.settings.startDate, manual: true }
  return { date: autoFirstMoneyDate(state.incomes, today), manual: false }
}

/**
 * Округлить сумму соразмерно: до 10 000, 1 000 или 100 ₽ — самым крупным шагом,
 * при котором сумма сдвигается не больше чем на 10% (63 298 → 60 000, 25 750 → 26 000, 1 249 → 1 200)
 */
export function roundNice(v: number) {
  for (const step of [10_000, 1_000]) {
    const r = Math.round(v / step) * step
    if (r !== 0 && Math.abs(r - v) <= Math.abs(v) * 0.1) return r
  }
  return Math.round(v / 100) * 100
}

/**
 * Сколько денег на погашение приносит каждый день дохода за месяц.
 * Каждая трата относится к доходу, после которого она наступает: доход закрывает траты
 * до следующего дохода (траты раньше первого дохода — с последнего дохода прошлого месяца).
 * «Оставлять себе» делится поровну. Суммы круглые (roundNice), последняя забирает остаток —
 * в сумме ровно месячная сумма на погашение. extra — добавка сверх бюджета, по доле дохода
 */
export function incomeTranches(state: Pick<AppState, 'incomes' | 'expenses' | 'settings'>, extra = 0): { day: number, amount: number }[] {
  const byDay = new Map<number, number>()
  for (const x of paidIncomes(state.incomes)) byDay.set(x.day || 1, (byDay.get(x.day || 1) ?? 0) + Number(x.amount))
  const days = [...byDay].sort(([a], [b]) => a - b)
  const { income, reserve, free } = budgetOf(state)
  const total = free + extra
  if (!days.length || total <= 0) return days.map(([day]) => ({ day, amount: 0 }))

  // К какому доходу относится трата: последний доход не позже её числа, иначе — последний доход месяца
  const costs = days.map(() => reserve / days.length)
  for (const e of state.expenses) {
    const day = e.day || 1
    let k = days.length - 1
    for (let j = 0; j < days.length; j++) if (days[j]![0] <= day) k = j
    costs[k]! += Number(e.amount) || 0
  }

  // Доход дня минус его траты; день «в минусе» берёт недостающее у остальных пропорционально
  const raw = days.map(([, amount], i) => amount - costs[i]! + extra * amount / income)
  const deficit = raw.reduce((s, x) => s + Math.min(0, x), 0)
  const plus = raw.reduce((s, x) => s + Math.max(0, x), 0)
  const fair = raw.map(x => (x <= 0 ? 0 : x + deficit * x / plus))

  let rest = Math.round(total)
  return days.map(([day], i) => {
    const amount = i === days.length - 1 ? rest : Math.min(rest, Math.max(0, roundNice(fair[i]!)))
    rest -= amount
    return { day, amount }
  })
}
