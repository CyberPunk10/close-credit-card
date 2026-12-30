<script setup lang="ts">
// Название карты: поле + кнопка-книжечка со списком готовых названий
const model = defineModel<string>({ required: true })

const NAMES = [
  'Т-Банк', 'Сбер', 'Альфа-Банк', 'ВТБ', 'Газпромбанк', 'Совкомбанк', 'Халва',
  'Ozon Банк', 'Яндекс Банк', 'МТС Банк', 'Райффайзенбанк', 'Почта Банк',
  'Россельхозбанк', 'Росбанк', 'Уралсиб', 'Ренессанс Кредит', 'Хоум Банк',
  'ОТП Банк', 'Банк Санкт-Петербург', 'Ак Барс', 'Wildberries Банк',
]

const open = ref(false)
const root = ref<HTMLElement>()
const listId = `names-${Math.random().toString(36).slice(2, 8)}`

function pick(name: string) {
  model.value = name
  open.value = false
}

function onDoc(e: MouseEvent) {
  if (open.value && root.value && !root.value.contains(e.target as Node)) open.value = false
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') open.value = false
}
onMounted(() => {
  document.addEventListener('click', onDoc)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDoc)
  document.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div ref="root" class="picker">
    <input v-model="model" class="name" aria-label="Название карты">
    <button
      class="book" type="button" title="Выбрать название из списка" aria-label="Выбрать название из списка"
      :aria-expanded="open" :aria-controls="listId" @click="open = !open"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z" />
        <path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3M9 7.5h6" />
      </svg>
    </button>
    <ul v-if="open" :id="listId" class="list" role="listbox" aria-label="Готовые названия">
      <li v-for="n in NAMES" :key="n">
        <button type="button" role="option" :aria-selected="n === model" :class="{ on: n === model }" @click="pick(n)">{{ n }}</button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.picker { position: relative; display: flex; align-items: center; gap: 2px; min-width: 0; max-width: 100%; }
.name {
  /* Поле по ширине названия — книжечка стоит сразу за текстом */
  field-sizing: content;
  flex: 0 1 auto;
  min-width: 3ch;
  text-overflow: ellipsis;
  font-family: var(--display);
  font-size: 22px;
  font-weight: 500;
  border: 0;
  border-bottom: 1px dashed transparent;
  padding: 0;
  background: none;
  color: var(--ink);
}
.name:hover, .name:focus { border-bottom-color: var(--line); outline: none; }
.book {
  flex: none;
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--muted);
  cursor: pointer;
}
.book:hover, .book[aria-expanded='true'] { color: var(--ink); background: var(--soft); }
.book svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.list {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 20;
  width: 240px;
  max-width: calc(100vw - 40px);
  max-height: 280px;
  overflow-y: auto;
  margin: 0;
  padding: 6px;
  list-style: none;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 10px;
  box-shadow: 0 10px 30px rgb(0 0 0 / 0.14);
}
.list button {
  width: 100%;
  text-align: left;
  background: none;
  border: 0;
  border-radius: 6px;
  padding: 8px 10px;
  font-size: 15px;
  color: var(--ink);
  cursor: pointer;
}
.list button:hover, .list button:focus-visible { background: var(--soft); }
.list button.on { font-weight: 600; }
</style>
