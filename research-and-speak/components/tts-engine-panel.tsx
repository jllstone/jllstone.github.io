"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type ProviderStatus = {
  id: "boson" | "openai_compat"
  label: string
  configured: boolean
  model: string | null
  baseUrlHost: string | null
  voices: string[]
  notesZh: string
}

type Engine = "browser" | "boson" | "openai_compat"

type TtsStatusPayload = {
  defaultProvider: "boson" | "openai_compat" | null
  providers: ProviderStatus[]
  playground?: string
  docs?: string
}

export function useTtsEngine() {
  const [status, setStatus] = useState<TtsStatusPayload | null>(null)
  const [engine, setEngine] = useState<Engine>("browser")
  const [voice, setVoice] = useState("mary")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [meta, setMeta] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const blobCacheRef = useRef(
    new Map<
      string,
      { url: string; meta: string; contentType: string }
    >(),
  )

  useEffect(() => {
    let cancelled = false
    const isStatic = process.env.NEXT_PUBLIC_STATIC_EXPORT === "1"
    if (!isStatic) {
      fetch("/api/tts")
        .then((response) => response.json())
        .then((data: TtsStatusPayload) => {
          if (cancelled) return
          setStatus(data)
          if (data.defaultProvider === "boson") {
            setEngine("boson")
            const boson = data.providers.find((item) => item.id === "boson")
            setVoice(boson?.voices[0] || "mary")
          } else if (data.defaultProvider === "openai_compat") {
            setEngine("openai_compat")
            const openai = data.providers.find(
              (item) => item.id === "openai_compat",
            )
            setVoice(openai?.voices[0] || "longanhuan_v3.1")
          }
        })
        .catch(() => {})
    }
    return () => {
      cancelled = true
      audioRef.current?.pause()
      audioRef.current = null
      for (const entry of blobCacheRef.current.values()) {
        URL.revokeObjectURL(entry.url)
      }
      blobCacheRef.current.clear()
      objectUrlRef.current = null
    }
  }, [])

  function stopCloud() {
    audioRef.current?.pause()
    audioRef.current = null
    // Keep blob object URLs so the same sentence can replay without re-fetch.
  }

  function cacheKeyFor(text: string) {
    return `${engine}\u0001${voice}\u0001${text.trim()}`
  }

  async function playCloud(text: string) {
    if (engine === "browser") return false
    const trimmed = text.trim()
    if (!trimmed) return false
    setLoading(true)
    setError(null)
    setMeta(null)
    stopCloud()
    const key = cacheKeyFor(trimmed)
    try {
      const cached = blobCacheRef.current.get(key)
      if (cached) {
        objectUrlRef.current = cached.url
        const audio = new Audio(cached.url)
        audioRef.current = audio
        setMeta(`${cached.meta} · 本地缓存`)
        await audio.play()
        return true
      }

      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          provider: engine,
          voice,
        }),
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          message?: string
        } | null
        setError(data?.message || `合成失败（${response.status}）`)
        return true
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const meta = [
        response.headers.get("X-TTS-Provider"),
        response.headers.get("X-TTS-Model"),
        response.headers.get("X-TTS-Voice"),
        response.headers.get("X-TTS-Cache") === "hit" ? "服务端缓存" : "新合成",
      ]
        .filter(Boolean)
        .join(" · ")
      // Cap client cache so repeated sample browsing does not leak blobs.
      if (blobCacheRef.current.size >= 24) {
        const oldest = blobCacheRef.current.keys().next().value
        if (oldest) {
          const entry = blobCacheRef.current.get(oldest)
          if (entry) URL.revokeObjectURL(entry.url)
          blobCacheRef.current.delete(oldest)
        }
      }
      blobCacheRef.current.set(key, {
        url,
        meta,
        contentType: blob.type || "audio/mpeg",
      })
      objectUrlRef.current = url
      const audio = new Audio(url)
      audioRef.current = audio
      setMeta(meta)
      await audio.play()
      return true
    } catch {
      setError("云端朗读请求失败，请检查网络或密钥。")
      return true
    } finally {
      setLoading(false)
    }
  }

  const providers = status?.providers ?? []
  const activeProvider = providers.find((item) => item.id === engine)

  return {
    status,
    engine,
    setEngine: (next: Engine) => {
      setEngine(next)
      setError(null)
      if (next === "boson") {
        const boson = providers.find((item) => item.id === "boson")
        setVoice(boson?.voices[0] || "mary")
      } else if (next === "openai_compat") {
        const openai = providers.find((item) => item.id === "openai_compat")
        setVoice(openai?.voices[0] || "longanhuan_v3.1")
      }
    },
    voice,
    setVoice,
    loading,
    error,
    meta,
    providers,
    activeProvider,
    playCloud,
    stopCloud,
  }
}

export function TtsEnginePanel({
  engineState,
  onPlayBrowser,
}: {
  engineState: ReturnType<typeof useTtsEngine>
  onPlayBrowser?: () => void
}) {
  const {
    status,
    engine,
    setEngine,
    voice,
    setVoice,
    providers,
    activeProvider,
    error,
    meta,
    loading,
  } = engineState

  return (
    <section className="rounded-[24px] bg-[#f5f5f7] p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold tracking-[0.06em] text-[#86868b] uppercase">
            朗读引擎试听
          </p>
          <p className="mt-1 text-[13px] leading-5 text-[#6e6e73]">
            浏览器 Web Speech 常偏机械。优先试「网关 TTS」（复用现有 API
            密钥）；也可接 Boson Higgs。
          </p>
        </div>
        {status?.playground ? (
          <a
            href={status.playground}
            target="_blank"
            rel="noreferrer"
            className="text-[12px] text-[#0071e3]"
          >
            Boson 官方试玩 →
          </a>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {(
          [
            { id: "browser" as const, label: "浏览器" },
            { id: "boson" as const, label: "Higgs / Boson" },
            { id: "openai_compat" as const, label: "网关 TTS" },
          ] as const
        ).map((option) => {
          const provider =
            option.id === "browser"
              ? null
              : providers.find((item) => item.id === option.id)
          const disabled = option.id !== "browser" && !provider?.configured
          return (
            <button
              key={option.id}
              type="button"
              disabled={disabled}
              onClick={() => setEngine(option.id)}
              className={cn(
                "rounded-full px-3 py-1.5 text-[12px] transition-colors",
                engine === option.id
                  ? "bg-[#1d1d1f] text-white"
                  : "bg-white text-[#1d1d1f] ring-1 ring-black/5 hover:bg-white/80",
                disabled ? "opacity-40" : "",
              )}
              title={
                disabled
                  ? provider?.notesZh || "未配置密钥"
                  : provider?.notesZh
              }
            >
              {option.label}
              {option.id !== "browser" && !provider?.configured ? "（未配置）" : ""}
            </button>
          )
        })}
      </div>

      {engine !== "browser" && activeProvider ? (
        <div className="mt-4 space-y-3">
          <p className="text-[12px] text-[#86868b]">
            {activeProvider.label}
            {activeProvider.model ? ` · ${activeProvider.model}` : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            {activeProvider.voices.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setVoice(name)}
                className={cn(
                  "rounded-full px-3 py-1 text-[12px]",
                  voice === name
                    ? "bg-[#1d1d1f] text-white"
                    : "bg-white ring-1 ring-black/5",
                )}
              >
                {name}
              </button>
            ))}
          </div>
          <p className="text-[12px] leading-5 text-[#6e6e73]">
            {activeProvider.notesZh}
          </p>
        </div>
      ) : (
        <p className="mt-3 text-[12px] leading-5 text-[#6e6e73]">
          {providers.find((item) => item.id === "openai_compat")?.configured ? (
            <>
              当前是浏览器对照。本机若没有英文音色，请点上方「网关 TTS」用
              Qwen 云端朗读。
            </>
          ) : providers.find((item) => item.id === "boson")?.configured ? (
            <>当前是浏览器对照。可点上方「Higgs / Boson」试云端音色。</>
          ) : (
            <>
              当前用浏览器朗读。云端未配置：网关 TTS 需有效的{" "}
              <code className="rounded bg-black/5 px-1">OPENAI_API_KEY</code>
              ；Higgs 另需{" "}
              <code className="rounded bg-black/5 px-1">BOSON_API_KEY</code>。
            </>
          )}
        </p>
      )}

      {onPlayBrowser && engine === "browser" ? (
        <div className="mt-3">
          <Button
            type="button"
            size="sm"
            className="h-8 rounded-full px-3"
            onClick={onPlayBrowser}
          >
            用浏览器听当前句
          </Button>
        </div>
      ) : null}

      {loading ? (
        <p className="mt-3 text-[13px] text-[#86868b]">云端合成中…</p>
      ) : null}
      {meta ? (
        <p className="mt-2 text-[12px] text-[#0071e3]">已播放：{meta}</p>
      ) : null}
      {error ? (
        <p className="mt-2 text-[13px] text-[#bf4800]">{error}</p>
      ) : null}
    </section>
  )
}
