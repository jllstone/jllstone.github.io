"use client"

import { useMemo, useSyncExternalStore } from "react"
import { DemoBanner } from "@/components/demo-banner"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import {
  clearLearningEvents,
  listLearningEvents,
  subscribeLearningLog,
  summarizeLearning,
} from "@/lib/learning-log"

const EMPTY_EVENTS: ReturnType<typeof listLearningEvents> = []

function getServerLearningEvents() {
  return EMPTY_EVENTS
}

export default function GrowthPage() {
  const events = useSyncExternalStore(
    subscribeLearningLog,
    listLearningEvents,
    getServerLearningEvents,
  )

  const summary = useMemo(() => summarizeLearning(events), [events])
  const maxMinutes = Math.max(1, ...summary.series.map((row) => row.minutes))

  return (
    <div>
      <DemoBanner />
      <div className="pt-10 sm:pt-4">
        <PageHeader
          eyebrow="Local Growth"
          title="本机能力曲线"
          description="根据本机练习日志汇总听力、跟读、口语与讨论时长。这是练习量曲线，不是标准化能力测评。"
        />

        <div className="apple-container space-y-5">
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["口语分钟", `${summary.speakingMinutes}`],
              ["跟读次数", `${summary.byType.shadow}`],
              ["听力次数", `${summary.byType.listen}`],
              [
                "跟读重合均分",
                summary.avgScore == null
                  ? "—"
                  : `${Math.round(summary.avgScore * 100)}%`,
              ],
            ].map(([label, value]) => (
              <div key={label} className="rounded-[24px] bg-[#f5f5f7] px-5 py-6">
                <p className="text-[12px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
                  {label}
                </p>
                <p className="mt-3 text-[32px] font-semibold tracking-[-0.03em]">
                  {value}
                </p>
              </div>
            ))}
          </section>

          <section className="rounded-[28px] bg-[#f5f5f7] p-6 sm:p-8">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-[24px] font-semibold">近 14 天练习量</h2>
                <p className="mt-2 text-[14px] text-[#6e6e73]">
                  柱高按当日口语分钟；空天表示没有本机记录。
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                className="h-9 rounded-full px-4"
                onClick={() => clearLearningEvents()}
              >
                清空本机日志
              </Button>
            </div>

            {summary.series.length === 0 ? (
              <p className="mt-8 text-[15px] text-[#6e6e73]">
                还没有练习记录。去听力跟读、口语室或讨论室练一轮后再回来。
              </p>
            ) : (
              <div className="mt-8 flex h-48 items-end gap-2">
                {summary.series.map((row) => (
                  <div key={row.day} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                    <div
                      className="w-full rounded-t-lg bg-[#1d1d1f]"
                      style={{
                        height: `${Math.max(8, (row.minutes / maxMinutes) * 100)}%`,
                      }}
                      title={`${row.minutes} 分钟 · ${row.count} 次`}
                    />
                    <span className="text-[10px] text-[#86868b]">
                      {row.day.slice(5)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-[28px] bg-white ring-1 ring-black/5">
            <div className="border-b border-black/5 px-6 py-5">
              <h2 className="text-[20px] font-semibold">最近事件</h2>
            </div>
            {events.length === 0 ? (
              <p className="px-6 py-8 text-[15px] text-[#6e6e73]">暂无事件。</p>
            ) : (
              <ul className="divide-y divide-black/5">
                {events.slice(0, 20).map((event) => (
                  <li
                    key={event.id}
                    className="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-[15px] font-medium">{event.title}</p>
                      <p className="text-[13px] text-[#86868b]">
                        {event.type}
                        {event.notes ? ` · ${event.notes}` : ""}
                      </p>
                    </div>
                    <p className="text-[12px] text-[#86868b]">
                      {new Date(event.at).toLocaleString("zh-CN", {
                        timeZone: "Asia/Shanghai",
                      })}
                      {typeof event.speakingSeconds === "number"
                        ? ` · ${event.speakingSeconds}s`
                        : ""}
                      {typeof event.score === "number"
                        ? ` · ${Math.round(event.score * 100)}%`
                        : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="text-[13px] leading-5 text-[#86868b]">
            真实能力曲线需要更长周期、双盲评分与标准化任务。这里只汇总你本机的练习行为，避免把 Demo 数据当成模型评估结果。
          </p>
        </div>
      </div>
    </div>
  )
}
