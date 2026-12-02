"use client"

import { useEffect, useState } from "react"

const isStaticExport = process.env.NEXT_PUBLIC_STATIC_EXPORT === "1"

export function DemoBanner() {
  const [configured, setConfigured] = useState<boolean | null>(
    isStaticExport ? false : null,
  )
  const [bosonTts, setBosonTts] = useState<boolean | null>(
    isStaticExport ? false : null,
  )
  const [gatewayTts, setGatewayTts] = useState<boolean | null>(
    isStaticExport ? false : null,
  )

  useEffect(() => {
    if (isStaticExport) return
    let cancelled = false
    fetch("/api/status")
      .then((response) => response.json())
      .then((data: unknown) => {
        if (cancelled || !data || typeof data !== "object") return
        const record = data as Record<string, unknown>
        if (typeof record.configured === "boolean") {
          setConfigured(record.configured)
        }
        const tts = record.tts
        if (tts && typeof tts === "object") {
          const info = tts as Record<string, unknown>
          if (typeof info.bosonConfigured === "boolean") {
            setBosonTts(info.bosonConfigured)
          }
          if (typeof info.openaiCompatConfigured === "boolean") {
            setGatewayTts(info.openaiCompatConfigured)
          }
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  if (isStaticExport) {
    return (
      <div className="border-b border-black/5 bg-[#f5f5f7]">
        <div className="apple-container space-y-1 py-2.5 text-center">
          <p className="text-[12px] leading-5 tracking-[-0.01em] text-[#6e6e73]">
            GitHub Pages 静态演示 · Tutor / 云端 TTS 不可用 · 朗读与跟读走浏览器语音
          </p>
        </div>
      </div>
    )
  }

  if (configured === false) {
    return (
      <div className="border-b border-[#ffd60a]/40 bg-[#fff9e6]">
        <div className="apple-container space-y-1 py-3 text-center">
          <p className="text-[13px] font-semibold text-[#1d1d1f]">
            模型密钥未配置 — Tutor / 口语教练 / 讨论主持 / 智能切片暂时不可用
          </p>
          <p className="text-[12px] leading-5 text-[#6e6e73]">
            在项目根目录 `.env` 填入 `OPENAI_API_KEY`（Base：llm.azopenai.com），保存后重启{" "}
            <code className="rounded bg-black/5 px-1">npm run dev</code>
            。听力跟读、搜网、本地切片、浏览材料仍可用。
          </p>
        </div>
      </div>
    )
  }

  const status =
    configured === null
      ? "正在检查模型配置…"
      : "模型已就绪 · Tutor / Coach / Moderator 可用"
  const ttsLabel =
    bosonTts === null && gatewayTts === null
      ? "朗读引擎检查中"
      : bosonTts
        ? "Higgs TTS 已就绪"
        : gatewayTts
          ? "网关 TTS 已就绪（Qwen）"
          : "朗读默认浏览器"

  return (
    <div className="border-b border-black/5 bg-[#f5f5f7]">
      <p className="apple-container py-2.5 text-center text-[12px] leading-5 tracking-[-0.01em] text-[#6e6e73]">
        本地演示包 · ASR 浏览器 · {ttsLabel} · {status}
      </p>
    </div>
  )
}
