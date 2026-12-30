<script setup lang="ts">
// Строка ленты плана: дата и цветная метка карты слева, описание и кнопки справа
const props = defineProps<{ date: string, color?: string, done?: boolean, today?: boolean }>()
const day = computed(() => Number(props.date.slice(8)))
const month = computed(() => monthShort(props.date.slice(0, 7)))
</script>

<template>
  <li class="day" :class="{ done, today }">
    <span class="date">
      <b>{{ day }}</b>
      <small>{{ month }}</small>
    </span>
    <i class="swatch" :class="{ save: !color }" :style="{ background: color }" />
    <span class="what"><slot /></span>
    <slot name="actions" />
  </li>
</template>

<style scoped>
.day {
  display: flex;
  gap: 12px;
  align-items: center;
  background: var(--paper);
  padding: 8px 14px 8px 8px;
  border-radius: 8px;
}
.day.done { background: transparent; box-shadow: inset 0 0 0 1px var(--line); }
.day.today { box-shadow: inset 3px 0 0 var(--ink); }
.date { flex: none; width: 44px; display: grid; justify-items: center; line-height: 1.1; }
.date b { font-family: var(--display); font-weight: 500; font-size: 18px; }
.date small { font-size: 11px; color: var(--muted); }
.swatch { width: 6px; height: 26px; border-radius: 2px; }
/* Без цвета карты — зелёная метка накоплений */
.swatch.save { background: var(--ok); opacity: 0.55; }
.what { flex: 1; min-width: 0; }
:slotted(.when) { white-space: nowrap; }

@media (max-width: 600px) {
  /* Дата и метка слева, текст и кнопки — столбиком справа */
  .day {
    display: grid;
    grid-template-columns: 38px 5px minmax(0, 1fr);
    column-gap: 10px;
    row-gap: 6px;
    align-items: start;
    padding: 10px 12px 10px 6px;
  }
  .date { grid-column: 1; grid-row: 1 / span 3; }
  .swatch { grid-column: 2; grid-row: 1 / span 3; height: auto; align-self: stretch; }
  .what { grid-column: 3; }
  :slotted(.when), :slotted(.btn) { grid-column: 3; justify-self: start; }
}
</style>
