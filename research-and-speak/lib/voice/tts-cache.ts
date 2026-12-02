import { createHash } from "node:crypto"

export type CachedTtsAudio = {
  provider: string
  model: string
  voice: string
  contentType: string
  audio: ArrayBuffer
}

const MAX_ENTRIES = 48
const store = new Map<string, CachedTtsAudio>()

export function ttsCacheKey(parts: {
  provider: string
  model: string
  voice: string
  text: string
}) {
  return createHash("sha256")
    .update(
      [parts.provider, parts.model, parts.voice, parts.text].join("\u0001"),
      "utf8",
    )
    .digest("hex")
}

export function getCachedTts(key: string): CachedTtsAudio | null {
  const hit = store.get(key)
  if (!hit) return null
  // Refresh LRU order.
  store.delete(key)
  store.set(key, hit)
  return hit
}

export function setCachedTts(key: string, value: CachedTtsAudio) {
  if (store.has(key)) store.delete(key)
  store.set(key, value)
  while (store.size > MAX_ENTRIES) {
    const oldest = store.keys().next().value
    if (!oldest) break
    store.delete(oldest)
  }
}
