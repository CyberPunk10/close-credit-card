<script setup lang="ts">
// График по календарным годам: январь — декабрь выбранного года.
// Прошлые месяцы — фактический долг на конец месяца (восстановлен по записанным платежам),
// дальше — план до нуля и накопления до конца года погашения. Месяцы без данных — серые.
import type { Baseline, Card } from '~/utils/types'
import type { PlanResult } from '~/utils/planner'

const props = defineProps<{ plan: PlanResult, cards: Card[], baseline: Baseline | null, monthly: number }>()
const { state } = useAppState()

const H = 220
const PAD_B = 28
const GAP = 6
const MONTH_LETTERS = ['Я', 'Ф', 'М', 'А', 'М', 'И', 'И', 'А', 'С', 'О', 'Н', 'Д']

type Kind = 'debt' | 'past' | 'save' | 'empty'
interface Col {
  month: string
  total: number
  kind: Kind
  parts: { card: Card, value: number }[]
}

/* ---------- Прошлые месяцы: долг на конец месяца по журналу платежей ---------- */
const past = computed(() => {
  const journal = state.value.journal
  if (!journal.length) return new Map<string, Record<string, number>>()
  const first = journal.reduce((m, j) => (j.date.slice(0, 7) < m ? j.date.slice(0, 7) : m), props.plan.start)
  // Долг на начало текущего месяца — его уже посчитал план; если карты уже закрыты, плана нет — берём текущий долг
  let start: Record<string, number> = {}
  for (const c of props.cards) start[c.id] = props.plan.months[0]?.cards[c.id]?.start ?? Math.max(0, c.debt)
  const out = new Map<string, Record<string, number>>()
  // Идём назад: конец месяца M = начало месяца M+1; начало M = конец M + платежи M − начисления M
  for (let m = addMonths(props.plan.start, -1); m >= first; m = addMonths(m, -1)) {
    out.set(m, { ...start })
    const prev: Record<string, number> = { ...start }
    for (const j of journal) {
      if (!j.date.startsWith(m)) continue
      const fee = j.fee || 0
      if (j.type === 'payment') prev[j.cardId] = (prev[j.cardId] || 0) + j.amount
      else if (j.type === 'purchase' || j.type === 'interest' || j.type === 'fee') prev[j.cardId] = (prev[j.cardId] || 0) - j.amount
      else {
        prev[j.cardId] = (prev[j.cardId] || 0) - j.amount - fee
        if (j.toCardId) prev[j.toCardId] = (prev[j.toCardId] || 0) + j.amount
      }
    }
    for (const k in prev) prev[k] = Math.max(0, prev[k]!)
    start = prev
  }
  return out
})

/* ---------- Все месяцы с данными: прошлое, план, накопления ---------- */
const byMonth = computed(() => {
  const map = new Map<string, Col>()
  for (const [month, d] of past.value) {
    const parts = props.cards.map(c => ({ card: c, value: d[c.id] ?? 0 })).filter(p => p.value > 0)
    map.set(month, { month, total: parts.reduce((s, p) => s + p.value, 0), kind: 'past', parts })
  }
  for (const m of props.plan.months) {
    map.set(m.month, m.totalEnd > 0
      ? { month: m.month, total: m.totalEnd, kind: 'debt', parts: props.cards.map(c => ({ card: c, value: m.cards[c.id]?.end ?? 0 })).filter(p => p.value > 0) }
      : { month: m.month, total: m.leftover, kind: 'save', parts: [] })
  }
  const last = props.plan.months.at(-1)
  if (props.plan.payoffMonth && last) {
    // Накопления — до конца года, в котором долг закрыт
    for (let k = 1; k <= saveMonthsAfter(props.plan.payoffMonth); k++) {
      const month = addMonths(last.month, k)
      map.set(month, { month, total: last.leftover + props.monthly * k, kind: 'save', parts: [] })
    }
  }
  return map
})

/* ---------- Годы и выбранный год ---------- */
const years = computed(() => {
  const ms = [...byMonth.value.keys()].sort()
  if (!ms.length) return [Number(props.plan.start.slice(0, 4))]
  const from = Number(ms[0]!.slice(0, 4))
  const to = Number(ms.at(-1)!.slice(0, 4))
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
})
const year = ref(Number(props.plan.start.slice(0, 4)))
watch(years, (ys) => {
  if (!ys.includes(year.value)) year.value = ys.includes(Number(props.plan.start.slice(0, 4))) ? Number(props.plan.start.slice(0, 4)) : ys[0]!
}, { immediate: true })

const cols = computed<Col[]>(() => Array.from({ length: 12 }, (_, i) => {
  const month = `${year.value}-${String(i + 1).padStart(2, '0')}`
  return byMonth.value.get(month) ?? { month, total: 0, kind: 'empty', parts: [] }
}))

/* ---------- Размеры: 12 столбиков на всю ширину ---------- */
const box = ref<HTMLElement>()
const width = ref(720)
let ro: ResizeObserver | undefined
onMounted(() => {
  ro = new ResizeObserver(([e]) => { width.value = e!.contentRect.width })
  if (box.value) ro.observe(box.value)
})
onBeforeUnmount(() => ro?.disconnect())
const narrow = computed(() => width.value < 520)
const step = computed(() => width.value / 12)
const barW = computed(() => Math.max(8, step.value - (narrow.value ? 3 : GAP)))

// Масштаб — по выбранному году
const max = computed(() => {
  const b = (props.baseline?.months ?? []).filter(m => m.month.startsWith(String(year.value))).map(m => m.total)
  return Math.max(1, ...cols.value.map(c => c.total), ...b)
})
const y = (v: number) => (H - PAD_B) * (1 - v / max.value)

const baselinePath = computed(() => {
  if (!props.baseline) return ''
  const pts = props.baseline.months
    .filter(m => m.month.startsWith(String(year.value)))
    .map(m => `${(Number(m.month.slice(5)) - 1) * step.value + barW.value / 2},${y(m.total)}`)
  return pts.length > 1 ? `M${pts.join(' L')}` : ''
})

function segments(parts: { card: Card, value: number }[]) {
  let acc = 0
  return parts.map((p) => {
    const top = y(acc + p.value)
    const h = y(acc) - top
    acc += p.value
    return { ...p, top, h }
  })
}

function tip(c: Col) {
  const t = monthTitle(c.month)
  if (c.kind === 'empty') return `${t}: нет данных`
  if (c.kind === 'save') return `${t}: накоплено ${rub(c.total)}`
  return `${t}: долг на конец месяца ${rub(c.total)}${c.kind === 'past' ? ' (факт)' : ''}`
}
const label = (c: Col) => narrow.value ? MONTH_LETTERS[Number(c.month.slice(5)) - 1] : monthShort(c.month)
const isNow = (c: Col) => c.month === props.plan.start
</script>

<template>
  <figure class="chart">
    <span class="muted small cap">Долг на конец месяца</span>
    <div class="layout">
    <div ref="box" class="box">
      <svg :viewBox="`0 0 ${width} ${H}`" :width="width" :height="H" role="img" :aria-label="`Долг и накопления по месяцам, ${year}`">
        <g v-for="(c, i) in cols" :key="c.month" :transform="`translate(${i * step},0)`" :class="`col-${c.kind}`">
          <title>{{ tip(c) }}</title>
          <template v-if="c.kind === 'debt' || c.kind === 'past'">
            <rect
              v-for="s in segments(c.parts)" :key="s.card.id"
              :y="s.top" :width="barW" :height="Math.max(0, s.h - 1)" :fill="s.card.color" rx="2"
            />
          </template>
          <rect v-else-if="c.kind === 'save'" :y="y(c.total)" :width="barW" :height="Math.max(0, H - PAD_B - y(c.total))" class="save" rx="2" />
          <rect v-else :y="H - PAD_B - 4" :width="barW" height="4" class="none" rx="2" />
          <text :x="barW / 2" :y="H - 10" text-anchor="middle" class="lbl" :class="{ now: isNow(c), dim: c.kind === 'empty' }">{{ label(c) }}</text>
        </g>
        <path v-if="baselinePath" :d="baselinePath" class="base" />
      </svg>
    </div>
    <!-- Годы — справа, столбиком; на телефоне — строкой сверху -->
    <div v-if="years.length > 1" class="years" role="tablist" aria-label="Год" aria-orientation="vertical">
      <button v-for="yy in years" :key="yy" role="tab" :aria-selected="yy === year" :class="{ on: yy === year }" @click="year = yy">{{ yy }}</button>
    </div>
    </div>

    <figcaption class="legend small">
      <span v-for="c in cards.filter(c => [...byMonth.values()].some(m => m.parts.some(p => p.card.id === c.id)))" :key="c.id">
        <i class="swatch" :style="{ background: c.color }" /> {{ c.name }}
      </span>
      <span v-if="[...byMonth.values()].some(c => c.kind === 'save')"><i class="swatch save-sw" /> Накопления после погашения, если откладывать ту же сумму</span>
      <span v-if="cols.some(c => c.kind === 'empty')"><i class="swatch none-sw" /> Нет данных</span>
      <span v-if="baselinePath"><i class="dash" /> Зафиксированный план</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.chart { margin: 0; }
.cap { display: block; margin-bottom: 10px; }
.layout { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 16px; align-items: start; }
.years {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 3px;
  border-radius: 12px;
  background: var(--soft);
  max-height: 220px;
  overflow-y: auto;
}
.years button {
  border: 0;
  background: none;
  color: var(--muted);
  font-size: 14px;
  font-weight: 500;
  padding: 4px 12px;
  border-radius: 999px;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
}
.years button:hover { color: var(--ink); }
.years button.on { background: var(--paper); color: var(--ink); box-shadow: 0 1px 3px rgb(0 0 0 / 0.1); }
.years button { border-radius: 9px; }
@media (max-width: 600px) {
  .layout { grid-template-columns: minmax(0, 1fr); }
  .years { order: -1; flex-direction: row; justify-self: start; border-radius: 999px; max-height: none; overflow-x: auto; }
  .years button { border-radius: 999px; }
}
.box { width: 100%; }
svg { display: block; overflow: visible; }
.lbl { font-size: 11px; fill: var(--muted); font-family: var(--text); }
.lbl.now { fill: var(--ink); font-weight: 700; }
.lbl.dim { fill: var(--line); }
.col-past rect { opacity: 0.55; }
.save { fill: var(--ok); opacity: 0.55; }
.none { fill: var(--line); opacity: 0.6; }
rect { transition: y 0.3s, height 0.3s; }
.base { fill: none; stroke: var(--ink); stroke-width: 1.5; stroke-dasharray: 4 4; }
.legend { display: flex; flex-wrap: wrap; gap: 6px 18px; margin-top: 10px; color: var(--muted); }
.legend span { display: inline-flex; align-items: center; gap: 6px; }
.save-sw { background: var(--ok); opacity: 0.55; }
.none-sw { background: var(--line); }
.dash { display: inline-block; width: 18px; border-top: 1.5px dashed var(--ink); }
</style>
