import type { AppState, Card, Strategy } from './types'
import { addMonths, dayMonth, isoDate, monthEnd, monthsBetween, pad, rub, ym } from './format'
import { budgetOf, firstIncomeDay, firstMoneyDate, incomeTranches } from './budget'

export interface CardMonth {
  /** Долг на начало месяца */
  start: number
  interest: number
  /** Минимальный платёж за месяц */
  min: number
  /** Сколько нужно внести в этом месяце, чтобы не было процентов; 0 — не требуется или не известно */
  graceNeed: number
  /** Беспроцентный платёж внесён — процентов за месяц нет */
  graceOk: boolean
  /** Уже внесено в этом месяце (из истории, только текущий месяц) */
  done: number
  /** Сколько ещё заплатить по плану */
  pay: number
  /** Проценты и начисления, уже записанные в этом месяце (только текущий месяц) */
  charged: number
  end: number
}

/** Действие плана с конкретной датой */
export interface ScheduledItem {
  /** Устойчивый ключ: по нему автозаполнение не записывает одно действие дважды */
  key: string
  date: string
  kind: 'payment'
  /** Какую карту гасим */
  cardId: string
  amount: number
  /** До какой даты платёж (дата платежа по карте) */
  due: string
  /** Этот платёж закрывает беспроцентный — процентов не будет */
  grace: boolean
}

export interface MonthPlan {
  month: string
  income: number
  expenses: number
  reserve: number
  /** Доход − траты − резерв */
  free: number
  /** Сколько денег на погашение есть именно в этом месяце (до первых денег — 0) */
  available: number
  cards: Record<string, CardMonth>
  /** Что и в какой день делать, по возрастанию даты */
  schedule: ScheduledItem[]
  interest: number
  totalStart: number
  totalEnd: number
  /** Деньги, которые остались после погашения всего */
  leftover: number
  warnings: string[]
  /** Карты, по которым в этом месяце срывается беспроцентный период: чего не хватило и во что обойдётся */
  graceLost: { cardId: string, short: number, interest: number, apr: number }[]
  /** Режим «держу льготу перекладыванием»: сколько платежа для беспроцентного периода закрыть с других карт */
  graceCover: { cardId: string, need: number, fromIncome: number, fromOther: number, due: string }[]
}

export interface PlanResult {
  start: string
  /** С какой даты есть деньги на погашение */
  firstMoney: string
  /** Дата взята из настроек, а не посчитана по дню дохода */
  firstMoneyManual: boolean
  months: MonthPlan[]
  payoffMonth: string | null
  startDebt: number
  totalInterest: number
}

/** Если ставка не указана, считаем типичную для кредиток — лучше переоценить проценты, чем недооценить */
export const DEFAULT_APR = 65
/** Дальше 10 лет не считаем: если долг за это время не закрывается, план так и скажет */
export const MAX_MONTHS = 120

/** Сколько месяцев накоплений показывать после погашения: до конца года погашения */
export const saveMonthsAfter = (payoffMonth: string) => 12 - Number(payoffMonth.slice(5, 7))
const isBlank = (v: unknown) => v === null || v === undefined || v === ''

export const aprOf = (c: Card) => (isBlank(c.apr) ? DEFAULT_APR : Math.max(0, Number(c.apr) || 0))
const amount = (v: unknown) => (isBlank(v) ? 0 : Math.max(0, Math.round(Number(v) || 0)))

const total = (d: Record<string, number>) => Object.values(d).reduce((s, x) => s + x, 0)

function payOrder(cards: Card[], debt: Record<string, number>, strategy: Strategy) {
  const list = cards.filter(c => debt[c.id]! > 0)
  if (strategy === 'avalanche') return list.sort((a, b) => aprOf(b) - aprOf(a) || debt[a.id]! - debt[b.id]!)
  if (strategy === 'snowball') return list.sort((a, b) => debt[a.id]! - debt[b.id]!)
  return list
}

export interface PlanOptions {
  /** Сколько сверх бюджета отдавать по картам каждый месяц — для сравнения «а если больше» */
  extraPerMonth?: number
}

export function buildPlan(state: AppState, today = new Date(), options: PlanOptions = {}): PlanResult {
  const { incomes, settings, journal, cards } = state
  const start = ym(today)
  const refDate = isoDate(today)
  // Без даты платежа по карте платим в день первого дохода
  const firstIncome = firstIncomeDay(incomes) ?? 1
  // Сколько денег на погашение приносит каждый день дохода
  const tranches = incomeTranches(state, options.extraPerMonth)

  const debt: Record<string, number> = {}
  for (const c of cards) debt[c.id] = Math.max(0, Math.round(c.debt))

  const { income, expenses: exp, reserve } = budgetOf(state)
  const free = income - exp - reserve + (options.extraPerMonth ?? 0)
  // До первых денег платить нечем: месяцы раньше — без денег, в месяце первых денег платим не раньше этой даты
  const fm = firstMoneyDate(state, today)
  const firstMoney = fm.date < refDate ? refDate : fm.date
  const moneyOffset = Math.max(0, monthsBetween(start, firstMoney.slice(0, 7)))

  // Что уже сделано в текущем месяце — чтобы не планировать эти деньги второй раз,
  // и чтобы показать честный долг на начало месяца
  const doneByCard: Record<string, number> = {}
  const chargedByCard: Record<string, number> = {}
  for (const j of journal) {
    if (!j.date.startsWith(start)) continue
    const into = j.type === 'payment' ? doneByCard : chargedByCard
    into[j.cardId] = (into[j.cardId] || 0) + j.amount
  }

  // Платёжный календарь карты: число платежа и в каком месяце плана ближайший платёж
  const dueDay: Record<string, number> = {}
  const dueOffset: Record<string, number> = {}
  // Беспроцентный период: действует, пока успеваем вносить нужную сумму
  const graceActive: Record<string, boolean> = {}
  // Сколько уже внесено в счёт ближайшего беспроцентного платежа до месяца его даты
  const towardGrace: Record<string, number> = {}
  for (const c of cards) {
    dueDay[c.id] = c.nextDue ? Number(c.nextDue.slice(8)) : firstIncome
    dueOffset[c.id] = c.nextDue ? Math.max(0, monthsBetween(start, c.nextDue.slice(0, 7))) : 0
    graceActive[c.id] = amount(c.gracePayment) > 0
    towardGrace[c.id] = 0
  }

  const result: PlanResult = {
    start,
    firstMoney,
    firstMoneyManual: fm.manual,
    months: [],
    payoffMonth: null,
    startDebt: total(debt),
    totalInterest: 0,
  }
  if (result.startDebt <= 0) {
    result.payoffMonth = start
    return result
  }

  for (let i = 0; i < MAX_MONTHS; i++) {
    const month = addMonths(start, i)
    const mEnd = monthEnd(month)
    const lastDayNum = Number(mEnd.slice(8))
    const warnings: string[] = []
    const cm: Record<string, CardMonth> = {}
    let totalStart = 0
    let interest = 0
    const first = i === 0
    const graceLost: MonthPlan['graceLost'] = []
    const graceCover: MonthPlan['graceCover'] = []

    for (const c of cards) {
      const s = debt[c.id]!
      const done = first ? doneByCard[c.id] || 0 : 0
      const charged = first ? chargedByCard[c.id] || 0 : 0
      // Долг на начало месяца: текущий минус то, что уже произошло в этом месяце
      const monthStartDebt = Math.max(0, s + done - charged)
      totalStart += monthStartDebt
      // Сколько внести в этом месяце, чтобы не было процентов:
      // в месяц ближайшего платежа — сумму из графика минус внесённое заранее,
      // дальше (если новых покупок нет) — весь долг на начало месяца
      let graceNeed = 0
      if (graceActive[c.id] && i >= dueOffset[c.id]!) {
        graceNeed = i === dueOffset[c.id]
          ? Math.max(0, Math.min(monthStartDebt, amount(c.gracePayment)) - towardGrace[c.id]!)
          : monthStartDebt
      }
      cm[c.id] = { start: monthStartDebt, interest: 0, min: 0, graceNeed, graceOk: false, done, pay: 0, charged, end: 0 }
    }

    // Деньги месяца — части дней дохода. До первых денег их нет; в месяце первых денег — только
    // доходы с этой даты. Уже внесённое в этом месяце вычитаем из самых ранних частей
    const parts = i < moneyOffset
      ? []
      : tranches.filter(t => i > moneyOffset || t.day >= Number(firstMoney.slice(8))).map(t => ({ day: t.day, left: t.amount }))
    let spent = first ? total(doneByCard) : 0
    for (const part of parts) {
      const take = Math.min(spent, part.left)
      part.left -= take
      spent -= take
    }
    let cash = parts.reduce((s, p) => s + p.left, 0)
    const available = cash
    if (free <= 0 && first) warnings.push('Траты и резерв не меньше дохода — на погашение ничего не остаётся.')

    const pay = (id: string, sum: number) => {
      const a = Math.min(sum, cash, debt[id]!)
      if (a <= 0) return
      debt[id]! -= a
      cm[id]!.pay += a
      cash -= a
    }
    const paid = (id: string) => cm[id]!.done + cm[id]!.pay

    // 1. Минимальные платежи — с месяца ближайшего платежа
    let shortfall = 0
    for (const c of cards) {
      if (debt[c.id]! <= 0 || i < dueOffset[c.id]!) continue
      const min = Math.min(cm[c.id]!.start, amount(c.minPayment))
      if (min <= 0) continue
      cm[c.id]!.min = min
      const need = Math.max(0, min - paid(c.id))
      if (need > cash) shortfall += need - cash
      pay(c.id, need)
    }
    if (shortfall > 0) {
      warnings.push(i < moneyOffset
        ? `До ${dayMonth(firstMoney)} денег на погашение нет — минимальные платежи на ${rub(shortfall)} в этом месяце оплатить нечем. Если можете, внесите их из других денег: пропуск — это штраф.`
        : `Не хватает ${rub(shortfall)} на минимальные платежи. Сократите траты или резерв на шаге «Доходы и траты».`)
    }

    // 2. Беспроцентные платежи — целиком, если хватает денег: начиная с меньших
    const graceCards = cards
      .filter(c => cm[c.id]!.graceNeed > 0)
      .sort((a, b) => (cm[a.id]!.graceNeed - paid(a.id)) - (cm[b.id]!.graceNeed - paid(b.id)))
    for (const c of graceCards) {
      const rest = cm[c.id]!.graceNeed - paid(c.id)
      if (rest <= cash) pay(c.id, rest)
    }

    // 3. Всё остальное — по выбранному порядку
    for (const c of payOrder(cards, debt, settings.strategy)) pay(c.id, debt[c.id]!)

    // 4. Проценты за месяц: нет, если беспроцентный период держится
    for (const c of cards) {
      const row = cm[c.id]!
      const s = row.start
      if (graceActive[c.id] && i < dueOffset[c.id]!) {
        // До даты ближайшего платежа — без процентов, платежи идут в его счёт
        towardGrace[c.id]! += paid(c.id)
        row.graceOk = true
      }
      else if (graceActive[c.id] && paid(c.id) >= row.graceNeed) {
        row.graceOk = true
      }
      else if (graceActive[c.id] && settings.keepGrace) {
        // Льготу держим перекладыванием: недостающее закрывается с других карт, процентов нет
        const due = i === dueOffset[c.id] && c.nextDue ? c.nextDue : `${month}-${pad(Math.min(dueDay[c.id]!, lastDayNum))}`
        graceCover.push({ cardId: c.id, need: row.graceNeed, fromIncome: paid(c.id), fromOther: row.graceNeed - paid(c.id), due })
        row.graceOk = true
      }
      else if (graceActive[c.id]) {
        graceActive[c.id] = false
        graceLost.push({ cardId: c.id, short: row.graceNeed - paid(c.id), interest: Math.round(s * aprOf(c) / 1200), apr: aprOf(c) })
      }
      if (!row.graceOk && s > 0) {
        const int = Math.round(s * aprOf(c) / 1200)
        row.interest = int
        debt[c.id]! += int
        interest += int
        // Если деньги в этом месяце ещё остались — закрываем и начисленные проценты,
        // иначе по карте месяцами тянулся бы копеечный хвост
        if (cash > 0) pay(c.id, debt[c.id]!)
      }
      row.end = debt[c.id]!
    }
    const totalEnd = total(debt)

    // 5. Раскладываем платежи по дням дохода: деньги каждого дня — своя часть месячной суммы.
    // Карты с более ранней датой платежа получают деньги раньше
    const schedule: ScheduledItem[] = []
    const toPay = cards.filter(c => cm[c.id]!.pay > 0).sort((a, b) => dueDay[a.id]! - dueDay[b.id]!)
    for (const c of toPay) {
      const row = cm[c.id]!
      const day = Math.min(dueDay[c.id]!, lastDayNum)
      // До какой даты: в месяце платежа — его число, раньше — дата ближайшего платежа
      const due = i < dueOffset[c.id]! ? c.nextDue : `${month}-${pad(day)}`
      const grace = row.graceNeed > 0 && row.graceOk
      let rest = row.pay
      for (const part of parts) {
        const amount = part === parts.at(-1) ? rest : Math.min(rest, part.left)
        if (amount <= 0) continue
        part.left -= amount
        rest -= amount
        // Доход позже даты платежа — платим к дате платежа (деньгами прошлого дохода)
        let date = `${month}-${pad(Math.min(part.day <= day ? part.day : day, lastDayNum))}`
        if (first && date < refDate) date = refDate
        if (i === moneyOffset && date < firstMoney) date = firstMoney
        schedule.push({ key: `${month}:pay:${c.id}:${part.day}`, date, kind: 'payment', cardId: c.id, amount, due, grace })
        if (rest <= 0) break
      }
    }
    schedule.sort((a, b) => a.date.localeCompare(b.date) || a.cardId.localeCompare(b.cardId))

    result.months.push({
      month,
      income,
      expenses: exp,
      reserve,
      free,
      available,
      cards: cm,
      schedule,
      interest,
      totalStart,
      totalEnd,
      leftover: cash,
      warnings,
      graceLost,
      graceCover,
    })
    result.totalInterest += interest

    if (totalEnd <= 0) {
      result.payoffMonth = month
      break
    }
  }

  return result
}

/** Накопления после погашения: та же сумма каждый месяц до конца года погашения, без процентов по вкладу */
export function savingsAfterPayoff(plan: PlanResult, tranches: { day: number, amount: number }[]) {
  const last = plan.months.at(-1)
  const parts = tranches.filter(t => t.amount > 0)
  const monthly = parts.reduce((s, t) => s + t.amount, 0)
  if (!plan.payoffMonth || !last || monthly <= 0) return { monthly, months: [] }
  // Откладываем в те же дни, когда приходят доходы, — каждый день свою часть
  const months = Array.from({ length: saveMonthsAfter(plan.payoffMonth) }, (_, i) => {
    const month = addMonths(last.month, i + 1)
    const lastDay = Number(monthEnd(month).slice(8))
    const deposits = parts.map(t => ({ date: `${month}-${pad(Math.min(t.day, lastDay))}`, amount: t.amount }))
    return { month, deposits, total: last.leftover + monthly * (i + 1) }
  })
  return { monthly, months }
}
