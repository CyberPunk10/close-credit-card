import type { AppState, Card, Flow, JournalEntry, Settings } from '~/utils/types'
import { nextColor } from '~/utils/palette'
// Явно, а не через автоимпорт Nuxt: так миграции данных проверяются тестами без Nuxt
import { addMonths, isoDate, nextDayOfMonth, plural, uid, ym } from '~/utils/format'

const KEY = 'close-credit-card:v1'

/**
 * Версия формата данных — и в браузере, и в файле «Сохранить в файл».
 *
 * Меняете формат так, что старые данные без правки сломаются или потеряются
 * (переименовали или убрали поле, поменяли смысл значения) — поднимите версию
 * на 1 и добавьте в `migrations` шаг с ключом прежней версии: он получает данные
 * старого вида и приводит их к новому. Новое поле с разумным значением
 * по умолчанию версии не требует — его дополнит `fillDefaults`.
 */
export const SCHEMA_VERSION = 2

/** Файл сохранён более новой версией планировщика — понижать формат не умеем */
export class NewerVersionError extends Error {
  constructor(public version: number) { super(`Формат данных версии ${version} новее, чем ${SCHEMA_VERSION}`) }
}
/** Пример живёт только в этой вкладке: переживает обновление страницы, но не закрытие вкладки */
const DEMO_KEY = 'close-credit-card:demo'

export function emptyCard(usedColors: string[] = []): Card {
  return {
    id: uid(),
    name: 'Новая карта',
    color: nextColor(usedColors),
    limit: 0,
    debt: 0,
    nextDue: '',
    minPayment: null,
    gracePayment: null,
    apr: null,
    note: '',
  }
}

export function exampleState(): AppState {
  const t = 'tinkoff'
  const o = 'ozon'
  const s = 'sovcom'
  const flow = (name: string, amount: number, day: number): Flow => ({ id: uid(), name, amount, day })
  return {
    version: SCHEMA_VERSION,
    cards: [
      {
        ...emptyCard(), id: t, name: 'Тинькофф', color: '#F2C230',
        limit: 200_000, debt: 160_000, nextDue: nextDayOfMonth(22), minPayment: 4_800, gracePayment: 80_000, apr: 61.9,
        note: 'Проверьте ставку и платежи в приложении банка.',
      },
      {
        ...emptyCard(), id: o, name: 'Озон', color: '#2D5BE3',
        limit: 100_000, debt: 0, nextDue: nextDayOfMonth(20), minPayment: null, gracePayment: null, apr: null,
        note: 'Проверьте ставку и платежи в приложении банка.',
      },
      {
        ...emptyCard(), id: s, name: 'Совкомбанк', color: '#C4473A',
        limit: 120_000, debt: 60_000, nextDue: nextDayOfMonth(5), minPayment: null, gracePayment: null, apr: 0,
        note: 'Снять можно 2 раза в месяц по 30 000 ₽ в разные дни, 500 ₽ за каждое снятие. Лимит и ставку укажите свои.',
      },
    ],
    incomes: [flow('Зарплата', 120_000, 10)],
    expenses: [
      flow('Жильё', 40_000, 1),
      flow('Продукты', 25_000, 1),
      flow('Транспорт', 5_000, 1),
      flow('Связь и интернет', 1_500, 15),
    ],
    settings: { ...defaultSettings(), exampleBudget: true, autoThrough: isoDate() },
    journal: exampleHistory(t, s),
    baseline: null,
    cheatSheet: [
      'Перевожу деньги с Озона на Т-Банк по СБП',
      'Гашу платёж для беспроцентного периода',
      'После выписки возвращаю деньги на Озон',
    ].map(text => ({ id: uid(), text })),
    cheatFree: '',
    monthNotes: {},
    autoSkip: [],
  }
}

/**
 * История для примера: план как будто составлен три месяца назад.
 * В одном месяце внесено по плану, в другом меньше, в третьем больше — чтобы было видно бейджи.
 */
function exampleHistory(tbank: string, sovcom: string): JournalEntry[] {
  const now = ym()
  const rows: [number, string, number, number][] = [
    // [сколько месяцев назад, карта, запланировано, внесено]
    [3, tbank, 38_000, 38_000],
    [3, sovcom, 6_000, 6_000],
    [2, tbank, 38_000, 30_000],
    [2, sovcom, 6_000, 6_000],
    [1, tbank, 38_000, 45_000],
    [1, sovcom, 6_000, 6_000],
  ]
  return rows.map(([ago, cardId, planned, amount]) => {
    const month = addMonths(now, -ago)
    return {
      id: uid(),
      date: `${month}-10`,
      type: 'payment' as const,
      cardId,
      amount,
      planned,
      note: '',
      auto: amount === planned,
      planKey: `${month}:pay:${cardId}`,
    }
  }).reverse()
}

function defaultSettings(): Settings {
  return { strategy: 'avalanche', reserve: 5_000, exampleBudget: false, keepGrace: false, startDate: '', onboarded: false, step: 'cards', autopilot: true, autoThrough: '' }
}

/** С чего начинает новый человек: пусто */
export function emptyState(): AppState {
  return normalize({ version: SCHEMA_VERSION, cards: [], incomes: [], expenses: [], settings: defaultSettings(), journal: [], baseline: null, cheatSheet: [], cheatFree: '' } as unknown as AppState)
}

interface OldRoutine {
  comment?: string
  steps?: { day: number, type: string, from: string, to: string, amount: number, fee: number, comment: string }[]
}

/**
 * Схема перекладываний и условия снятия из старых версий больше не считаются,
 * но их не теряем — переносим шагами в шпаргалку
 */
function migrateTips(data: AppState) {
  if (Array.isArray(data.cheatSheet)) return
  const d = data as AppState & { routine?: OldRoutine, tipsNote?: string }
  // Промежуточная версия: заметка одним текстом — режем по строкам
  if (typeof d.tipsNote === 'string') {
    data.cheatSheet = d.tipsNote.split('\n').map(t => t.trim()).filter(Boolean).map(text => ({ id: uid(), text }))
    delete d.tipsNote
    return
  }
  const lines: string[] = []
  const name = (id: string) => data.cards.find(c => c.id === id)?.name ?? '—'
  if (d.routine?.comment) lines.push(d.routine.comment)
  for (const st of [...(d.routine?.steps ?? [])].sort((a, b) => a.day - b.day)) {
    const what = st.type === 'payment'
      ? `платёж на ${name(st.to)}`
      : `${st.type === 'cashout' ? 'снятие' : 'перевод'} с ${name(st.from)} на ${name(st.to)}`
    lines.push(`${st.day} число: ${what}, ${st.amount} ₽${st.fee ? ` (комиссия ${st.fee} ₽)` : ''}${st.comment ? ` — ${st.comment}` : ''}`)
  }
  for (const c of data.cards as (AppState['cards'][number] & { cashOut?: { perOp?: number, opsPerMonth?: number, feeFixed?: number, feePct?: number, enabled?: boolean } })[]) {
    const co = c.cashOut
    if (co && co.enabled !== false && (co.perOp || 0) > 0) {
      const n = co.opsPerMonth ?? 1
      lines.push(`${c.name}: снятие до ${co.perOp} ₽ за раз, ${n} ${plural(n, 'раз', 'раза', 'раз')} в месяц, комиссия ${co.feeFixed || 0} ₽${co.feePct ? ` + ${co.feePct}%` : ''}`)
    }
  }
  data.cheatSheet = lines.map(text => ({ id: uid(), text }))
  delete d.routine
}

/**
 * Шаги миграции: ключ — версия, из которой шаг переводит данные в следующую.
 * Шаги идут цепочкой: файл версии 1 при версии 4 пройдёт 1→2, 2→3 и 3→4.
 */
const migrations: Record<number, (data: AppState) => void> = {
  /**
   * 1 → 2. До явных версий у всех данных стояла 1, а старые форматы узнавались
   * по набору полей. Эти правки собраны здесь: каждая проверяет, нужна ли она.
   */
  1(data) {
    data.settings = { ...defaultSettings(), ...data.settings }
    // Журнала как шага больше нет
    if ((data.settings.step as string) === 'journal') data.settings.step = 'plan'
    delete (data.settings as unknown as Record<string, unknown>).refinance
    delete (data.settings as unknown as Record<string, unknown>).horizon
    migrateTips(data)
    for (const c of data.cards ?? []) {
      // Старые версии: флаг «можно снимать» и переводы без комиссии
      const old = c as Card & { freeTransferTo?: string[], cashOut?: unknown, minPct?: number, minFixed?: number }
      // Старые версии: минимальный платёж как % долга и «не меньше» — переводим в рубли по текущему долгу
      if (old.minPayment === undefined) {
        const byPct = Math.ceil(Math.max(0, old.debt) * (old.minPct || 0) / 100 / 100) * 100
        old.minPayment = Math.max(old.minFixed || 0, byPct)
      }
      delete old.minPct
      delete old.minFixed
      // Старые версии: «день платежа» и «без процентов до» → дата ближайшего платежа
      const o2 = old as unknown as Record<string, unknown>
      if (old.nextDue === undefined) old.nextDue = typeof o2.dueDay === 'number' && o2.dueDay > 0 ? nextDayOfMonth(o2.dueDay) : ''
      if (old.gracePayment === undefined) old.gracePayment = null
      delete o2.dueDay
      delete o2.graceUntil
      // Поля убранных шаблонов карт
      const o = old as unknown as Record<string, unknown>
      delete o.preset
      delete o.minPctHint
      delete o.minFloorHint
      delete old.cashOut
      delete old.freeTransferTo
    }
  },
}

/** Новые поля, у которых есть значение по умолчанию: дополняем при каждой загрузке */
function fillDefaults(data: AppState): AppState {
  data.settings = { ...defaultSettings(), ...data.settings }
  data.cards ??= []
  data.incomes ??= []
  data.expenses ??= []
  data.journal ??= []
  data.cheatSheet ??= []
  data.monthNotes ??= {}
  data.autoSkip ??= []
  data.cheatFree ??= ''
  return data
}

/** Приводит данные любой прежней версии к текущей: миграции по порядку, затем значения по умолчанию */
export function normalize(data: AppState): AppState {
  const from = Number(data.version) || 1
  if (from > SCHEMA_VERSION) throw new NewerVersionError(from)
  for (let v = from; v < SCHEMA_VERSION; v++) migrations[v]?.(data)
  data.version = SCHEMA_VERSION
  return fillDefaults(data)
}

function load(): AppState {
  if (import.meta.client) {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) {
        try {
          return normalize(JSON.parse(raw) as AppState)
        }
        catch (e) {
          // Данные от более новой версии (например, откатили сайт) — не трогаем формат, берём как есть
          if (e instanceof NewerVersionError) return fillDefaults(JSON.parse(raw) as AppState)
          // Прочитать не вышло — откладываем копию, прежде чем начать с чистого листа
          localStorage.setItem(`${KEY}:broken`, raw)
        }
      }
    }
    catch { /* хранилище недоступно — начинаем с чистого листа */ }
  }
  return emptyState()
}

export function useAppState() {
  const state = useState<AppState>('app', load)
  /** Режим примера: показываем придуманные данные, ничего не сохраняем */
  const demo = useState('demo', () => false)
  const real = useState<AppState | null>('real', () => null)

  if (import.meta.client && !(globalThis as any).__ccSaver) {
    (globalThis as any).__ccSaver = true
    // Обновили страницу, находясь в примере, — остаёмся в нём, с правками и на том же шаге
    try {
      const saved = sessionStorage.getItem(DEMO_KEY)
      if (saved && !demo.value) {
        real.value = state.value
        state.value = normalize(JSON.parse(saved) as AppState)
        demo.value = true
      }
    }
    catch { sessionStorage.removeItem(DEMO_KEY) }

    watch(state, (v) => {
      if (demo.value) sessionStorage.setItem(DEMO_KEY, JSON.stringify(v))
      else localStorage.setItem(KEY, JSON.stringify(v))
    }, { deep: true, immediate: true })
  }

  /** step — на каком шаге открыть пример (по умолчанию план, чтобы сразу был виден итог) */
  function enterDemo(step: AppState['settings']['step'] = 'plan') {
    if (demo.value) return
    demo.value = true
    real.value = state.value
    const ex = exampleState()
    ex.settings.onboarded = true
    ex.settings.step = step
    state.value = normalize(ex)
  }

  function exitDemo() {
    if (!demo.value) return
    if (import.meta.client) sessionStorage.removeItem(DEMO_KEY)
    state.value = real.value!
    real.value = null
    demo.value = false
  }

  const card = (id?: string) => state.value.cards.find(c => c.id === id)

  /** Провести операцию по долгам карт. sign = -1 — отменить */
  function apply(e: JournalEntry, sign: 1 | -1) {
    const from = card(e.cardId)
    const to = card(e.toCardId)
    const amt = sign * e.amount
    const fee = sign * (e.fee || 0)
    if (!from) return
    switch (e.type) {
      case 'payment':
        from.debt -= amt
        break
      case 'purchase':
      case 'interest':
      case 'fee':
        from.debt += amt
        break
      case 'transfer':
      case 'cashout':
        from.debt += amt + fee
        if (to) to.debt -= amt
        break
    }
  }

  function addEntry(e: Omit<JournalEntry, 'id'>) {
    const entry = { ...e, id: uid() }
    state.value.journal.unshift(entry)
    apply(entry, 1)
  }

  function removeEntry(id: string) {
    const i = state.value.journal.findIndex(j => j.id === id)
    if (i < 0) return
    const e = state.value.journal[i]!
    apply(e, -1)
    state.value.journal.splice(i, 1)
    // Удалённое вручную автозаполнение не должно вернуться само
    if (e.planKey && !state.value.autoSkip.includes(e.planKey)) state.value.autoSkip.push(e.planKey)
  }

  /** Поправить запись: долги по картам пересчитываются */
  function editEntry(id: string, patch: Partial<Omit<JournalEntry, 'id'>>) {
    const e = state.value.journal.find(j => j.id === id)
    if (!e) return
    apply(e, -1)
    Object.assign(e, patch)
    apply(e, 1)
  }

  function removeCard(id: string) {
    state.value.cards = state.value.cards.filter(c => c.id !== id)
  }

  function replace(next: AppState) {
    state.value = normalize(next)
  }

  return { state, demo, enterDemo, exitDemo, card, addEntry, removeEntry, editEntry, removeCard, replace }
}
