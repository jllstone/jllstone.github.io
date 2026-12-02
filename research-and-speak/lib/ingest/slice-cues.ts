import type { TranscriptCue } from "@/lib/ingest/types"

export type CueSlice = {
  title: string
  text: string
  level: "A2" | "B1" | "B2"
  focus: string[]
  shadowTip: string
  startMs: number
  endMs: number
}

/** Group timed captions into ~20–35s listening chunks without an LLM. */
export function sliceCuesByTime(
  cues: TranscriptCue[],
  options: { targetMs?: number; maxSlices?: number } = {},
): CueSlice[] {
  const targetMs = options.targetMs ?? 28_000
  const maxSlices = options.maxSlices ?? 8
  const cleaned = cues
    .map((cue) => ({
      ...cue,
      text: cue.text.replace(/\s+/g, " ").trim(),
    }))
    .filter((cue) => cue.text && !/^\[♪+\]$/.test(cue.text))

  if (cleaned.length === 0) return []

  const slices: CueSlice[] = []
  let bucket: TranscriptCue[] = []
  let startMs = cleaned[0]?.offsetMs ?? 0

  const flush = () => {
    if (bucket.length === 0) return
    const text = bucket
      .map((cue) => cue.text)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim()
    if (text.length < 40) {
      bucket = []
      return
    }
    const endMs =
      (bucket[bucket.length - 1]?.offsetMs ?? startMs) +
      (bucket[bucket.length - 1]?.durationMs ?? 0)
    const words = text.split(/\s+/).filter(Boolean)
    slices.push({
      title: `Clip ${slices.length + 1} (${formatClock(startMs)})`,
      text: text.slice(0, 600),
      level: words.length > 55 ? "B2" : words.length > 28 ? "B1" : "A2",
      focus: pickFocus(words),
      shadowTip: "按字幕时间切片：先听一遍，再按意群跟读。",
      startMs,
      endMs,
    })
    bucket = []
  }

  for (const cue of cleaned) {
    if (bucket.length === 0) startMs = cue.offsetMs
    bucket.push(cue)
    const span =
      cue.offsetMs + cue.durationMs - startMs
    const textLen = bucket.map((item) => item.text).join(" ").length
    if (span >= targetMs || textLen >= 420) flush()
    if (slices.length >= maxSlices) break
  }
  if (slices.length < maxSlices) flush()
  return slices.slice(0, maxSlices)
}

function formatClock(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, "0")}`
}

function pickFocus(words: string[]) {
  const stop = new Set([
    "the",
    "a",
    "an",
    "and",
    "or",
    "to",
    "of",
    "in",
    "on",
    "for",
    "is",
    "are",
    "was",
    "were",
    "that",
    "this",
    "with",
    "as",
    "at",
    "be",
    "by",
    "it",
    "we",
    "you",
    "they",
  ])
  const scored = new Map<string, number>()
  for (const raw of words) {
    const word = raw.replace(/[^a-zA-Z-]/g, "")
    if (word.length < 5) continue
    if (stop.has(word.toLowerCase())) continue
    scored.set(word, (scored.get(word) ?? 0) + 1)
  }
  return [...scored.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, 4)
    .map(([word]) => word)
}
