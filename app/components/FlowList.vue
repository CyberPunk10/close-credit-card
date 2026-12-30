<script setup lang="ts">
import type { Flow } from '~/utils/types'

const props = defineProps<{ title: string, items: Flow[], addLabel: string, placeholder: string, empty: string }>()

const total = computed(() => props.items.reduce((s, x) => s + (Number(x.amount) || 0), 0))
const list = ref<HTMLElement>()

function add() {
  props.items.push({ id: uid(), name: '', amount: 0, day: 1 })
  // Сразу ставим курсор в название новой строки
  nextTick(() => list.value?.querySelector<HTMLInputElement>('.row:last-child .name')?.focus())
}
function remove(id: string) {
  const i = props.items.findIndex(x => x.id === id)
  if (i >= 0) props.items.splice(i, 1)
}
function move(i: number, d: number) {
  const j = i + d
  if (j < 0 || j >= props.items.length) return
  const [it] = props.items.splice(i, 1)
  props.items.splice(j, 0, it!)
}

/* ---------- Перетаскивание строк за ручку ---------- */
const dragId = ref<string | null>(null)
const offset = ref(0)
let startY = 0
const GAP = 8

function rowEls() {
  return [...(list.value?.querySelectorAll<HTMLElement>('.row.item') ?? [])]
}
function startDrag(e: PointerEvent, id: string) {
  if (e.button !== 0) return
  e.preventDefault()
  dragId.value = id
  startY = e.clientY
  offset.value = 0
  window.addEventListener('pointermove', onDrag)
  window.addEventListener('pointerup', stopDrag)
  window.addEventListener('pointercancel', stopDrag)
}
function onDrag(e: PointerEvent) {
  if (!dragId.value) return
  offset.value = e.clientY - startY
  const els = rowEls()
  const i = props.items.findIndex(x => x.id === dragId.value)
  const next = els[i + 1]
  const prev = els[i - 1]
  // Перескочили середину соседней строки — меняемся местами, строка остаётся под пальцем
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
  dragId.value = null
  offset.value = 0
  window.removeEventListener('pointermove', onDrag)
  window.removeEventListener('pointerup', stopDrag)
  window.removeEventListener('pointercancel', stopDrag)
}
onBeforeUnmount(stopDrag)
</script>

<template>
  <div class="panel flow">
    <div class="head">
      <h2>{{ title }}</h2>
      <strong>{{ rub(total) }}</strong>
    </div>

    <p v-if="!items.length" class="muted small empty">{{ empty }}</p>
    <div v-else ref="list" class="rows">
      <div class="row labels small muted" aria-hidden="true">
        <span /><span>Название</span><span>В месяц</span><span>Число</span><span />
      </div>
      <div
        v-for="(it, i) in items" :key="it.id"
        class="row item" :class="{ dragging: dragId === it.id }"
        :style="dragId === it.id ? { transform: `translateY(${offset}px)` } : undefined"
      >
        <button
          class="handle" type="button" title="Перетащите, чтобы поменять порядок" :aria-label="`Переместить ${it.name || 'строку'}`"
          @pointerdown="startDrag($event, it.id)" @keydown.up.prevent="move(i, -1)" @keydown.down.prevent="move(i, 1)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.4" /><circle cx="15" cy="6" r="1.4" /><circle cx="9" cy="12" r="1.4" /><circle cx="15" cy="12" r="1.4" /><circle cx="9" cy="18" r="1.4" /><circle cx="15" cy="18" r="1.4" /></svg>
        </button>
        <input v-model="it.name" class="input name" :placeholder="placeholder" aria-label="Название">
        <span class="ctl">
          <input v-model.number="it.amount" class="input num" type="number" min="0" step="500" aria-label="Сумма в месяц">
          <i>₽</i>
        </span>
        <input v-model.number="it.day" class="input day" type="number" min="1" max="31" aria-label="Число месяца" title="Число месяца">
        <button class="remove" type="button" :aria-label="`Удалить ${it.name || 'строку'}`" title="Удалить" @click="remove(it.id)">✕</button>
      </div>
    </div>

    <button class="btn ghost" @click="add">{{ addLabel }}</button>
  </div>
</template>

<style scoped>
.flow { display: grid; gap: 14px; align-content: start; }
.flow > .btn { justify-self: start; }
.head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 4px 12px; }
.head h2 { font-size: 20px; }
.head strong { font-family: var(--display); font-weight: 500; font-size: 20px; white-space: nowrap; }
.empty { margin: 0; }

.rows { display: grid; gap: 8px; }
/* Заголовки колонок и строки — одна и та же сетка, поэтому всё стоит ровно */
.row { display: grid; grid-template-columns: 18px minmax(0, 1fr) 124px 64px 28px; gap: 8px; align-items: center; position: relative; }
.row.dragging { z-index: 3; background: var(--paper); box-shadow: 0 8px 20px rgb(0 0 0 / 0.14); border-radius: 8px; }
.handle {
  width: 18px;
  height: 34px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  background: none;
  color: var(--line);
  cursor: grab;
  touch-action: none;
}
.handle svg { width: 18px; height: 18px; fill: currentColor; }
.row:hover .handle, .handle:focus-visible { color: var(--muted); }
.handle:hover, .dragging .handle { color: var(--ink); }
.dragging .handle { cursor: grabbing; }
.labels { padding-left: 2px; }
.ctl { position: relative; display: block; }
.ctl .input { padding-right: 26px; }
.ctl i { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); font-style: normal; font-size: 14px; color: var(--muted); pointer-events: none; }
.num, .day { font-variant-numeric: tabular-nums; }
.num::-webkit-inner-spin-button, .day::-webkit-inner-spin-button { display: none; }
.num, .day { -moz-appearance: textfield; appearance: textfield; }
.remove {
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--muted);
  cursor: pointer;
}
.remove:hover { color: var(--debt); background: var(--soft); }

@media (max-width: 520px) {
  /* Узкий экран: название на всю строку, под ним сумма, число и удаление */
  .labels { display: none; }
  /* Ручка — слева на обе строки: название сверху, сумма, число и удаление снизу */
  .row { grid-template-columns: 18px minmax(0, 1fr) 64px 28px; padding-bottom: 10px; border-bottom: 1px solid var(--soft); }
  .row .handle { grid-row: 1 / span 2; align-self: center; }
  .row .name { grid-column: 2 / -1; }
  .handle { color: var(--muted); }
}
</style>
