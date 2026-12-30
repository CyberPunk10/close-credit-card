import type { Step } from '~/utils/types'

export interface StepInfo {
  id: Step
  title: string
  /** Подпись на нижней панели телефона */
  short: string
  lead: string
  /** Что уже сделано на шаге — под названием вкладки */
  status: string
  done: boolean
}

/** Три шага приложения: что на каждом, какой открыт и как между ними переходить */
export function useSteps() {
  const { state } = useAppState()
  const plan = usePlan()

  const steps = computed<StepInfo[]>(() => {
    const { cards, incomes } = state.value
    const debt = plan.value.startDebt
    const { free } = budgetOf(state.value)
    const payoff = plan.value.payoffMonth
    return [
      {
        id: 'cards',
        title: 'Кредитные карты',
        short: 'Карты',
        lead: 'Внесите все кредитки: лимит, задолженность и ближайший платёж — так, как они показаны в графике платежей в приложении банка.',
        status: cards.length ? `${cards.length} ${plural(cards.length, 'карта', 'карты', 'карт')}, долг ${rub(debt)}` : 'Пока пусто',
        done: cards.length > 0,
      },
      {
        id: 'budget',
        title: 'Доходы и траты',
        short: 'Доходы',
        lead: 'Сколько вы получаете и на что регулярно тратите. Разница — это сумма, которую можно каждый месяц отдавать по картам. Чем честнее цифры, тем реальнее план.',
        status: !incomes.length ? 'Пока пусто' : free > 0 ? `${rub(free)} в месяц на карты` : 'На карты не остаётся',
        done: free > 0,
      },
      {
        id: 'plan',
        title: 'План погашения',
        short: 'План',
        lead: 'Что делать в каждом месяце: сколько, когда и на какую карту платить. Если внесли другую сумму, поправьте её прямо в плане — он пересчитается.',
        status: payoff && debt > 0 ? `Закрытие ${monthIn(payoff)}` : 'Нужны карты и доходы',
        done: !!payoff && debt > 0,
      },
    ]
  })

  const index = computed(() => Math.max(0, steps.value.findIndex(x => x.id === state.value.settings.step)))
  const current = computed(() => steps.value[index.value]!)
  const prev = computed(() => steps.value[index.value - 1])
  const next = computed(() => steps.value[index.value + 1])

  function go(step: Step) {
    state.value.settings.step = step
  }

  return { steps, index, current, prev, next, go }
}
