<script setup lang="ts">
// Телефон: шаги — в нижней панели, как в мобильных приложениях
const { steps, current, go } = useSteps()
</script>

<template>
  <nav class="tabbar" aria-label="Разделы">
    <button
      v-for="st in steps" :key="st.id"
      class="tab" :class="{ on: st.id === current.id }"
      :aria-current="st.id === current.id ? 'page' : undefined"
      @click="go(st.id)"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <template v-if="st.id === 'cards'">
          <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
          <path d="M3 10h18M7 15h4" />
        </template>
        <template v-else-if="st.id === 'budget'">
          <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3" />
          <rect x="4" y="8" width="16" height="11" rx="2.5" />
          <path d="M16 13.5h.01" />
        </template>
        <template v-else>
          <rect x="4" y="5.5" width="16" height="14" rx="2.5" />
          <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M8 14h3" />
        </template>
      </svg>
      <span>{{ st.short }}</span>
    </button>
  </nav>
</template>

<style scoped>
.tabbar { display: none; }

@media (max-width: 760px) {
  .tabbar {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    background: var(--paper);
    border-top: 1px solid var(--line);
    padding-bottom: env(safe-area-inset-bottom);
  }
  .tab {
    display: grid;
    justify-items: center;
    gap: 1px;
    padding: 6px 2px 5px;
    background: none;
    border: 0;
    color: var(--muted);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    position: relative;
  }
  .tab svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .tab.on { color: var(--ink); }
  .tab.on::before { content: ''; position: absolute; top: -1px; left: 25%; right: 25%; height: 3px; border-radius: 0 0 3px 3px; background: var(--ink); }
}
</style>
