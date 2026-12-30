<template>
  <!-- Два правила, нарушение которых стоит дороже всего -->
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
</template>

<style scoped>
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
.mark {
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
h3 { font-family: var(--text); font-size: 15px; font-weight: 600; margin: 4px 0; }
p { margin: 0; font-size: 14px; line-height: 1.45; }

@media (max-width: 700px) {
  .rules { grid-template-columns: minmax(0, 1fr); }
}
</style>
