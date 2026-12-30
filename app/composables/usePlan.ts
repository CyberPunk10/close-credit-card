import type { ComputedRef } from 'vue'
import type { PlanResult } from '~/utils/planner'

let shared: ComputedRef<PlanResult> | undefined

/**
 * План погашения по текущим данным — один на всё приложение: считается один раз
 * и пересчитывается при любой правке, сколько бы компонентов его ни читали
 */
export function usePlan() {
  if (!shared) {
    const { state } = useAppState()
    // Отдельная область: план живёт, пока живёт приложение, а не первый компонент, который его попросил
    shared = effectScope(true).run(() => computed(() => buildPlan(state.value)))!
  }
  return shared
}
