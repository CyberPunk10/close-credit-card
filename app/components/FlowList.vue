<script setup lang="ts">
// Список доходов или трат: название, сумма в месяц, число месяца. Строки переставляются за ручку
import type { Flow } from '~/utils/types'

defineProps<{ title: string, addLabel: string, placeholder: string, empty: string }>()
const items = defineModel<Flow[]>('items', { required: true })

const total = computed(() => sumAmounts(items.value))
const list = useTemplateRef('list')
const { dragId, onPointerDown, dragStyle } = useListDrag(() => items.value, list, { itemSelector: '.row.item' })

function add() {
  items.value.push({ id: uid(), name: '', amount: 0, day: 1 })
  // Сразу ставим курсор в название новой строки
  nextTick(() => list.value?.querySelector<HTMLInputElement>('.row:last-child .name')?.focus())
}
function remove(id: string) {
  items.value = items.value.filter(x => x.id !== id)
}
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
        :style="dragStyle(it.id)"
      >
        <button
          class="handle" type="button" title="Перетащите, чтобы поменять порядок" :aria-label="`Переместить ${it.name || 'строку'}`"
          @pointerdown="onPointerDown($event, it.id)" @keydown.up.prevent="moveItem(items, i, -1)" @keydown.down.prevent="moveItem(items, i, 1)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.4" /><circle cx="15" cy="6" r="1.4" /><circle cx="9" cy="12" r="1.4" /><circle cx="15" cy="12" r="1.4" /><circle cx="9" cy="18" r="1.4" /><circle cx="15" cy="18" r="1.4" /></svg>
        </button>
        <!-- Подписи полей видны на телефоне, где у строк нет общей шапки -->
        <label class="cell name-cell">
          <span class="cap small muted">Название</span>
          <input v-model="it.name" class="input name" :placeholder="placeholder" aria-label="Название">
        </label>
        <label class="cell">
          <span class="cap small muted">В месяц</span>
          <span class="ctl">
            <input v-model.number="it.amount" class="input num" type="number" min="0" step="500" aria-label="Сумма в месяц">
            <i>₽</i>
          </span>
        </label>
        <label class="cell">
          <span class="cap small muted">Число</span>
          <input v-model.number="it.day" class="input day" type="number" min="1" max="31" aria-label="Число месяца" title="Число месяца">
        </label>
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
.cell { display: grid; gap: 3px; min-width: 0; }
.cap { display: none; }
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
  /* Узкий экран: каждая строка — отдельная плашка с подписями полей.
     Ручка слева на всю высоту, сверху название и удаление, снизу сумма и число */
  .labels { display: none; }
  .cap { display: block; }
  .row.item {
    grid-template-columns: 18px minmax(0, 1fr) 72px 28px;
    row-gap: 10px;
    padding: 10px 8px 12px 6px;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--bg);
  }
  .row .handle { grid-row: 1 / span 2; align-self: center; color: var(--muted); }
  .name-cell { grid-column: 2 / 4; }
  .remove { grid-column: 4; grid-row: 1; align-self: end; margin-bottom: 3px; }
}
</style>
