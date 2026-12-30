import type { Ref } from 'vue'

type ElementRef = Readonly<Ref<HTMLElement | null | undefined>>

interface Options {
  /** Какие элементы внутри списка — строки (по умолчанию прямые потомки) */
  itemSelector?: string
  /** Расстояние между строками, px: нужно, чтобы понять, когда перескочили середину соседа */
  gap?: number
  /**
   * Тянуть за саму строку, а не за отдельную ручку: мышью — после небольшого сдвига,
   * пальцем — после удержания, иначе список нельзя было бы прокрутить
   */
  holdToDrag?: boolean
}

const HOLD_MS = 280
const MOVE_THRESHOLD = 6

/**
 * Перестановка строк вертикального списка перетаскиванием.
 * Строка едет за указателем; перескочили середину соседа — меняются местами в массиве.
 */
export function useListDrag<T extends { id: string }>(items: () => T[], list: ElementRef, options: Options = {}) {
  const { itemSelector = ':scope > *', gap = 8, holdToDrag = false } = options
  const dragId = ref<string | null>(null)
  const offset = ref(0)
  let startY = 0
  let pending: { id: string, y: number, touch: boolean, timer?: ReturnType<typeof setTimeout> } | null = null

  const rowEls = () => [...(list.value?.querySelectorAll<HTMLElement>(itemSelector) ?? [])]

  function begin(id: string, y: number) {
    dragId.value = id
    startY = y
    offset.value = 0
    navigator.vibrate?.(10)
  }

  function onPointerDown(e: PointerEvent, id: string) {
    if (e.button !== 0) return
    // Слушаем окно: при перестановке строка переезжает в списке, и её собственные события теряются
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    if (!holdToDrag) {
      e.preventDefault()
      begin(id, e.clientY)
      return
    }
    const touch = e.pointerType === 'touch'
    pending = { id, y: e.clientY, touch }
    if (touch) pending.timer = setTimeout(() => pending && begin(pending.id, pending.y), HOLD_MS)
  }

  function onMove(e: PointerEvent) {
    if (!dragId.value) {
      if (!pending || Math.abs(e.clientY - pending.y) < MOVE_THRESHOLD) return
      // Палец сдвинулся до удержания — это прокрутка, а не перетаскивание
      if (pending.touch) return stop()
      begin(pending.id, pending.y)
    }
    offset.value = e.clientY - startY
    const els = rowEls()
    const list = items()
    const i = list.findIndex(x => x.id === dragId.value)
    const neighbour = offset.value > 0 ? els[i + 1] : els[i - 1]
    if (!neighbour) return
    const h = neighbour.offsetHeight + gap
    if (Math.abs(offset.value) > h / 2) {
      const d = offset.value > 0 ? 1 : -1
      moveItem(list, i, d)
      startY += d * h
      offset.value -= d * h
    }
  }

  function stop() {
    if (pending?.timer) clearTimeout(pending.timer)
    pending = null
    dragId.value = null
    offset.value = 0
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', stop)
    window.removeEventListener('pointercancel', stop)
  }

  // Пока тянем пальцем, страница не должна прокручиваться
  const blockScroll = (e: TouchEvent) => dragId.value && e.preventDefault()
  watch(list, (el, old) => {
    old?.removeEventListener('touchmove', blockScroll)
    el?.addEventListener('touchmove', blockScroll, { passive: false })
  })
  onBeforeUnmount(() => {
    list.value?.removeEventListener('touchmove', blockScroll)
    stop()
  })

  /** Стиль строки: сдвиг за указателем, пока её тянут */
  const dragStyle = (id: string) => (dragId.value === id ? { transform: `translateY(${offset.value}px)` } : undefined)

  return { dragId, onPointerDown, dragStyle }
}
