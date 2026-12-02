"use client"

import { useState } from "react"
import { DemoBanner } from "@/components/demo-banner"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  anthropicStudy,
  claims,
  materials,
  reactStudy,
  terms,
} from "@/lib/content/week1-agents"

export default function StudyPage() {
  const [question, setQuestion] = useState(
    "How is ReAct different from chain-of-thought, and when would Anthropic still prefer a workflow?",
  )
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [answer, setAnswer] = useState<{
    answer: string
    chineseNote: string | null
    followUp: string | null
    claimType: string | null
  } | null>(null)

  async function askTutor() {
    const trimmed = question.trim()
    if (!trimmed || loading) return
    setLoading(true)
    setError(null)
    try {
      const response = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      })
      const data: unknown = await response.json().catch(() => null)
      if (
        !data ||
        typeof data !== "object" ||
        typeof (data as { answer?: unknown }).answer !== "string"
      ) {
        setError(
          typeof (data as { message?: unknown })?.message === "string"
            ? (data as { message: string }).message
            : "Tutor 没有回应，请再试一次。",
        )
        setAnswer(null)
        return
      }
      setAnswer(data as {
        answer: string
        chineseNote: string | null
        followUp: string | null
        claimType: string | null
      })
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
          eyebrow="Study Workspace"
          title="弄清一个核心对比"
          description="今天只要带走两句英语：ReAct 和纯思维链差在哪；什么时候用 workflow 而不是 agent。原文外链打开；Tutor 只帮你澄清，不替你读。"
        />

        <div className="apple-container mb-5 rounded-[24px] bg-[#f5f5f7] p-5 sm:p-6">
          <p className="text-[13px] font-semibold tracking-[0.06em] text-[#86868b] uppercase">
            这一页学什么
          </p>
          <ol className="mt-3 space-y-2 text-[14px] leading-6 text-[#6e6e73]">
            <li>1. 扫一眼 ReAct 摘要与闭环词：Thought / Action / Observation。</li>
            <li>2. 对照 Anthropic：workflow vs agent，记住「先简单再复杂」。</li>
            <li>3. 用下方 Tutor 问一个对比问题；再用英语各说一句带到口语室。</li>
          </ol>
          <p lang="en" className="mt-4 rounded-2xl bg-white px-4 py-3 text-[14px] leading-6 text-[#1d1d1f]">
            Target lines: “Chain-of-thought stays inside the model.” · “Start with a workflow before a full agent.”
          </p>
        </div>

        <div className="apple-container grid gap-5 lg:grid-cols-[1.35fr_1fr]">
          <article className="rounded-[28px] bg-[#f5f5f7] p-7 sm:p-9">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[12px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
                Paper
              </p>
              <a
                className="apple-link text-[14px]"
                href={materials.find((item) => item.id === "react-paper")?.url}
                target="_blank"
                rel="noreferrer"
              >
                打开 arXiv →
              </a>
            </div>
            <h2 className="mt-4 text-[28px] font-semibold tracking-[-0.025em]">
              {reactStudy.title}
            </h2>
            <p lang="en" className="mt-4 text-[15px] leading-7 text-[#6e6e73]">
              {reactStudy.abstract}
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {reactStudy.loop.map((step) => (
                <span
                  key={step}
                  className="rounded-full bg-white px-3 py-1 text-[13px] font-medium text-[#1d1d1f]"
                >
                  {step}
                </span>
              ))}
            </div>
            <div className="mt-8 space-y-6">
              {reactStudy.sections.map((section) => (
                <div key={section.heading}>
                  <h3 className="text-[17px] font-semibold">{section.heading}</h3>
                  <p className="mt-2 text-[15px] leading-6 text-[#6e6e73]">
                    {section.body}
                  </p>
                </div>
              ))}
            </div>
          </article>

          <article className="rounded-[28px] bg-[#f5f5f7] p-7 sm:p-9">
            <p className="text-[12px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
              Engineering
            </p>
            <h2 className="mt-4 text-[28px] font-semibold tracking-[-0.025em]">
              {anthropicStudy.title}
            </h2>
            <a
              className="apple-link mt-3 inline-block text-[14px]"
              href={materials.find((item) => item.id === "anthropic-agents")?.url}
              target="_blank"
              rel="noreferrer"
            >
              打开 Anthropic 原文 →
            </a>
            <ul className="mt-8 space-y-4">
              {anthropicStudy.points.map((point) => (
                <li
                  key={point}
                  className="border-l border-black/10 pl-4 text-[15px] leading-6 text-[#6e6e73]"
                >
                  {point}
                </li>
              ))}
            </ul>
          </article>
        </div>

        <div className="apple-container mt-5 grid gap-5 lg:grid-cols-2">
          <section className="rounded-[28px] bg-white p-7 ring-1 ring-black/5 sm:p-9">
            <h2 className="text-[24px] font-semibold tracking-[-0.02em]">主张卡片</h2>
            <div className="mt-6 space-y-4">
              {claims.map((claim) => (
                <div key={claim.id} className="border-b border-black/5 pb-4 last:border-0">
                  <p className="text-[12px] font-semibold tracking-[0.06em] text-[#86868b] uppercase">
                    {claim.type} · {claim.confidence}
                  </p>
                  <p className="mt-2 text-[15px] leading-6 text-[#1d1d1f]">
                    {claim.content}
                  </p>
                  <p className="mt-2 text-[12px] text-[#86868b]">
                    {claim.sourceId} · {claim.locator}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[28px] bg-white p-7 ring-1 ring-black/5 sm:p-9">
            <h2 className="text-[24px] font-semibold tracking-[-0.02em]">
              术语与发音提示
            </h2>
            <div className="mt-6 space-y-4">
              {terms.map((term) => (
                <div key={term.term} className="border-b border-black/5 pb-4 last:border-0">
                  <p className="text-[17px] font-semibold">{term.term}</p>
                  <p className="mt-1 text-[14px] leading-6 text-[#6e6e73]">{term.gloss}</p>
                  <p lang="en" className="mt-1 text-[12px] text-[#86868b]">
                    say: {term.say}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="apple-container mt-5 mb-4 rounded-[28px] bg-[#f5f5f7] p-7 sm:p-9">
          <h2 className="text-[24px] font-semibold tracking-[-0.02em]">Research Tutor</h2>
          <p className="mt-2 text-[15px] text-[#6e6e73]">
            用英语或中文提问都可以；Tutor 会先用英语回答，必要时补一句中文提示。
          </p>
          <Textarea
            className="mt-5 min-h-28 rounded-2xl border-0 bg-white px-4 py-3 text-[15px] shadow-none ring-1 ring-black/5"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              className="h-10 rounded-full px-5"
              onClick={() => void askTutor()}
              disabled={loading}
            >
              {loading ? "思考中（可能需约 1–2 分钟）…" : "提问"}
            </Button>
            {error ? <p className="text-[14px] text-[#bf4800]">{error}</p> : null}
          </div>
          {answer ? (
            <div className="mt-5 rounded-2xl bg-white p-5 ring-1 ring-black/5">
              {answer.claimType ? (
                <p className="text-[12px] font-semibold tracking-[0.06em] text-[#86868b] uppercase">
                  {answer.claimType}
                </p>
              ) : null}
              <p lang="en" className="mt-2 text-[17px] leading-7 text-[#1d1d1f]">
                {answer.answer}
              </p>
              {answer.chineseNote ? (
                <p className="mt-3 text-[14px] leading-6 text-[#6e6e73]">
                  {answer.chineseNote}
                </p>
              ) : null}
              {answer.followUp ? (
                <p lang="en" className="mt-3 text-[14px] text-[#86868b]">
                  Follow-up: {answer.followUp}
                </p>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  )
}
