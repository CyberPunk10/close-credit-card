import { describe, expect, it } from 'vitest'
import type { AppState } from '~/utils/types'
import { exampleState, NewerVersionError, normalize, SCHEMA_VERSION } from '~/composables/useAppState'

/** Данные в старом формате, как их сохраняли первые версии */
function legacy(): AppState {
  return {
    version: 1,
    cards: [{ id: 'a', name: 'Старая', color: '#F2C230', limit: 100_000, debt: 50_000, dueDay: 15, minPct: 5, minFixed: 300, apr: 30, note: '', cashOut: { perOp: 1000 }, preset: 'x' }],
    incomes: [{ id: 'i', name: 'Зарплата', amount: 100_000, day: 10 }],
    expenses: [],
    settings: { step: 'journal', onboarded: true, horizon: 12 },
    journal: [],
    baseline: null,
    tipsNote: 'строка 1\nстрока 2',
  } as unknown as AppState
}

describe('миграции данных', () => {
  it('старые данные приводятся к текущей версии', () => {
    const d = normalize(legacy())
    expect(d.version).toBe(SCHEMA_VERSION)
    const c = d.cards[0]! as unknown as Record<string, unknown>
    // Минимальный платёж: 5% от 50 000 = 2 500 ₽, это больше «не меньше 300»
    expect(c.minPayment).toBe(2_500)
    expect(c.nextDue).toMatch(/^\d{4}-\d{2}-15$/)
    for (const gone of ['dueDay', 'minPct', 'minFixed', 'cashOut', 'preset']) expect(c).not.toHaveProperty(gone)
  })

  it('убранный шаг «Журнал» превращается в план, старая заметка — в шпаргалку', () => {
    const d = normalize(legacy())
    expect(d.settings.step).toBe('plan')
    expect(d.settings).not.toHaveProperty('horizon')
    expect(d.cheatSheet.map(x => x.text)).toEqual(['строка 1', 'строка 2'])
  })

  it('файл без номера версии считается первой версией', () => {
    const d = legacy() as unknown as Record<string, unknown>
    delete d.version
    expect(normalize(d as unknown as AppState).version).toBe(SCHEMA_VERSION)
  })

  it('недостающие поля дополняются значениями по умолчанию', () => {
    const d = normalize({ version: SCHEMA_VERSION, cards: [], incomes: [], expenses: [], settings: {} } as unknown as AppState)
    expect(d.journal).toEqual([])
    expect(d.monthNotes).toEqual({})
    expect(d.settings.strategy).toBe('avalanche')
  })

  it('данные более новой версии не трогаем — отказываем с понятной ошибкой', () => {
    expect(() => normalize({ version: SCHEMA_VERSION + 1 } as AppState)).toThrow(NewerVersionError)
  })

  it('пример проходит миграции без изменений версии', () => {
    expect(normalize(exampleState()).version).toBe(SCHEMA_VERSION)
  })
})
