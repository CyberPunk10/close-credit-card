<script setup lang="ts">
// Подвал: где живут данные, как перенести их на другое устройство и как начать заново.
// Кнопки всегда работают с вашими данными — даже когда на экране открыт пример
const { state, demo, real, exitDemo, replace } = useAppState()
const fileInput = useTemplateRef('fileInput')
const own = computed(() => (demo.value ? real.value! : state.value))

function exportJson() {
  const blob = new Blob([JSON.stringify(own.value, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `plan-kreditok-${isoDate()}.json`
  a.click()
  URL.revokeObjectURL(a.href)
}

async function importJson(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    const data = JSON.parse(await file.text())
    if (!Array.isArray(data?.cards) || !data.settings) throw new Error('Не выгрузка планировщика')
    exitDemo()
    replace({ ...data, settings: { ...data.settings, onboarded: true } })
  }
  catch (err) {
    alert(err instanceof NewerVersionError
      ? 'Этот файл сохранён более новой версией планировщика, и эта версия не умеет его прочитать. Обновите страницу и попробуйте ещё раз.'
      : 'Файл не похож на выгрузку этого планировщика. Выберите JSON, сохранённый кнопкой «Сохранить в файл».')
  }
}

function reset() {
  if (!confirm('Стереть все ваши данные и начать с чистого листа? Сначала сохраните их в файл, если они нужны.')) return
  exitDemo()
  replace(emptyState())
}
</script>

<template>
  <footer class="foot">
    <div class="wrap foot-in">
      <section class="sec">
        <h3>Данные хранятся только в этом браузере</h3>
        <div class="body">
          <p>На сервер ничего не отправляется, поэтому другой телефон или браузер ваших данных не увидит, а очистка истории браузера их сотрёт. Время от времени сохраняйте файл — это ваша резервная копия.</p>
          <button class="btn" @click="exportJson">Сохранить в файл</button>
        </div>
      </section>
      <section class="sec">
        <h3>Как открыть план на другом устройстве</h3>
        <div class="body">
          <ol>
            <li>Здесь нажмите «Сохранить в файл».</li>
            <li>Перешлите файл себе — в мессенджер, почту или облако.</li>
            <li>На другом устройстве откройте этот сайт и нажмите «Загрузить из файла». Данные, которые там уже были, заменятся.</li>
          </ol>
          <button class="btn light" @click="fileInput?.click()">Загрузить из файла</button>
          <input ref="fileInput" type="file" accept="application/json" hidden @change="importJson">
        </div>
      </section>
      <section class="sec">
        <h3>Начать заново</h3>
        <div class="body">
          <p>Удалит карты, доходы, траты и отметки о платежах в этом браузере. Сначала сохраните файл — по нему всё можно будет вернуть кнопкой «Загрузить из файла».</p>
          <button class="btn danger-outline" @click="reset">Начать заново</button>
        </div>
      </section>
    </div>
  </footer>
</template>

<style scoped>
.foot {
  /* Чуть темнее контента: сразу видно, что это общий подвал, а не часть шага */
  background: color-mix(in srgb, var(--bg) 93%, var(--ink));
  border-top: 1px solid var(--line);
  margin-top: 8px;
}
.foot-in {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 28px 40px;
  padding-top: 32px;
  padding-bottom: 36px;
}
.sec { display: flex; flex-direction: column; gap: 8px; }
h3 { font-size: 16px; line-height: 1.35; }
.body { flex: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 14px; }
p, ol { margin: 0; color: var(--muted); font-size: 14.5px; line-height: 1.55; }
ol { padding-left: 1.3em; display: grid; gap: 4px; }
/* Кнопки секций — на одной линии внизу */
.body .btn { margin-top: auto; }
/* Светлее подвала, в цвет контента, с тёмной обводкой; при наведении — чуть светлее */
.btn.light { background: var(--bg); color: var(--ink); border-color: var(--ink); }
.btn.light:hover { background: var(--paper); }
.btn.danger-outline { background: transparent; color: var(--debt); border-color: color-mix(in srgb, var(--debt) 45%, transparent); }
/* При наведении — рамка насыщеннее и лёгкий красноватый фон, без резкой заливки */
.btn.danger-outline:hover { background: color-mix(in srgb, var(--debt) 7%, transparent); border-color: var(--debt); }

@media (max-width: 960px) {
  .foot-in { grid-template-columns: 1fr; padding-top: 24px; padding-bottom: 28px; }
}
</style>
