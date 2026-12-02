"use client"

import Link from "next/link"
import { useMemo, useState, useSyncExternalStore } from "react"
import { DemoBanner } from "@/components/demo-banner"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import {
  TtsEnginePanel,
  useTtsEngine,
} from "@/components/tts-engine-panel"
import {
  MicButton,
  RatePresetButtons,
  RecommendedVoicePicker,
  VoiceSupportNote,
  useBrowserVoice,
} from "@/components/voice-controls"
import { week1Segments, type AudioSegment } from "@/lib/content/segments"
import {
  clearUserSegments,
  getServerUserSegments,
  listUserSegments,
  subscribeUserSegments,
} from "@/lib/content/user-segments"
import { appendLearningEvent } from "@/lib/learning-log"
import { RATE_PRESETS, splitIntoSpeechChunks } from "@/lib/voice/browser-speech"
import { cn } from "@/lib/utils"

type PronounceResult = {
  overlap: number
  band: { label: string; level: number }
  missing: string[]
  feedbackZh: string
  tipsZh: string
  rephrase: string | null
  disclaimer: string
}

function asGuidedSegment(item: AudioSegment): AudioSegment {
  return {
    ...item,
    purposeZh:
      item.purposeZh ||
      "这是你导入的练习句：先听顺，再说出自己的版本。",
    canSayZh: item.canSayZh || "练完能不看稿读出整句。",
    zhHint:
      item.zhHint || "导入段落暂无中文提示；需要时可回切片台核对原文。",
  }
}

export default function ListenPage() {
  const voice = useBrowserVoice()
  const tts = useTtsEngine()
  const userSegments = useSyncExternalStore(
    subscribeUserSegments,
    listUserSegments,
    getServerUserSegments,
  )
  const catalog = useMemo(
    () =>
      [...userSegments.map(asGuidedSegment), ...week1Segments] as AudioSegment[],
    [userSegments],
  )
  const [segmentId, setSegmentId] = useState(week1Segments[0]?.id ?? "")
  const [showZh, setShowZh] = useState(false)
  const [sentenceMode, setSentenceMode] = useState(true)
  const [sentenceIndex, setSentenceIndex] = useState(0)
  const [hypothesis, setHypothesis] = useState("")
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<PronounceResult | null>(null)
  const [startedAt, setStartedAt] = useState<number | null>(null)

  const segment = useMemo(
    () => catalog.find((item) => item.id === segmentId) ?? catalog[0],
    [catalog, segmentId],
  )

  const sentences = useMemo(
    () => (segment ? splitIntoSpeechChunks(segment.text) : []),
    [segment],
  )

  const activeText =
    sentenceMode && sentences.length > 0
      ? sentences[Math.min(sentenceIndex, sentences.length - 1)] || segment?.text || ""
      : segment?.text || ""

  async function evaluate(transcript: string) {
    if (!segment || !transcript.trim()) return
    setHypothesis(transcript)
    setLoading(true)
    setResult(null)
    try {
      const response = await fetch("/api/pronounce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target: activeText,
          hypothesis: transcript,
          keywords: segment.focus,
        }),
      })
      const data = (await response.json()) as PronounceResult & {
        error?: string
        message?: string
      }
      if (!response.ok) {
        voice.setError(data.message ?? "评分失败。")
        return
      }
      setResult(data)
      const seconds = startedAt
        ? Math.max(3, Math.round((Date.now() - startedAt) / 1000))
        : 20
      appendLearningEvent({
        type: "shadow",
        title: segment.title,
        speakingSeconds: seconds,
        score: data.overlap,
        notes: data.band.label,
      })
    } catch {
      voice.setError("网络中断了。")
    } finally {
      setLoading(false)
      setStartedAt(null)
    }
  }

  function selectSegment(id: string) {
    setSegmentId(id)
    setHypothesis("")
    setResult(null)
    setShowZh(false)
    setSentenceIndex(0)
    voice.stopPlay()
  }

  return (
    <div>
      <DemoBanner />
      <div className="pt-10 sm:pt-4">
        <PageHeader
          eyebrow="Listening & Shadowing"
          title="把关键句说顺"
          description="听不懂很正常：先慢速听完整句，再逐句跟读。每句都标了「学它干什么」和「练完能说什么」。"
        />

        <div className="apple-container mb-5 flex flex-wrap items-center justify-between gap-3">
          <VoiceSupportNote support={voice.support} />
          <div className="flex flex-wrap gap-2">
            <Link
              href="/pipeline"
              className="rounded-full bg-[#f5f5f7] px-3 py-2 text-[12px]"
            >
              去发现/切片
            </Link>
            {userSegments.length > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="h-8 rounded-full px-3"
                onClick={() => {
                  clearUserSegments()
                  window.dispatchEvent(new Event("rs-user-segments"))
                  setSegmentId(week1Segments[0]?.id ?? "")
                }}
              >
                清空导入段
              </Button>
            ) : null}
          </div>
        </div>

        <div className="apple-container mb-5 space-y-4">
          <TtsEnginePanel engineState={tts} />
          <div className="rounded-[24px] bg-[#f5f5f7] p-4 sm:p-5">
            <p className="text-[12px] font-semibold tracking-[0.06em] text-[#86868b] uppercase">
              浏览器朗读设置（引擎=浏览器时生效）
            </p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <RatePresetButtons
                value={voice.ratePreset}
                onChange={voice.chooseRatePreset}
                disabled={voice.speaking}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={sentenceMode ? "default" : "secondary"}
                  className="h-8 rounded-full px-3"
                  onClick={() => setSentenceMode(true)}
                >
                  逐句精听
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={!sentenceMode ? "default" : "secondary"}
                  className="h-8 rounded-full px-3"
                  onClick={() => setSentenceMode(false)}
                >
                  连读整段
                </Button>
              </div>
            </div>
            <div className="mt-4">
              <RecommendedVoicePicker
                voices={voice.englishVoices}
                voiceName={voice.voiceName}
                onChoose={voice.chooseVoice}
              />
            </div>
          </div>
        </div>

        <div className="apple-container grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="space-y-2">
            {catalog.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSegment(item.id)}
                className={cn(
                  "w-full rounded-2xl px-4 py-4 text-left transition-colors",
                  item.id === segment?.id
                    ? "bg-[#1d1d1f] text-white"
                    : "bg-[#f5f5f7] hover:bg-[#ebebed]",
                )}
              >
                <p
                  className={cn(
                    "text-[11px] font-semibold tracking-[0.08em] uppercase",
                    item.id === segment?.id ? "text-white/55" : "text-[#86868b]",
                  )}
                >
                  {item.sourceId === "pipeline-import" ? "imported · " : ""}
                  {item.kind} · {item.level}
                </p>
                <p className="mt-2 text-[15px] font-medium">{item.title}</p>
              </button>
            ))}
          </aside>

          {segment ? (
            <section className="rounded-[28px] bg-[#f5f5f7] p-6 sm:p-8">
              <h2 className="text-[28px] font-semibold tracking-[-0.025em]">
                {segment.title}
              </h2>
              <p className="mt-2 text-[13px] text-[#86868b]">
                {segment.durationHint} · 来源 {segment.sourceId}
                {sentenceMode && sentences.length > 0
                  ? ` · 第 ${Math.min(sentenceIndex, sentences.length - 1) + 1} / ${sentences.length} 句`
                  : ""}
              </p>

              <div className="mt-5 space-y-3 rounded-2xl bg-white p-4">
                <p className="text-[13px] leading-6 text-[#6e6e73]">
                  <span className="font-semibold text-[#1d1d1f]">本句用途：</span>
                  {segment.purposeZh}
                </p>
                <p className="text-[13px] leading-6 text-[#6e6e73]">
                  <span className="font-semibold text-[#1d1d1f]">练完能说：</span>
                  {segment.canSayZh}
                </p>
                <p className="text-[13px] leading-6 text-[#86868b]">
                  听不清很正常。先完整听 2–3 遍，再看中文；跟读卡住就只练当前句。
                </p>
              </div>

              <p lang="en" className="mt-5 text-[18px] leading-8 text-[#1d1d1f]">
                {activeText}
              </p>
              {voice.speaking && voice.activeChunk ? (
                <p lang="en" className="mt-2 text-[13px] text-[#0071e3]">
                  正在读：{voice.activeChunk}
                </p>
              ) : null}
              <p className="mt-4 text-[14px] leading-6 text-[#6e6e73]">
                {segment.shadowTip}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {segment.focus.map((word) => (
                  <button
                    key={word}
                    type="button"
                    className="rounded-full bg-white px-3 py-1 text-[12px] text-[#6e6e73] ring-1 ring-black/5 hover:bg-[#ebebed]"
                    onClick={() => voice.play(word, RATE_PRESETS.slow)}
                  >
                    {word}
                  </button>
                ))}
              </div>

              {showZh ? (
                <p className="mt-4 rounded-2xl bg-white px-4 py-3 text-[14px] leading-6 text-[#6e6e73]">
                  {segment.zhHint}
                </p>
              ) : null}

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  className="h-10 rounded-full px-4"
                  onClick={() => {
                    appendLearningEvent({
                      type: "listen",
                      title: segment.title,
                      speakingSeconds: 0,
                      notes: tts.engine,
                    })
                    void (async () => {
                      voice.stopPlay()
                      tts.stopCloud()
                      if (tts.engine === "browser") {
                        voice.play(activeText)
                        return
                      }
                      await tts.playCloud(activeText)
                    })()
                  }}
                  disabled={
                    voice.speaking || tts.loading || !activeText
                  }
                >
                  {voice.speaking || tts.loading ? "朗读中…" : "听原句"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="h-10 rounded-full px-4"
                  onClick={() => {
                    voice.stopPlay()
                    tts.stopCloud()
                  }}
                >
                  停止
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="h-10 rounded-full px-4"
                  onClick={() => setShowZh((value) => !value)}
                >
                  {showZh ? "收起中文" : "看中文"}
                </Button>
                {sentenceMode ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      className="h-10 rounded-full px-4"
                      disabled={sentenceIndex <= 0}
                      onClick={() => {
                        setSentenceIndex((value) => Math.max(0, value - 1))
                        setResult(null)
                        setHypothesis("")
                      }}
                    >
                      上一句
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      className="h-10 rounded-full px-4"
                      disabled={sentenceIndex >= sentences.length - 1}
                      onClick={() => {
                        setSentenceIndex((value) =>
                          Math.min(sentences.length - 1, value + 1),
                        )
                        setResult(null)
                        setHypothesis("")
                      }}
                    >
                      下一句
                    </Button>
                  </>
                ) : null}
                <MicButton
                  listening={voice.listening}
                  disabled={loading}
                  onStart={() => {
                    setStartedAt(Date.now())
                    setResult(null)
                    voice.startListen((transcript) => void evaluate(transcript))
                  }}
                  onStop={() => voice.stopListen()}
                />
              </div>

              {voice.interim ? (
                <p lang="en" className="mt-4 text-[14px] text-[#86868b]">
                  识别中：{voice.interim}
                </p>
              ) : null}
              {hypothesis ? (
                <p lang="en" className="mt-3 rounded-2xl bg-white px-4 py-3 text-[15px] leading-7">
                  你说的：{hypothesis}
                </p>
              ) : null}
              {voice.error ? (
                <p className="mt-3 text-[14px] text-[#bf4800]">{voice.error}</p>
              ) : null}
              {loading ? (
                <p className="mt-3 text-[14px] text-[#86868b]">正在给出跟读反馈…</p>
              ) : null}
              {result ? (
                <div className="mt-5 space-y-3 rounded-2xl bg-white p-5">
                  <p className="text-[15px] font-semibold">
                    {result.band.label} · 文本重合 {(result.overlap * 100).toFixed(0)}%
                  </p>
                  <p className="text-[14px] leading-6 text-[#6e6e73]">
                    {result.feedbackZh}
                  </p>
                  <p className="text-[14px] leading-6 text-[#6e6e73]">{result.tipsZh}</p>
                  {result.missing.length > 0 ? (
                    <p className="text-[13px] text-[#86868b]">
                      可能漏掉：{result.missing.join(", ")}
                    </p>
                  ) : null}
                  {result.rephrase ? (
                    <p lang="en" className="text-[15px] leading-7">
                      再跟读这句：{result.rephrase}
                    </p>
                  ) : null}
                  <p className="text-[13px] leading-6 text-[#1d1d1f]/85">
                    这一句练完，你现在应该能说：{segment.canSayZh}
                  </p>
                  <p className="text-[12px] text-[#86868b]">{result.disclaimer}</p>
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  )
}
