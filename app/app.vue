<script setup lang="ts">
import type { Step } from '~/utils/types'

const { state, demo, enterDemo, exitDemo } = useAppState()
const plan = usePlan()
const { current } = useSteps()
const s = computed(() => state.value.settings)
const introOpen = computed(() => !s.value.onboarded)
const hasData = computed(() => state.value.cards.length > 0 || state.value.incomes.length > 0)
const free = computed(() => budgetOf(state.value).free)

// Автозаполнение: при открытии, при возврате на вкладку и раз в 10 минут
const { run: runAutopilot } = useAutopilot()
const onVisible = () => document.visibilityState === 'visible' && runAutopilot()
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  runAutopilot()
  document.addEventListener('visibilitychange', onVisible)
  timer = setInterval(runAutopilot, 10 * 60 * 1000)
})
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisible)
  clearInterval(timer)
})
// Включили заново — начинаем с сегодняшнего дня, пропущенное не догоняем
watch(() => s.value.autopilot, (on) => {
  if (on) s.value.autoThrough = isoDate()
})

// Прокручивается только светлая часть под шапкой: на новом шаге — с начала
const content = useTemplateRef('content')
watch([() => s.value.step, () => s.value.onboarded], () => content.value?.scrollTo({ top: 0 }))
// Справа у контента место под полосу прокрутки — шапку сдвигаем так же, чтобы они стояли ровно
const scrollbarWidth = useScrollbarWidth()

// Длинное интро (телефон) прокручивается внутри тёмной панели, но только когда панель выехала:
// пока она разворачивается, полоса прокрутки дёргала бы ширину и перестраивала фон
const introSettled = ref(introOpen.value)
watch(introOpen, () => { introSettled.value = false })
function onDrawerTransitionEnd(e: TransitionEvent) {
  if (e.target === e.currentTarget && e.propertyName === 'grid-template-rows') introSettled.value = introOpen.value
}

function openSteps(step?: Step) {
  if (step) s.value.step = step
  s.value.onboarded = true
}

function start() {
  openSteps(state.value.cards.length ? undefined : 'cards')
}

function startExample() {
  // Пример уже открыт (вернулись в интро из него) — показываем его снова, с правками
  if (demo.value) openSteps('plan')
  else enterDemo()
}

/** «Как это устроено»: открыть интро под шапкой или убрать его обратно */
function toggleIntro() {
  if (introOpen.value) start()
  else s.value.onboarded = false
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
    openSteps(step)
  }
}
</script>

<template>
  <div class="shell" :class="{ 'intro-open': introOpen }" :style="{ '--sbw': `${scrollbarWidth}px` }">
    <NuxtPwaManifest />
    <header class="top">
      <div class="wrap">
        <AppHeader :demo="demo" :intro-open="introOpen" @mode="switchMode" @toggle-intro="toggleIntro" />
      </div>

      <!-- Интро выезжает из-под шапки; вкладки в это время сворачиваются -->
      <div class="drawer" :class="{ open: introOpen, settled: introSettled }" :inert="!introOpen" @transitionend="onDrawerTransitionEnd">
        <div class="drawer-inner">
          <div class="wrap">
            <IntroView :has-data="hasData" :active="introOpen" @start="start" @example="startExample" />
          </div>
        </div>
      </div>

      <div class="fold" :class="{ open: !introOpen }" :inert="introOpen">
        <div class="fold-inner">
          <div class="wrap">
            <StepTabs />
          </div>
        </div>
      </div>
    </header>

    <!-- Основной контент: при открытии интро уезжает вниз и исчезает -->
    <Transition name="content">
      <div v-show="!introOpen" ref="content" class="content">
        <main class="wrap main">
          <!-- Плашка примера — внутри светлой части: появляется и уходит вместе с контентом -->
          <p v-if="demo" class="demo-note">Это пример с придуманными картами и доходами. Можно всё трогать — ничего не сохранится, ваши данные не затронуты.</p>
          <div class="step-head">
            <h2>{{ current.title }}</h2>
            <p class="lead">{{ current.lead }}</p>
          </div>

          <CardsView v-if="current.id === 'cards'" />
          <BudgetView v-else-if="current.id === 'budget'" />
          <template v-else>
            <div v-if="plan.startDebt <= 0" class="panel gate">
              <p>{{ state.cards.length ? 'Долгов по картам нет — планировать нечего.' : 'Чтобы построить план, сначала внесите карты с долгом.' }}</p>
              <button v-if="!state.cards.length" class="btn" @click="openSteps('cards')">Внести карты</button>
            </div>
            <div v-else-if="free <= 0" class="panel gate">
              <p>Сейчас на погашение не остаётся денег: {{ state.incomes.length ? 'траты и резерв не меньше дохода' : 'доходы не указаны' }}. Без этого план не сложится.</p>
              <button class="btn" @click="openSteps('budget')">Указать доходы и траты</button>
            </div>
            <PlanView v-else :plan="plan" />
          </template>

          <StepNav />
        </main>
        <AppFooter />
      </div>
    </Transition>

    <TabBar v-show="!introOpen" />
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
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--head-bg);
  color: var(--head-fg);
  padding-top: 20px;
  /* Справа у контента занято место под полосу прокрутки — сдвигаемся так же, чтобы стоять ровно над ним */
  padding-right: var(--sbw, 0px);
  transition: min-height 0.6s cubic-bezier(0.65, 0, 0.35, 1);
}
/* Открытое интро — на весь экран: шапка тянется до низа, панель интро забирает остаток */
.shell.intro-open .top { min-height: 100dvh; }
.top > .wrap, .drawer-inner > .wrap { width: 100%; }

/* Интро и вкладки сворачиваются по высоте: строка сетки плавно растёт от 0fr до 1fr */
.drawer, .fold {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.6s cubic-bezier(0.65, 0, 0.35, 1);
}
.drawer.open, .fold.open { grid-template-rows: 1fr; }
.drawer-inner, .fold-inner { overflow: hidden; min-height: 0; }

.drawer { flex: 1 1 auto; min-height: 0; }
.drawer-inner { display: flex; flex-direction: column; overflow-x: hidden; }
.drawer.settled .drawer-inner { overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--head-border) transparent; }
.drawer-inner > .wrap {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  opacity: 0;
  transform: translateY(-24px);
  transition: opacity 0.35s ease, transform 0.6s cubic-bezier(0.65, 0, 0.35, 1);
}
.drawer.open .drawer-inner > .wrap { opacity: 1; transform: none; transition-delay: 0.1s; }

/* Вкладки прижаты к низу: пока блок разворачивается, нижний край активной вкладки
   всегда касается контента и сливается с ним */
.fold { align-content: end; }
.fold-inner { display: flex; flex-direction: column; justify-content: flex-end; }
.fold-inner > .wrap { transition: opacity 0.3s ease; }
.fold:not(.open) .fold-inner > .wrap { opacity: 0; }

.content {
  flex: 1 1 0;
  min-height: 0;
  overflow-y: auto;
  /* Место под полосу прокрутки всегда занято — содержимое не прыгает, есть прокрутка или нет */
  scrollbar-gutter: stable;
}
/* Основной контент уезжает вниз и гаснет, когда открыто интро, и возвращается обратно */
.content-enter-active { transition: opacity 0.45s ease 0.2s, transform 0.6s cubic-bezier(0.2, 0.75, 0.2, 1) 0.15s; }
.content-leave-active { transition: opacity 0.35s ease, transform 0.6s cubic-bezier(0.65, 0, 0.35, 1); }
.content-enter-from, .content-leave-to { opacity: 0; transform: translateY(60px); }

.main { padding-top: 36px; padding-bottom: 48px; }
.demo-note { background: var(--warn-bg); color: var(--warn-ink); padding: 10px 16px; border-radius: 12px; font-size: 14px; margin: 0 0 24px; }
.step-head { margin-bottom: 28px; }
.step-head h2 { font-size: clamp(28px, 4vw, 40px); font-weight: 700; }
.step-head .lead { color: var(--muted); max-width: 70ch; margin: 10px 0 0; }
.gate { display: grid; gap: 14px; justify-items: start; }
.gate p { margin: 0; }

@media (max-width: 760px) {
  .top { padding-block: 12px; }
}
</style>
