<script setup lang="ts">
const { state } = useAppState()

const sum = (xs: { amount: number }[]) => xs.reduce((s, x) => s + (Number(x.amount) || 0), 0)
const income = computed(() => sum(state.value.incomes))
const expenses = computed(() => sum(state.value.expenses))
const reserve = computed(() => Math.max(0, Number(state.value.settings.reserve) || 0))
const free = computed(() => income.value - expenses.value - reserve.value)
// Резерв: в покое — с пробелами между разрядами, как остальные суммы; при вводе — просто цифры
const reserveFocused = ref(false)
const reserveText = computed(() => reserveFocused.value ? String(reserve.value || '') : num(reserve.value))
function onReserveFocus(e: FocusEvent) {
  reserveFocused.value = true
  const el = e.target as HTMLInputElement
  el.value = String(reserve.value || '')
  el.select()
}
function setReserve(v: string) {
  state.value.settings.reserve = Math.max(0, Number(v.replace(/\D/g, '')) || 0)
}

// Первые деньги на погашение: по умолчанию ближайший день дохода, можно указать свою дату
const autoFirstMoney = computed(() => firstMoneyDate({ ...state.value, settings: { ...state.value.settings, startDate: '' } }).date)
const hasIncome = computed(() => state.value.incomes.some(x => Number(x.amount) > 0))
// Поле всегда показывает действующую дату; если выбрали ту же, что по дню дохода, — снова считаем автоматически
function setFirstMoney(v: string) {
  state.value.settings.startDate = !v || v === autoFirstMoney.value ? '' : v
}

const shortHint = computed(() => {
  if (!state.value.incomes.length || income.value <= 0) return 'Добавьте доход, чтобы посчитать'
  if (free.value <= 0) return `Траты и резерв больше дохода на ${rub(-free.value)}`
  return ''
})

watch(() => [state.value.incomes, state.value.expenses], () => {
  state.value.settings.exampleBudget = false
}, { deep: true })
</script>

<template>
  <section class="budget">
    <p v-if="state.settings.exampleBudget" class="note">Здесь примерные доходы и траты. Замените их своими — план пересчитается сразу.</p>

    <!-- Доход − траты − резерв = сколько уходит на карты -->
    <div class="balance panel">
      <div class="cell">
        <span class="lbl">Доход</span>
        <strong>{{ rub(income) }}</strong>
      </div>
      <span class="op" aria-hidden="true">−</span>
      <div class="cell">
        <span class="lbl">Регулярные траты</span>
        <strong>{{ rub(expenses) }}</strong>
      </div>
      <span class="op" aria-hidden="true">−</span>
      <label class="cell">
        <span class="lbl">Оставлять себе</span>
        <span class="reserve">
          <input
            :value="reserveText" type="text" inputmode="numeric" aria-label="Оставлять себе в месяц"
            @focus="onReserveFocus" @blur="reserveFocused = false"
            @input="setReserve(($event.target as HTMLInputElement).value)"
          >
          <i>₽</i>
        </span>
      </label>
      <span class="op" aria-hidden="true">=</span>
      <div class="cell result">
        <span class="lbl">На погашение каждый месяц</span>
        <strong :class="free > 0 ? 'ok' : 'debt'">{{ rub(Math.max(0, free)) }}</strong>
        <span v-if="shortHint" class="hint">{{ shortHint }}</span>
      </div>
    </div>

    <div class="first-money panel">
      <label class="fm-field">
        <span class="lbl">Первые деньги на погашение — с</span>
        <input :value="state.settings.startDate || autoFirstMoney" class="input" type="date" @change="setFirstMoney(($event.target as HTMLInputElement).value)">
      </label>
      <p class="muted small fm-hint">
        <template v-if="!state.settings.startDate">
          <template v-if="hasIncome">Дата по ближайшему дню дохода.</template> До {{ dayMonth(autoFirstMoney) }} план ничего не платит. Если деньги появятся позже, поменяйте дату.
        </template>
        <template v-else>
          До {{ dayMonth(state.settings.startDate) }} план ничего не платит.
          <button class="btn link" @click="state.settings.startDate = ''">Считать по дню дохода ({{ dayMonth(autoFirstMoney) }})</button>
        </template>
      </p>
    </div>

    <div class="lists">
      <FlowList title="Доходы" :items="state.incomes" add-label="Добавить доход" placeholder="Например, зарплата" empty="Добавьте всё, что приходит каждый месяц: зарплату, аванс, подработку." />
      <FlowList title="Регулярные траты" :items="state.expenses" add-label="Добавить трату" placeholder="Например, аренда" empty="Добавьте обязательные траты: жильё, продукты, транспорт, связь, подписки." />
    </div>
  </section>
</template>

<style scoped>
.budget { display: grid; gap: 20px; }
.balance {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) auto minmax(0, 1fr) auto minmax(0, 1.2fr);
  gap: 12px;
  align-items: start;
}
.cell { display: grid; gap: 6px; align-content: start; min-width: 0; }
.lbl { font-size: 14px; color: var(--muted); line-height: 1.25; }
.cell strong, .reserve input {
  font-family: var(--display);
  font-weight: 500;
  font-size: 22px;
  line-height: 1.2;
  white-space: nowrap;
}
.op { font-family: var(--display); font-size: 22px; color: var(--muted); padding-top: 25px; }
/* Резерв — число того же размера, что и остальные, с пунктиром: видно, что его можно поменять */
.reserve {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  max-width: 100%;
  border-bottom: 1.5px dashed var(--muted);
  justify-self: start;
}
.reserve:focus-within { border-bottom-color: var(--focus); }
.reserve input {
  field-sizing: content;
  min-width: 1ch;
  max-width: 100%;
  border: 0;
  background: transparent;
  padding: 0;
  color: var(--ink);
}
.reserve input:focus { outline: none; }
.reserve i { font-style: normal; font-family: var(--display); font-weight: 500; font-size: 22px; color: var(--ink); }
.result { border-left: 3px solid var(--ink); padding-left: 14px; }
.hint { font-size: 13px; color: var(--debt); line-height: 1.3; }
.first-money { display: flex; flex-wrap: wrap; gap: 8px 20px; align-items: center; }
.fm-field { display: grid; gap: 4px; }
.fm-field .input { width: auto; min-width: 170px; }
.fm-hint { margin: 0; flex: 1 1 280px; max-width: 60ch; }
.fm-hint .btn.link { padding: 0 0 0 2px; }
.lists { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; align-items: start; }
@media (max-width: 860px) {
  .balance { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 20px; }
  .op { display: none; }
  .lists { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 420px) {
  .balance { grid-template-columns: minmax(0, 1fr); gap: 14px; }
}
@media (max-width: 860px) {
  .result { grid-column: 1 / -1; }
}
</style>
