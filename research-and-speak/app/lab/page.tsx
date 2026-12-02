"use client"

import { useState } from "react"
import { DemoBanner } from "@/components/demo-banner"
import { PageHeader } from "@/components/page-header"
import {
  TtsEnginePanel,
  useTtsEngine,
} from "@/components/tts-engine-panel"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  RatePresetButtons,
  RecommendedVoicePicker,
  VoiceSupportNote,
  useBrowserVoice,
} from "@/components/voice-controls"
import { RATE_PRESETS } from "@/lib/voice/browser-speech"

const samples = [
  {
    id: "abstract",
    label: "学术长句",
    text: "ReAct prompts language models to generate reasoning traces and task-specific actions in an interleaved manner, improving interpretability and grounding.",
  },
  {
    id: "terms",
    label: "技术术语",
    text: "ReAct, RAG, MCP, VLA, workflow, agent, grounding, orchestration, evaluation, reliability.",
  },
  {
    id: "product",
    label: "产品介绍",
    text: "Research and Speak helps two learners study the same AI topic, practice speaking, and hold a short English discussion with an AI moderator.",
  },
  {
    id: "qa",
    label: "技术问答",
    text: "Would you start with a workflow here, or is the task open-ended enough to justify an agent despite the extra latency?",
  },
]

export default function LabPage() {
  const voice = useBrowserVoice()
  const tts = useTtsEngine()
  const [sampleId, setSampleId] = useState(samples[0]?.id ?? "")
  const [custom, setCustom] = useState("")

  const sample = samples.find((item) => item.id === sampleId) ?? samples[0]
  const text = custom.trim() || sample?.text || ""

  async function playSample() {
    voice.stopPlay()
    tts.stopCloud()
    if (!text.trim()) return
    if (tts.engine === "browser") {
      voice.play(text, RATE_PRESETS[voice.ratePreset])
      return
    }
    await tts.playCloud(text)
  }

  return (
    <div>
      <DemoBanner />
      <div className="pt-10 sm:pt-4">
        <PageHeader
          eyebrow="Voice Model Lab"
          title="朗读试听室"
          description="对比浏览器、网关 TTS（默认 qwen-audio-3.1-tts-flash），以及可选 Boson Higgs。同一例句切换引擎听差。"
        />

        <div className="apple-container space-y-5">
          <VoiceSupportNote support={voice.support} />
          <TtsEnginePanel engineState={tts} />

          <section className="rounded-[28px] bg-[#f5f5f7] p-6 sm:p-8">
            <h2 className="text-[24px] font-semibold">试听样本</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {samples.map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  size="sm"
                  className="h-8 rounded-full px-3"
                  variant={sampleId === item.id ? "default" : "secondary"}
                  onClick={() => {
                    setSampleId(item.id)
                    setCustom("")
                  }}
                >
                  {item.label}
                </Button>
              ))}
            </div>
            <p lang="en" className="mt-5 text-[16px] leading-7">
              {sample?.text}
            </p>
            {voice.speaking && voice.activeChunk ? (
              <p lang="en" className="mt-2 text-[13px] text-[#0071e3]">
                正在读：{voice.activeChunk}
              </p>
            ) : null}
            <Textarea
              className="mt-4 min-h-24 rounded-2xl border-0 bg-white px-4 py-3 text-[15px] shadow-none ring-1 ring-black/5"
              placeholder="或粘贴自定义英文…"
              value={custom}
              onChange={(event) => setCustom(event.target.value)}
            />

            {tts.engine === "browser" ? (
              <>
                <div className="mt-5">
                  <p className="mb-2 text-[13px] font-semibold text-[#86868b]">
                    语速
                  </p>
                  <RatePresetButtons
                    value={voice.ratePreset}
                    onChange={voice.chooseRatePreset}
                    disabled={voice.speaking}
                  />
                </div>
                <div className="mt-5">
                  <p className="mb-2 text-[13px] font-semibold text-[#86868b]">
                    推荐音色
                  </p>
                  <RecommendedVoicePicker
                    voices={voice.englishVoices}
                    voiceName={voice.voiceName}
                    onChoose={voice.chooseVoice}
                  />
                </div>
              </>
            ) : null}

            <div className="mt-5 flex flex-wrap gap-3">
              <Button
                type="button"
                className="h-10 rounded-full px-5"
                onClick={() => void playSample()}
                disabled={!text.trim() || voice.speaking || tts.loading}
              >
                {voice.speaking || tts.loading ? "朗读中…" : "试听当前引擎"}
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
            </div>
            {voice.error ? (
              <p className="mt-3 text-[14px] text-[#bf4800]">{voice.error}</p>
            ) : null}
          </section>

          <section className="rounded-[28px] bg-[#1d1d1f] p-8 text-white">
            <h2 className="text-[28px] font-semibold tracking-[-0.025em]">
              同类可选方案
            </h2>
            <ul className="mt-4 space-y-3 text-[15px] leading-6 text-[#a1a1a6]">
              <li>
                <span className="text-white">Boson Higgs TTS</span> — 已接入本页；官方试玩{" "}
                <a
                  className="text-[#2997ff]"
                  href="https://www.boson.ai/workspace/avatar-preview"
                  target="_blank"
                  rel="noreferrer"
                >
                  avatar-preview
                </a>
                ，文档{" "}
                <a
                  className="text-[#2997ff]"
                  href="https://docs.boson.ai/models/higgs-audio-tts/overview"
                  target="_blank"
                  rel="noreferrer"
                >
                  docs
                </a>
                ，权重{" "}
                <a
                  className="text-[#2997ff]"
                  href="https://huggingface.co/bosonai/higgs-audio-v3-tts-4b"
                  target="_blank"
                  rel="noreferrer"
                >
                  HF 4B
                </a>
                。
              </li>
              <li>
                <span className="text-white">网关 TTS</span> — 已用你的
                llm.azopenai.com 密钥跑通：
                <code className="text-white/80">qwen-audio-3.1-tts-flash</code> +{" "}
                <code className="text-white/80">longanhuan_v3.1</code>。列表里的{" "}
                <code className="text-white/80">gpt-4o-mini-tts</code> /{" "}
                <code className="text-white/80">tts-1</code> 当前分组无渠道。
              </li>
              <li>
                <span className="text-white">自托管</span> — SGLang / HF 权重本地推理；本 Demo
                默认走托管 API，避免在云 VM 拉 4B 模型。
              </li>
              <li>
                <span className="text-white">未默认接入</span> — Fish Audio、Edge-TTS
                等；若你有密钥或明确许可，可再加 provider。
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
