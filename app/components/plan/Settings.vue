<script setup lang="ts">
// Настройки расчёта: порядок погашения, перекладывание ради беспроцентного периода, автозаполнение
import type { Strategy } from '~/utils/types'

const { state } = useAppState()
const s = computed(() => state.value.settings)

const strategies: { value: Strategy, label: string }[] = [
  { value: 'avalanche', label: 'Сначала карты с большей ставкой' },
  { value: 'snowball', label: 'Сначала карты с меньшим долгом' },
  { value: 'order', label: 'В порядке карт на вкладке «Карты»' },
]
</script>

<template>
  <div class="controls">
    <label class="field">
      <span>Порядок погашения</span>
      <select v-model="s.strategy">
        <option v-for="o in strategies" :key="o.value" :value="o.value">{{ o.label }}</option>
      </select>
    </label>
    <label class="check option">
      <input v-model="s.keepGrace" type="checkbox">
      <span>
        Сохраняю беспроцентный период, перекладывая деньги между картами
        <span class="muted small">Проценты по картам с указанным платежом для беспроцентного периода не начисляются. В каждом месяце видно, сколько нужно перекрыть с других карт.</span>
      </span>
    </label>
    <label class="check option">
      <input v-model="s.autopilot" type="checkbox">
      <span>
        Автозаполнение
        <span class="muted small">Прошедшие дни плана сами записываются как выполненные. Внесли другую сумму — поправьте её прямо в строке платежа.</span>
      </span>
    </label>
  </div>
</template>

<style scoped>
.controls {
  display: grid;
  grid-template-columns: minmax(0, 480px) minmax(0, 1fr);
  gap: 16px;
  align-items: end;
  margin-bottom: 20px;
}
.option { grid-column: 1 / -1; line-height: 1.3; align-items: flex-start; }
.option > span { display: grid; gap: 2px; }

@media (max-width: 760px) {
  .controls { grid-template-columns: minmax(0, 1fr); }
}
</style>
