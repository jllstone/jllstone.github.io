"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { CatalogBrowser } from "@/components/catalog-browser"
import { DemoBanner } from "@/components/demo-banner"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import type { CatalogItem } from "@/lib/content/catalog"
import { saveUserSegments } from "@/lib/content/user-segments"
import { appendLearningEvent } from "@/lib/learning-log"
import { cn } from "@/lib/utils"

type LocalAsrStatus = {
  ready: boolean
  ytDlp?: { ok: boolean; version: string | null }
  whisper?: { ok: boolean; modelName: string }
  notesZh?: string[]
}

type SegmentOut = {
  title: string
  text: string
  level: "A2" | "B1" | "B2"
  focus: string[]
  shadowTip: string
  startMs?: number
  endMs?: number
}

type DiscoverItem = {
  id: string
  kind: string
  title: string
  url: string
  snippet: string
  source: string
  audioUrl?: string | null
}

type IngestPayload = {
  kind?: string
  title?: string
  url?: string
  text?: string
  method?: string
  warning?: string | null
  audioUrl?: string | null
  cueSlices?: SegmentOut[]
  message?: string
}

const sampleNotes = `ReAct combines reasoning and acting. The model produces a thought, then an action that queries tools or environments, then an observation that grounds the next thought. Without actions, chain-of-thought stays inside model knowledge and hallucinations can compound. Anthropic suggests starting with workflows before full agents when latency and cost matter.`

export default function PipelinePage() {
  const [query, setQuery] = useState("AI agents ReAct workflow podcast")
  const [discovering, setDiscovering] = useState(false)
  const [discoverNote, setDiscoverNote] = useState<string | null>(null)
  const [items, setItems] = useState<DiscoverItem[]>([])

  const [url, setUrl] = useState("")
  const [audioUrl, setAudioUrl] = useState("")
  const [transcribe, setTranscribe] = useState(false)
  const [localAsr, setLocalAsr] = useState(false)
  const [localAsrStatus, setLocalAsrStatus] = useState<LocalAsrStatus | null>(
    null,
  )
  const [ingesting, setIngesting] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch("/api/local-asr")
      .then((response) => response.json())
      .then((data: LocalAsrStatus) => {
        if (!cancelled) setLocalAsrStatus(data)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const [title, setTitle] = useState("Week 1 notes")
  const [source, setSource] = useState("pasted study notes")
  const [text, setText] = useState(sampleNotes)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [segments, setSegments] = useState<SegmentOut[]>([])
  const [savedCount, setSavedCount] = useState(0)

  async function discover() {
    setDiscovering(true)
    setError(null)
    setDiscoverNote(null)
    try {
      const response = await fetch("/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      })
      const data = (await response.json()) as {
        items?: DiscoverItem[]
        notesZh?: string
        message?: string
      }
      if (!response.ok) {
        setError(data.message ?? "搜索失败。")
        return
      }
      setItems(data.items ?? [])
      setDiscoverNote(data.notesZh ?? null)
      appendLearningEvent({
        type: "pipeline",
        title: `discover: ${query}`,
        notes: `${data.items?.length ?? 0} hits`,
      })
    } catch {
      setError("网络中断了。")
    } finally {
      setDiscovering(false)
    }
  }

  async function ingest(targetUrl = url, targetAudio = audioUrl) {
    if (!targetUrl.trim() || ingesting) return
    setIngesting(true)
    setError(null)
    setWarning(null)
    setSegments([])
    try {
      const response = await fetch(
        localAsr ? "/api/local-asr" : "/api/ingest",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            localAsr
              ? { url: targetUrl.trim() }
              : {
                  url: targetUrl.trim(),
                  audioUrl: targetAudio.trim() || null,
                  transcribe,
                },
          ),
        },
      )
      const data = (await response.json()) as IngestPayload
      if (!response.ok) {
        setError(data.message ?? "导入失败。")
        return
      }
      setTitle(data.title || title)
      setSource(`${data.kind || "ingest"} · ${data.method || "url"}`)
      setText(data.text || "")
      setUrl(data.url || targetUrl)
      if (data.audioUrl) setAudioUrl(data.audioUrl)
      setWarning(data.warning ?? null)

      if (data.cueSlices && data.cueSlices.length > 0) {
        setSegments(data.cueSlices)
        appendLearningEvent({
          type: "pipeline",
          title: data.title || "video slices",
          notes: `${data.cueSlices.length} cue slices`,
        })
      }
    } catch {
      setError("网络中断了。")
    } finally {
      setIngesting(false)
    }
  }

  async function sliceText() {
    if (loading) return
    setLoading(true)
    setError(null)
    setSegments([])
    try {
      const response = await fetch("/api/pipeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, source, text }),
      })
      const data = (await response.json()) as {
        segments?: SegmentOut[]
        message?: string
        mode?: string
      }
      if (!response.ok) {
        setError(data.message ?? "切片失败。")
        return
      }
      setSegments(data.segments ?? [])
      if (data.message) setWarning(data.message)
      appendLearningEvent({
        type: "pipeline",
        title: title || "内容切片",
        notes: `${data.segments?.length ?? 0} segments · ${data.mode ?? "model"}`,
      })
    } catch {
      setError("网络中断了。")
    } finally {
      setLoading(false)
    }
  }

  function saveToListen() {
    if (segments.length === 0) return
    const kind =
      source.includes("youtube") || source.includes("talk")
        ? "talk"
        : source.includes("podcast")
          ? "podcast"
          : "engineering"
    const saved = saveUserSegments(
      segments.map((segment) => ({
        sourceId: "pipeline-import",
        title: segment.title,
        kind,
        level: segment.level,
        durationHint:
          typeof segment.startMs === "number" && typeof segment.endMs === "number"
            ? `${Math.round((segment.endMs - segment.startMs) / 1000)} 秒`
            : "20–35 秒",
        text: segment.text,
        focus: segment.focus,
        shadowTip: segment.shadowTip,
        originUrl: url,
        method: source,
      })),
    )
    setSavedCount(saved.length)
  }

  return (
    <div>
      <DemoBanner />
      <div className="pt-10 sm:pt-4">
        <PageHeader
          eyebrow="Content Pipeline"
          title="内容发现与切片"
          description="先从官方目录挑材料，或搜网 / 导入链接（公开字幕 / yt-dlp+whisper.cpp / 网页 / RSS）→ 切片 → 送进听力页。本地 ASR 媒体只暂存在本机 .local-media/。"
        />

        <div className="apple-container space-y-5">
          <CatalogBrowser
            compact
            title="0. 官方资料目录"
            description="已核验 papers / engineering / talks / podcasts。有 embed_url 可直接听；也可把 official_url 填入下方导入框。节目主页条目会标明，不编造单集路径。"
            onPickOfficialUrl={(item: CatalogItem) => {
              setUrl(item.official_url)
              setTitle(item.title)
              setSource(`${item.type} · ${item.source}`)
              setTranscribe(item.type === "podcast")
              setAudioUrl("")
            }}
          />

          <section className="rounded-[28px] bg-[#f5f5f7] p-6 sm:p-8">
            <h2 className="text-[22px] font-semibold">1. 自动搜网</h2>
            <p className="mt-2 text-[14px] text-[#6e6e73]">
              聚合本周策展种子、Hacker News、iTunes Podcasts、Wikipedia；有模型密钥时会再排序。
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                className="min-w-0 flex-1 rounded-full bg-white px-4 py-3 text-[15px] outline-none ring-1 ring-black/5"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索主题…"
              />
              <Button
                type="button"
                className="h-11 rounded-full px-5"
                disabled={discovering || !query.trim()}
                onClick={() => void discover()}
              >
                {discovering ? "搜索中…" : "搜索材料"}
              </Button>
            </div>
            {discoverNote ? (
              <p className="mt-3 text-[13px] text-[#6e6e73]">{discoverNote}</p>
            ) : null}
            <div className="mt-4 space-y-2">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-2xl bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
                      {item.kind} · {item.source}
                    </p>
                    <p className="mt-1 text-[15px] font-medium">{item.title}</p>
                    <p className="mt-1 text-[13px] leading-5 text-[#6e6e73]">
                      {item.snippet}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full bg-[#f5f5f7] px-3 py-2 text-[12px] text-[#1d1d1f]"
                    >
                      打开
                    </a>
                    <Button
                      type="button"
                      size="sm"
                      className="h-8 rounded-full px-3"
                      onClick={() => {
                        setUrl(item.url)
                        setAudioUrl(item.audioUrl || "")
                        setTranscribe(item.kind === "podcast")
                        void ingest(item.url, item.audioUrl || "")
                      }}
                    >
                      导入并切片
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[28px] bg-[#f5f5f7] p-6 sm:p-8">
            <h2 className="text-[22px] font-semibold">2. 链接导入</h2>
            <p className="mt-2 text-[14px] text-[#6e6e73]">
              默认：YouTube 公开字幕 / 网页正文 / RSS shownotes。也可启用本地
              yt-dlp + whisper.cpp（无字幕视频也能转写）。
            </p>
            <label className="mt-4 block text-[13px] font-semibold text-[#86868b]">
              页面 / 视频 / RSS URL
              <input
                className="mt-2 w-full rounded-2xl bg-white px-4 py-3 text-[15px] text-[#1d1d1f] outline-none ring-1 ring-black/5"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://youtube.com/watch?v=… 或文章 / RSS 链接"
              />
            </label>
            {!localAsr ? (
              <label className="mt-3 block text-[13px] font-semibold text-[#86868b]">
                音频直链（可选）
                <input
                  className="mt-2 w-full rounded-2xl bg-white px-4 py-3 text-[15px] text-[#1d1d1f] outline-none ring-1 ring-black/5"
                  value={audioUrl}
                  onChange={(event) => setAudioUrl(event.target.value)}
                  placeholder="https://…/episode.mp3"
                />
              </label>
            ) : null}
            <label className="mt-3 flex items-center gap-3 text-[14px]">
              <input
                type="checkbox"
                checked={localAsr}
                onChange={(event) => {
                  setLocalAsr(event.target.checked)
                  if (event.target.checked) setTranscribe(false)
                }}
              />
              本地 ASR：yt-dlp + whisper.cpp
              {localAsrStatus
                ? localAsrStatus.ready
                  ? "（已就绪）"
                  : "（未就绪）"
                : ""}
            </label>
            {localAsr ? (
              <p className="mt-2 text-[12px] leading-5 text-[#6e6e73]">
                {localAsrStatus?.ready
                  ? `工具就绪：yt-dlp ${localAsrStatus.ytDlp?.version || ""} · 模型 ${localAsrStatus.whisper?.modelName || ""}。优先下英文字幕；没有字幕再抽音频跑 whisper.cpp。`
                  : (localAsrStatus?.notesZh || []).join(" ") ||
                    "请先在本机执行 npm run setup:local-asr。"}
              </p>
            ) : (
              <label className="mt-3 flex items-center gap-3 text-[14px]">
                <input
                  type="checkbox"
                  checked={transcribe}
                  onChange={(event) => setTranscribe(event.target.checked)}
                />
                云端音频转录（兼容 Whisper 的 API 密钥）
              </label>
            )}
            <div className="mt-4 flex flex-wrap gap-3">
              <Button
                type="button"
                className="h-10 rounded-full px-5"
                disabled={ingesting || !url.trim()}
                onClick={() => void ingest()}
              >
                {ingesting ? "导入中…" : "导入链接"}
              </Button>
            </div>
          </section>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <section className="rounded-[28px] bg-[#f5f5f7] p-6 sm:p-8">
              <h2 className="text-[22px] font-semibold">3. 文本与模型切片</h2>
              <label className="mt-4 block text-[13px] font-semibold text-[#86868b]">
                标题
                <input
                  className="mt-2 w-full rounded-2xl bg-white px-4 py-3 text-[15px] outline-none ring-1 ring-black/5"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </label>
              <label className="mt-3 block text-[13px] font-semibold text-[#86868b]">
                来源
                <input
                  className="mt-2 w-full rounded-2xl bg-white px-4 py-3 text-[15px] outline-none ring-1 ring-black/5"
                  value={source}
                  onChange={(event) => setSource(event.target.value)}
                />
              </label>
              <label className="mt-3 block text-[13px] font-semibold text-[#86868b]">
                英文材料 / 转录
                <Textarea
                  lang="en"
                  className="mt-2 min-h-56 rounded-2xl border-0 bg-white px-4 py-3 text-[15px] shadow-none ring-1 ring-black/5"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                />
              </label>
              {error ? (
                <p className="mt-3 text-[14px] text-[#bf4800]">{error}</p>
              ) : null}
              {warning ? (
                <p className="mt-3 text-[13px] text-[#6e6e73]">{warning}</p>
              ) : null}
              <div className="mt-5 flex flex-wrap gap-3">
                <Button
                  type="button"
                  className="h-10 rounded-full px-5"
                  disabled={loading || text.trim().length < 40}
                  onClick={() => void sliceText()}
                >
                  {loading ? "切片中…" : "抽出跟读段"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="h-10 rounded-full px-4"
                  onClick={() => setText(sampleNotes)}
                >
                  填入示例
                </Button>
              </div>
            </section>

            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[22px] font-semibold">切片结果</h2>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    className="h-9 rounded-full px-4"
                    disabled={segments.length === 0}
                    onClick={saveToListen}
                  >
                    保存到听力页
                  </Button>
                  <Link
                    href="/listen"
                    className={cn(
                      "inline-flex h-9 items-center rounded-full bg-[#f5f5f7] px-4 text-[13px]",
                    )}
                  >
                    去练习 →
                  </Link>
                </div>
              </div>
              {savedCount > 0 ? (
                <p className="text-[13px] text-[#0071e3]">
                  已保存 {savedCount} 段到本机听力列表。
                </p>
              ) : null}
              {segments.length === 0 && !loading && !ingesting ? (
                <div className="rounded-[28px] bg-[#f5f5f7] p-8 text-[15px] text-[#6e6e73]">
                  搜索并导入后，字幕时间片或模型跟读段会出现在这里。
                </div>
              ) : null}
              {(loading || ingesting) && segments.length === 0 ? (
                <div className="rounded-[28px] bg-[#f5f5f7] p-8 text-[15px] text-[#86868b]">
                  正在处理…
                </div>
              ) : null}
              {segments.map((segment, index) => (
                <article
                  key={`${segment.title}-${index}`}
                  className="rounded-[24px] bg-[#f5f5f7] p-5"
                >
                  <p className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
                    {segment.level} · segment {index + 1}
                    {typeof segment.startMs === "number"
                      ? ` · ${Math.round(segment.startMs / 1000)}s`
                      : ""}
                  </p>
                  <h3 className="mt-2 text-[18px] font-semibold">{segment.title}</h3>
                  <p lang="en" className="mt-3 text-[15px] leading-7">
                    {segment.text}
                  </p>
                  <p className="mt-3 text-[13px] text-[#6e6e73]">{segment.shadowTip}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {segment.focus.map((word) => (
                      <span
                        key={word}
                        className="rounded-full bg-white px-3 py-1 text-[12px] text-[#6e6e73]"
                      >
                        {word}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}
