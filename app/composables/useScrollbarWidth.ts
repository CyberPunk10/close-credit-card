/** Ширина обычной полосы прокрутки в этом браузере; 0 — полосы поверх содержимого (телефоны, macOS) */
export function useScrollbarWidth() {
  const width = ref(0)
  onMounted(() => {
    const probe = document.createElement('div')
    probe.style.cssText = 'position:absolute;top:-9999px;width:100px;height:100px;overflow:scroll'
    document.body.append(probe)
    width.value = probe.offsetWidth - probe.clientWidth
    probe.remove()
  })
  return width
}
