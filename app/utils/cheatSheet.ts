// Шпаргалка пишется обычным текстом. Если строки пронумерованы подряд (1. 2. 3.),
// текст превращается в плашки, которые можно переставлять.
import type { CheatStep } from './types'
import { uid } from './format'

/** Текст → шаги, если строки пронумерованы подряд с единицы; иначе null */
export function parseSteps(text: string): CheatStep[] | null {
  const out: CheatStep[] = []
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const m = line.match(/^(\d+)\s*[.)]\s*(.*)$/)
    if (m) {
      if (Number(m[1]) !== out.length + 1) return null
      out.push({ id: uid(), text: m[2]!.trim() })
    }
    else {
      // Строка без номера до первого пункта — это не нумерованный список
      if (!out.length) return null
      // Продолжение предыдущего пункта
      out.at(-1)!.text += `\n${line}`
    }
  }
  return out.length ? out : null
}

/** Шаги → текст с номерами в текущем порядке */
export const stepsToText = (steps: CheatStep[]) => steps.map((s, i) => `${i + 1}. ${s.text}`).join('\n')
