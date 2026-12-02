import { readJson, writeJson } from "@/lib/browser-storage"

export type LearningEventType =
  | "listen"
  | "shadow"
  | "speak"
  | "discuss"
  | "pronunciation"
  | "pipeline"

export type LearningEvent = {
  id: string
  type: LearningEventType
  at: string
  track?: "research" | "engineering" | "both" | "duo"
  title: string
  speakingSeconds?: number
  score?: number
  notes?: string
  meta?: Record<string, string | number | boolean | null>
}

const KEY = "rs-learning-log-v1"
const listeners = new Set<() => void>()

function emitLearningLog() {
  for (const listener of listeners) listener()
}

export function subscribeLearningLog(onChange: () => void) {
  listeners.add(onChange)
  return () => {
    listeners.delete(onChange)
  }
}

export function listLearningEvents(): LearningEvent[] {
  return readJson<LearningEvent[]>(KEY, [])
}

export function clearLearningEvents() {
  writeJson(KEY, [])
  emitLearningLog()
}

export function appendLearningEvent(
  event: Omit<LearningEvent, "id" | "at"> & { at?: string },
) {
  const next: LearningEvent = {
    id: crypto.randomUUID(),
    at: event.at ?? new Date().toISOString(),
    type: event.type,
    track: event.track,
    title: event.title,
    speakingSeconds: event.speakingSeconds,
    score: event.score,
    notes: event.notes,
    meta: event.meta,
  }
  const all = listLearningEvents()
  all.unshift(next)
  writeJson(KEY, all.slice(0, 400))
  emitLearningLog()
  return next
}

export function summarizeLearning(events: LearningEvent[] = listLearningEvents()) {
  const speakingSeconds = events.reduce(
    (sum, event) => sum + (event.speakingSeconds ?? 0),
    0,
  )
  const byType = {
    listen: events.filter((event) => event.type === "listen").length,
    shadow: events.filter((event) => event.type === "shadow").length,
    speak: events.filter((event) => event.type === "speak").length,
    discuss: events.filter((event) => event.type === "discuss").length,
    pronunciation: events.filter((event) => event.type === "pronunciation")
      .length,
  }
  const scored = events.filter((event) => typeof event.score === "number")
  const avgScore =
    scored.length === 0
      ? null
      : scored.reduce((sum, event) => sum + (event.score ?? 0), 0) / scored.length

  const days = new Map<string, { seconds: number; count: number; scoreSum: number; scoreN: number }>()
  for (const event of events) {
    const day = event.at.slice(0, 10)
    const row = days.get(day) ?? { seconds: 0, count: 0, scoreSum: 0, scoreN: 0 }
    row.seconds += event.speakingSeconds ?? 0
    row.count += 1
    if (typeof event.score === "number") {
      row.scoreSum += event.score
      row.scoreN += 1
    }
    days.set(day, row)
  }

  const series = [...days.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([day, row]) => ({
      day,
      minutes: Math.round((row.seconds / 60) * 10) / 10,
      count: row.count,
      avgScore: row.scoreN ? row.scoreSum / row.scoreN : null,
    }))

  return {
    speakingMinutes: Math.round((speakingSeconds / 60) * 10) / 10,
    byType,
    avgScore,
    series,
    totalEvents: events.length,
  }
}
