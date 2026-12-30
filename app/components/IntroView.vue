<script setup lang="ts">
defineProps<{ hasData: boolean }>()
const emit = defineEmits<{ start: [], example: [] }>()

const steps = [
  {
    title: 'Задолженность по картам',
    text: 'Сколько вы должны по каждой карте и какой у неё лимит. Если есть под рукой — дата и сумма ближайшего платежа из приложения банка. Номера карт и пароли не нужны.',
  },
  {
    title: 'Доходы и траты',
    text: 'Зарплата и обязательные расходы. Разница между ними — сумма, которую можно отдавать по картам каждый месяц.',
  },
  {
    title: 'План и сверка',
    text: 'Сколько, на какую карту и до какого числа платить и когда долгов не останется. Платежи по плану отмечаются сами, другую сумму можно поправить — план пересчитается.',
  },
]

// Фон: слева долг тает до нуля, в середине — погашено, справа растут накопления
const debt = [100, 86, 73, 60, 48, 37, 27, 18, 10]
const savings = [8, 15, 23, 32, 42, 53, 65, 78, 92]

const notes = ['Платёж внесён вовремя', 'Без переплаты процентов', 'Карта закрыта', 'Долгов больше нет']
</script>

<template>
  <div class="intro">
    <div class="backdrop" aria-hidden="true">
      <div class="bars">
        <span v-for="(h, i) in debt" :key="`d${i}`" class="mcol" :style="{ '--h': `${h}%`, '--i': i }" />
        <span class="mcol done" :style="{ '--i': debt.length }">
          <svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" /></svg>
        </span>
        <span v-for="(h, i) in savings" :key="`s${i}`" class="mcol save" :style="{ '--h': `${h}%`, '--i': debt.length + 1 + i }" />
      </div>
    </div>

    <ul class="notes" aria-hidden="true">
      <li v-for="(n, i) in notes" :key="n" :class="`n${i}`">
        <span class="tick"><svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" /></svg></span>{{ n }}
      </li>
    </ul>

    <div class="center">
      <h1 class="title">Составьте план погашения кредиток</h1>
      <p class="lead">Три шага — и вы увидите, сколько и на какую карту платить каждый месяц и когда долгов не останется.</p>

      <ol class="steps">
        <li v-for="(s, i) in steps" :key="s.title">
          <span class="num">{{ i + 1 }}</span>
          <h2>{{ s.title }}</h2>
          <p>{{ s.text }}</p>
        </li>
      </ol>

      <div class="actions">
        <button class="btn primary" @click="emit('start')">{{ hasData ? 'Продолжить' : 'Начать' }}</button>
        <button class="btn ghost-light" @click="emit('example')">Посмотреть на примере</button>
      </div>
      <p class="privacy">Всё, что вы введёте, остаётся в этом браузере и никуда не отправляется.</p>
    </div>
  </div>
</template>

<style scoped>
.intro {
  flex: 1;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  color: var(--head-fg);
  padding: 40px 0 72px;
}

/* ——— Фон: долг тает, потом растут накопления ——— */
.backdrop {
  position: absolute;
  bottom: 0;
  left: calc(50% - 50vw);
  width: 100vw;
  height: 52%;
  pointer-events: none;
}
.bars {
  position: absolute;
  inset: 0 clamp(14px, 4vw, 48px);
  display: flex;
  align-items: flex-end;
  gap: clamp(6px, 1.4vw, 18px);
}
.mcol {
  flex: 1;
  height: var(--h);
  border-radius: 10px 10px 0 0;
  /* Долг — красноватый: то, от чего уходим */
  background: linear-gradient(to top, rgb(200 70 95 / 0.03), rgb(200 70 95 / 0.16));
  border-top: 1px solid rgb(225 95 120 / 0.35);
  transform-origin: bottom;
}
.mcol.done {
  height: auto;
  aspect-ratio: 1;
  max-width: 56px;
  margin-inline: auto;
  margin-bottom: 14px;
  border: 0;
  border-radius: 50%;
  background: rgb(43 117 99 / 0.55);
  display: grid;
  place-items: center;
  transform-origin: center;
}
.mcol.done svg { width: 55%; height: 55%; }
.mcol.save {
  background: linear-gradient(to top, rgb(52 160 128 / 0.03), rgb(52 160 128 / 0.16));
  border-top-color: rgb(80 190 155 / 0.35);
}
svg path { fill: none; stroke: #fff; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }

/* Столбики вырастают один за другим, когда интро открывается */
:global(.drawer.open) .mcol { animation: rise 0.7s cubic-bezier(0.2, 0.7, 0.3, 1) both; animation-delay: calc(0.25s + var(--i) * 0.05s); }
:global(.drawer.open) .mcol.done { animation-name: pop; }
@keyframes rise { from { transform: scaleY(0); } }
@keyframes pop { from { transform: scale(0); opacity: 0; } }

/* ——— Плавающие отметки ——— */
.notes { list-style: none; margin: 0; padding: 0; position: absolute; inset: 0; pointer-events: none; }
.notes li {
  position: absolute;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 8px 16px 8px 8px;
  border-radius: 999px;
  background: rgb(255 255 255 / 0.06);
  border: 1px solid var(--head-line);
  backdrop-filter: blur(6px);
  color: var(--head-soft);
  font-size: 15px;
  white-space: nowrap;
  animation: float 7s ease-in-out infinite;
}
.tick { width: 26px; height: 26px; border-radius: 50%; background: var(--ok); display: grid; place-items: center; }
.tick svg { width: 16px; height: 16px; }
.n0 { right: calc(50% + 350px); top: 13%; rotate: -4deg; }
.n1 { left: calc(50% + 350px); top: 19%; rotate: 3deg; animation-duration: 8.5s; animation-delay: -3s; }
.n2 { right: calc(50% + 380px); top: 31%; rotate: 2deg; animation-duration: 6.5s; animation-delay: -1.5s; }
.n3 { left: calc(50% + 330px); top: 36%; rotate: -3deg; animation-duration: 9s; animation-delay: -5s; }
@keyframes float {
  0%, 100% { translate: 0 0; }
  50% { translate: 0 -10px; }
}

/* ——— Содержимое ——— */
.center { position: relative; z-index: 1; max-width: 980px; margin: 0 auto; text-align: center; }
.title {
  font-size: clamp(32px, 5.6vw, 66px);
  line-height: 1.04;
  letter-spacing: -0.035em;
  font-weight: 600;
  text-wrap: balance;
  max-width: 13em;
  margin: 0 auto 22px;
}
.lead { color: var(--head-soft); font-size: clamp(16px, 1.6vw, 19px); max-width: 46ch; margin: 0 auto 40px; text-wrap: pretty; }

.steps {
  list-style: none;
  padding: 0;
  margin: 0 0 40px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 28px;
  text-align: left;
}
.steps li { display: grid; grid-template-columns: 32px 1fr; column-gap: 12px; row-gap: 6px; align-content: start; }
.num {
  grid-row: span 2;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid var(--head-border);
  display: grid;
  place-items: center;
  font: 500 14px var(--display);
  background: var(--head-bg);
}
.steps h2 { font-size: 16px; line-height: 1.3; align-self: center; }
.steps p { grid-column: 2; margin: 0; color: var(--head-muted); font-size: 14.5px; line-height: 1.5; text-wrap: pretty; }

.actions { display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; }
.btn.primary { background: var(--head-fg); color: var(--head-bg); border-color: var(--head-fg); padding: 13px 30px; font-size: 16px; }
.btn.primary:hover { background: var(--head-soft); border-color: var(--head-soft); }
.btn.ghost-light { background: rgb(21 33 45 / 0.6); color: var(--head-fg); border-color: var(--head-border); padding: 13px 24px; font-size: 16px; }
.btn.ghost-light:hover { border-color: var(--head-fg); }
.privacy { color: var(--head-faint); font-size: 14px; margin: 18px 0 0; }

@media (max-width: 1199px) {
  .notes { display: none; }
}
@media (max-width: 860px) {
  .steps { grid-template-columns: 1fr; gap: 20px; max-width: 520px; margin-inline: auto; }
}
@media (max-width: 600px) {
  .intro { padding: 28px 0 56px; }
  .backdrop { height: 42%; }
  .title { margin-bottom: 16px; }
  .lead { margin-bottom: 30px; }
  .actions .btn { width: 100%; max-width: 340px; }
}

@media (prefers-reduced-motion: reduce) {
  .notes li, :global(.drawer.open) .mcol { animation: none; }
}
</style>
