import type { AppState, Card, Strategy } from './types'
import { addMonths, dayMonth, isoDate, monthEnd, monthsBetween, nextDayOfMonth, pad, rub, ym } from './format'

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
  /** Уже внесено в этом месяце (из журнала, только текущий месяц) */
  done: number
  /** Сколько ещё заплатить по плану */
  pay: number
  /** Из журнала текущего месяца: долг, ушедший с этой карты на другие (перевод / снятие) */
  moveOut: number
  /** Покупки и начисления, записанные в журнал в этом месяце */
  other: number
  /** Из журнала текущего месяца: долг, погашенный переводом / снятием с другой карты */
  moveIn: number
  /** Из журнала текущего месяца: комиссии за переводы и снятия */
  fees: number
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
/** Когда появятся первые деньги на погашение: из настроек или ближайший день дохода */
export function firstMoneyDate(state: AppState, today = new Date()) {
  if (state.settings.startDate) return { date: state.settings.startDate, manual: true }
  const days = state.incomes.filter(x => Number(x.amount) > 0).map(x => x.day || 1)
  if (!days.length) return { date: isoDate(today), manual: false }
  return { date: days.map(d => nextDayOfMonth(d, today)).sort()[0]!, manual: false }
}

export const aprOf = (c: Card) => (isBlank(c.apr) ? DEFAULT_APR : Math.max(0, Number(c.apr) || 0))
const amount = (v: unknown) => (isBlank(v) ? 0 : Math.max(0, Math.round(Number(v) || 0)))

const sumAmounts = (xs: { amount: number }[]) => xs.reduce((s, x) => s + (Number(x.amount) || 0), 0)
const total = (d: Record<string, number>) => Object.values(d).reduce((s, x) => s + x, 0)

function payOrder(cards: Card[], debt: Record<string, number>, strategy: Strategy) {
  const list = cards.filter(c => debt[c.id]! > 0)
  if (strategy === 'avalanche') return list.sort((a, b) => aprOf(b) - aprOf(a) || debt[a.id]! - debt[b.id]!)
  if (strategy === 'snowball') return list.sort((a, b) => debt[a.id]! - debt[b.id]!)
  return list
}

export function buildPlan(state: AppState, today = new Date()): PlanResult {
  const { incomes, expenses, settings, journal } = state
  const cards = state.cards
  const start = ym(today)
  const refDate = isoDate(today)
  // Платим в день первого дохода, если он не позже даты платежа по карте
  const incomeDays = incomes.filter(x => Number(x.amount) > 0).map(x => x.day || 1).sort((a, b) => a - b)
  const firstIncome = incomeDays[0] ?? 1

  const debt: Record<string, number> = {}
  for (const c of cards) debt[c.id] = Math.max(0, Math.round(c.debt))

  const income = sumAmounts(incomes)
  const exp = sumAmounts(expenses)
  const reserve = Math.max(0, settings.reserve || 0)
  const free = income - exp - reserve
  // До первых денег платить нечем: месяцы раньше — без денег, в месяце первых денег платим не раньше этой даты
  const fm = firstMoneyDate(state, today)
  const firstMoney = fm.date < refDate ? refDate : fm.date
  const moneyOffset = Math.max(0, monthsBetween(start, firstMoney.slice(0, 7)))

  // Что уже сделано в текущем месяце — чтобы не планировать эти деньги второй раз,
  // и чтобы показать честный долг на начало месяца
  const doneByCard: Record<string, number> = {}
  const jIn: Record<string, number> = {}
  const jOut: Record<string, number> = {}
  const jFees: Record<string, number> = {}
  const jOther: Record<string, number> = {}
  const add = (m: Record<string, number>, id: string | undefined, v: number) => {
    if (id) m[id] = (m[id] || 0) + v
  }
  for (const j of journal) {
    if (!j.date.startsWith(start)) continue
    if (j.type === 'payment') add(doneByCard, j.cardId, j.amount)
    if (j.type === 'cashout' || j.type === 'transfer') {
      add(jOut, j.cardId, j.amount)
      add(jFees, j.cardId, j.fee || 0)
      add(jIn, j.toCardId, j.amount)
    }
    if (j.type === 'purchase' || j.type === 'interest' || j.type === 'fee') add(jOther, j.cardId, j.amount)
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
      const moveIn = first ? jIn[c.id] || 0 : 0
      const moveOut = first ? jOut[c.id] || 0 : 0
      const jFee = first ? jFees[c.id] || 0 : 0
      const other = first ? jOther[c.id] || 0 : 0
      // Долг на начало месяца: текущий минус то, что уже произошло в этом месяце
      const monthStartDebt = Math.max(0, s + done + moveIn - moveOut - jFee - other)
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
      cm[c.id] = { start: monthStartDebt, interest: 0, min: 0, graceNeed, graceOk: false, done, pay: 0, moveOut, moveIn, other, fees: jFee, end: 0 }
    }

    let cash = i < moneyOffset ? 0 : Math.max(0, free - (first ? total(doneByCard) : 0))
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

    // 5. Раскладываем платежи по дням
    const schedule: ScheduledItem[] = []
    for (const c of cards) {
      const row = cm[c.id]!
      if (row.pay <= 0) continue
      const day = Math.min(dueDay[c.id]!, lastDayNum)
      // До какой даты: в месяце платежа — его число, раньше — дата ближайшего платежа
      const due = i < dueOffset[c.id]! ? c.nextDue : `${month}-${pad(day)}`
      let date = `${month}-${pad(Math.min(firstIncome <= day ? firstIncome : day, lastDayNum))}`
      if (first && date < refDate) date = refDate
      if (i === moneyOffset && date < firstMoney) date = firstMoney
      schedule.push({ key: `${month}:pay:${c.id}`, date, kind: 'payment', cardId: c.id, amount: row.pay, due, grace: row.graceNeed > 0 && row.graceOk })
    }
    schedule.sort((a, b) => a.date.localeCompare(b.date))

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
