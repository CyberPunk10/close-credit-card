<script setup lang="ts">
import type { AppState, Step } from '~/utils/types'

const { state, demo, enterDemo, exitDemo, replace } = useAppState()
const plan = computed(() => buildPlan(state.value))
const s = computed(() => state.value.settings)

const sum = (xs: { amount: number }[]) => xs.reduce((a, x) => a + (Number(x.amount) || 0), 0)
const free = computed(() => sum(state.value.incomes) - sum(state.value.expenses) - (s.value.reserve || 0))
const hasData = computed(() => state.value.cards.length > 0 || state.value.incomes.length > 0)

const steps = computed(() => {
  const cards = state.value.cards
  const debt = plan.value.startDebt
  return [
    {
      id: 'cards' as Step,
      title: 'Кредитные карты',
      short: 'Карты',
      lead: 'Внесите все кредитки: лимит, задолженность и ближайший платёж — так, как они показаны в графике платежей в приложении банка.',
      status: cards.length
        ? `${cards.length} ${plural(cards.length, 'карта', 'карты', 'карт')}, долг ${rub(debt)}`
        : 'Пока пусто',
      done: cards.length > 0,
    },
    {
      id: 'budget' as Step,
      title: 'Доходы и траты',
      short: 'Доходы',
      lead: 'Сколько вы получаете и на что регулярно тратите. Разница — это сумма, которую можно каждый месяц отдавать по картам. Чем честнее цифры, тем реальнее план.',
      status: !state.value.incomes.length ? 'Пока пусто' : free.value > 0 ? `${rub(free.value)} в месяц на карты` : 'На карты не остаётся',
      done: free.value > 0,
    },
    {
      id: 'plan' as Step,
      title: 'План погашения',
      short: 'План',
      lead: 'Что делать в каждом месяце: сколько, когда и на какую карту платить. Если внесли другую сумму, поправьте её прямо в плане — он пересчитается.',
      status: plan.value.payoffMonth && debt > 0 ? `Закрытие ${monthIn(plan.value.payoffMonth)}` : 'Нужны карты и доходы',
      done: !!plan.value.payoffMonth && debt > 0,
    },
  ]
})

const idx = computed(() => Math.max(0, steps.value.findIndex(x => x.id === s.value.step)))
const current = computed(() => steps.value[idx.value]!)
const prev = computed(() => steps.value[idx.value - 1])
const next = computed(() => steps.value[idx.value + 1])

// Автозаполнение: при открытии, при возврате на вкладку и раз в 10 минут
const { run: runAutopilot } = useAutopilot()
onMounted(() => {
  runAutopilot()
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && runAutopilot())
  setInterval(runAutopilot, 10 * 60 * 1000)
})
// Включили заново — начинаем с сегодняшнего дня, пропущенное не догоняем
watch(() => s.value.autopilot, (on) => {
  if (on) s.value.autoThrough = isoDate()
})

// Прокручивается только светлая часть под шапкой
const contentEl = ref<HTMLElement>()
function toTop() {
  contentEl.value?.scrollTo({ top: 0 })
}

function go(step: Step) {
  if (step === s.value.step) return
  s.value.step = step
  toTop()
}

function start() {
  s.value.onboarded = true
  if (!state.value.cards.length) s.value.step = 'cards'
  toTop()
}
function startExample() {
  enterDemo()
  toTop()
}
/** «Как это устроено»: открыть интро под шапкой или убрать его обратно */
function toggleIntro() {
  if (s.value.onboarded) {
    s.value.onboarded = false
  }
  else {
    start()
  }
}
/** Переключатель в шапке: свои данные ↔ пример, на том же шаге */
function switchMode(toDemo: boolean) {
  if (toDemo === demo.value) return
  const step = s.value.step
  if (toDemo) {
    enterDemo(step)
  }
  else {
    exitDemo()
    s.value.onboarded = true
    s.value.step = step
  }
}

function exportJson() {
  const blob = new Blob([JSON.stringify(state.value, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `plan-kreditok-${isoDate()}.json`
  a.click()
  URL.revokeObjectURL(a.href)
}

const fileInput = ref<HTMLInputElement>()

async function importJson(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0]
  if (!f) return
  try {
    const data = JSON.parse(await f.text()) as AppState
    if (!Array.isArray(data.cards) || !data.settings) throw new Error('bad')
    data.settings.onboarded = true
    replace(data)
  }
  catch (err) {
    alert(err instanceof NewerVersionError
      ? 'Этот файл сохранён более новой версией планировщика, и эта версия не умеет его прочитать. Обновите страницу и попробуйте ещё раз.'
      : 'Файл не похож на выгрузку этого планировщика. Выберите JSON, сохранённый кнопкой «Сохранить в файл».')
  }
  finally {
    (e.target as HTMLInputElement).value = ''
  }
}

function reset() {
  if (confirm('Стереть все данные и начать с чистого листа? Сначала сохраните их в файл, если они нужны.')) replace(emptyState())
}
</script>

<template>
  <div class="shell" :class="{ 'intro-open': !s.onboarded }">
    <NuxtPwaManifest />
    <header class="top">
      <div class="wrap">
        <div class="bar">
          <h1 class="headline">Погашение кредиток</h1>
          <div class="mode" role="radiogroup" aria-label="Чьи данные показывать">
            <button role="radio" :aria-checked="!demo" :class="{ on: !demo }" @click="switchMode(false)">Мои данные</button>
            <button role="radio" :aria-checked="demo" :class="{ on: demo }" @click="switchMode(true)">Пример</button>
          </div>
          <button class="btn about" :class="{ active: !s.onboarded }" :aria-expanded="!s.onboarded" aria-label="Как это устроено" title="Как это устроено" @click="toggleIntro">
            <span class="about-full">Как это устроено</span>
            <span class="about-short" aria-hidden="true">?</span>
          </button>
        </div>
      </div>

      <!-- Интро выезжает из-под шапки; вкладки в это время сворачиваются -->
      <div class="drawer" :class="{ open: !s.onboarded }" :inert="s.onboarded">
        <div class="drawer-inner">
          <div class="wrap">
            <IntroView :has-data="hasData" :active="!s.onboarded" @start="start" @example="startExample" />
          </div>
        </div>
      </div>

      <div class="fold" :class="{ open: s.onboarded }" :inert="!s.onboarded">
        <div class="fold-inner">
      <div class="wrap">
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
      </div>
        </div>
      </div>
    </header>


    <!-- Телефон: разделы — в нижней панели, как в мобильных приложениях -->
    <nav v-show="s.onboarded" class="tabbar" aria-label="Разделы">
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
          <template v-else-if="st.id === 'plan'">
            <rect x="4" y="5.5" width="16" height="14" rx="2.5" />
            <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M8 14h3" />
          </template>
          <template v-else>
            <path d="M9 7h10M9 12h10M9 17h10" />
            <path d="M4.5 7l.8.8L6.8 6.3M4.5 12l.8.8 1.5-1.5M4.5 17l.8.8 1.5-1.5" />
          </template>
        </svg>
        <span>{{ st.short }}</span>
      </button>
    </nav>

    <!-- Основной контент: при открытии интро уезжает вниз и исчезает -->
    <Transition name="content">
    <div v-show="s.onboarded" ref="contentEl" class="content">
    <main class="wrap main">
      <!-- Плашка примера — внутри светлой части: появляется и уходит вместе с контентом -->
      <p v-if="demo" class="demo-note">Это пример с придуманными картами и доходами. Можно всё трогать — ничего не сохранится, ваши данные не затронуты.</p>
      <div class="step-body">
      <div class="step-head">
        <h2>{{ current.title }}</h2>
        <p class="lead">{{ current.lead }}</p>
      </div>

      <CardsView v-if="current.id === 'cards'" />
      <BudgetView v-else-if="current.id === 'budget'" />
      <template v-else-if="current.id === 'plan'">
        <div v-if="!state.cards.length || plan.startDebt <= 0" class="panel gate">
          <p>{{ state.cards.length ? 'Долгов по картам нет — планировать нечего.' : 'Чтобы построить план, сначала внесите карты с долгом.' }}</p>
          <button v-if="!state.cards.length" class="btn" @click="go('cards')">Внести карты</button>
        </div>
        <div v-else-if="free <= 0" class="panel gate">
          <p>Сейчас на погашение не остаётся денег: {{ state.incomes.length ? 'траты и резерв не меньше дохода' : 'доходы не указаны' }}. Без этого план не сложится.</p>
          <button class="btn" @click="go('budget')">Указать доходы и траты</button>
        </div>
        <PlanView v-else :plan="plan" />
      </template>

      <nav class="step-nav">
        <!-- Номер в кружке — как на вкладках: сразу видно, на какой шаг ведёт кнопка -->
        <button v-if="prev" class="btn ghost" @click="go(prev.id)">
          Назад: <span class="nav-n">{{ idx }}</span> {{ prev.title }}
        </button>
        <span v-else />
        <button v-if="next" class="btn" @click="go(next.id)">
          Дальше: <span class="nav-n">{{ idx + 2 }}</span> {{ next.title }}
        </button>
      </nav>
      </div>
    </main>

    <!-- Подвал: где живут данные, зачем сохранять файл и как перенести на другое устройство -->
    <footer v-if="!demo" class="foot">
      <div class="wrap foot-in">
        <section class="foot-sec">
          <h3>Данные хранятся только в этом браузере</h3>
          <div class="foot-body">
            <p>На сервер ничего не отправляется, поэтому другой телефон или браузер ваших данных не увидит, а очистка истории браузера их сотрёт. Время от времени сохраняйте файл — это ваша резервная копия.</p>
            <button class="btn" @click="exportJson">Сохранить в файл</button>
          </div>
        </section>
        <section class="foot-sec">
          <h3>Как открыть план на другом устройстве</h3>
          <div class="foot-body">
            <ol>
              <li>Здесь нажмите «Сохранить в файл».</li>
              <li>Перешлите файл себе — в мессенджер, почту или облако.</li>
              <li>На другом устройстве откройте этот сайт и нажмите «Загрузить из файла». Данные, которые там уже были, заменятся.</li>
            </ol>
            <button class="btn ghost" @click="fileInput?.click()">Загрузить из файла</button>
            <input ref="fileInput" type="file" accept="application/json" hidden @change="importJson">
          </div>
        </section>
        <section class="foot-sec">
          <h3>Начать заново</h3>
          <div class="foot-body">
            <p>Удалит карты, доходы, траты и отметки о платежах в этом браузере. Сначала сохраните файл — по нему всё можно будет вернуть кнопкой «Загрузить из файла».</p>
            <button class="btn danger-outline" @click="reset">Начать заново</button>
          </div>
        </section>
      </div>
    </footer>
    </div>
    </Transition>
  </div>
</template>

<style scoped>
/* Экран не прокручивается целиком: шапка стоит на месте, прокручивается светлая часть под ней */
.shell {
  height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.top {
  flex: 0 0 auto;
  max-height: 100dvh;
  background: var(--head-bg);
  color: var(--head-fg);
  padding-top: 20px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  transition: min-height 0.6s cubic-bezier(0.65, 0, 0.35, 1);
}
/* Открытое интро — на весь экран: шапка тянется до низа, панель интро забирает остаток */
.shell.intro-open .top { min-height: 100dvh; }
.top > .drawer { flex: 1 1 auto; min-height: 0; }
/* Интро выше экрана (телефон) — прокручивается внутри тёмной панели.
   Прокрутку включаем только когда панель выехала: иначе на время анимации появляется
   полоса прокрутки, ширина скачет и фон со столбиками перестраивается */
.drawer.open .drawer-inner {
  overflow-x: hidden;
  scrollbar-width: thin;
  scrollbar-color: var(--head-border) transparent;
  animation: drawer-scroll 0s linear 0.7s forwards;
}
@keyframes drawer-scroll { to { overflow-y: auto; } }
.content {
  flex: 1 1 0;
  min-height: 0;
  overflow-y: auto;
  /* Отступ под полосу прокрутки с обеих сторон — содержимое ровно под шапкой */
  scrollbar-gutter: stable both-edges;
}
.top > .wrap, .drawer-inner > .wrap { width: 100%; }
.demo-note { background: var(--warn-bg); color: var(--warn-ink); padding: 10px 16px; border-radius: 12px; font-size: 14px; margin: 0 0 24px; }
.bar { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 18px; }
.headline {
  font-size: clamp(17px, 2.2vw, 22px);
  font-weight: 700;
  line-height: 1.2;
  width: fit-content;
}
/* Переключатель «Мои данные / Пример» */
.mode {
  display: inline-flex;
  flex: none;
  margin-left: auto;
  padding: 3px;
  border-radius: 999px;
  border: 1px solid var(--head-border, #4a5b6c);
}
.mode button {
  border: 0;
  background: none;
  color: #c3cfdb;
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

/* Интро выезжает из-под шапки: высота плавно растёт, содержимое сдвигается сверху */
.drawer, .fold {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.6s cubic-bezier(0.65, 0, 0.35, 1);
}
.drawer.open, .fold.open { grid-template-rows: 1fr; }
.drawer-inner, .fold-inner { overflow: hidden; min-height: 0; }
.drawer-inner > .wrap {
  opacity: 0;
  transform: translateY(-24px);
  transition: opacity 0.35s ease, transform 0.6s cubic-bezier(0.65, 0, 0.35, 1);
}
.drawer.open .drawer-inner > .wrap { opacity: 1; transform: none; transition-delay: 0.1s; }
/* Тёмная панель интро — до низа экрана, без светлой полосы снизу */
.drawer-inner { display: flex; flex-direction: column; }
.drawer-inner > .wrap { flex: 1 0 auto; display: flex; flex-direction: column; }
/* Вкладки прижаты к низу: пока блок разворачивается, нижний край активной вкладки
   всегда касается контента и сливается с ним */
.fold { align-content: end; }
.fold-inner { display: flex; flex-direction: column; justify-content: flex-end; }
.fold-inner > .wrap { transition: opacity 0.3s ease; }
.fold:not(.open) .fold-inner > .wrap { opacity: 0; }

/* Основной контент уезжает вниз и гаснет, когда открыто интро, и возвращается обратно */
.content-enter-active { transition: opacity 0.45s ease 0.2s, transform 0.6s cubic-bezier(0.2, 0.75, 0.2, 1) 0.15s; }
.content-leave-active { transition: opacity 0.35s ease, transform 0.6s cubic-bezier(0.65, 0, 0.35, 1); }
.content-enter-from, .content-leave-to { opacity: 0; transform: translateY(60px); }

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
.step .n {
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
.step .txt { display: grid; gap: 2px; min-width: 0; }
.step .t { font-weight: 600; font-size: 15px; }
.step .st { font-size: 13px; opacity: 0.85; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.step.on { background: var(--bg); color: var(--ink); }
.step.on .n { background: var(--ink); border-color: var(--ink); color: var(--paper); }

.main { padding-top: 36px; padding-bottom: 48px; }
.step-head { margin-bottom: 28px; }
.step-head h2 { font-size: clamp(28px, 4vw, 40px); font-weight: 700; }
.step-head .lead { color: var(--muted); max-width: 70ch; margin: 10px 0 0; }

.gate { display: grid; gap: 14px; justify-items: start; }
.gate p { margin: 0; }

.step-nav { display: flex; justify-content: space-between; gap: 12px; margin-top: 40px; padding-top: 24px; border-top: 1px solid var(--line); }
.step-nav .btn { padding: 10px 22px; font-size: 15px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
.nav-n {
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 1.5px solid currentColor;
  display: grid;
  place-items: center;
  font: 500 12px var(--display);
}

.foot { border-top: 1px solid var(--line); margin-top: 8px; }
.foot-in {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 28px 40px;
  padding-top: 32px;
  padding-bottom: 36px;
}
.foot-sec { display: flex; flex-direction: column; gap: 8px; }
.foot h3 { font-size: 16px; line-height: 1.35; }
.foot-body { flex: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 14px; }
.foot p, .foot ol { margin: 0; color: var(--muted); font-size: 14.5px; line-height: 1.55; }
.foot ol { padding-left: 1.3em; display: grid; gap: 4px; }
/* Кнопки секций — на одной линии внизу */
.foot-body .btn { margin-top: auto; }
.btn.danger-outline { background: transparent; color: var(--debt); border-color: color-mix(in srgb, var(--debt) 45%, transparent); }
.btn.danger-outline:hover { background: var(--debt-bg); border-color: var(--debt); }
@media (max-width: 960px) {
  .foot-in { grid-template-columns: 1fr; padding-top: 24px; padding-bottom: 28px; }
}

.tabbar { display: none; }
.about-short { display: none; }
@media (max-width: 600px) {
  .about-short { display: inline; }
}

@media (max-width: 760px) {
  /* Телефон: шапка — только заголовок, разделы — в нижней панели */
  .top { padding: 12px 0; }
  .bar { margin-bottom: 0; }
  .stepper { display: none; }
  .tabbar {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    /* Последним рядом под прокручиваемой частью, а не поверх неё */
    order: 3;
    flex: none;
    background: var(--paper);
    border-top: 1px solid var(--line);
    padding-bottom: env(safe-area-inset-bottom);
  }
  .tab {
    display: grid;
    justify-items: center;
    gap: 2px;
    padding: 8px 2px 7px;
    background: none;
    border: 0;
    color: var(--muted);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    position: relative;
  }
  .tab svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .tab.on { color: var(--ink); }
  .tab.on::before { content: ''; position: absolute; top: -1px; left: 25%; right: 25%; height: 3px; border-radius: 0 0 3px 3px; background: var(--ink); }
}
@media (max-width: 600px) {
  .bar { align-items: flex-start; flex-wrap: wrap; gap: 10px 12px; }
  .headline { font-size: 15px; flex: 1 1 0; min-width: 0; }
  /* Переключатель — отдельной строкой под заголовком */
  .mode { order: 3; flex: 0 0 100%; margin-left: 0; }
  .mode button { flex: 1; font-size: 13px; padding: 5px 12px; }
  .btn.about { width: 32px; height: 32px; padding: 0; flex: none; font-size: 15px; display: grid; place-items: center; }
  .about-full { display: none; }
  .step-nav { flex-direction: column-reverse; align-items: stretch; }
  .step-nav .btn { white-space: normal; }
  .step-nav > span:empty { display: none; }
}
</style>
