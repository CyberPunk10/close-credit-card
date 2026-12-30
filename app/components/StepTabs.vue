<script setup lang="ts">
// Вкладки шагов под шапкой (на телефоне вместо них — нижняя панель)
const { steps, current, go } = useSteps()
</script>

<template>
  <nav class="stepper" aria-label="Шаги">
    <button
      v-for="(st, i) in steps" :key="st.id"
      class="step" :class="{ on: st.id === current.id, done: st.done }"
      :aria-current="st.id === current.id ? 'step' : undefined"
      @click="go(st.id)"
    >
      <span class="n">{{ i + 1 }}</span>
      <span class="txt">
        <span class="t">{{ st.title }}</span>
        <span class="st">{{ st.status }}</span>
      </span>
    </button>
  </nav>
</template>

<style scoped>
.stepper { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
.step {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  text-align: left;
  background: none;
  border: 0;
  color: var(--head-muted);
  padding: 14px 16px 16px;
  border-radius: 12px 12px 0 0;
  cursor: pointer;
}
.step:hover { color: var(--head-fg); }
.n {
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1.5px solid currentColor;
  display: grid;
  place-items: center;
  font-family: var(--display);
  font-size: 13px;
}
.step.done .n { background: var(--head-chip); border-color: var(--head-chip); color: var(--head-chip-fg); }
.txt { display: grid; gap: 2px; min-width: 0; }
.t { font-weight: 600; font-size: 15px; }
.st { font-size: 13px; opacity: 0.85; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.step.on { background: var(--bg); color: var(--ink); }
.step.on .n { background: var(--ink); border-color: var(--ink); color: var(--paper); }

@media (max-width: 760px) {
  .stepper { display: none; }
}
</style>
