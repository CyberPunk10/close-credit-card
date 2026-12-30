<script setup lang="ts">
// Шаг «План погашения»: итог, правила, настройки, график, справка и лента месяцев
import type { PlanResult } from '~/utils/planner'

defineProps<{ plan: PlanResult }>()
const tips = useTemplateRef('tips')
</script>

<template>
  <section>
    <PlanSummary :plan="plan" />
    <PlanRules />
    <PlanSettings />
    <PlanChart :plan="plan" />

    <TipsView ref="tips" />
    <CheatSheet />

    <div class="checkpoint">
      <span class="mark" aria-hidden="true">✓</span>
      <p>
        <strong>Как сверяться с планом.</strong>
        Внутри месяца долг всё время меняется: вы гасите, снова снимаете, тратите. Поэтому сверяйтесь раз в месяц — в последний день.
        Откройте в приложении банка всю задолженность по каждой карте и сравните с «долгом на конец» месяца в плане.
        Получилось больше — значит, потратили сверх плана или внесли меньше: впишите актуальную задолженность в карточке карты, и план пересчитается.
      </p>
    </div>

    <PlanTimeline :plan="plan" @open-tips="tips?.open()" />
  </section>
</template>

<style scoped>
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
.mark {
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
</style>
