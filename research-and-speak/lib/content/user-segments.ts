import { readJson, writeJson } from "@/lib/browser-storage"
import type { AudioSegment } from "@/lib/content/segments"

const KEY = "rs-user-segments-v1"
const EMPTY: UserSegment[] = []

export type UserSegment = AudioSegment & {
  createdAt: string
  originUrl?: string
  method?: string
}

let cached: UserSegment[] = EMPTY
let hydrated = false

function readFresh(): UserSegment[] {
  return readJson<UserSegment[]>(KEY, EMPTY)
}

function refreshCache() {
  cached = readFresh()
  hydrated = true
  return cached
}

export function listUserSegments(): UserSegment[] {
  if (typeof window === "undefined") return EMPTY
  if (!hydrated) return refreshCache()
  return cached
}

export function getServerUserSegments(): UserSegment[] {
  return EMPTY
}

export function subscribeUserSegments(onChange: () => void) {
  const handler = () => {
    refreshCache()
    onChange()
  }
  window.addEventListener("storage", handler)
  window.addEventListener("rs-user-segments", handler)
  // One deferred refresh after subscribe so client picks up local data
  // without changing the getSnapshot identity every render.
  const timer = window.setTimeout(handler, 0)
  return () => {
    window.clearTimeout(timer)
    window.removeEventListener("storage", handler)
    window.removeEventListener("rs-user-segments", handler)
  }
}

function emit() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("rs-user-segments"))
  }
}

export function saveUserSegments(
  segments: Array<Omit<UserSegment, "id" | "createdAt"> & { id?: string }>,
) {
  const existing = listUserSegments()
  const stamped: UserSegment[] = segments.map((segment) => ({
    id: segment.id ?? `user-${crypto.randomUUID()}`,
    sourceId: segment.sourceId,
    title: segment.title,
    kind: segment.kind,
    level: segment.level,
    durationHint: segment.durationHint,
    text: segment.text,
    focus: segment.focus,
    shadowTip: segment.shadowTip,
    purposeZh:
      segment.purposeZh ||
      "这是你导入的练习句：先听顺，再说出自己的版本。",
    canSayZh: segment.canSayZh || "练完能不看稿读出整句。",
    zhHint: segment.zhHint || "导入段落暂无中文提示。",
    createdAt: new Date().toISOString(),
    originUrl: segment.originUrl,
    method: segment.method,
  }))
  cached = [...stamped, ...existing].slice(0, 80)
  hydrated = true
  writeJson(KEY, cached)
  emit()
  return stamped
}

export function clearUserSegments() {
  cached = EMPTY
  hydrated = true
  writeJson(KEY, [])
  emit()
}
