import type { AppState, Card, Settings } from './types'
import { uid } from './format'
import { migrate, SCHEMA_VERSION } from './migrations'
import { nextColor } from './palette'

export function defaultSettings(): Settings {
  return { strategy: 'avalanche', reserve: 5_000, keepGrace: false, startDate: '', onboarded: false, step: 'cards', autopilot: true, autoThrough: '' }
}

export function emptyCard(usedColors: string[] = []): Card {
  return { id: uid(), name: 'Новая карта', color: nextColor(usedColors), limit: 0, debt: 0, nextDue: '', minPayment: null, gracePayment: null, apr: null, note: '' }
}

/** С чего начинает новый человек: пусто */
export function emptyState(): AppState {
  return {
    version: SCHEMA_VERSION,
    cards: [],
    incomes: [],
    expenses: [],
    settings: defaultSettings(),
    journal: [],
    baseline: null,
    cheatSheet: [],
    cheatFree: '',
    autoSkip: [],
    monthNotes: {},
  }
}

/** Новые поля, у которых есть значение по умолчанию: дополняем при каждой загрузке */
export function fillDefaults(data: AppState): AppState {
  const empty = emptyState()
  return { ...empty, ...data, settings: { ...empty.settings, ...data.settings } }
}

/** Данные любой версии → текущий формат со всеми полями */
export function normalize(raw: unknown): AppState {
  return fillDefaults(migrate(raw))
}
