"use client"

import { useMemo, useRef, useState } from "react"
import { DemoBanner } from "@/components/demo-banner"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  MicButton,
  VoiceSupportNote,
  useBrowserVoice,
} from "@/components/voice-controls"
import { speakingTasks } from "@/lib/content/week1-agents"
import { appendLearningEvent } from "@/lib/learning-log"
import { cn } from "@/lib/utils"

type Turn =
  | { id: string; role: "user"; text: string }
  | {
      id: string
      role: "coach"
      text: string
      notes: string | null
      alternative: string | null
      scaffoldNext: string | null
    }

export default function SpeakPage() {
  const voice = useBrowserVoice()
  const [taskId, setTaskId] = useState(speakingTasks[0]?.id ?? "")
  const [showScaffold, setShowScaffold] = useState(true)
  const [draft, setDraft] = useState("")
  const [turns, setTurns] = useState<Turn[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const speakStartedAt = useRef<number | null>(null)

  const task = useMemo(
    () => speakingTasks.find((item) => item.id === taskId) ?? speakingTasks[0],
    [taskId],
  )

  async function send(messageOverride?: string) {
    if (!task || loading) return
    const message = (messageOverride ?? draft).trim()
    if (!message) return
    const history = turns.map((turn) =>
      turn.role === "user"
        ? { role: "user" as const, content: turn.text }
        : { role: "assistant" as const, content: turn.text },
    )
    setTurns((current) => [
      ...current,
      { id: crypto.randomUUID(), role: "user", text: message },
    ])
    setDraft("")
    setLoading(true)
    setError(null)
    try {
      const response = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          history,
          task: {
            track: task.track,
            title: task.title,
            prompt: task.prompt,
            scaffolds: showScaffold ? task.scaffolds : [],
            keywords: task.keywords,
          },
        }),
      })
      const data: unknown = await response.json().catch(() => null)
      if (
        !data ||
        typeof data !== "object" ||
        typeof (data as { reply?: unknown }).reply !== "string"
      ) {
        setError(
          typeof (data as { message?: unknown })?.message === "string"
            ? (data as { message: string }).message
            : "教练没有回应，请再试一次。",
        )
        return
      }
      const record = data as {
        reply: string
        notes: string | null
        alternative: string | null
        scaffoldNext: string | null
      }
      setTurns((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "coach",
          text: record.reply,
          notes: record.notes,
          alternative: record.alternative,
          scaffoldNext: record.scaffoldNext,
        },
      ])
      const seconds = speakStartedAt.current
        ? Math.max(5, Math.round((Date.now() - speakStartedAt.current) / 1000))
        : 20
      appendLearningEvent({
        type: "speak",
        track: task.track,
        title: task.title,
        speakingSeconds: seconds,
        notes: "coach turn",
      })
      speakStartedAt.current = null
      voice.play(record.reply)
    } catch {
      setError("网络中断了，请再试一次。")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <DemoBanner />
      <div className="pt-10 sm:pt-4">
        <PageHeader
          eyebrow="Speaking Studio"
          title="口语室"
          description="先有支架，再逐渐脱离。可用麦克风说英语，也可继续打字。教练需配置 OPENAI_API_KEY 后才会回复；未配置时顶部黄条会提示。"
        />

        <div className="apple-container mb-5">
          <VoiceSupportNote support={voice.support} />
        </div>

        <div className="apple-container grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="space-y-2">
            {speakingTasks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTaskId(item.id)
                  setTurns([])
                  setError(null)
                  setDraft("")
                  voice.stopPlay()
                }}
                className={cn(
                  "w-full rounded-2xl px-4 py-4 text-left transition-colors",
                  item.id === task?.id
                    ? "bg-[#1d1d1f] text-white"
                    : "bg-[#f5f5f7] text-[#1d1d1f] hover:bg-[#ebebed]",
                )}
              >
                <p
                  className={cn(
                    "text-[11px] font-semibold tracking-[0.08em] uppercase",
                    item.id === task?.id ? "text-white/60" : "text-[#86868b]",
                  )}
                >
                  {item.track}
                </p>
                <p className="mt-2 text-[15px] leading-5 font-medium">{item.title}</p>
              </button>
            ))}
            <label className="mt-3 flex items-center gap-3 rounded-2xl bg-[#f5f5f7] px-4 py-4 text-[14px]">
              <input
                type="checkbox"
                checked={showScaffold}
                onChange={(event) => setShowScaffold(event.target.checked)}
              />
              显示句型支架
            </label>
          </aside>

          <div className="rounded-[28px] bg-[#f5f5f7] p-6 sm:p-8">
            {task ? (
              <>
                <h2 className="text-[28px] font-semibold tracking-[-0.025em]">
                  {task.title}
                </h2>
                <p lang="en" className="mt-3 text-[15px] leading-6 text-[#6e6e73]">
                  {task.prompt}
                </p>
                {showScaffold ? (
                  <div className="mt-5 space-y-2">
                    <p className="text-[12px] font-semibold tracking-[0.06em] text-[#86868b] uppercase">
                      Scaffolds
                    </p>
                    {task.scaffolds.map((line) => (
                      <button
                        key={line}
                        type="button"
                        className="block w-full rounded-2xl bg-white px-4 py-3 text-left text-[15px] text-[#1d1d1f] transition-colors hover:bg-white/80"
                        onClick={() =>
                          setDraft((current) =>
                            current ? `${current} ${line}` : line,
                          )
                        }
                      >
                        {line}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className="mt-5 flex flex-wrap gap-2">
                  {task.keywords.map((word) => (
                    <span
                      key={word}
                      className="rounded-full bg-white px-3 py-1 text-[12px] text-[#6e6e73]"
                    >
                      {word}
                    </span>
                  ))}
                </div>
              </>
            ) : null}

            <div className="mt-8 space-y-5">
              {turns.map((turn) =>
                turn.role === "user" ? (
                  <div key={turn.id} className="ml-auto max-w-xl">
                    <p className="text-right text-[12px] text-[#86868b]">你</p>
                    <p
                      lang="en"
                      className="mt-1 rounded-2xl bg-white px-4 py-3 text-[16px] leading-7"
                    >
                      {turn.text}
                    </p>
                  </div>
                ) : (
                  <div key={turn.id} className="max-w-2xl">
                    <div className="flex items-center gap-3">
                      <p className="text-[12px] text-[#86868b]">English Coach</p>
                      <button
                        type="button"
                        className="text-[12px] text-[#0071e3]"
                        onClick={() => voice.play(turn.text)}
                      >
                        朗读
                      </button>
                    </div>
                    <p lang="en" className="mt-1 text-[17px] leading-7">
                      {turn.text}
                    </p>
                    {turn.notes ? (
                      <p className="mt-3 rounded-2xl bg-white/80 px-4 py-3 text-[14px] leading-6 text-[#6e6e73]">
                        {turn.notes}
                      </p>
                    ) : null}
                    {turn.alternative ? (
                      <p
                        lang="en"
                        className="mt-2 rounded-2xl bg-white px-4 py-3 text-[15px] leading-6"
                      >
                        {turn.alternative}
                      </p>
                    ) : null}
                    {turn.scaffoldNext ? (
                      <p lang="en" className="mt-2 text-[13px] text-[#86868b]">
                        Next starter: {turn.scaffoldNext}
                      </p>
                    ) : null}
                  </div>
                ),
              )}
              {loading ? (
                <p className="text-[14px] text-[#86868b]">教练正在听你的英文…</p>
              ) : null}
            </div>

            <form
              className="mt-8 space-y-3"
              onSubmit={(event) => {
                event.preventDefault()
                void send()
              }}
            >
              {error ? <p className="text-[14px] text-[#bf4800]">{error}</p> : null}
              {voice.error ? (
                <p className="text-[14px] text-[#bf4800]">{voice.error}</p>
              ) : null}
              {voice.interim ? (
                <p lang="en" className="text-[13px] text-[#86868b]">
                  识别中：{voice.interim}
                </p>
              ) : null}
              <Textarea
                lang="en"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="用英语介绍你的观点，或点麦克风说…"
                className="min-h-28 rounded-2xl border-0 bg-white px-4 py-3 text-[16px] shadow-none ring-1 ring-black/5"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    className="h-10 rounded-full px-4"
                    onClick={() => {
                      setTurns([])
                      setError(null)
                      voice.stopPlay()
                    }}
                  >
                    清空本轮
                  </Button>
                  <MicButton
                    listening={voice.listening}
                    disabled={loading}
                    onStart={() => {
                      speakStartedAt.current = Date.now()
                      voice.startListen((transcript) => {
                        setDraft(transcript)
                        void send(transcript)
                      })
                    }}
                    onStop={() => voice.stopListen()}
                  />
                </div>
                <Button
                  type="submit"
                  className="h-10 rounded-full px-5"
                  disabled={loading || !draft.trim()}
                >
                  发送给教练
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
