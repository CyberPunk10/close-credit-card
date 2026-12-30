<script setup lang="ts">
// Строка шапки: название, переключатель «Мои данные / Пример» и кнопка интро
defineProps<{ demo: boolean, introOpen: boolean }>()
const emit = defineEmits<{ mode: [toDemo: boolean], toggleIntro: [] }>()
</script>

<template>
  <div class="bar">
    <h1 class="headline">Погашение кредиток</h1>
    <div class="mode" role="radiogroup" aria-label="Чьи данные показывать">
      <button role="radio" :aria-checked="!demo" :class="{ on: !demo }" @click="emit('mode', false)">Мои данные</button>
      <button role="radio" :aria-checked="demo" :class="{ on: demo }" @click="emit('mode', true)">Пример</button>
    </div>
    <button class="btn about" :class="{ active: introOpen }" :aria-expanded="introOpen" aria-label="Как это устроено" title="Как это устроено" @click="emit('toggleIntro')">
      <span class="about-full">Как это устроено</span>
      <span class="about-short" aria-hidden="true">?</span>
    </button>
  </div>
</template>

<style scoped>
.bar { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 18px; }
.headline { font-size: clamp(17px, 2.2vw, 22px); font-weight: 700; line-height: 1.2; width: fit-content; }
.mode {
  display: inline-flex;
  flex: none;
  margin-left: auto;
  padding: 3px;
  border-radius: 999px;
  border: 1px solid var(--head-border);
}
.mode button {
  border: 0;
  background: none;
  color: var(--head-soft);
  font-size: 14px;
  font-weight: 500;
  padding: 5px 14px;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
}
.mode button:hover { color: var(--paper); }
.mode button.on { background: var(--paper); color: var(--ink); }
.btn.about { background: transparent; border-color: var(--head-border); color: var(--head-soft); }
.btn.about:hover { border-color: var(--head-fg); color: var(--head-fg); background: transparent; }
.btn.about.active { background: var(--head-fg); color: var(--head-bg); border-color: var(--head-fg); }
.about-short { display: none; }

@media (max-width: 760px) {
  .bar { margin-bottom: 0; }
}
@media (max-width: 600px) {
  .bar { align-items: flex-start; flex-wrap: wrap; gap: 10px 12px; }
  .headline { font-size: 15px; flex: 1 1 0; min-width: 0; }
  /* Переключатель — отдельной строкой под заголовком */
  .mode { order: 3; flex: 0 0 100%; margin-left: 0; }
  .mode button { flex: 1; font-size: 13px; padding: 5px 12px; }
  .btn.about { width: 32px; height: 32px; padding: 0; flex: none; font-size: 15px; display: grid; place-items: center; }
  .about-full { display: none; }
  .about-short { display: inline; }
}
</style>
