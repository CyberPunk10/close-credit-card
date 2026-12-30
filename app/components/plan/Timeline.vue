<script setup lang="ts">
// Лента месяцев: прошедшие (что внесено на самом деле), план по дням и накопления после погашения
import type { MonthPlan, PlanResult, ScheduledItem } from '~/utils/planner'
import type { JournalEntry } from '~/utils/types'

const props = defineProps<{ plan: PlanResult }>()
const emit = defineEmits<{ openTips: [] }>()
const { state, card, addEntry } = useAppState()
const today = isoDate()

const name = (id: string) => card(id)?.name ?? '—'
const payments = computed(() => state.value.journal.filter(j => j.type === 'payment'))

/** Прошедшие месяцы: что на самом деле внесено, в сравнении с планом */
const history = computed(() => {
  const byMonth = Map.groupBy(payments.value.filter(j => j.date.slice(0, 7) < props.plan.start), j => j.date.slice(0, 7))
  return [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, entries]) => {
      const paid = entries.reduce((s, e) => s + e.amount, 0)
      const planned = entries.some(e => e.planned !== undefined) ? entries.reduce((s, e) => s + (e.planned ?? e.amount), 0) : undefined
      return { month, entries: entries.toSorted((a, b) => a.date.localeCompare(b.date)), paid, diff: diffFromPlan(paid, planned) }
    })
})

type DayRowData = { date: string, entry: JournalEntry, item?: never } | { date: string, item: ScheduledItem, entry?: never }

/** Текущий месяц: сделанное и запланированное — в одну ленту по дням, сделанное раньше в тот же день */
function rowsFor(m: MonthPlan, i: number): DayRowData[] {
  const done: DayRowData[] = i === 0 ? payments.value.filter(j => j.date.startsWith(m.month)).map(entry => ({ date: entry.date, entry })) : []
  const planned: DayRowData[] = m.schedule.map(item => ({ date: item.date, item }))
  return [...done, ...planned].sort((a, b) => a.date.localeCompare(b.date) || (a.entry ? -1 : 1))
}

const willAutoMark = (it: ScheduledItem) => state.value.settings.autopilot && !state.value.autoSkip.includes(it.key)
function nextDay(date: string) {
  const d = parseDate(date)
  d.setDate(d.getDate() + 1)
  return dayMonth(isoDate(d))
}

function markDone(it: ScheduledItem) {
  addEntry({ date: today, type: 'payment', cardId: it.cardId, amount: it.amount, planned: it.amount, planKey: it.key })
}

const savings = computed(() => savingsAfterPayoff(props.plan, incomeTranches(state.value)).months)
</script>

<template>
  <ol class="months">
    <!-- Прошедшие месяцы: сколько внесено на самом деле -->
    <li v-for="(h, hi) in history" :key="h.month" class="month past">
      <details :open="hi === history.length - 1">
        <summary>
          <h2>{{ monthTitle(h.month) }}</h2>
          <span class="tag">Прошёл</span>
          <span class="end">
            <span class="muted small">внесено</span>
            <strong>{{ rub(h.paid) }}</strong>
            <span v-if="h.diff" class="vs small" :class="h.diff > 0 ? 'more' : 'less'">{{ h.diff > 0 ? 'больше' : 'меньше' }} плана на {{ rub(Math.abs(h.diff)) }}</span>
          </span>
        </summary>
        <ol class="days">
          <PlanPaidRow v-for="e in h.entries" :key="e.id" :entry="e" />
        </ol>
      </details>
    </li>

    <li v-for="(m, i) in plan.months" :key="m.month" class="month" :class="{ current: i === 0 }">
      <details :open="i < 3">
        <summary>
          <h2>{{ monthTitle(m.month) }}<template v-if="m.totalEnd <= 0"> 🎉</template></h2>
          <span v-if="i === 0" class="tag">Этот месяц</span>
          <!-- Месяц погашения: долга больше нет, остаток денег — первые накопления -->
          <span v-if="m.totalEnd <= 0" class="tag paid-tag">Долг выплачен</span>
          <span v-if="state.monthNotes[m.month]" class="has-note small muted" :title="state.monthNotes[m.month]">есть заметка</span>
          <span v-if="m.totalEnd > 0" class="end">
            <span class="muted small" title="Сколько должно остаться по всем картам в последний день месяца — сверьте с приложением банка">долг на конец</span>
            <strong class="debt">{{ rub(m.totalEnd) }}</strong>
          </span>
          <span v-else-if="m.leftover > 0" class="end">
            <span class="muted small">накоплено</span>
            <strong class="ok">{{ rub(m.leftover) }}</strong>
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
            Начнутся проценты — около <strong>{{ rub(g.interest) }}</strong> за месяц по ставке {{ String(g.apr).replace('.', ',') }}% годовых.
          </p>
          <p v-if="state.cards.length > 1" class="small">
            Если между вашими картами есть переводы без комиссии, можно временно погасить эту карту с другой и сохранить беспроцентный период.
            <button class="btn link" @click="emit('openTips')">Как это сделать</button>
          </p>
        </div>

        <ol class="days">
          <template v-for="row in rowsFor(m, i)" :key="row.entry ? row.entry.id : row.item.key">
            <PlanPaidRow v-if="row.entry" :entry="row.entry" />
            <PlanDayRow v-else :date="row.date" :color="card(row.item.cardId)?.color" :today="row.date === today">
              Заплатить <strong>{{ rub(row.item.amount) }}</strong> на {{ name(row.item.cardId) }}
              <span class="muted small">до {{ dayMonth(row.item.due) }}</span>
              <span v-if="row.item.grace" class="grace-tag small">без процентов</span>
              <template v-if="i === 0" #actions>
                <span v-if="willAutoMark(row.item)" class="muted small when">отметится {{ nextDay(row.date) }}</span>
                <button class="btn ghost" @click="markDone(row.item)">Сделано</button>
              </template>
            </PlanDayRow>
          </template>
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
                <th>Долг в конце</th>
              </tr>
            </thead>
            <tbody>
              <template v-for="c in state.cards" :key="c.id">
                <tr v-if="m.cards[c.id] && (m.cards[c.id]!.start || m.cards[c.id]!.end)">
                  <td><i class="swatch" :style="{ background: c.color }" /> {{ c.name }}</td>
                  <td>{{ num(m.cards[c.id]!.start) }}</td>
                  <td>{{ m.cards[c.id]!.interest ? num(m.cards[c.id]!.interest) : '' }}</td>
                  <td>{{ m.cards[c.id]!.pay + m.cards[c.id]!.done ? `−${num(m.cards[c.id]!.pay + m.cards[c.id]!.done)}` : '' }}</td>
                  <td><strong>{{ num(m.cards[c.id]!.end) }}</strong></td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>

        <label class="month-note">
          <span class="muted small">Заметка к месяцу</span>
          <textarea v-model="state.monthNotes[m.month]" class="input" rows="1" placeholder="Например: в этом месяце отпуск, плачу только минимум" />
        </label>
      </details>
    </li>

    <!-- Долг закрыт — дальше та же сумма идёт в накопления -->
    <li v-for="sm in savings" :key="sm.month" class="month saving">
      <details>
        <summary>
          <h2>{{ monthTitle(sm.month) }}</h2>
          <span class="tag">Накопление</span>
          <span class="end">
            <span class="muted small">накоплено</span>
            <strong class="ok">{{ rub(sm.total) }}</strong>
          </span>
        </summary>
        <ol class="days">
          <PlanDayRow v-for="d in sm.deposits" :key="d.date" :date="d.date">
            Отложить <strong>{{ rub(d.amount) }}</strong> в накопления
            <span class="muted small">вклад, накопительный счёт или подушка</span>
          </PlanDayRow>
        </ol>
      </details>
    </li>
  </ol>
</template>

<style scoped>
.months { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); }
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
.month.past::before { background: var(--line); }
.month.saving { border-left-color: color-mix(in srgb, var(--ok) 45%, transparent); }
.month.saving::before { border-color: var(--ok); }

summary { display: flex; align-items: baseline; gap: 12px; cursor: pointer; list-style: none; flex-wrap: wrap; }
summary::-webkit-details-marker { display: none; }
summary h2 { font-size: 20px; }
.past summary h2 { color: var(--muted); }
.tag { font-size: 13px; background: var(--ink); color: var(--paper); border-radius: 999px; padding: 1px 10px; }
.past .tag { background: var(--line); color: var(--ink); }
.saving .tag { background: color-mix(in srgb, var(--ok) 14%, transparent); color: var(--ok); }
.has-note { border: 1px solid var(--line); border-radius: 999px; padding: 0 8px; }
.end { margin-left: auto; display: inline-flex; gap: 8px; align-items: baseline; }
.end strong { font-family: var(--display); font-weight: 500; font-size: 17px; }
.paid-tag { background: color-mix(in srgb, var(--ok) 14%, transparent); color: var(--ok); font-weight: 600; }
.vs { border-radius: 999px; padding: 1px 9px; font-weight: 500; white-space: nowrap; }
.vs.less { background: var(--debt-bg); color: var(--debt); }
.vs.more { background: color-mix(in srgb, var(--ok) 14%, transparent); color: var(--ok); }

.summary { margin: 6px 0 12px; }
.note { margin: 0 0 10px; }
.grace-lost p { margin: 0; }
.grace-lost p + p { margin-top: 6px; }
.grace-lost .btn.link { color: var(--warn-ink); padding: 0 0 0 2px; font-weight: 600; }
.cover {
  margin: 0 0 10px;
  padding: 9px 14px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--focus) 8%, var(--paper));
  color: var(--ink);
  line-height: 1.45;
}

.days { list-style: none; padding: 0; margin: 0 0 14px; display: grid; gap: 2px; }
.past details[open] .days, .saving details[open] .days { margin-top: 12px; }
.closed { padding: 8px 14px; }
.grace-tag { margin-left: 6px; color: var(--ok); border: 1px solid currentColor; border-radius: 999px; padding: 0 8px; white-space: nowrap; }

.grid { background: transparent; margin-top: 4px; }
.month-note { display: grid; gap: 4px; margin-top: 12px; }
.month-note textarea { resize: vertical; font-size: 14px; field-sizing: content; min-height: 38px; }

@media (max-width: 760px) {
  .month { padding-left: 16px; }
  .grid { font-size: 13px; min-width: 420px; }
  .grid td:first-child { white-space: nowrap; }
  .grid th, .grid td { padding: 6px 5px; }
}
@media (max-width: 600px) {
  summary h2 { font-size: 18px; }
  .end { margin-left: 0; width: 100%; flex-wrap: wrap; }
  .vs { white-space: normal; }
}
</style>
