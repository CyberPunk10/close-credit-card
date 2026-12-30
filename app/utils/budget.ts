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

/** Округлить сумму соразмерно: десятки тысяч — до 10 000 ₽, тысячи — до 1 000 ₽, меньше — до 100 ₽ */
export function roundNice(v: number) {
  const a = Math.abs(v)
  const step = a >= 20_000 ? 10_000 : a >= 2_000 ? 1_000 : 100
  return Math.round(v / step) * step
}

/**
 * Сколько денег на погашение приносит каждый день дохода за месяц.
 * Траты и «оставлять себе» делятся между днями дохода поровну: каждая зарплата
 * закрывает свою часть месяца. Суммы круглые (roundNice), последняя забирает остаток —
 * в сумме ровно месячная сумма на погашение. extra — добавка сверх бюджета, по доле дохода
 */
export function incomeTranches(state: Pick<AppState, 'incomes' | 'expenses' | 'settings'>, extra = 0): { day: number, amount: number }[] {
  const byDay = new Map<number, number>()
  for (const x of paidIncomes(state.incomes)) byDay.set(x.day || 1, (byDay.get(x.day || 1) ?? 0) + Number(x.amount))
  const days = [...byDay].sort(([a], [b]) => a - b)
  const { income, expenses, reserve, free } = budgetOf(state)
  const total = free + extra
  if (!days.length || total <= 0) return days.map(([day]) => ({ day, amount: 0 }))

  // Доход дня минус его доля трат; день «в минусе» берёт недостающее у остальных пропорционально
  const cost = (expenses + reserve) / days.length
  const raw = days.map(([, amount]) => amount - cost + extra * amount / income)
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
