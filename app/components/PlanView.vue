<script setup lang="ts">
import type { MonthPlan, PlanResult, ScheduledItem } from '~/utils/planner'
import type { JournalEntry } from '~/utils/types'

const props = defineProps<{ plan: PlanResult }>()
const { state, card, addEntry, removeEntry, editEntry } = useAppState()
const s = computed(() => state.value.settings)

const strategies = [
  { value: 'avalanche', label: 'Сначала карты с большей ставкой' },
  { value: 'snowball', label: 'Сначала карты с меньшим долгом' },
  { value: 'order', label: 'В порядке карт на вкладке «Карты»' },
]

const baseline = computed(() => state.value.baseline)
const baselineDiff = computed(() => {
  const b = baseline.value?.payoffMonth
  const c = props.plan.payoffMonth
  if (!b || !c) return null
  return monthsBetween(b, c)
})

function fixPlan() {
  state.value.baseline = {
    createdAt: isoDate(),
    payoffMonth: props.plan.payoffMonth,
    months: props.plan.months.map(m => ({ month: m.month, total: m.totalEnd })),
  }
}

const name = (id: string) => card(id)?.name ?? '—'

const today = isoDate()

interface DayRow { date: string, entry?: JournalEntry, item?: ScheduledItem }

/** Сделанное (из журнала) и запланированное — в одну ленту по дням */
function rowsFor(m: MonthPlan, i: number): DayRow[] {
  const rows: DayRow[] = []
  if (i === 0) {
    for (const j of state.value.journal) {
      if (j.date.startsWith(m.month) && j.type === 'payment') rows.push({ date: j.date, entry: j })
    }
  }
  for (const it of m.schedule) rows.push({ date: it.date, item: it })
  return rows.sort((a, b) => a.date.localeCompare(b.date) || (a.entry ? -1 : 1))
}

const dayNum = (date: string) => Number(date.slice(8))
const nextDayText = (date: string) => {
  const d = parseDate(date)
  d.setDate(d.getDate() + 1)
  return dayMonth(isoDate(d))
}
const isAuto = (it: ScheduledItem) => s.value.autopilot && !state.value.autoSkip.includes(it.key)

function markDone(it: ScheduledItem) {
  addEntry({ date: today, type: 'payment', cardId: it.cardId, amount: it.amount, planned: it.amount, note: '', planKey: it.key })
}

function setAmount(e: JournalEntry, v: string) {
  const amount = Math.max(0, Math.round(Number(v) || 0))
  if (amount !== e.amount) editEntry(e.id, { amount, auto: false })
}

function undo(e: JournalEntry) {
  if (confirm('Убрать запись? Долг по карте вернётся, а этот платёж снова появится в плане как невыполненный.')) removeEntry(e.id)
}

const activeCards = computed(() => state.value.cards)

// Сколько отдаём по картам в месяц — после погашения это можно откладывать
const monthlyFree = computed(() => Math.max(0, props.plan.months.at(-1)?.free ?? 0))
// После погашения — накопления до конца года погашения: та же сумма каждый месяц, без процентов по вкладу
const savingMonths = computed(() => {
  const last = props.plan.months.at(-1)
  if (!props.plan.payoffMonth || !last || monthlyFree.value <= 0) return []
  const payDay = Math.min(...state.value.incomes.filter(x => Number(x.amount) > 0).map(x => x.day || 1), 31)
  return Array.from({ length: saveMonthsAfter(props.plan.payoffMonth) }, (_, i) => {
    const month = addMonths(last.month, i + 1)
    const day = Math.min(Number.isFinite(payDay) ? payDay : 1, Number(monthEnd(month).slice(8)))
    return { month, date: `${month}-${String(day).padStart(2, '0')}`, put: monthlyFree.value, total: last.leftover + monthlyFree.value * (i + 1) }
  })
})

const savedYearAfter = computed(() => {
  const last = props.plan.months.at(-1)
  if (!props.plan.payoffMonth || !last) return 0
  const n = saveMonthsAfter(props.plan.payoffMonth)
  return n > 0 ? last.leftover + monthlyFree.value * n : 0
})

/** Сравнение с планом: на сколько больше или меньше внесено */
function vsPlan(paid: number, planned?: number) {
  if (planned === undefined || planned === null) return null
  const diff = Math.round(paid - planned)
  if (diff === 0) return null
  return diff > 0
    ? { kind: 'more', text: `больше плана на ${rub(diff)}` }
    : { kind: 'less', text: `меньше плана на ${rub(-diff)}` }
}

/** Прошедшие месяцы: что на самом деле внесено, в сравнении с планом */
const history = computed(() => {
  const byMonth = new Map<string, JournalEntry[]>()
  for (const j of state.value.journal) {
    if (j.type !== 'payment' || j.date.slice(0, 7) >= props.plan.start) continue
    const m = j.date.slice(0, 7)
    if (!byMonth.has(m)) byMonth.set(m, [])
    byMonth.get(m)!.push(j)
  }
  return [...byMonth.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, entries]) => {
      entries.sort((a, b) => a.date.localeCompare(b.date))
      const paid = entries.reduce((s, e) => s + e.amount, 0)
      const withPlan = entries.filter(e => e.planned !== undefined)
      const planned = withPlan.length ? entries.reduce((s, e) => s + (e.planned ?? e.amount), 0) : undefined
      return { month, entries, paid, planned }
    })
})

const fmtApr = (v: number) => String(v).replace('.', ',')

/** Раскрыть справку «Как платить меньше процентов» и прокрутить к ней */
function openTips() {
  const el = document.getElementById('tips') as HTMLDetailsElement | null
  if (!el) return
  el.open = true
  el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const monthsLeft = computed(() => props.plan.payoffMonth ? monthsBetween(props.plan.start, props.plan.payoffMonth) + 1 : null)

// Что будет, если отдавать по картам на 10 000 ₽ больше
const BOOST = 10_000
const faster = computed(() => {
  const copy = JSON.parse(JSON.stringify(state.value)) as typeof state.value
  copy.incomes.push({ id: 'boost', name: '', amount: BOOST, day: 1 })
  return buildPlan(copy)
})
const fasterGain = computed(() => {
  const a = props.plan.payoffMonth
  const b = faster.value.payoffMonth
  if (!b) return null
  return {
    month: b,
    months: a ? monthsBetween(b, a) : null,
    saved: Math.max(0, props.plan.totalInterest - faster.value.totalInterest),
  }
})
</script>

<template>
  <section class="plan">
    <div class="result">
      <h2 v-if="plan.payoffMonth && monthsLeft">
        По этому плану карты закроются {{ monthIn(plan.payoffMonth) }}, через {{ monthsLeft }} {{ plural(monthsLeft, 'месяц', 'месяца', 'месяцев') }}
      </h2>
      <h2 v-else>За 10 лет долг не закрывается — нужно отдавать больше в месяц</h2>
      <p class="muted">
        Это расчёт по введённым данным, а не приговор. Сейчас долг {{ rub(plan.startDebt) }}, проценты за весь срок {{ rub(plan.totalInterest) }}.
        Первые платежи — с {{ dayMonth(plan.firstMoney) }}<template v-if="!plan.firstMoneyManual">, в ближайший день дохода</template>; дату можно поменять на шаге «Доходы и траты».
      </p>
      <p v-if="savedYearAfter > 0" class="after-payoff">
        А если после погашения откладывать те же {{ rub(monthlyFree) }} в месяц, к концу {{ plan.payoffMonth!.slice(0, 4) }} года накопится {{ rub(savedYearAfter) }} — без учёта процентов по вкладу.
      </p>
      <p v-if="fasterGain && (fasterGain.months === null || fasterGain.months > 0)" class="faster">
        Если отдавать на {{ rub(BOOST) }} в месяц больше, карты закроются {{ monthIn(fasterGain.month) }}<template v-if="fasterGain.months">, на {{ fasterGain.months }} {{ plural(fasterGain.months, 'месяц', 'месяца', 'месяцев') }} раньше</template><template v-if="fasterGain.saved > 0">, а переплата станет меньше на {{ rub(fasterGain.saved) }}</template>.
      </p>
    </div>

    <div class="rules">
      <div class="rule">
        <span class="mark" aria-hidden="true">!</span>
        <div>
          <h3>Всегда вносите минимальный платёж</h3>
          <p>Пропуск — это штраф, испорченная кредитная история и потеря беспроцентного периода даже по следующей выписке. Вносите заранее: деньги должны поступить на карту до даты платежа.</p>
        </div>
      </div>
      <div class="rule">
        <span class="mark" aria-hidden="true">!</span>
        <div>
          <h3>Старайтесь вносить всю сумму для беспроцентного периода</h3>
          <p>Тогда проценты не начисляются вовсе и долг уменьшается быстрее. Не внесли или опоздали хоть на день — проценты насчитают за все дни с даты покупок, а при ставке около 65% это тысячи рублей в месяц.</p>
        </div>
      </div>
    </div>

    <div class="controls">
      <label class="field">
        <span>Порядок погашения</span>
        <select v-model="s.strategy">
          <option v-for="o in strategies" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </label>
      <label class="check refi auto">
        <input v-model="s.keepGrace" type="checkbox">
        <span>
          Сохраняю беспроцентный период, перекладывая деньги между картами
          <span class="muted small">Проценты по картам с указанным платежом для беспроцентного периода не начисляются. В каждом месяце видно, сколько нужно перекрыть с других карт.</span>
        </span>
      </label>
      <label class="check refi auto">
        <input v-model="s.autopilot" type="checkbox">
        <span>
          Автозаполнение
          <span class="muted small">Прошедшие дни плана сами записываются как выполненные. Внесли другую сумму — поправьте её прямо в строке платежа.</span>
        </span>
      </label>
    </div>

    <div class="panel chart-panel">
      <BurnChart :plan="plan" :cards="activeCards" :baseline="baseline" :monthly="monthlyFree" />
      <div class="baseline small">
        <template v-if="baseline">
          <span>
            План зафиксирован {{ dayMonth(baseline.createdAt) }}<template v-if="baseline.payoffMonth">: закрытие {{ monthIn(baseline.payoffMonth) }}</template>.
            <template v-if="baselineDiff !== null">
              <strong v-if="baselineDiff === 0">Вы идёте по плану.</strong>
              <strong v-else-if="baselineDiff < 0" class="ok">Вы опережаете план на {{ -baselineDiff }} {{ plural(-baselineDiff, 'месяц', 'месяца', 'месяцев') }}.</strong>
              <strong v-else class="debt">Вы отстаёте от плана на {{ baselineDiff }} {{ plural(baselineDiff, 'месяц', 'месяца', 'месяцев') }}.</strong>
            </template>
          </span>
          <span>
            <button class="btn ghost" @click="fixPlan">Зафиксировать заново</button>
            <button class="btn link" @click="state.baseline = null">Убрать</button>
          </span>
        </template>
        <template v-else>
          <span class="muted">Зафиксируйте план, чтобы видеть, идёте ли вы по нему: он останется пунктиром на графике.</span>
          <button class="btn" :disabled="!plan.months.length" @click="fixPlan">Зафиксировать план</button>
        </template>
      </div>
    </div>

    <p v-if="!plan.months.length" class="panel">Долгов нет. Добавьте карту с долгом на шаге «Кредитные карты», чтобы построить план.</p>

    <TipsView />
    <CheatSheet />

    <div class="checkpoint">
      <span class="cp-mark" aria-hidden="true">✓</span>
      <p>
        <strong>Как сверяться с планом.</strong>
        Внутри месяца долг всё время меняется: вы гасите, снова снимаете, тратите. Поэтому сверяйтесь раз в месяц — в последний день.
        Откройте в приложении банка всю задолженность по каждой карте и сравните с «долгом на конец» месяца в плане.
        Получилось больше — значит, потратили сверх плана или внесли меньше: впишите актуальную задолженность в карточке карты, и план пересчитается.
      </p>
    </div>

    <ol class="months">
      <!-- Прошедшие месяцы: сколько внесено на самом деле -->
      <li v-for="(h, hi) in history" :key="h.month" class="month past">
        <details :open="hi === history.length - 1">
          <summary>
            <h2>{{ monthTitle(h.month) }}</h2>
            <span class="tag past-tag">Прошёл</span>
            <span class="end">
              <span class="muted small">внесено</span>
              <strong>{{ rub(h.paid) }}</strong>
              <span v-if="vsPlan(h.paid, h.planned)" class="vs small" :class="vsPlan(h.paid, h.planned)!.kind">{{ vsPlan(h.paid, h.planned)!.text }}</span>
            </span>
          </summary>
          <ol class="days">
            <li v-for="e in h.entries" :key="e.id" class="done">
              <span class="date">
                <b>{{ dayNum(e.date) }}</b>
                <small>{{ monthShort(e.date.slice(0, 7)) }}</small>
              </span>
              <i class="swatch" :style="{ background: card(e.cardId)?.color }" />
              <span class="what">
                <span class="mark" aria-hidden="true">✓</span>
                Внесено
                <input
                  class="amount" type="number" min="0" step="100" :value="e.amount"
                  :aria-label="`Сумма, ${name(e.cardId)}`"
                  @change="setAmount(e, ($event.target as HTMLInputElement).value)"
                > ₽
                на {{ name(e.cardId) }}
                <span v-if="vsPlan(e.amount, e.planned)" class="vs small" :class="vsPlan(e.amount, e.planned)!.kind">{{ vsPlan(e.amount, e.planned)!.text }}</span>
                <span v-else-if="e.planned !== undefined" class="auto-tag small">по плану</span>
              </span>
              <button class="btn link danger" @click="undo(e)">Не было</button>
            </li>
          </ol>
        </details>
      </li>

      <li v-for="(m, i) in plan.months" :key="m.month" class="month" :class="{ current: i === 0 }">
        <details :open="i < 3">
          <summary>
            <h2>{{ monthTitle(m.month) }}</h2>
            <span v-if="i === 0" class="tag">Этот месяц</span>
            <span v-if="state.monthNotes[m.month]" class="has-note small muted" :title="state.monthNotes[m.month]">есть заметка</span>
            <span class="end">
              <span class="muted small" title="Сколько должно остаться по всем картам в последний день месяца — сверьте с приложением банка">долг на конец</span>
              <strong :class="m.totalEnd > 0 ? 'debt' : 'ok'">{{ m.totalEnd > 0 ? rub(m.totalEnd) : 'ноль' }}</strong>
            </span>
          </summary>

          <p class="summary small muted">
            <template v-if="m.available > 0">На погашение {{ rub(m.available) }}</template>
            <template v-else>В этом месяце денег на погашение нет — первые деньги {{ dayMonth(plan.firstMoney) }}</template><template v-if="m.interest">, проценты за месяц {{ rub(m.interest) }}</template>.
          </p>

          <p v-for="w in m.warnings" :key="w" class="note">{{ w }}</p>
          <p v-for="g in m.graceCover" :key="g.cardId" class="cover small">
            {{ name(g.cardId) }}: до {{ dayMonth(g.due) }} для беспроцентного периода нужно {{ rub(g.need) }}.
            Из дохода — {{ rub(g.fromIncome) }}, остальные <strong>{{ rub(g.fromOther) }}</strong> перекройте с другой карты.
          </p>
          <div v-for="g in m.graceLost" :key="g.cardId" class="note grace-lost">
            <p>
              {{ name(g.cardId) }}: на беспроцентный платёж не хватает {{ rub(g.short) }}.
              Начнутся проценты — около <strong>{{ rub(g.interest) }}</strong> за месяц по ставке {{ fmtApr(g.apr) }}% годовых.
            </p>
            <p v-if="activeCards.length > 1" class="small">
              Если между вашими картами есть переводы без комиссии, можно временно погасить эту карту с другой и сохранить беспроцентный период.
              <button class="btn link" @click="openTips">Как это сделать</button>
            </p>
          </div>

          <ol class="days">
            <li
              v-for="row in rowsFor(m, i)" :key="row.entry?.id ?? row.item!.key"
              :class="{ done: !!row.entry, today: row.date === today && !row.entry }"
            >
              <span class="date">
                <b>{{ dayNum(row.date) }}</b>
                <small>{{ monthShort(row.date.slice(0, 7)) }}</small>
              </span>
              <i class="swatch" :style="{ background: card(row.entry?.cardId ?? row.item!.cardId)?.color }" />

              <!-- Уже сделано -->
              <template v-if="row.entry">
                <span class="what">
                  <span class="mark" aria-hidden="true">✓</span>
                  Внесено
                  <input
                    class="amount" type="number" min="0" step="100" :value="row.entry.amount"
                    :aria-label="`Сумма, ${name(row.entry.cardId)}`"
                    @change="setAmount(row.entry, ($event.target as HTMLInputElement).value)"
                  > ₽
                  на {{ name(row.entry.cardId) }}
                  <span v-if="vsPlan(row.entry.amount, row.entry.planned)" class="vs small" :class="vsPlan(row.entry.amount, row.entry.planned)!.kind">{{ vsPlan(row.entry.amount, row.entry.planned)!.text }}</span>
                  <span v-else-if="row.entry.auto" class="auto-tag small" title="Записано автозаполнением. Если внесли другую сумму — поправьте её.">автоматически</span>
                </span>
                <button class="btn link danger" @click="undo(row.entry)">Не было</button>
              </template>

              <!-- Запланировано -->
              <template v-else-if="row.item">
                <span class="what">
                  Заплатить <strong>{{ rub(row.item.amount) }}</strong> на {{ name(row.item.cardId) }}
                  <span class="muted small">до {{ dayMonth(row.item.due) }}</span>
                  <span v-if="row.item.grace" class="grace-tag small">без процентов</span>
                </span>
                <template v-if="i === 0">
                  <span v-if="isAuto(row.item)" class="muted small when">отметится {{ nextDayText(row.date) }}</span>
                  <button class="btn ghost" @click="markDone(row.item)">Сделано</button>
                </template>
              </template>
            </li>
            <li v-if="m.leftover > 0 && m.totalEnd <= 0" class="closed ok">
              Все карты закрыты, остаётся {{ rub(m.leftover) }}.
            </li>
          </ol>

          <div class="table-scroll">
          <table class="grid">
            <thead>
              <tr>
                <th>Карта</th>
                <th>Долг в начале</th>
                <th>Проценты</th>
                <th>Платежи</th>
                <th>Перенос, покупки</th>
                <th>Долг в конце</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in activeCards.filter(c => m.cards[c.id] && (m.cards[c.id]!.start || m.cards[c.id]!.end))" :key="c.id">
                <td><i class="swatch" :style="{ background: c.color }" /> {{ c.name }}</td>
                <td>{{ num(m.cards[c.id]!.start) }}</td>
                <td>{{ m.cards[c.id]!.interest ? num(m.cards[c.id]!.interest) : '' }}</td>
                <td>{{ m.cards[c.id]!.pay + m.cards[c.id]!.done ? '−' + num(m.cards[c.id]!.pay + m.cards[c.id]!.done) : '' }}</td>
                <td>
                  <template v-if="m.cards[c.id]!.moveIn">−{{ num(m.cards[c.id]!.moveIn) }}</template>
                  <template v-if="m.cards[c.id]!.moveOut + m.cards[c.id]!.other">+{{ num(m.cards[c.id]!.moveOut + m.cards[c.id]!.fees + m.cards[c.id]!.other) }}</template>
                </td>
                <td><strong>{{ num(m.cards[c.id]!.end) }}</strong></td>
              </tr>
            </tbody>
          </table>
          </div>

          <label class="month-note">
            <span class="muted small">Заметка к месяцу</span>
            <textarea
              class="input" rows="1" placeholder="Например: в этом месяце отпуск, плачу только минимум"
              :value="state.monthNotes[m.month] ?? ''"
              @input="state.monthNotes[m.month] = ($event.target as HTMLTextAreaElement).value"
            />
          </label>
        </details>
      </li>

      <!-- Долг закрыт — дальше та же сумма идёт в накопления -->
      <li v-for="sm in savingMonths" :key="sm.month" class="month saving">
        <details>
          <summary>
            <h2>{{ monthTitle(sm.month) }}</h2>
            <span class="tag save-tag">Накопление</span>
            <span class="end">
              <span class="muted small">накоплено</span>
              <strong class="ok">{{ rub(sm.total) }}</strong>
            </span>
          </summary>
          <ol class="days">
            <li>
              <span class="date">
                <b>{{ dayNum(sm.date) }}</b>
                <small>{{ monthShort(sm.month) }}</small>
              </span>
              <i class="swatch save-swatch" />
              <span class="what">
                Отложить <strong>{{ rub(sm.put) }}</strong> в накопления
                <span class="muted small">вклад, накопительный счёт или подушка</span>
              </span>
            </li>
          </ol>
        </details>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.result { margin-bottom: 28px; padding: 24px 28px; background: var(--paper); border-radius: 14px; border-left: 6px solid var(--ok); }
.result h2 { font-size: clamp(20px, 2.6vw, 28px); line-height: 1.25; max-width: 32ch; }
.result p { margin: 10px 0 0; max-width: 70ch; }
.faster { color: var(--ok); font-weight: 500; }
.after-payoff { color: var(--muted); }
.controls {
  display: grid;
  grid-template-columns: minmax(0, 480px) minmax(0, 1fr);
  gap: 16px;
  align-items: end;
  margin-bottom: 20px;
}
.refi { grid-column: 1 / -1; line-height: 1.3; }
.chart-panel { margin-bottom: 20px; }
.checkpoint {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
  margin-bottom: 24px;
  padding: 14px 16px;
  border-radius: 12px;
  background: var(--paper);
  border: 1px solid var(--line);
}
.checkpoint p { margin: 0; font-size: 14px; line-height: 1.5; color: var(--muted); max-width: 90ch; }
.checkpoint strong { color: var(--ink); font-weight: 600; }
.cp-mark {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--ok);
  color: var(--paper);
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: 14px;
}
.rules { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-bottom: 28px; }
.rule {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
  background: var(--warn-bg);
  color: var(--warn-ink);
  border-radius: 12px;
  padding: 14px 16px;
}
.rule .mark {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--warn-ink);
  color: var(--warn-bg);
  display: grid;
  place-items: center;
  font-family: var(--display);
  font-weight: 700;
  font-size: 17px;
}
.rule h3 { font-family: var(--text); font-size: 15px; font-weight: 600; margin: 4px 0 4px; }
.rule p { margin: 0; font-size: 14px; line-height: 1.45; }
@media (max-width: 700px) {
  .rules { grid-template-columns: minmax(0, 1fr); }
}
.month-note { display: grid; gap: 4px; margin-top: 12px; }
.month-note textarea { resize: vertical; font-size: 14px; field-sizing: content; min-height: 38px; }
.has-note { border: 1px solid var(--line); border-radius: 999px; padding: 0 8px; }
.baseline { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--soft); }
.baseline > span { display: inline-flex; gap: 8px; align-items: center; flex-wrap: wrap; }

.months { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 0; }
.month { border-left: 3px solid var(--line); padding: 0 0 28px 24px; position: relative; }
.month::before {
  content: '';
  position: absolute;
  left: -8px;
  top: 6px;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: var(--bg);
  border: 3px solid var(--line);
}
.month.current { border-left-color: var(--ink); }
.month.current::before { border-color: var(--ink); background: var(--ink); }

summary { display: flex; align-items: baseline; gap: 12px; cursor: pointer; list-style: none; flex-wrap: wrap; }
summary::-webkit-details-marker { display: none; }
summary h2 { font-size: 20px; }
.tag { font-size: 13px; background: var(--ink); color: var(--paper); border-radius: 999px; padding: 1px 10px; }
.end { margin-left: auto; display: inline-flex; gap: 8px; align-items: baseline; }
.end strong { font-family: var(--display); font-weight: 500; font-size: 17px; }

.summary { margin: 6px 0 12px; }
.note { margin: 0 0 10px; }
.grace-lost p { margin: 0; }
.cover {
  margin: 0 0 10px;
  padding: 9px 14px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--focus) 8%, var(--paper));
  color: var(--ink);
  line-height: 1.45;
}
.grace-lost p + p { margin-top: 6px; }
.grace-lost .btn.link { color: var(--warn-ink); padding: 0 0 0 2px; font-weight: 600; }

.days { list-style: none; padding: 0; margin: 0 0 14px; display: grid; gap: 2px; }
.days li {
  display: flex;
  gap: 12px;
  align-items: center;
  background: var(--paper);
  padding: 8px 14px 8px 8px;
  border-radius: 8px;
}
.days li.done { background: transparent; box-shadow: inset 0 0 0 1px var(--line); }
.days li.today { box-shadow: inset 3px 0 0 var(--ink); }
.days .date {
  flex: none;
  width: 44px;
  display: grid;
  justify-items: center;
  line-height: 1.1;
}
.days .date b { font-family: var(--display); font-weight: 500; font-size: 18px; }
.days .date small { font-size: 11px; color: var(--muted); }
.days .swatch { width: 6px; height: 26px; border-radius: 2px; }
.days .what { flex: 1; min-width: 0; }
.days .mark { color: var(--ok); font-weight: 700; margin-right: 4px; }
.days .amount {
  /* По ширине числа — знак ₽ стоит сразу за ним */
  field-sizing: content;
  min-width: 4ch;
  max-width: 120px;
  -moz-appearance: textfield;
  appearance: textfield;
  border: 1px solid transparent;
  border-bottom: 1px dashed var(--muted);
  background: transparent;
  padding: 1px 4px;
  font-weight: 600;
  border-radius: 4px;
}
.days .amount::-webkit-inner-spin-button { display: none; }
.days .amount:hover, .days .amount:focus { border-color: var(--line); background: var(--paper); outline: none; }
.grace-tag { margin-left: 6px; color: var(--ok); border: 1px solid currentColor; border-radius: 999px; padding: 0 8px; white-space: nowrap; }
/* Больше / меньше плана */
.vs { margin-left: 6px; border-radius: 999px; padding: 1px 9px; font-weight: 500; white-space: nowrap; }
.vs.less { background: var(--debt-bg); color: var(--debt); }
.vs.more { background: color-mix(in srgb, var(--ok) 14%, transparent); color: var(--ok); }
.month.past::before { background: var(--line); }
.past-tag { background: var(--line); color: var(--ink); }
/* Месяцы накопления после погашения */
.month.saving { border-left-color: color-mix(in srgb, var(--ok) 45%, transparent); }
.month.saving::before { border-color: var(--ok); background: var(--bg); }
.save-tag { background: color-mix(in srgb, var(--ok) 14%, transparent); color: var(--ok); }
.save-swatch { background: var(--ok); opacity: 0.55; }
.saving details[open] .days { margin-top: 12px; }
.past summary h2 { color: var(--muted); }
.past details[open] .days { margin-top: 12px; }
.auto-tag { margin-left: 6px; color: var(--muted); border: 1px solid var(--line); border-radius: 999px; padding: 0 8px; white-space: nowrap; }
.days .when { white-space: nowrap; }
.days .closed { padding-left: 14px; }
.auto { align-items: flex-start; }
.auto > span { display: grid; gap: 2px; }

.grid { background: transparent; }
details[open] .grid { margin-top: 4px; }

@media (max-width: 760px) {
  .controls { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .controls .field:first-child, .refi { grid-column: 1 / -1; }
  .month { padding-left: 16px; }
  .grid { font-size: 13px; min-width: 420px; }
  .grid td:first-child { white-space: nowrap; }
  .grid th, .grid td { padding: 6px 5px; }
}
@media (max-width: 600px) {
  /* Строка ленты: дата и цветная метка слева, текст и кнопки — столбиком справа */
  .days li {
    display: grid;
    grid-template-columns: 38px 5px minmax(0, 1fr);
    column-gap: 10px;
    row-gap: 6px;
    align-items: start;
    padding: 10px 12px 10px 6px;
  }
  .days .date { grid-column: 1; grid-row: 1 / span 3; }
  .days .swatch { grid-column: 2; grid-row: 1 / span 3; height: auto; align-self: stretch; }
  .days .what, .days .when, .days li > .btn { grid-column: 3; justify-self: start; }
  .days .what { justify-self: stretch; }
  .days .closed { display: block; }
  .result { padding: 18px; border-left-width: 4px; }
  summary h2 { font-size: 18px; }
  .end { margin-left: 0; width: 100%; flex-wrap: wrap; }
  .vs { white-space: normal; margin-left: 0; display: inline-block; }
}
@media (max-width: 420px) {
  .controls { grid-template-columns: minmax(0, 1fr); }
}
</style>
