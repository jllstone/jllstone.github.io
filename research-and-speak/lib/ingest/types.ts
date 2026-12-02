export type DiscoverKind = "paper" | "article" | "talk" | "podcast" | "other"

export type DiscoverItem = {
  id: string
  kind: DiscoverKind
  title: string
  url: string
  snippet: string
  source: string
  audioUrl?: string | null
}

export type TranscriptCue = {
  text: string
  offsetMs: number
  durationMs: number
}

export type IngestResult = {
  kind: "youtube" | "article" | "rss" | "podcast" | "audio"
  title: string
  url: string
  text: string
  method: string
  cues?: TranscriptCue[]
  audioUrl?: string | null
  warning?: string | null
}
