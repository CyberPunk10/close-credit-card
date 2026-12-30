import { describe, expect, it } from 'vitest'
import { FIRST_VERSION, migrate, migrations, NewerVersionError, SCHEMA_VERSION } from '~/utils/migrations'
import { emptyState, normalize } from '~/utils/state'
import { exampleState } from '~/utils/example'

describe('механизм миграций', () => {
  // Выдуманная история формата: в версии 2 поле name переименовали в title, в версии 3 добавили tags
  const steps = {
    1: (d: Record<string, unknown>) => { d.title = d.name; delete d.name },
    2: (d: Record<string, unknown>) => { d.tags = [] },
  }

  it('данные проходят все шаги по порядку до текущей версии', () => {
    expect(migrate({ version: 1, name: 'карта' }, steps, 3)).toEqual({ version: 3, title: 'карта', tags: [] })
  })

  it('с промежуточной версии выполняются только оставшиеся шаги', () => {
    expect(migrate({ version: 2, title: 'карта' }, steps, 3)).toEqual({ version: 3, title: 'карта', tags: [] })
  })

  it('данные текущей версии не меняются', () => {
    expect(migrate({ version: 3, title: 'карта' }, steps, 3)).toEqual({ version: 3, title: 'карта' })
  })

  it('пропущенный шаг — понятная ошибка, а не тихо испорченные данные', () => {
    expect(() => migrate({ version: 1 }, { 2: steps[2] }, 3)).toThrow('Нет шага миграции с версии 1 на 2')
  })

  it('данные более новой версии не трогаем — отказываем с понятной ошибкой', () => {
    expect(() => migrate({ version: SCHEMA_VERSION + 1 })).toThrow(NewerVersionError)
  })

  it('для каждой выпущенной версии есть шаг до следующей', () => {
    for (let v = FIRST_VERSION; v < SCHEMA_VERSION; v++) expect(migrations[v], `шаг ${v} → ${v + 1}`).toBeTypeOf('function')
  })
})

describe('приведение к текущему формату', () => {
  it('недостающие поля дополняются значениями по умолчанию', () => {
    const d = normalize({ version: SCHEMA_VERSION, cards: [], incomes: [], expenses: [], settings: {} })
    expect(d.journal).toEqual([])
    expect(d.monthNotes).toEqual({})
    expect(d.settings.strategy).toBe('avalanche')
  })

  it('пример и пустые данные уже в текущем формате', () => {
    const example = exampleState()
    expect(normalize(structuredClone(example))).toEqual(example)
    expect(normalize(emptyState())).toEqual(emptyState())
  })
})
