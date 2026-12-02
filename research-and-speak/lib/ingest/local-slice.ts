export type LocalSlice = {
  title: string
  text: string
  level: "A2" | "B1" | "B2"
  focus: string[]
  shadowTip: string
}

/** Deterministic fallback when no model key is configured. */
export function sliceTextLocally(
  text: string,
  options: { title?: string; maxSlices?: number } = {},
): LocalSlice[] {
  const maxSlices = options.maxSlices ?? 6
  const cleaned = text.replace(/\s+/g, " ").trim()
  if (cleaned.length < 40) return []

  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 20)

  const chunks: string[] = []
  let bucket = ""
  for (const sentence of sentences.length > 0 ? sentences : [cleaned]) {
    const next = bucket ? `${bucket} ${sentence}` : sentence
    if (next.length > 280 && bucket) {
      chunks.push(bucket)
      bucket = sentence
    } else {
      bucket = next
    }
    if (chunks.length >= maxSlices) break
  }
  if (bucket && chunks.length < maxSlices) chunks.push(bucket)

  return chunks.slice(0, maxSlices).map((chunk, index) => {
    const words = chunk.split(/\s+/).filter(Boolean)
    return {
      title: `${options.title?.slice(0, 40) || "Practice"} · ${index + 1}`,
      text: chunk.slice(0, 600),
      level: words.length > 45 ? "B2" : words.length > 22 ? "B1" : "A2",
      focus: pickFocus(words),
      shadowTip: "本地规则切片（未调用模型）：先听整段，再按句跟读。",
    }
  })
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
    "from",
  ])
  const scored = new Map<string, number>()
  for (const raw of words) {
    const word = raw.replace(/[^a-zA-Z-]/g, "")
    if (word.length < 5 || stop.has(word.toLowerCase())) continue
    scored.set(word, (scored.get(word) ?? 0) + 1)
  }
  return [...scored.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, 4)
    .map(([word]) => word)
}
