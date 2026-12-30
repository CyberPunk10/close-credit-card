<script setup lang="ts">
// Шпаргалка: пишется обычным текстом. Если строки пронумерованы подряд (1. 2. 3.),
// текст превращается в плашки, которые можно переставлять. «Изменить» снова показывает текст —
// уже в новом порядке.
import type { CheatStep } from '~/utils/types'

const { state } = useAppState()
const steps = computed(() => state.value.cheatSheet)
const free = computed(() => state.value.cheatFree)
const isEmpty = computed(() => !steps.value.length && !free.value.trim())

const editing = ref(false)
const draft = ref('')
const showEditor = computed(() => editing.value || isEmpty.value)

/** Плашки → текст с номерами в текущем порядке */
function toText() {
  if (steps.value.length) return steps.value.map((s, i) => `${i + 1}. ${s.text}`).join('\n')
  return free.value
}

/** Текст → плашки, если строки пронумерованы подряд с единицы; иначе null */
function parseSteps(text: string): CheatStep[] | null {
  const lines = text.split('\n')
  const out: CheatStep[] = []
  for (const raw of lines) {
    const line = raw.trimEnd()
    if (!line.trim()) continue
    const m = line.match(/^\s*(\d+)\s*[.)]\s*(.*)$/)
    if (m) {
      if (Number(m[1]) !== out.length + 1) return null
      out.push({ id: uid(), text: m[2]!.trim() })
    }
    else {
      // Строка без номера до первого пункта — это не нумерованный список
      if (!out.length) return null
      // Продолжение предыдущего пункта
      out[out.length - 1]!.text += `\n${line.trim()}`
    }
  }
  return out.length ? out : null
}

function startEdit() {
  draft.value = toText()
  editing.value = true
  nextTick(() => document.querySelector<HTMLTextAreaElement>('.cheat textarea')?.focus())
}

function save() {
  const text = draft.value.trim()
  const parsed = parseSteps(text)
  state.value.cheatSheet = parsed ?? []
  state.value.cheatFree = parsed ? '' : text
  editing.value = false
}

function cancelEdit() {
  editing.value = false
}

function move(i: number, d: number) {
  const list = state.value.cheatSheet
  const j = i + d
  if (j < 0 || j >= list.length) return
  ;[list[i], list[j]] = [list[j]!, list[i]!]
}

/* ---------- Перетаскивание плашек ---------- */
const root = ref<HTMLElement>()
const list = ref<HTMLElement>()
const dragId = ref<string | null>(null)
const offset = ref(0)
let pending: { id: string, y: number, touch: boolean, timer?: ReturnType<typeof setTimeout> } | null = null
let startY = 0
const GAP = 8

function onDown(e: PointerEvent, id: string) {
  if (e.button !== 0) return
  const touch = e.pointerType === 'touch'
  pending = { id, y: e.clientY, touch }
  // Слушаем окно: при перестановке плашка переезжает в списке, и её собственные события теряются
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', stopDrag)
  window.addEventListener('pointercancel', stopDrag)
  // На телефоне начинаем перетаскивание после удержания, иначе страница не прокручивалась бы
  if (touch) pending.timer = setTimeout(beginDrag, 280)
}

function beginDrag() {
  if (!pending) return
  dragId.value = pending.id
  startY = pending.y
  offset.value = 0
  navigator.vibrate?.(10)
}

function onMove(e: PointerEvent) {
  if (!pending) return
  if (!dragId.value) {
    if (Math.abs(e.clientY - pending.y) < 6) return
    // Палец сдвинулся до удержания — это прокрутка, а не перетаскивание
    if (pending.touch) { stopDrag(); return }
    beginDrag()
  }
  offset.value = e.clientY - startY
  const items = [...(list.value?.children ?? [])] as HTMLElement[]
  const i = state.value.cheatSheet.findIndex(s => s.id === dragId.value)
  const next = items[i + 1]
  const prev = items[i - 1]
  // Перескочили середину соседа — меняемся местами, плашка остаётся под пальцем
  if (offset.value > 0 && next) {
    const h = next.offsetHeight + GAP
    if (offset.value > h / 2) { move(i, 1); startY += h; offset.value -= h }
  }
  else if (offset.value < 0 && prev) {
    const h = prev.offsetHeight + GAP
    if (-offset.value > h / 2) { move(i, -1); startY -= h; offset.value += h }
  }
}

function stopDrag() {
  if (pending?.timer) clearTimeout(pending.timer)
  pending = null
  dragId.value = null
  offset.value = 0
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', stopDrag)
  window.removeEventListener('pointercancel', stopDrag)
}

// Пока тянем пальцем, страница не должна прокручиваться
function onTouchMove(e: TouchEvent) {
  if (dragId.value) e.preventDefault()
}
onMounted(() => root.value?.addEventListener('touchmove', onTouchMove, { passive: false }))
onBeforeUnmount(() => {
  root.value?.removeEventListener('touchmove', onTouchMove)
  stopDrag()
})

// Клавиатура: шаг в фокусе двигается Alt+↑ / Alt+↓
function onKey(e: KeyboardEvent, i: number) {
  if (e.altKey && e.key === 'ArrowUp') { e.preventDefault(); move(i, -1) }
  if (e.altKey && e.key === 'ArrowDown') { e.preventDefault(); move(i, 1) }
}
</script>

<template>
  <section ref="root" class="cheat panel" aria-labelledby="cheat-title">
    <div class="top">
      <h3 id="cheat-title">Шпаргалка для себя</h3>
      <button v-if="!showEditor" class="btn ghost" @click="startEdit">Изменить</button>
    </div>

    <!-- Редактирование: обычный текст -->
    <template v-if="showEditor">
      <p class="muted small">
        Запишите, как вы перекладываете деньги между картами и гасите их, — чтобы не забыть порядок. В расчёт плана не входит.
        Пронумеруйте шаги с новой строки — 1., 2., 3., — и они станут карточками, которые можно переставлять.
      </p>
      <textarea
        v-model="draft" class="input editor" rows="5"
        placeholder="1. Перевожу деньги с Озона на Т-Банк по СБП&#10;2. Гашу платёж для беспроцентного периода&#10;3. После выписки возвращаю деньги на Озон"
        @keydown.ctrl.enter="save" @keydown.meta.enter="save"
      />
      <div class="actions">
        <button class="btn" @click="save">Сохранить</button>
        <button v-if="!isEmpty" class="btn link" @click="cancelEdit">Отмена</button>
      </div>
    </template>

    <!-- Пронумерованные шаги — плашки -->
    <template v-else-if="steps.length">
      <p v-if="steps.length > 1" class="muted small">Порядок меняется перетаскиванием, на телефоне — удержите шаг и тяните.</p>
      <ol ref="list" class="steps">
        <li
          v-for="(st, i) in steps" :key="st.id"
          class="plate" :class="{ dragging: dragId === st.id }"
          :style="dragId === st.id ? { transform: `translateY(${offset}px)` } : undefined"
          tabindex="0" :aria-label="`Шаг ${i + 1}: ${st.text}`"
          @pointerdown="onDown($event, st.id)"
          @keydown="onKey($event, i)"
        >
          <span class="n">{{ i + 1 }}</span>
          <p class="text">{{ st.text }}</p>
        </li>
      </ol>
    </template>

    <!-- Текст без нумерации — как есть -->
    <p v-else class="free">{{ free }}</p>
  </section>
</template>

<style scoped>
.cheat { display: grid; gap: 12px; margin-bottom: 32px; }
.top { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.top h3 { font-size: 18px; }
.cheat > p { margin: 0; max-width: 75ch; }
.editor { resize: vertical; field-sizing: content; min-height: 120px; font-size: 15px; line-height: 1.5; }
.actions { display: flex; gap: 8px; align-items: center; }
.free { margin: 0; white-space: pre-wrap; font-size: 15px; line-height: 1.5; max-width: 75ch; }

.steps { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.plate {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
  background: var(--soft);
  border: 1px solid transparent;
  border-radius: 10px;
  padding: 10px 14px 10px 10px;
  cursor: grab;
  user-select: none;
  touch-action: pan-y;
  position: relative;
}
.plate:hover { border-color: var(--line); }
.plate.dragging {
  cursor: grabbing;
  z-index: 2;
  background: var(--paper);
  border-color: var(--ink);
  box-shadow: 0 10px 24px rgb(0 0 0 / 0.16);
}
.n {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--ink);
  color: var(--paper);
  display: grid;
  place-items: center;
  font-family: var(--display);
  font-size: 13px;
}
.text { margin: 3px 0 0; font-size: 15px; line-height: 1.45; overflow-wrap: anywhere; white-space: pre-wrap; }
</style>
