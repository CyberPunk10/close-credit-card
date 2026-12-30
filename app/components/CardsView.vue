<script setup lang="ts">
import type { Card } from '~/utils/types'
import { PALETTE } from '~/utils/palette'
import { DEFAULT_APR } from '~/utils/planner'

const { state, removeCard } = useAppState()
const cards = computed(() => state.value.cards)
const today = isoDate()

function add() {
  state.value.cards.push(emptyCard(state.value.cards.map(c => c.color)))
}

function move(i: number, d: number) {
  const list = state.value.cards
  const j = i + d
  if (j < 0 || j >= list.length) return
  ;[list[i], list[j]] = [list[j]!, list[i]!]
}

function confirmRemove(c: Card) {
  menuFor.value = null
  if (confirm(`Удалить карту «${c.name}»? Записи журнала по ней останутся.`)) removeCard(c.id)
}

/* ---------- Меню настроек карточки ---------- */
const menuFor = ref<string | null>(null)
function onDocClick(e: MouseEvent) {
  if (menuFor.value && !(e.target as HTMLElement).closest('.settings')) menuFor.value = null
}
function onDocKey(e: KeyboardEvent) {
  if (e.key === 'Escape') menuFor.value = null
}
onMounted(() => {
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onDocKey)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onDocKey)
  stopDrag()
})

/* ---------- Перетаскивание карточек за ручку ---------- */
const grid = ref<HTMLElement>()
const dragId = ref<string | null>(null)
const drag = reactive({ x: 0, y: 0 })
let grab = { dx: 0, dy: 0 }
let last = { x: 0, y: 0 }

function cardEls() {
  return [...(grid.value?.querySelectorAll<HTMLElement>(':scope > .card') ?? [])]
}
/** Положение карточки без сдвига, который даёт перетаскивание */
function naturalRect(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  const isDragged = el.dataset.id === dragId.value
  return { left: r.left - (isDragged ? drag.x : 0), top: r.top - (isDragged ? drag.y : 0), width: r.width, height: r.height }
}
function follow() {
  const el = cardEls().find(e => e.dataset.id === dragId.value)
  if (!el) return
  const n = naturalRect(el)
  drag.x = last.x - grab.dx - n.left
  drag.y = last.y - grab.dy - n.top
}

function startDrag(e: PointerEvent, id: string) {
  if (e.button !== 0) return
  e.preventDefault()
  const el = (e.currentTarget as HTMLElement).closest<HTMLElement>('.card')!
  const r = el.getBoundingClientRect()
  grab = { dx: e.clientX - r.left, dy: e.clientY - r.top }
  last = { x: e.clientX, y: e.clientY }
  dragId.value = id
  drag.x = 0
  drag.y = 0
  menuFor.value = null
  window.addEventListener('pointermove', onDragMove)
  window.addEventListener('pointerup', stopDrag)
  window.addEventListener('pointercancel', stopDrag)
}

function onDragMove(e: PointerEvent) {
  if (!dragId.value) return
  last = { x: e.clientX, y: e.clientY }
  const list = state.value.cards
  const from = list.findIndex(c => c.id === dragId.value)
  // Над какой карточкой сейчас указатель — туда и переставляем
  for (const el of cardEls()) {
    if (el.dataset.id === dragId.value) continue
    const n = naturalRect(el)
    if (e.clientX > n.left && e.clientX < n.left + n.width && e.clientY > n.top && e.clientY < n.top + n.height) {
      const to = list.findIndex(c => c.id === el.dataset.id)
      const [moved] = list.splice(from, 1)
      list.splice(to, 0, moved!)
      nextTick(follow)
      break
    }
  }
  follow()
}

function stopDrag() {
  dragId.value = null
  drag.x = 0
  drag.y = 0
  window.removeEventListener('pointermove', onDragMove)
  window.removeEventListener('pointerup', stopDrag)
  window.removeEventListener('pointercancel', stopDrag)
}

/** Пустое поле суммы → null («банк не показывает»), а не 0 */
function setAmount(c: Card, key: 'minPayment' | 'gracePayment' | 'apr', v: string) {
  c[key] = v.trim() === '' ? null : Math.max(0, Number(v) || 0)
}
</script>

<template>
  <section>
    <div v-if="!cards.length" class="panel empty">
      <p>Карт пока нет. Начните с той, по которой самый большой долг, остальные добавите следом.</p>
    </div>
    <div v-else ref="grid" class="cards">
      <article
        v-for="(c, i) in cards" :key="c.id" :data-id="c.id"
        class="panel card" :class="{ dragging: dragId === c.id }"
        :style="{ '--c': c.color, transform: dragId === c.id ? `translate(${drag.x}px, ${drag.y}px)` : undefined }"
      >
        <header>
          <div class="head">
            <button
              class="handle" type="button" title="Перетащите, чтобы поменять порядок" :aria-label="`Переместить карту ${c.name}`"
              @pointerdown="startDrag($event, c.id)"
              @keydown.left.prevent="move(i, -1)" @keydown.right.prevent="move(i, 1)"
              @keydown.up.prevent="move(i, -1)" @keydown.down.prevent="move(i, 1)"
            >
              <svg viewBox="7.4 4.4 9.2 15.2" aria-hidden="true"><circle cx="9" cy="6" r="1.4" /><circle cx="15" cy="6" r="1.4" /><circle cx="9" cy="12" r="1.4" /><circle cx="15" cy="12" r="1.4" /><circle cx="9" cy="18" r="1.4" /><circle cx="15" cy="18" r="1.4" /></svg>
            </button>
            <NamePicker v-model="c.name" />
            <div class="settings">
              <button class="gear" type="button" title="Настройки карты" :aria-label="`Настройки карты ${c.name}`" :aria-expanded="menuFor === c.id" @click="menuFor = menuFor === c.id ? null : c.id">
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
              </button>
              <div v-if="menuFor === c.id" class="menu" role="menu">
                <div class="menu-colors" role="radiogroup" aria-label="Цвет карты">
                  <span class="muted small">Цвет</span>
                  <div class="swatches">
                    <button
                      v-for="p in PALETTE" :key="p.value"
                      class="color" :class="{ on: c.color === p.value }" :style="{ background: p.value }"
                      role="radio" :aria-checked="c.color === p.value" :aria-label="p.name" :title="p.name"
                      @click="c.color = p.value"
                    />
                  </div>
                </div>
                <button class="item" role="menuitem" :disabled="i === 0" @click="move(i, -1)">Переместить левее</button>
                <button class="item" role="menuitem" :disabled="i === cards.length - 1" @click="move(i, 1)">Переместить правее</button>
                <button class="item danger" role="menuitem" @click="confirmRemove(c)">Удалить карту</button>
              </div>
            </div>
          </div>
          <div v-if="c.debt > 0" class="debt-line">
            <span class="muted small">долг</span>
            <strong class="debt">{{ rub(c.debt) }}</strong>
            <span class="muted small">доступно {{ rub(Math.max(0, c.limit - c.debt)) }}</span>
          </div>
          <div v-else class="debt-line">
            <span class="free-badge">✓ Без долга</span>
            <span class="muted small">доступно {{ rub(Math.max(0, c.limit)) }}</span>
          </div>
          <div class="bar" :class="{ clear: c.debt <= 0 }" :title="c.debt > 0 ? `Использовано ${Math.round(c.debt / Math.max(c.limit, 1) * 100)}%` : 'Долга нет'">
            <i :style="{ width: c.debt > 0 ? Math.min(100, c.debt / Math.max(c.limit, 1) * 100) + '%' : '100%' }" />
          </div>
        </header>

        <!-- Строки как в банковской выписке: подпись слева, поле справа, единицы — внутри поля -->
        <div class="lines">
          <label class="line">
            <span class="lbl">Лимит</span>
            <span class="ctl"><input v-model.number="c.limit" class="input" type="number" min="0" step="1000"><i>₽</i></span>
          </label>
          <label class="line">
            <span class="lbl">Вся задолженность</span>
            <span class="ctl"><input v-model.number="c.debt" class="input" type="number" min="0" step="1000"><i>₽</i></span>
          </label>
        </div>

        <p v-if="c.debt <= 0" class="block no-debt muted small">
          Долга нет — платить по карте ничего не нужно. Появится долг — впишите задолженность, и здесь появятся поля платежа.
        </p>
        <fieldset v-else class="block">
          <legend class="sub">Ближайший платёж</legend>
          <p class="caption">Как в графике платежей в приложении банка. Чего банк не показывает — оставьте пустым.</p>
          <div class="lines">
            <label class="line">
              <span class="lbl">До какой даты</span>
              <span class="ctl"><input v-model="c.nextDue" class="input date" type="date"></span>
            </label>
            <p v-if="c.nextDue && c.nextDue < today" class="caption warn">Эта дата прошла — посмотрите новую в графике платежей.</p>
            <label class="line">
              <span class="lbl">Минимальный</span>
              <span class="ctl">
                <input :value="c.minPayment ?? ''" class="input" type="number" min="0" step="100" placeholder="нет" @input="setAmount(c, 'minPayment', ($event.target as HTMLInputElement).value)"><i>₽</i>
              </span>
            </label>
            <label class="line">
              <span class="lbl">Для беспроцентного периода</span>
              <span class="ctl">
                <input :value="c.gracePayment ?? ''" class="input" type="number" min="0" step="100" placeholder="нет" @input="setAmount(c, 'gracePayment', ($event.target as HTMLInputElement).value)"><i>₽</i>
              </span>
            </label>
          </div>
        </fieldset>

        <div class="lines">
          <label class="line">
            <span class="lbl">Годовая ставка</span>
            <span class="ctl">
              <input :value="c.apr ?? ''" class="input" type="number" min="0" step="0.1" :placeholder="`≈ ${DEFAULT_APR}`" @input="setAmount(c, 'apr', ($event.target as HTMLInputElement).value)"><i>%</i>
            </span>
          </label>
        </div>

        <label class="line memo">
          <span class="lbl">Заметка</span>
          <textarea v-model="c.note" class="input" rows="2" placeholder="Что важно помнить про эту карту" />
        </label>

      </article>
    </div>
    <button class="btn add" @click="add">Добавить карту</button>
  </section>
</template>

<style scoped>
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(340px, 100%), 1fr)); gap: 20px; align-items: start; }
.card { border-top: 8px solid var(--c); display: grid; gap: 18px; align-content: start; container-type: inline-size; }
.debt-line { display: flex; flex-wrap: wrap; gap: 2px 8px; align-items: baseline; margin-top: 6px; }
.debt-line > * { white-space: nowrap; }
.debt-line strong { font-size: 20px; font-weight: 600; }
.bar { height: 6px; background: var(--soft); border-radius: 3px; margin-top: 10px; overflow: hidden; }
.bar i { display: block; height: 100%; background: var(--c); transition: width 0.3s; }
/* Карта без долга: зелёная метка и тонкая зелёная полоса */
.free-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: 600;
  font-size: 15px;
  color: var(--ok);
  background: color-mix(in srgb, var(--ok) 12%, transparent);
  border-radius: 999px;
  padding: 2px 10px;
}
.bar.clear { height: 3px; }
.bar.clear i { background: var(--ok); opacity: 0.5; }
.no-debt { margin: 0; line-height: 1.45; }
.lines { display: grid; gap: 14px; }
/* Подпись над полем, прижата к нему; между полями — больше воздуха */
.line { display: grid; gap: 4px; cursor: pointer; }
.lbl { font-size: 13px; line-height: 1.25; color: var(--muted); padding-left: 1px; }
.line:focus-within .lbl { color: var(--ink); }
.ctl { position: relative; display: block; }
.line .input { padding: 8px 30px 8px 11px; font-variant-numeric: tabular-nums; }
.line .input.date { padding-right: 8px; }
.ctl i {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  font-style: normal;
  font-size: 14px;
  color: var(--muted);
  pointer-events: none;
}
.line .input::-webkit-inner-spin-button { display: none; }
.line .input[type='number'] { -moz-appearance: textfield; appearance: textfield; }

.card > * { min-width: 0; }
.head { display: flex; align-items: center; gap: 10px; min-width: 0; }
.head :deep(.picker) { flex: 0 1 auto; min-width: 0; }
.settings { margin-left: auto; }
.handle, .gear {
  flex: none;
  width: 30px;
  height: 34px;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 8px;
  background: none;
  color: var(--muted);
  cursor: pointer;
}
.handle { cursor: grab; touch-action: none; width: auto; padding: 0; place-items: center start; }
/* Точки ручки — ровно по левому краю содержимого карточки */
.handle svg { width: 9px; height: 15px; }
.gear:hover, .gear[aria-expanded='true'] { color: var(--ink); background: var(--soft); }
/* Ручка: без подложки, только темнеет — чтобы не выглядела отдельной кнопкой */
.handle:hover, .handle:focus-visible { color: var(--ink); }
.handle svg, .gear svg { fill: currentColor; }
.gear svg { width: 20px; height: 20px; }
.card.dragging { position: relative; z-index: 5; box-shadow: 0 18px 40px rgb(0 0 0 / 0.2); cursor: grabbing; }
.card.dragging .handle { cursor: grabbing; }

.settings { position: relative; flex: none; }
.menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 30;
  width: 236px;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 12px;
  box-shadow: 0 12px 32px rgb(0 0 0 / 0.16);
  padding: 8px;
  display: grid;
  gap: 2px;
}
.menu-colors { display: grid; gap: 8px; padding: 6px 8px 10px; border-bottom: 1px solid var(--soft); margin-bottom: 4px; }
.swatches { display: flex; flex-wrap: wrap; gap: 6px; }
.item {
  text-align: left;
  background: none;
  border: 0;
  border-radius: 8px;
  padding: 9px 10px;
  font-size: 15px;
  color: var(--ink);
  cursor: pointer;
}
.item:hover:not(:disabled) { background: var(--soft); }
.item:disabled { color: var(--muted); opacity: 0.5; cursor: default; }
.item.danger { color: var(--debt); }
.color {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 0;
  cursor: pointer;
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.08);
}
.color.on { box-shadow: 0 0 0 2px var(--paper), 0 0 0 4px var(--ink); }

textarea.input { resize: vertical; font-size: 15px; field-sizing: content; min-height: 62px; }
.line.memo textarea { padding: 8px 11px; }

.sub { font-weight: 600; font-size: 15px; color: var(--ink); }
.note-block { display: grid; gap: 6px; }
.block { border: 0; margin: 0; padding: 14px 0 0; border-top: 1px solid var(--soft); display: grid; gap: 10px; min-width: 0; }
.block legend { padding: 0; float: left; width: 100%; }
.caption { margin: -4px 0 0; font-size: 13px; color: var(--muted); line-height: 1.4; }
.caption.warn { margin: 0; color: var(--warn-ink); background: var(--warn-bg); padding: 6px 10px; border-radius: 6px; }
.add { margin-top: 20px; }
.empty p { margin: 0; }
</style>
