/** Готовые цвета для карт: различимы между собой и на светлом фоне */
export const PALETTE = [
  { value: '#F2C230', name: 'Жёлтый' },
  { value: '#E8833A', name: 'Оранжевый' },
  { value: '#C4473A', name: 'Красный' },
  { value: '#7A4FD1', name: 'Фиолетовый' },
  { value: '#2D5BE3', name: 'Синий' },
  { value: '#2B8A5E', name: 'Зелёный' },
]

export function nextColor(used: string[]) {
  return PALETTE.find(p => !used.includes(p.value))?.value ?? PALETTE[used.length % PALETTE.length]!.value
}
