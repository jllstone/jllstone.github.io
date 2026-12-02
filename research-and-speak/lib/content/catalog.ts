import rawCatalog from "@/content/catalog.json"

export type CatalogType = "paper" | "engineering" | "talk" | "podcast"

export type CatalogChapter = {
  label: string
  start_seconds: number
  end_label?: string | null
  approx_duration?: string | null
  official_url?: string
}

export type CatalogItem = {
  id: string
  type: CatalogType
  title: string
  official_url: string
  embed_url: string
  source: string
  topic_tags: string[]
  language: string
  duration_or_pages: string
  published_or_year: string
  why_fit: string
  official_chapters: CatalogChapter[]
  already_in_week1: boolean
  link_check: string
  related_official_urls: string[]
}

export type CatalogBundle = {
  generated_at: string
  project: string
  rules: string
  counts: Record<string, number>
  papers: CatalogItem[]
  engineering: CatalogItem[]
  talks: CatalogItem[]
  podcasts: CatalogItem[]
}

export type CatalogFilter =
  | "all"
  | "papers"
  | "engineering"
  | "talks"
  | "podcasts"

/** Show-level pages used when a per-episode official_url was unavailable. */
const SHOW_HOMEPAGE_URLS = new Set([
  "https://www.cognitiverevolution.ai",
  "https://www.cognitiverevolution.ai/",
  "https://deepmind.com/podcast",
  "https://deepmind.com/podcast/",
  "https://ai-podcast.nvidia.com",
  "https://ai-podcast.nvidia.com/",
])

export const catalog = rawCatalog as CatalogBundle

export const catalogTypeLabels: Record<CatalogType, string> = {
  paper: "论文",
  engineering: "工程文",
  talk: "讲座",
  podcast: "播客",
}

export const catalogFilterLabels: Record<CatalogFilter, string> = {
  all: "全部",
  papers: "论文",
  engineering: "工程文",
  talks: "讲座",
  podcasts: "播客",
}

export function listCatalogItems(filter: CatalogFilter = "all"): CatalogItem[] {
  if (filter === "papers") return catalog.papers
  if (filter === "engineering") return catalog.engineering
  if (filter === "talks") return catalog.talks
  if (filter === "podcasts") return catalog.podcasts
  return [
    ...catalog.papers,
    ...catalog.engineering,
    ...catalog.talks,
    ...catalog.podcasts,
  ]
}

export function catalogCounts(): Record<CatalogFilter, number> {
  return {
    all:
      catalog.papers.length +
      catalog.engineering.length +
      catalog.talks.length +
      catalog.podcasts.length,
    papers: catalog.papers.length,
    engineering: catalog.engineering.length,
    talks: catalog.talks.length,
    podcasts: catalog.podcasts.length,
  }
}

export function isShowHomepageUrl(url: string): boolean {
  if (!url) return false
  const trimmed = url.trim().replace(/\/$/, "")
  return (
    SHOW_HOMEPAGE_URLS.has(url.trim()) ||
    SHOW_HOMEPAGE_URLS.has(`${trimmed}/`) ||
    SHOW_HOMEPAGE_URLS.has(trimmed)
  )
}

/** Append ?start=SEC only when the user picks a catalog chapter. Never invent times. */
export function embedUrlWithStart(
  embedUrl: string,
  startSeconds?: number | null,
): string {
  if (!embedUrl) return ""
  if (startSeconds == null || startSeconds <= 0) return embedUrl
  try {
    const parsed = new URL(embedUrl)
    parsed.searchParams.set("start", String(Math.floor(startSeconds)))
    parsed.searchParams.delete("end")
    return parsed.toString()
  } catch {
    const joiner = embedUrl.includes("?") ? "&" : "?"
    return `${embedUrl}${joiner}start=${Math.floor(startSeconds)}`
  }
}

export function formatCatalogMeta(item: CatalogItem): string {
  const bits = [item.source]
  if (item.duration_or_pages) bits.push(item.duration_or_pages)
  if (item.published_or_year) bits.push(item.published_or_year)
  return bits.join(" · ")
}

export function searchCatalogItems(
  items: CatalogItem[],
  query: string,
): CatalogItem[] {
  const q = query.trim().toLowerCase()
  if (!q) return items
  return items.filter((item) => {
    const haystack = [
      item.title,
      item.source,
      item.why_fit,
      ...item.topic_tags,
    ]
      .join(" ")
      .toLowerCase()
    return haystack.includes(q)
  })
}
