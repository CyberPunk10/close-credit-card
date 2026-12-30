<script setup lang="ts">
// График долга и фиксация плана: зафиксированный план остаётся пунктиром, видно, идёте ли вы по нему
import type { PlanResult } from '~/utils/planner'

const props = defineProps<{ plan: PlanResult }>()
const { state } = useAppState()
const baseline = computed(() => state.value.baseline)
const savings = computed(() => savingsAfterPayoff(props.plan, firstIncomeDay(state.value.incomes) ?? 1).months)

/** На сколько месяцев позже (+) или раньше (−) зафиксированного закроются карты */
const lag = computed(() => {
  const fixed = baseline.value?.payoffMonth
  const now = props.plan.payoffMonth
  return fixed && now ? monthsBetween(fixed, now) : null
})

function fixPlan() {
  state.value.baseline = {
    createdAt: isoDate(),
    payoffMonth: props.plan.payoffMonth,
    months: props.plan.months.map(m => ({ month: m.month, total: m.totalEnd })),
  }
}
</script>

<template>
  <div class="panel chart-panel">
    <BurnChart :plan="plan" :cards="state.cards" :journal="state.journal" :baseline="baseline" :savings="savings" />
    <div class="baseline small">
      <template v-if="baseline">
        <span>
          План зафиксирован {{ dayMonth(baseline.createdAt) }}<template v-if="baseline.payoffMonth">: закрытие {{ monthIn(baseline.payoffMonth) }}</template>.
          <template v-if="lag !== null">
            <strong v-if="lag === 0">Вы идёте по плану.</strong>
            <strong v-else-if="lag < 0" class="ok">Вы опережаете план на {{ -lag }} {{ plural(-lag, 'месяц', 'месяца', 'месяцев') }}.</strong>
            <strong v-else class="debt">Вы отстаёте от плана на {{ lag }} {{ plural(lag, 'месяц', 'месяца', 'месяцев') }}.</strong>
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
</template>

<style scoped>
.chart-panel { margin-bottom: 20px; }
.baseline { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--soft); }
.baseline > span { display: inline-flex; gap: 8px; align-items: center; flex-wrap: wrap; }
</style>
