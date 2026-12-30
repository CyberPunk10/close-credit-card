/** Подходит ли экран под медиазапрос; обновляется при повороте и изменении окна */
export function useMediaQuery(query: string) {
  const matches = ref(false)
  let mq: MediaQueryList | undefined
  const update = (e: MediaQueryList | MediaQueryListEvent) => { matches.value = e.matches }
  onMounted(() => {
    mq = window.matchMedia(query)
    update(mq)
    mq.addEventListener('change', update)
  })
  onBeforeUnmount(() => mq?.removeEventListener('change', update))
  return matches
}
