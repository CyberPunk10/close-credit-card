import type { Ref } from 'vue'

/** Закрыть всплывающее (меню, список) по клику мимо него и по Esc */
export function useDismiss(inside: (target: Node) => boolean, close: () => void, isOpen: Ref<boolean>) {
  function onClick(e: MouseEvent) {
    if (isOpen.value && !inside(e.target as Node)) close()
  }
  function onKey(e: KeyboardEvent) {
    if (isOpen.value && e.key === 'Escape') close()
  }
  onMounted(() => {
    document.addEventListener('click', onClick)
    document.addEventListener('keydown', onKey)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('click', onClick)
    document.removeEventListener('keydown', onKey)
  })
}
