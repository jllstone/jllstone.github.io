"use client"

import { useEffect, useRef, useState } from "react"
import { DemoBanner } from "@/components/demo-banner"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  MicButton,
  VoiceSupportNote,
  useBrowserVoice,
} from "@/components/voice-controls"
import { discussionCards, learners } from "@/lib/content/week1-agents"
import { appendLearningEvent } from "@/lib/learning-log"
import { pickEnglishVoice, speakText } from "@/lib/voice/browser-speech"
import { cn } from "@/lib/utils"

type Mode = "silent" | "nudge" | "intervene"
type Speaker = "ryu" | "partner"

type Turn = {
  id: string
  role: "ryu" | "partner" | "moderator"
  text: string
  meta?: string | null
  via?: "text" | "voice"
}

type RoomPayload = {
  id: string
  mode: Mode
  card: string
  messages: Array<{
    id: string
    speaker: "ryu" | "partner" | "moderator"
    text: string
    at: string
    via: "text" | "voice"
  }>
}

function randomRoomId() {
  return `room-${Math.random().toString(36).slice(2, 8)}`
}

export default function DiscussPage() {
  const voice = useBrowserVoice()
  const [cardId, setCardId] = useState(discussionCards[0]?.id ?? "")
  const [mode, setMode] = useState<Mode>("nudge")
  const [speaker, setSpeaker] = useState<Speaker>("ryu")
  const [draft, setDraft] = useState("")
  const [turns, setTurns] = useState<Turn[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastReason, setLastReason] = useState<string | null>(null)
  const [roomId, setRoomId] = useState("room-local")
  const [syncOn, setSyncOn] = useState(false)
  const lastSyncedId = useRef<string | null>(null)
  const startedAt = useRef<number | null>(null)
  const voicePrefs = useRef({ voices: voice.voices, voiceName: voice.voiceName })

  const card = discussionCards.find((item) => item.id === cardId) ?? discussionCards[0]

  useEffect(() => {
    voicePrefs.current = { voices: voice.voices, voiceName: voice.voiceName }
  }, [voice.voices, voice.voiceName])

  useEffect(() => {
    if (!syncOn) return
    let cancelled = false
    const tick = async () => {
      try {
        const response = await fetch(`/api/room?id=${encodeURIComponent(roomId)}`)
        const room = (await response.json()) as RoomPayload
        if (cancelled || !room.messages) return
        const mapped: Turn[] = room.messages.map((message) => ({
          id: message.id,
          role: message.speaker,
          text: message.text,
          via: message.via,
        }))
        setTurns(mapped)
        const latest = mapped[mapped.length - 1]
        if (
          latest &&
          latest.role === "moderator" &&
          latest.id !== lastSyncedId.current
        ) {
          lastSyncedId.current = latest.id
          const prefs = voicePrefs.current
          speakText(latest.text, {
            rate: 0.85,
            voice: pickEnglishVoice(prefs.voices, prefs.voiceName),
          })
        }
      } catch {
        // keep polling quietly
      }
    }
    void tick()
    const timer = window.setInterval(() => void tick(), 2200)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [roomId, syncOn])

  async function pushRoom(message: {
    speaker: Speaker | "moderator"
    text: string
    via: "text" | "voice"
  }) {
    if (!syncOn) return
    await fetch("/api/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: roomId,
        mode,
        card: card?.question ?? "",
        message,
      }),
    })
  }

  async function send(messageOverride?: string, via: "text" | "voice" = "text") {
    const message = (messageOverride ?? draft).trim()
    if (!message || loading || !card) return

    const nextTurns: Turn[] = [
      ...turns,
      {
        id: crypto.randomUUID(),
        role: speaker,
        text: message,
        via,
      },
    ]
    setTurns(nextTurns)
    setDraft("")
    setLoading(true)
    setError(null)
    void pushRoom({ speaker, text: message, via })

    try {
      const response = await fetch("/api/discuss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          speaker,
          message,
          card: card.question,
          history: nextTurns.map((turn) => ({
            role: turn.role,
            content: turn.text,
          })),
        }),
      })
      const data: unknown = await response.json().catch(() => null)
      if (!data || typeof data !== "object") {
        setError("主持人没有回应，请再试一次。")
        return
      }
      const record = data as Record<string, unknown>
      if (typeof record.error === "string") {
        setError(
          typeof record.message === "string"
            ? record.message
            : "主持人没有回应，请再试一次。",
        )
        return
      }

      setLastReason(
        typeof record.reason === "string" ? record.reason : "主持人观察中。",
      )

      if (
        record.shouldSpeak === true &&
        typeof record.message === "string" &&
        record.message
      ) {
        const moderatorText = record.message as string
        setTurns((current) => [
          ...current,
          {
            id: crypto.randomUUID(),
            role: "moderator",
            text: moderatorText,
            meta: typeof record.reason === "string" ? record.reason : null,
          },
        ])
        void pushRoom({
          speaker: "moderator",
          text: moderatorText,
          via: "text",
        })
        voice.play(moderatorText)
      }
      setSpeaker(speaker === "ryu" ? "partner" : "ryu")
      const seconds = startedAt.current
        ? Math.max(5, Math.round((Date.now() - startedAt.current) / 1000))
        : 15
      appendLearningEvent({
        type: "discuss",
        track: "duo",
        title: card.question.slice(0, 72),
        speakingSeconds: seconds,
        notes: via,
      })
      startedAt.current = null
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
          eyebrow="Duo Discussion"
          title="双人讨论室"
          description="一台电脑可轮流扮演；也可开房间同步，两人各自用麦克风按轮次发言。这是 PTT 文本/ASR 同步，不是 WebRTC 实时通话。"
        />

        <div className="apple-container mb-5 space-y-3">
          <VoiceSupportNote support={voice.support} />
          <div className="flex flex-wrap items-end gap-3 rounded-[24px] bg-[#f5f5f7] p-4">
            <label className="text-[13px] text-[#6e6e73]">
              房间 ID
              <input
                className="ml-2 rounded-full bg-white px-3 py-2 text-[14px] text-[#1d1d1f] outline-none ring-1 ring-black/5"
                value={roomId}
                onChange={(event) => setRoomId(event.target.value.trim() || randomRoomId())}
              />
            </label>
            <Button
              type="button"
              size="sm"
              className="h-8 rounded-full px-3"
              variant={syncOn ? "default" : "secondary"}
              onClick={() => setSyncOn((value) => !value)}
            >
              {syncOn ? "同步中" : "开启双人同步"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-8 rounded-full px-3"
              onClick={() => {
                const next = randomRoomId()
                setRoomId(next)
                setTurns([])
                setSyncOn(true)
              }}
            >
              新建房间
            </Button>
            <p className="text-[12px] text-[#86868b]">
              两人打开同一房间 ID，轮流说英语；消息经服务端内存同步。
            </p>
          </div>
        </div>

        <div className="apple-container grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="space-y-4">
            <div className="rounded-[24px] bg-[#f5f5f7] p-5">
              <p className="text-[12px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
                Moderator
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(
                  [
                    ["silent", "Silent"],
                    ["nudge", "Nudge"],
                    ["intervene", "Intervene"],
                  ] as const
                ).map(([value, label]) => (
                  <Button
                    key={value}
                    type="button"
                    size="sm"
                    className="h-8 rounded-full px-3"
                    variant={mode === value ? "default" : "secondary"}
                    onClick={() => setMode(value)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
              {lastReason ? (
                <p className="mt-3 text-[13px] leading-5 text-[#6e6e73]">{lastReason}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              {discussionCards.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setCardId(item.id)
                    setTurns([])
                    setError(null)
                    setLastReason(null)
                    voice.stopPlay()
                  }}
                  className={cn(
                    "w-full rounded-2xl px-4 py-4 text-left transition-colors",
                    item.id === card?.id
                      ? "bg-[#1d1d1f] text-white"
                      : "bg-[#f5f5f7] hover:bg-[#ebebed]",
                  )}
                >
                  <p lang="en" className="text-[14px] leading-6">
                    {item.question}
                  </p>
                  <p
                    className={cn(
                      "mt-2 text-[12px]",
                      item.id === card?.id ? "text-white/55" : "text-[#86868b]",
                    )}
                  >
                    {item.why}
                  </p>
                </button>
              ))}
            </div>
          </aside>

          <div className="rounded-[28px] bg-[#f5f5f7] p-6 sm:p-8">
            <div className="flex flex-wrap gap-2">
              <span
                className={cn(
                  "rounded-full px-3 py-1 text-[12px] font-medium",
                  speaker === "ryu"
                    ? "bg-[#1d1d1f] text-white"
                    : "bg-white text-[#6e6e73]",
                )}
              >
                {learners.ryu.name}
              </span>
              <span
                className={cn(
                  "rounded-full px-3 py-1 text-[12px] font-medium",
                  speaker === "partner"
                    ? "bg-[#1d1d1f] text-white"
                    : "bg-white text-[#6e6e73]",
                )}
              >
                {learners.partner.name}
              </span>
            </div>
            {card ? (
              <p lang="en" className="mt-5 text-[24px] leading-snug font-semibold tracking-[-0.02em]">
                {card.question}
              </p>
            ) : null}

            <div className="mt-8 space-y-5">
              {turns.length === 0 ? (
                <p className="text-[15px] text-[#6e6e73]">
                  从 Ryu 或伙伴的第一句英语开始。可用麦克风；发送后会切换发言人，并询问主持人是否介入。
                </p>
              ) : null}
              {turns.map((turn) => (
                <div key={turn.id} className="max-w-2xl">
                  <div className="flex items-center gap-3">
                    <p className="text-[12px] text-[#86868b]">
                      {turn.role === "ryu"
                        ? learners.ryu.name
                        : turn.role === "partner"
                          ? learners.partner.name
                          : "Discussion Moderator"}
                      {turn.via === "voice" ? " · voice" : ""}
                    </p>
                    {turn.role === "moderator" ? (
                      <button
                        type="button"
                        className="text-[12px] text-[#0071e3]"
                        onClick={() => voice.play(turn.text)}
                      >
                        朗读
                      </button>
                    ) : null}
                  </div>
                  <p
                    lang="en"
                    className={cn(
                      "mt-1 text-[16px] leading-7",
                      turn.role === "moderator" &&
                        "rounded-2xl bg-white px-4 py-3",
                    )}
                  >
                    {turn.text}
                  </p>
                  {turn.meta ? (
                    <p className="mt-1 text-[12px] text-[#86868b]">{turn.meta}</p>
                  ) : null}
                </div>
              ))}
              {loading ? (
                <p className="text-[14px] text-[#86868b]">主持人正在决定是否介入…</p>
              ) : null}
            </div>

            <form
              className="mt-8 space-y-3"
              onSubmit={(event) => {
                event.preventDefault()
                void send()
              }}
            >
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  className="h-8 rounded-full px-3"
                  variant={speaker === "ryu" ? "default" : "secondary"}
                  onClick={() => setSpeaker("ryu")}
                >
                  切换为 Ryu
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-8 rounded-full px-3"
                  variant={speaker === "partner" ? "default" : "secondary"}
                  onClick={() => setSpeaker("partner")}
                >
                  切换为伙伴
                </Button>
              </div>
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
                placeholder="用英语发言，或点麦克风…"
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
                      setLastReason(null)
                      voice.stopPlay()
                    }}
                  >
                    重新开始讨论
                  </Button>
                  <MicButton
                    listening={voice.listening}
                    disabled={loading}
                    onStart={() => {
                      startedAt.current = Date.now()
                      voice.startListen((transcript) => {
                        setDraft(transcript)
                        void send(transcript, "voice")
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
                  发送发言
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
