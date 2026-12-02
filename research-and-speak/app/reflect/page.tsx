"use client"

import { useState } from "react"
import { DemoBanner } from "@/components/demo-banner"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { readJson, writeJson } from "@/lib/browser-storage"
import { learners } from "@/lib/content/week1-agents"

type Reflection = {
  ryuTransfer: string
  partnerTransfer: string
  openQuestion: string
  speakingMinutes: string
  savedAt?: string
}

const STORAGE_KEY = "rs-week1-reflect-v1"

const empty: Reflection = {
  ryuTransfer: "",
  partnerTransfer: "",
  openQuestion: "",
  speakingMinutes: "",
}

export default function ReflectPage() {
  const [form, setForm] = useState<Reflection>(() =>
    readJson<Reflection>(STORAGE_KEY, empty),
  )

  function save() {
    const savedAt = new Date().toISOString()
    const next = { ...form, savedAt }
    writeJson(STORAGE_KEY, next)
    setForm(next)
  }

  return (
    <div>
      <DemoBanner />
      <div className="pt-10 sm:pt-4">
        <PageHeader
          eyebrow="Reflection"
          title="复盘与迁移"
          description="这里不做假能力曲线。只保存你们自己写下的迁移与未解问题，存在本机浏览器。"
        />

        <div className="apple-container grid gap-5 md:grid-cols-2">
          <article className="rounded-[28px] bg-[#f5f5f7] p-7">
            <p className="text-[12px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
              {learners.ryu.track}
            </p>
            <h2 className="mt-3 text-[24px] font-semibold tracking-[-0.02em]">
              {learners.ryu.name} 的迁移
            </h2>
            <Textarea
              className="mt-4 min-h-32 rounded-2xl border-0 bg-white px-4 py-3 text-[15px] shadow-none ring-1 ring-black/5"
              placeholder="这条研究想法如何进入 HCI / Agent / 具身智能工作？"
              value={form.ryuTransfer}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  ryuTransfer: event.target.value,
                }))
              }
            />
          </article>
          <article className="rounded-[28px] bg-[#f5f5f7] p-7">
            <p className="text-[12px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
              {learners.partner.track}
            </p>
            <h2 className="mt-3 text-[24px] font-semibold tracking-[-0.02em]">
              {learners.partner.name} 的迁移
            </h2>
            <Textarea
              className="mt-4 min-h-32 rounded-2xl border-0 bg-white px-4 py-3 text-[15px] shadow-none ring-1 ring-black/5"
              placeholder="这条工程判断如何进入消费硬件 / 海外会议沟通？"
              value={form.partnerTransfer}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  partnerTransfer: event.target.value,
                }))
              }
            />
          </article>
        </div>

        <section className="apple-container mt-5 space-y-8 rounded-[28px] bg-white p-7 ring-1 ring-black/5 sm:p-9">
          <div>
            <h2 className="text-[24px] font-semibold tracking-[-0.02em]">
              还没解决的问题
            </h2>
            <Textarea
              className="mt-4 min-h-28 rounded-2xl border-0 bg-[#f5f5f7] px-4 py-3 text-[15px] shadow-none"
              placeholder="下周还要继续追问什么？"
              value={form.openQuestion}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  openQuestion: event.target.value,
                }))
              }
            />
          </div>
          <div>
            <h2 className="text-[24px] font-semibold tracking-[-0.02em]">
              Human Speaking Time
            </h2>
            <p className="mt-2 text-[14px] text-[#6e6e73]">
              只统计你们真正说英语的分钟数，不要把 AI 说话时间算进去。
            </p>
            <Textarea
              className="mt-4 min-h-16 rounded-2xl border-0 bg-[#f5f5f7] px-4 py-3 text-[15px] shadow-none"
              placeholder="例如：Ryu 12 分钟 · 伙伴 9 分钟"
              value={form.speakingMinutes}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  speakingMinutes: event.target.value,
                }))
              }
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" className="h-10 rounded-full px-5" onClick={save}>
              保存到本机
            </Button>
            {form.savedAt ? (
              <p className="text-[13px] text-[#86868b]">
                已保存：
                {new Date(form.savedAt).toLocaleString("zh-CN", {
                  timeZone: "Asia/Shanghai",
                })}
                （Asia/Shanghai）
              </p>
            ) : null}
          </div>
        </section>

        <section className="apple-container mt-5 mb-4 rounded-[28px] bg-[#1d1d1f] p-8 text-center text-white">
          <h2 className="text-[28px] font-semibold tracking-[-0.025em]">
            成长档案先空着。
          </h2>
          <p className="mx-auto mt-3 max-w-[560px] text-[15px] leading-6 text-[#a1a1a6]">
            无解释的分数不符合项目原则。等四周试点有了证据，再接真实评估。
          </p>
        </section>
      </div>
    </div>
  )
}
