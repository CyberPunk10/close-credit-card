/**
 * Переходы между версиями формата данных — и в браузере, и в файле «Сохранить в файл».
 *
 * Как менять формат:
 * - Новое поле с разумным значением по умолчанию версии не требует — его дополнит `fillDefaults` в state.ts.
 * - Переименовали или убрали поле, поменяли смысл значения — поднимите SCHEMA_VERSION на 1
 *   и добавьте в `migrations` шаг с ключом прежней версии: он получает данные старого вида
 *   и приводит их к новому. Шаги идут цепочкой: файл версии 3 при версии 5 пройдёт 3→4 и 4→5.
 *   К каждому шагу — тест в tests/migrations.test.ts.
 */
import type { AppState } from './types'

/** Первая выпущенная версия формата — 3: с ней уже сохранены данные при разработке. Шаги нужны начиная с неё */
export const FIRST_VERSION = 3
/** Текущая версия формата */
export const SCHEMA_VERSION = 3

/** Данные прежней версии: поля могут отсутствовать или быть старого вида */
export type LooseData = Record<string, unknown>

/** Шаги миграции: ключ — версия, из которой шаг переводит данные в следующую */
export const migrations: Record<number, (data: LooseData) => void> = {}

/** Файл сохранён более новой версией планировщика — понижать формат не умеем */
export class NewerVersionError extends Error {
  constructor(public version: number) {
    super(`Формат данных версии ${version} новее, чем ${SCHEMA_VERSION}`)
  }
}

/** Приводит данные прежней версии к текущей, шаг за шагом. Поля по умолчанию не дополняет */
export function migrate(raw: unknown, steps = migrations, current = SCHEMA_VERSION): AppState {
  const data = raw as LooseData
  // Без номера версии — считаем текущей: так сохраняют только данные этой версии
  const from = Number(data.version) || current
  if (from > current) throw new NewerVersionError(from)
  for (let v = from; v < current; v++) {
    const step = steps[v]
    if (!step) throw new Error(`Нет шага миграции с версии ${v} на ${v + 1}`)
    step(data)
  }
  data.version = current
  return data as unknown as AppState
}
