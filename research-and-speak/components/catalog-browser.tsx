"use client"

import { useMemo, useState } from "react"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  catalogCounts,
  catalogFilterLabels,
  catalogTypeLabels,
  embedUrlWithStart,
  formatCatalogMeta,
  isShowHomepageUrl,
  listCatalogItems,
  searchCatalogItems,
  type CatalogChapter,
  type CatalogFilter,
  type CatalogItem,
} from "@/lib/content/catalog"
import { cn } from "@/lib/utils"

type CatalogBrowserProps = {
  /** Compact layout for packing inside pipeline page */
  compact?: boolean
  title?: string
  description?: string
  onPickOfficialUrl?: (item: CatalogItem) => void
}

export function CatalogBrowser({
  compact = false,
  title = "官方学习资料目录",
  description = "已核验公开链接。视频优先 iframe；论文与工程文走官方页。不下载媒体，不把摘要当逐字稿。",
  onPickOfficialUrl,
}: CatalogBrowserProps) {
  const counts = catalogCounts()
  const [filter, setFilter] = useState<CatalogFilter>("all")
  const [query, setQuery] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [chapter, setChapter] = useState<CatalogChapter | null>(null)

  const items = useMemo(
    () => searchCatalogItems(listCatalogItems(filter), query),
    [filter, query],
  )

  const selected =
    items.find((item) => item.id === selectedId) ??
    listCatalogItems("all").find((item) => item.id === selectedId) ??
    null

  const playerSrc =
    selected?.embed_url
      ? embedUrlWithStart(selected.embed_url, chapter?.start_seconds)
      : ""

  function selectItem(item: CatalogItem) {
    setSelectedId(item.id)
    setChapter(null)
  }

  return (
    <section
      className={cn(
        "rounded-[28px] bg-[#f5f5f7] p-6 sm:p-8",
        compact ? "" : "",
      )}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-[640px]">
          <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">
            {title}
          </h2>
          <p className="mt-2 text-[14px] leading-6 text-[#6e6e73]">
            {description}
          </p>
        </div>
        <p className="text-[12px] font-semibold tracking-[0.04em] text-[#86868b] uppercase">
          {counts.all} 条 · Week1 保留 4
        </p>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {(Object.keys(catalogFilterLabels) as CatalogFilter[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setFilter(key)
              setSelectedId(null)
              setChapter(null)
            }}
            className={cn(
              "rounded-full px-4 py-2 text-[13px] transition-colors",
              filter === key
                ? "bg-[#1d1d1f] text-white"
                : "bg-white text-[#1d1d1f] ring-1 ring-black/5 hover:bg-white/80",
            )}
          >
            {catalogFilterLabels[key]}
            <span className="ml-1 text-[11px] opacity-70">{counts[key]}</span>
          </button>
        ))}
      </div>

      <input
        className="mt-4 w-full rounded-full bg-white px-4 py-3 text-[15px] outline-none ring-1 ring-black/5"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="按标题、来源、主题筛选…"
      />

      <div
        className={cn(
          "mt-5 grid gap-4",
          compact
            ? "lg:grid-cols-1"
            : "lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]",
        )}
      >
        <div className="max-h-[560px] space-y-2 overflow-y-auto pr-1">
          {items.length === 0 ? (
            <div className="rounded-2xl bg-white px-4 py-6 text-[14px] text-[#6e6e73]">
              没有匹配条目。试试别的关键词或类型。
            </div>
          ) : null}
          {items.map((item) => {
            const active = selected?.id === item.id
            const showHome =
              isShowHomepageUrl(item.official_url) && !item.embed_url
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectItem(item)}
                className={cn(
                  "w-full rounded-2xl bg-white px-4 py-4 text-left transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(0,0,0,0.05)]",
                  active ? "ring-2 ring-[#1d1d1f]/20" : "ring-1 ring-black/5",
                )}
              >
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-[0.06em] text-[#86868b] uppercase">
                  <span>{catalogTypeLabels[item.type]}</span>
                  {item.already_in_week1 ? (
                    <span className="rounded-full bg-[#e8f2ff] px-2 py-0.5 text-[#0071e3] normal-case tracking-normal">
                      Week 1
                    </span>
                  ) : null}
                  {item.embed_url ? (
                    <span className="rounded-full bg-[#f5f5f7] px-2 py-0.5 normal-case tracking-normal">
                      可嵌入
                    </span>
                  ) : null}
                  {showHome ? (
                    <span className="rounded-full bg-[#fff4e5] px-2 py-0.5 text-[#bf4800] normal-case tracking-normal">
                      节目主页
                    </span>
                  ) : null}
                  {item.link_check === "blocked_or_timeout" ? (
                    <span className="rounded-full bg-[#fff4e5] px-2 py-0.5 text-[#bf4800] normal-case tracking-normal">
                      可能被拦截
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-[15px] leading-6 font-medium text-[#1d1d1f]">
                  {item.title}
                </p>
                <p className="mt-1 text-[12px] text-[#86868b]">
                  {formatCatalogMeta(item)}
                </p>
                <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-[#6e6e73]">
                  {item.why_fit}
                </p>
              </button>
            )
          })}
        </div>

        <div className="rounded-2xl bg-white p-4 ring-1 ring-black/5 sm:p-5">
          {!selected ? (
            <p className="text-[14px] leading-6 text-[#6e6e73]">
              选择左侧一条材料：视频/播客可在此嵌入播放；论文与工程文打开官方页。若有官方章节，点章节后从对应起点播放（不裁切、不加 end）。
            </p>
          ) : (
            <CatalogDetail
              item={selected}
              chapter={chapter}
              playerSrc={playerSrc}
              onChapter={setChapter}
              onPickOfficialUrl={onPickOfficialUrl}
            />
          )}
        </div>
      </div>
    </section>
  )
}

function CatalogDetail({
  item,
  chapter,
  playerSrc,
  onChapter,
  onPickOfficialUrl,
}: {
  item: CatalogItem
  chapter: CatalogChapter | null
  playerSrc: string
  onChapter: (chapter: CatalogChapter | null) => void
  onPickOfficialUrl?: (item: CatalogItem) => void
}) {
  const showHome = isShowHomepageUrl(item.official_url)

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
          {catalogTypeLabels[item.type]} · {item.source}
        </p>
        <h3 className="mt-2 text-[20px] leading-snug font-semibold tracking-[-0.02em] text-[#1d1d1f]">
          {item.title}
        </h3>
        <p className="mt-2 text-[13px] text-[#86868b]">
          {formatCatalogMeta(item)}
        </p>
        <p className="mt-3 text-[14px] leading-6 text-[#6e6e73]">{item.why_fit}</p>
        {showHome ? (
          <p className="mt-3 rounded-2xl bg-[#fff8ef] px-3 py-2 text-[13px] leading-5 text-[#8a5a00]">
            此条的 official_url 是节目主页，不是单集页。请以标题定位单集；有 embed_url
            时优先用下方 YouTube 播放。
          </p>
        ) : null}
      </div>

      {playerSrc ? (
        <div className="overflow-hidden rounded-2xl bg-black/95 aspect-video">
          <iframe
            key={playerSrc}
            title={item.title}
            src={playerSrc}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      ) : null}

      {item.official_chapters.length > 0 ? (
        <div>
          <p className="text-[12px] font-semibold tracking-[0.06em] text-[#86868b] uppercase">
            官方章节起点
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={chapter == null ? "default" : "secondary"}
              className="h-8 rounded-full px-3"
              onClick={() => onChapter(null)}
            >
              全片
            </Button>
            {item.official_chapters.map((entry) => (
              <Button
                key={`${entry.start_seconds}-${entry.label}`}
                type="button"
                size="sm"
                variant={
                  chapter?.start_seconds === entry.start_seconds
                    ? "default"
                    : "secondary"
                }
                className="h-8 max-w-full rounded-full px-3"
                onClick={() => onChapter(entry)}
              >
                <span className="truncate">{entry.label}</span>
              </Button>
            ))}
          </div>
          {chapter ? (
            <p className="mt-2 text-[12px] text-[#6e6e73]">
              从 {chapter.start_seconds}s 起播
              {chapter.approx_duration ? ` · 约 ${chapter.approx_duration}` : ""}
              。不填写 end，不另行下切。
            </p>
          ) : null}
        </div>
      ) : null}

      {item.topic_tags.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {item.topic_tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-[#f5f5f7] px-3 py-1 text-[12px] text-[#6e6e73]"
            >
              {tag}
            </span>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {item.embed_url ? (
          <a
            href={
              chapter
                ? embedUrlWithStart(item.embed_url, chapter.start_seconds)
                : item.embed_url
            }
            target="_blank"
            rel="noreferrer"
            className={cn(
              buttonVariants({ variant: "default", size: "sm" }),
              "h-9 rounded-full px-4",
            )}
          >
            {item.type === "podcast" ? "听视频" : "看视频"}
          </a>
        ) : null}
        <a
          href={item.official_url}
          target="_blank"
          rel="noreferrer"
          className={cn(
            buttonVariants({
              variant: item.embed_url ? "secondary" : "default",
              size: "sm",
            }),
            "h-9 rounded-full px-4",
          )}
        >
          {showHome ? "打开节目主页" : "打开官方页"}
        </a>
        {(item.related_official_urls || []).map((url) => (
          <a
            key={url}
            href={url}
            target="_blank"
            rel="noreferrer"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "h-9 rounded-full px-4",
            )}
          >
            相关官方页
          </a>
        ))}
        {onPickOfficialUrl ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-9 rounded-full px-4"
            onClick={() => onPickOfficialUrl(item)}
          >
            填入切片台 URL
          </Button>
        ) : null}
      </div>
    </div>
  )
}
