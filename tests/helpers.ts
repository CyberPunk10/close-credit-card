import type { AppState, Card } from '~/utils/types'
import { SCHEMA_VERSION } from '~/composables/useAppState'

/** «Сегодня» во всех тестах — 1 января 2027: расчёт не зависит от реальной даты */
export const TODAY = new Date(2027, 0, 1)

export function card(id: string, debt: number, apr: number | null, more: Partial<Card> = {}): Card {
  return { id, name: id, color: '#000000', limit: debt, debt, nextDue: '', minPayment: null, gracePayment: null, apr, note: '', ...more }
}

/** Данные с одним доходом на погашение: free ₽ в месяц, первые деньги — 1 января 2027 */
export function state(cards: Card[], free: number, settings: Partial<AppState['settings']> = {}): AppState {
  return {
    version: SCHEMA_VERSION,
    cards,
    incomes: [{ id: 'salary', name: 'Зарплата', amount: free, day: 1 }],
    expenses: [],
    settings: {
      strategy: 'avalanche', reserve: 0, exampleBudget: false, keepGrace: false,
      startDate: '2027-01-01', onboarded: true, step: 'plan', autopilot: false, autoThrough: '',
      ...settings,
    },
    journal: [],
    baseline: null,
    cheatSheet: [],
    cheatFree: '',
    autoSkip: [],
    monthNotes: {},
  }
}
