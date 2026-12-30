/** Переставить элемент списка на d позиций (в пределах списка) */
export function moveItem<T>(list: T[], i: number, d: number) {
  const j = i + d
  if (i < 0 || j < 0 || j >= list.length) return
  const [it] = list.splice(i, 1)
  list.splice(j, 0, it!)
}
