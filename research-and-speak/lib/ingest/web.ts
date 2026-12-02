import { parseHTML } from "linkedom"
import { XMLParser } from "fast-xml-parser"
import type { DiscoverItem, IngestResult } from "@/lib/ingest/types"
import { materials } from "@/lib/content/week1-agents"

const UA = "ResearchSpeakDemo/0.3 (local educational demo)"

export async function discoverFromWeb(query: string): Promise<DiscoverItem[]> {
  const q = query.trim() || "AI agents ReAct"
  const [hn, itunes, wiki] = await Promise.all([
    searchHackerNews(q),
    searchItunesPodcasts(q),
    searchWikipedia(q),
  ])

  const curated: DiscoverItem[] = materials.slice(0, 4).map((item) => ({
    id: `curated-${item.id}`,
    kind:
      item.type === "paper"
        ? "paper"
        : item.type === "podcast"
          ? "podcast"
          : item.type === "talk"
            ? "talk"
            : "article",
    title: item.title,
    url: item.url,
    snippet: item.why,
    source: "week1-curated",
  }))

  return dedupe([...curated, ...hn, ...itunes, ...wiki]).slice(0, 16)
}

async function searchHackerNews(query: string): Promise<DiscoverItem[]> {
  const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=8`
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": UA },
    signal: AbortSignal.timeout(12_000),
  })
  if (!response.ok) return []
  const data = (await response.json()) as {
    hits?: Array<{ objectID?: string; title?: string; url?: string; story_text?: string }>
  }
  return (data.hits ?? [])
    .filter((hit) => hit.title && (hit.url || hit.objectID))
    .map((hit) => ({
      id: `hn-${hit.objectID}`,
      kind: "article" as const,
      title: hit.title!,
      url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
      snippet: (hit.story_text || "Hacker News discussion / link").slice(0, 220),
      source: "hacker-news",
    }))
}

async function searchItunesPodcasts(query: string): Promise<DiscoverItem[]> {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=podcast&entity=podcastEpisode&limit=6`
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": UA },
    signal: AbortSignal.timeout(12_000),
  })
  if (!response.ok) return []
  const data = (await response.json()) as {
    results?: Array<{
      trackId?: number
      trackName?: string
      collectionName?: string
      feedUrl?: string
      episodeUrl?: string
      previewUrl?: string
      trackViewUrl?: string
      description?: string
    }>
  }
  return (data.results ?? [])
    .filter((item) => item.trackName)
    .map((item) => ({
      id: `itunes-${item.trackId ?? item.trackName}`,
      kind: "podcast" as const,
      title: item.trackName!,
      url: item.trackViewUrl || item.feedUrl || item.episodeUrl || "",
      snippet: `${item.collectionName ?? "Podcast"}${item.description ? ` — ${item.description.slice(0, 160)}` : ""}`,
      source: "itunes-podcasts",
      audioUrl: item.episodeUrl || item.previewUrl || null,
    }))
    .filter((item) => item.url)
}

async function searchWikipedia(query: string): Promise<DiscoverItem[]> {
  const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=4&namespace=0&format=json`
  const response = await fetch(searchUrl, {
    headers: { Accept: "application/json", "User-Agent": UA },
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) return []
  const data = (await response.json()) as [string, string[], string[], string[]]
  const titles = data[1] ?? []
  const snippets = data[2] ?? []
  const urls = data[3] ?? []
  return titles.map((title, index) => ({
    id: `wiki-${title}`,
    kind: "article" as const,
    title,
    url: urls[index] || `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`,
    snippet: snippets[index] || "Wikipedia",
    source: "wikipedia",
  }))
}

function dedupe(items: DiscoverItem[]) {
  const seen = new Set<string>()
  const out: DiscoverItem[] = []
  for (const item of items) {
    const key = item.url.replace(/\/$/, "").toLowerCase()
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(item)
  }
  return out
}

export async function ingestGenericUrl(url: string): Promise<IngestResult> {
  if (/\.(xml|rss)(\?|$)/i.test(url) || /\/feed\/?/i.test(url)) {
    return ingestRss(url)
  }

  const response = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
    signal: AbortSignal.timeout(18_000),
    redirect: "follow",
  })
  if (!response.ok) {
    throw new Error(`抓取失败（HTTP ${response.status}）。`)
  }

  const contentType = response.headers.get("content-type") || ""
  const body = await response.text()

  if (
    contentType.includes("xml") ||
    body.trimStart().startsWith("<?xml") ||
    body.includes("<rss") ||
    body.includes("<feed")
  ) {
    return ingestRssDocument(url, body)
  }

  const { document } = parseHTML(body)
  document.querySelectorAll("script,style,nav,footer,noscript").forEach((node) => {
    node.remove()
  })
  const title =
    document.querySelector("h1")?.textContent?.trim() ||
    document.querySelector("title")?.textContent?.trim() ||
    "Web article"
  const article =
    document.querySelector("article")?.textContent ||
    document.querySelector("main")?.textContent ||
    document.body?.textContent ||
    ""
  const text = article.replace(/\s+/g, " ").trim()
  if (text.length < 40) {
    throw new Error("页面正文太短，或站点拦截了抓取。可改粘贴文本。")
  }

  return {
    kind: "article",
    title: title.slice(0, 160),
    url,
    text: text.slice(0, 12000),
    method: "html-extract",
    warning: "只抽取公开网页正文，不保存整站镜像。",
  }
}

async function ingestRss(url: string): Promise<IngestResult> {
  const response = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/rss+xml,application/xml,text/xml" },
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error(`RSS 抓取失败（HTTP ${response.status}）。`)
  return ingestRssDocument(url, await response.text())
}

function ingestRssDocument(url: string, xml: string): IngestResult {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
  })
  const doc = parser.parse(xml)
  const channel = doc.rss?.channel || doc.feed
  const rawItems = channel?.item || channel?.entry || []
  const items = Array.isArray(rawItems) ? rawItems : [rawItems]
  const pieces: string[] = []
  let audioUrl: string | null = null
  const title = channel?.title || "Podcast / RSS"

  for (const item of items.slice(0, 5)) {
    if (!item) continue
    const itemTitle = String(item.title?.["#text"] || item.title || "").trim()
    const summary = stripHtml(
      String(
        item.description ||
          item.summary?.["#text"] ||
          item.summary ||
          item["content:encoded"] ||
          item.content?.["#text"] ||
          item.content ||
          "",
      ),
    )
    const enclosure =
      item.enclosure?.["@_url"] ||
      item.link?.["@_href"] ||
      (typeof item.link === "string" ? item.link : null)
    if (!audioUrl && enclosure && /\.(mp3|m4a|wav|ogg)(\?|$)/i.test(enclosure)) {
      audioUrl = enclosure
    }
    if (itemTitle || summary) {
      pieces.push(`${itemTitle}\n${summary}`.trim())
    }
  }

  const text = pieces.join("\n\n").replace(/\s+/g, " ").trim()
  if (text.length < 40) {
    throw new Error("RSS 里没有足够的文字说明。可对单集音频做转录。")
  }

  return {
    kind: audioUrl ? "podcast" : "rss",
    title: String(title).slice(0, 160),
    url,
    text: text.slice(0, 12000),
    method: "rss-shownotes",
    audioUrl,
    warning: audioUrl
      ? "已抽出 shownotes；若配置了 Whisper 兼容接口，可继续转录音频。"
      : "已抽出 RSS 文字。",
  }
}

function stripHtml(value: string) {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
}

export { UA }
