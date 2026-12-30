<script setup lang="ts">
// Итог плана: когда закроются карты, сколько процентов, что будет после и если отдавать больше
import type { PlanResult } from '~/utils/planner'

const props = defineProps<{ plan: PlanResult }>()
const { state } = useAppState()

/** На сколько больше в месяц сравниваем */
const BOOST = 10_000

const monthsLeft = computed(() => props.plan.payoffMonth ? monthsBetween(props.plan.start, props.plan.payoffMonth) + 1 : null)
const savings = computed(() => savingsAfterPayoff(props.plan, firstIncomeDay(state.value.incomes) ?? 1))
const savedByYearEnd = computed(() => savings.value.months.at(-1)?.total ?? 0)

const faster = computed(() => {
  const boosted = buildPlan(state.value, new Date(), { extraPerMonth: BOOST })
  if (!boosted.payoffMonth) return null
  const months = props.plan.payoffMonth ? monthsBetween(boosted.payoffMonth, props.plan.payoffMonth) : null
  if (months === 0) return null
  return { month: boosted.payoffMonth, months, saved: Math.max(0, props.plan.totalInterest - boosted.totalInterest) }
})
</script>

<template>
  <div class="result">
    <h2 v-if="plan.payoffMonth && monthsLeft">
      По этому плану карты закроются {{ monthIn(plan.payoffMonth) }}, через {{ monthsLeft }} {{ plural(monthsLeft, 'месяц', 'месяца', 'месяцев') }}
    </h2>
    <h2 v-else>За 10 лет долг не закрывается — нужно отдавать больше в месяц</h2>
    <p class="muted">
      Это расчёт по введённым данным, а не приговор. Сейчас долг {{ rub(plan.startDebt) }}, проценты за весь срок {{ rub(plan.totalInterest) }}.
      Первые платежи — с {{ dayMonth(plan.firstMoney) }}<template v-if="!plan.firstMoneyManual">, в ближайший день дохода</template>; дату можно поменять на шаге «Доходы и траты».
    </p>
    <p v-if="savedByYearEnd > 0" class="after-payoff">
      А если после погашения откладывать те же {{ rub(savings.monthly) }} в месяц, к концу {{ plan.payoffMonth!.slice(0, 4) }} года накопится {{ rub(savedByYearEnd) }} — без учёта процентов по вкладу.
    </p>
    <p v-if="faster" class="faster">
      Если отдавать на {{ rub(BOOST) }} в месяц больше, карты закроются {{ monthIn(faster.month) }}<template v-if="faster.months">, на {{ faster.months }} {{ plural(faster.months, 'месяц', 'месяца', 'месяцев') }} раньше</template><template v-if="faster.saved > 0">, а переплата станет меньше на {{ rub(faster.saved) }}</template>.
    </p>
  </div>
</template>

<style scoped>
.result { margin-bottom: 28px; padding: 24px 28px; background: var(--paper); border-radius: 14px; border-left: 6px solid var(--ok); }
h2 { font-size: clamp(20px, 2.6vw, 28px); line-height: 1.25; max-width: 32ch; }
p { margin: 10px 0 0; max-width: 70ch; }
.faster { color: var(--ok); font-weight: 500; }
.after-payoff { color: var(--muted); }

@media (max-width: 600px) {
  .result { padding: 18px; border-left-width: 4px; }
}
</style>
