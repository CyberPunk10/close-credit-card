import type { JournalEntry } from './types'

/** На сколько запись меняет долг карты: платёж уменьшает, проценты и начисления увеличивают */
export const debtDelta = (e: Pick<JournalEntry, 'type' | 'amount'>) => (e.type === 'payment' ? -e.amount : e.amount)


/** На сколько платёж больше (+) или меньше (−) запланированного; null — плана не было или совпало */
export function diffFromPlan(paid: number, planned: number | undefined) {
  if (planned === undefined) return null
  const diff = Math.round(paid - planned)
  return diff === 0 ? null : diff
}
