export function normalizeSpeechText(text: string) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export function tokenSet(text: string) {
  return new Set(normalizeSpeechText(text).split(" ").filter(Boolean))
}

/** Rough lexical overlap for local demo scoring — not a lab-grade pronunciation model. */
export function lexicalOverlap(target: string, hypothesis: string) {
  const a = tokenSet(target)
  const b = tokenSet(hypothesis)
  if (a.size === 0 || b.size === 0) return 0
  let hit = 0
  for (const token of a) {
    if (b.has(token)) hit += 1
  }
  const precision = hit / b.size
  const recall = hit / a.size
  if (precision + recall === 0) return 0
  return (2 * precision * recall) / (precision + recall)
}

export function scoreBand(score: number) {
  if (score >= 0.85) return { label: "清晰可懂", level: 5 as const }
  if (score >= 0.7) return { label: "大体清楚", level: 4 as const }
  if (score >= 0.55) return { label: "可理解，有缺口", level: 3 as const }
  if (score >= 0.35) return { label: "需放慢重读", level: 2 as const }
  return { label: "几乎没对上目标句", level: 1 as const }
}

export function missingKeywords(targetKeywords: string[], hypothesis: string) {
  const spoken = normalizeSpeechText(hypothesis)
  return targetKeywords.filter((word) => {
    const needle = normalizeSpeechText(word)
    return needle && !spoken.includes(needle)
  })
}
