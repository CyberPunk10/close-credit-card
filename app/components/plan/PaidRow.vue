<script setup lang="ts">
// Выполненный платёж: сумму можно поправить, если внесли другую, или убрать запись совсем
import type { JournalEntry } from '~/utils/types'

const props = defineProps<{ entry: JournalEntry }>()
const { card, editEntry, removeEntry } = useAppState()
const cardOf = computed(() => card(props.entry.cardId))
const name = computed(() => cardOf.value?.name ?? '—')
const diff = computed(() => diffFromPlan(props.entry.amount, props.entry.planned))

function setAmount(v: string) {
  const amount = Math.max(0, Math.round(Number(v) || 0))
  if (amount !== props.entry.amount) editEntry(props.entry.id, { amount, auto: false })
}

function undo() {
  if (confirm('Убрать запись? Долг по карте вернётся, а этот платёж снова появится в плане как невыполненный.')) removeEntry(props.entry.id)
}
</script>

<template>
  <PlanDayRow :date="entry.date" :color="cardOf?.color" done>
    <span class="mark" aria-hidden="true">✓</span>
    Внесено
    <input
      class="amount" type="number" min="0" step="100" :value="entry.amount" :aria-label="`Сумма, ${name}`"
      @change="setAmount(($event.target as HTMLInputElement).value)"
    > ₽
    на {{ name }}
    <span v-if="diff" class="vs small" :class="diff > 0 ? 'more' : 'less'">{{ diff > 0 ? 'больше' : 'меньше' }} плана на {{ rub(Math.abs(diff)) }}</span>
    <span v-else-if="entry.auto" class="tag small" title="Записано автозаполнением. Если внесли другую сумму — поправьте её.">автоматически</span>
    <span v-else-if="entry.planned !== undefined" class="tag small">по плану</span>
    <template #actions>
      <button class="btn link danger" @click="undo">Не было</button>
    </template>
  </PlanDayRow>
</template>

<style scoped>
.mark { color: var(--ok); font-weight: 700; margin-right: 4px; }
.amount {
  /* По ширине числа — знак ₽ стоит сразу за ним */
  field-sizing: content;
  min-width: 4ch;
  max-width: 120px;
  appearance: textfield;
  border: 1px solid transparent;
  border-bottom: 1px dashed var(--muted);
  background: transparent;
  padding: 1px 4px;
  font-weight: 600;
  border-radius: 4px;
}
.amount::-webkit-inner-spin-button { display: none; }
.amount:hover, .amount:focus { border-color: var(--line); background: var(--paper); outline: none; }
.tag { margin-left: 6px; color: var(--muted); border: 1px solid var(--line); border-radius: 999px; padding: 0 8px; white-space: nowrap; }
/* Больше / меньше плана */
.vs { margin-left: 6px; border-radius: 999px; padding: 1px 9px; font-weight: 500; white-space: nowrap; }
.vs.less { background: var(--debt-bg); color: var(--debt); }
.vs.more { background: color-mix(in srgb, var(--ok) 14%, transparent); color: var(--ok); }

@media (max-width: 600px) {
  .vs { white-space: normal; margin-left: 0; display: inline-block; }
}
</style>
