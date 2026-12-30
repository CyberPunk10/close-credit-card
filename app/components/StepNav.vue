<script setup lang="ts">
// Кнопки «Назад / Дальше» внизу шага. Номер в кружке — как на вкладках: сразу видно, куда ведёт кнопка
const { index, prev, next, go } = useSteps()
</script>

<template>
  <nav class="step-nav">
    <button v-if="prev" class="btn ghost" @click="go(prev.id)">
      Назад: <span class="n">{{ index }}</span> {{ prev.title }}
    </button>
    <span v-else />
    <button v-if="next" class="btn" @click="go(next.id)">
      Дальше: <span class="n">{{ index + 2 }}</span> {{ next.title }}
    </button>
  </nav>
</template>

<style scoped>
.step-nav { display: flex; justify-content: space-between; gap: 12px; margin-top: 40px; padding-top: 24px; border-top: 1px solid var(--line); }
.btn { padding: 10px 22px; font-size: 15px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
.n {
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 1.5px solid currentColor;
  display: grid;
  place-items: center;
  font: 500 12px var(--display);
}

@media (max-width: 600px) {
  .step-nav { flex-direction: column-reverse; align-items: stretch; }
  .btn { white-space: normal; }
  .step-nav > span:empty { display: none; }
}
</style>
