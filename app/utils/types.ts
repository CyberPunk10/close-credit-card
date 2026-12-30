export interface Card {
  id: string
  name: string
  color: string
  limit: number
  /** Вся задолженность, ₽ */
  debt: number
  /** Ближайший платёж — до какой даты (YYYY-MM-DD), как в графике платежей банка; пусто — не указан */
  nextDue: string
  /** Минимальный платёж, чтобы не было штрафов, ₽; null — банк не показывает */
  minPayment: number | null
  /** Платёж для беспроцентного периода, ₽; null — у карты нет или не указан */
  gracePayment: number | null
  /** Ставка, % годовых; null — не указана, считаем типичную */
  apr: number | null
  note: string
}

export interface Flow {
  id: string
  name: string
  amount: number
  /** Число месяца; у траты может быть не указано — тогда она делится между доходами пропорционально их суммам */
  day: number | null
}

export type Strategy = 'avalanche' | 'snowball' | 'order'

export interface Settings {
  strategy: Strategy
  /** Сколько оставлять себе каждый месяц сверх трат */
  reserve: number
  /** Беспроцентный период держу перекладыванием между картами — проценты по таким картам не начисляем */
  keepGrace: boolean
  /** С какой даты появляются деньги на погашение (YYYY-MM-DD); пусто — ближайший день дохода */
  startDate: string
  /** Автозаполнение: прошедшие по плану платежи сами записываются как выполненные */
  autopilot: boolean
  /** До какой даты (не включая) автозаполнение уже прошло, YYYY-MM-DD */
  autoThrough: string
  /** Видел ли человек вводный экран */
  onboarded: boolean
  step: Step
}

export type Step = 'cards' | 'budget' | 'plan'

/**
 * Запись в истории карты:
 * payment — платёж (долг меньше), interest — проценты, charge — прочее начисление (долг больше)
 */
export type EntryType = 'payment' | 'interest' | 'charge'

export interface JournalEntry {
  id: string
  date: string
  type: EntryType
  cardId: string
  amount: number
  /** Сколько было запланировано — чтобы показать «больше / меньше плана» */
  planned?: number
  /** Запись сделало автозаполнение */
  auto?: boolean
  /** Какому действию плана соответствует запись */
  planKey?: string
}

export interface Baseline {
  createdAt: string
  payoffMonth: string | null
  months: { month: string, total: number }[]
}

export interface CheatStep {
  id: string
  text: string
}

export interface AppState {
  /** Версия формата данных — см. SCHEMA_VERSION в utils/migrations */
  version: number
  cards: Card[]
  incomes: Flow[]
  expenses: Flow[]
  settings: Settings
  journal: JournalEntry[]
  baseline: Baseline | null
  /** Шпаргалка: свои шаги, как перекладывать деньги и гасить карты. В расчёт не входит */
  cheatSheet: CheatStep[]
  /** Шпаргалка без нумерации — просто текст */
  cheatFree: string
  /** Действия плана, которые автозаполнение не должно записывать (запись удалили вручную) */
  autoSkip: string[]
  /** Заметки к месяцам плана: YYYY-MM → текст */
  monthNotes: Record<string, string>
}
