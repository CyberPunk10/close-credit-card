const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь']
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
const MONTHS_PREP = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре']
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']

const nf = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })

export const rub = (n: number) => `${nf.format(Math.round(n))} ₽`
export const num = (n: number) => nf.format(Math.round(n))

export const pad = (n: number) => String(n).padStart(2, '0')

export const ym = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
export const isoDate = (d = new Date()) => `${ym(d)}-${pad(d.getDate())}`

const parts = (m: string) => m.split('-').map(Number) as [number, number]

export function addMonths(m: string, n: number) {
  const [y, mo] = parts(m)
  return ym(new Date(y, mo - 1 + n, 1))
}

export const monthStart = (m: string) => `${m}-01`
export function monthEnd(m: string) {
  const [y, mo] = parts(m)
  return `${m}-${pad(new Date(y, mo, 0).getDate())}`
}

export function monthsBetween(a: string, b: string) {
  const [ya, ma] = parts(a)
  const [yb, mb] = parts(b)
  return (yb - ya) * 12 + (mb - ma)
}

export const monthTitle = (m: string) => {
  const [y, mo] = parts(m)
  return `${MONTHS[mo - 1]} ${y}`
}
export const monthIn = (m: string) => {
  const [y, mo] = parts(m)
  return `в ${MONTHS_PREP[mo - 1]} ${y}`
}
export const monthShort = (m: string) => MONTHS_SHORT[parts(m)[1] - 1]!

export function dayMonth(date: string) {
  const [, mo, d] = date.split('-').map(Number) as [number, number, number]
  return `${d} ${MONTHS_GEN[mo - 1]}`
}

export function plural(n: number, one: string, few: string, many: string) {
  const a = Math.abs(n) % 100
  const b = a % 10
  if (a > 10 && a < 20) return many
  if (b === 1) return one
  if (b >= 2 && b <= 4) return few
  return many
}

export const uid = () => Math.random().toString(36).slice(2, 10)

/** YYYY-MM-DD → Date в местном времени */
export function parseDate(date: string) {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d)
}

/** Ближайшая дата (сегодня или позже) с таким числом месяца — для дня платежа */
export function nextDayOfMonth(day: number, from = new Date()) {
  const clamp = (y: number, m: number) => Math.min(day, new Date(y, m + 1, 0).getDate())
  let y = from.getFullYear()
  let m = from.getMonth()
  if (clamp(y, m) < from.getDate()) {
    m += 1
    if (m > 11) { m = 0; y += 1 }
  }
  return isoDate(new Date(y, m, clamp(y, m)))
}
