import { describe, expect, it } from 'vitest'
import { addMonths, monthEnd, monthsBetween, nextDayOfMonth, plural } from '~/utils/format'

describe('даты', () => {
  it('сдвиг месяцев переходит через год в обе стороны', () => {
    expect(addMonths('2026-11', 3)).toBe('2027-02')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
  })

  it('число месяцев между двумя месяцами', () => {
    expect(monthsBetween('2026-11', '2027-02')).toBe(3)
    expect(monthsBetween('2027-02', '2027-02')).toBe(0)
  })

  it('последний день месяца учитывает февраль и високосный год', () => {
    expect(monthEnd('2027-02')).toBe('2027-02-28')
    expect(monthEnd('2028-02')).toBe('2028-02-29')
  })

  it('ближайшее число месяца: сегодня, если оно ещё не прошло, иначе в следующем месяце', () => {
    const jan10 = new Date(2027, 0, 10)
    expect(nextDayOfMonth(10, jan10)).toBe('2027-01-10')
    expect(nextDayOfMonth(5, jan10)).toBe('2027-02-05')
  })
})

describe('склонение', () => {
  it('выбирает форму по числу', () => {
    const f = (n: number) => plural(n, 'карта', 'карты', 'карт')
    expect([1, 2, 5, 11, 21, 22, 25].map(f)).toEqual(['карта', 'карты', 'карт', 'карт', 'карта', 'карты', 'карт'])
  })
})
