<script setup lang="ts">
// Список доходов или трат: название, сумма в месяц, число месяца. Строки переставляются за ручку.
// На телефоне строка показывается готовой записью; поля — по «Изменить» в меню строки
import type { Flow } from '~/utils/types'

const props = defineProps<{
  title: string
  addLabel: string
  placeholder: string
  empty: string
  /** Число можно не указывать (траты): тогда сумма делится между доходами пропорционально их суммам */
  dayOptional?: boolean
}>()
const items = defineModel<Flow[]>('items', { required: true })

const total = computed(() => sumAmounts(items.value))
const list = useTemplateRef('list')
const { dragId, onPointerDown, dragStyle } = useListDrag(() => items.value, list, { itemSelector: '.row.item' })

/** Телефон: строки — записями, правка — по одной */
const compact = useMediaQuery('(max-width: 520px)')
const editingId = ref<string | null>(null)
const menuFor = ref<string | null>(null)
const showFields = (id: string) => !compact.value || editingId.value === id
useDismiss(target => !!(target as Element).closest?.('.more-wrap'), () => { menuFor.value = null }, computed(() => menuFor.value !== null))

function focusName(id: string) {
  nextTick(() => list.value?.querySelector<HTMLInputElement>(`[data-id="${id}"] .name`)?.focus())
}
function add() {
  const it: Flow = { id: uid(), name: '', amount: 0, day: props.dayOptional ? null : 1 }
  items.value.push(it)
  editingId.value = it.id
  focusName(it.id)
}
function edit(id: string) {
  menuFor.value = null
  editingId.value = id
  focusName(id)
}
/** Пустое число — «не указано» (если можно), иначе 1; вне 1–31 — к ближайшему краю */
function setDay(it: Flow, v: string) {
  it.day = v.trim() === '' ? (props.dayOptional ? null : 1) : Math.min(31, Math.max(1, Math.round(Number(v)) || 1))
}
function remove(id: string) {
  menuFor.value = null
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
        v-for="(it, i) in items" :key="it.id" :data-id="it.id"
        class="row item" :class="{ dragging: dragId === it.id, record: !showFields(it.id), editing: compact && editingId === it.id }"
        :style="dragStyle(it.id)"
      >
        <button
          class="handle" type="button" title="Перетащите, чтобы поменять порядок" :aria-label="`Переместить ${it.name || 'строку'}`"
          @pointerdown="onPointerDown($event, it.id)" @keydown.up.prevent="moveItem(items, i, -1)" @keydown.down.prevent="moveItem(items, i, 1)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.4" /><circle cx="15" cy="6" r="1.4" /><circle cx="9" cy="12" r="1.4" /><circle cx="15" cy="12" r="1.4" /><circle cx="9" cy="18" r="1.4" /><circle cx="15" cy="18" r="1.4" /></svg>
        </button>

        <!-- Телефон: готовая запись -->
        <template v-if="!showFields(it.id)">
          <div class="info">
            <span class="info-name">{{ it.name || 'Без названия' }}</span>
            <span class="muted small">{{ it.day ? `${it.day}-го числа` : 'без числа — со всех доходов по их доле' }}</span>
          </div>
          <strong class="info-amount">{{ rub(it.amount) }}</strong>
          <div class="more-wrap">
            <button class="more" type="button" :aria-label="`Действия: ${it.name || 'строка'}`" :aria-expanded="menuFor === it.id" @click="menuFor = menuFor === it.id ? null : it.id">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
            </button>
            <div v-if="menuFor === it.id" class="menu" role="menu">
              <button class="item-btn" role="menuitem" @click="edit(it.id)">Изменить</button>
              <button class="item-btn danger" role="menuitem" @click="remove(it.id)">Удалить</button>
            </div>
          </div>
        </template>

        <!-- Поля: всегда на компьютере, на телефоне — при правке. Подписи видны на телефоне -->
        <template v-else>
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
            <input
              :value="it.day ?? ''" class="input day" type="number" min="1" max="31" aria-label="Число месяца"
              :placeholder="dayOptional ? '—' : ''"
              :title="dayOptional ? 'Число месяца. Не указано — трата делится между доходами пропорционально их суммам' : 'Число месяца'"
              @change="setDay(it, ($event.target as HTMLInputElement).value)"
            >
          </label>
          <button v-if="compact" class="btn done" @click="editingId = null">Готово</button>
          <button v-else class="remove" type="button" :aria-label="`Удалить ${it.name || 'строку'}`" title="Удалить" @click="remove(it.id)">✕</button>
        </template>
      </div>
    </div>

    <p v-if="dayOptional && items.length" class="muted small hint">
      Трату закрывает доход, который приходит в её число или раньше. Без числа — делится между доходами пропорционально их суммам.
    </p>
    <button class="btn ghost" @click="add">{{ addLabel }}</button>
  </div>
</template>

<style scoped>
.flow { display: grid; gap: 14px; align-content: start; }
.flow > .btn { justify-self: start; }
.head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 4px 12px; }
.head h2 { font-size: 20px; }
.head strong { font-family: var(--display); font-weight: 500; font-size: 20px; white-space: nowrap; }
.empty, .hint { margin: 0; }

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
  /* Телефон: каждая строка — отдельная плашка. Запись: ручка, название и число, сумма, меню.
     При правке — поля с подписями и кнопка «Готово» */
  .labels { display: none; }
  .cap { display: block; }
  .row.item {
    padding: 10px 6px 10px 6px;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--paper);
  }
  .row.record { grid-template-columns: 18px minmax(0, 1fr) auto 32px; gap: 10px; }
  .row.editing { grid-template-columns: 18px minmax(0, 1fr) 72px; row-gap: 10px; padding-right: 12px; }
  .row.editing .handle { grid-row: 1 / span 2; align-self: center; }
  .handle { color: var(--muted); }
  .name-cell { grid-column: 2 / -1; }
  .done { grid-column: 2 / -1; justify-self: start; padding: 7px 18px; }

  .info { display: grid; gap: 1px; min-width: 0; }
  .info-name { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .info-amount { font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .more-wrap { position: relative; }
  .more { width: 32px; height: 32px; display: grid; place-items: center; border: 0; border-radius: 8px; background: none; color: var(--muted); cursor: pointer; }
  .more:hover, .more[aria-expanded='true'] { background: var(--soft); color: var(--ink); }
  .more svg { width: 18px; height: 18px; fill: currentColor; }
  .menu {
    position: absolute;
    right: 0;
    top: calc(100% + 4px);
    z-index: 5;
    min-width: 150px;
    display: grid;
    padding: 6px;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 10px;
    box-shadow: 0 10px 24px rgb(0 0 0 / 0.12);
  }
  .item-btn { text-align: left; padding: 8px 10px; border: 0; border-radius: 6px; background: none; font: inherit; font-size: 15px; color: var(--ink); cursor: pointer; }
  .item-btn:hover { background: var(--soft); }
  .item-btn.danger { color: var(--debt); }
}
</style>
