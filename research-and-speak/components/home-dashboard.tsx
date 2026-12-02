import Image from "next/image"
import Link from "next/link"
import { DemoBanner } from "@/components/demo-banner"
import { TodayLearnPanel } from "@/components/today-learn-panel"
import { buttonVariants } from "@/components/ui/button"
import {
  learners,
  materials,
  week,
  weeklyTasks,
} from "@/lib/content/week1-agents"
import { cn } from "@/lib/utils"

export function HomeDashboard() {
  const accepted = materials.filter((item) => item.status === "accepted").length
  const candidates = materials.filter((item) => item.status === "candidate").length

  return (
    <div>
      <DemoBanner />

      <section className="relative isolate overflow-hidden bg-[#f5f5f7]">
        <div className="pointer-events-none absolute inset-0">
          <Image
            src="/hero.jpg"
            alt=""
            fill
            priority
            className="hero-drift object-cover object-center opacity-90"
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(245,245,247,0.55)_0%,rgba(245,245,247,0.78)_42%,rgba(245,245,247,0.96)_100%)]" />
        </div>

        <div className="apple-container relative flex min-h-[78vh] flex-col items-center justify-center py-20 text-center sm:min-h-[88vh] sm:py-28">
          <p className="reveal text-[14px] font-semibold tracking-[-0.01em] text-[#1d1d1f]">
            Research & Speak
          </p>
          <h1 className="reveal reveal-delay-1 apple-display mt-4 max-w-[920px] text-[#1d1d1f]">
            Learn AI.
            <br />
            Speak with confidence.
          </h1>
          <p className="reveal reveal-delay-2 apple-body mx-auto mt-6 max-w-[560px]">
            每天约 25 分钟：用 AI Agents 话题练会开口说的英语。不是背单词，是结束时能说出 3 句完整观点。
          </p>
          <div className="reveal reveal-delay-3 mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/listen"
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-11 rounded-full px-5 text-[15px]",
              )}
            >
              开始今天的 25 分钟
            </Link>
            <Link
              href="/pack"
              className={cn(
                buttonVariants({ variant: "secondary", size: "lg" }),
                "h-11 rounded-full px-5 text-[15px]",
              )}
            >
              先看本周材料
            </Link>
          </div>
        </div>
      </section>

      <TodayLearnPanel />

      <section className="bg-[#f5f5f7] py-20 sm:py-28">
        <div className="apple-container text-center">
          <p className="text-[14px] font-semibold text-[#1d1d1f]">{week.weekLabel}</p>
          <h2 className="apple-title mx-auto mt-3 max-w-[820px]">{week.title}</h2>
          <p className="apple-body mx-auto mt-5 max-w-[620px]">{week.summary}</p>
          <p className="mx-auto mt-8 max-w-[640px] text-[14px] leading-6 text-[#86868b]">
            {week.northStar}
          </p>
        </div>
      </section>

      <section className="bg-white py-20 sm:py-28">
        <div className="apple-container">
          <div className="mx-auto max-w-[720px] text-center">
            <h2 className="apple-title">同一主题，两条路径</h2>
            <p className="apple-body mt-4">
              Same Topic, Different Learning Paths, Shared Discussion.
            </p>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-2">
            <article className="rounded-[28px] bg-[#f5f5f7] px-7 py-8">
              <p className="text-[12px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
                {learners.ryu.track}
              </p>
              <h3 className="mt-3 text-[28px] font-semibold tracking-[-0.02em]">
                {learners.ryu.name}
              </h3>
              <p className="mt-3 text-[15px] leading-6 text-[#6e6e73]">
                {learners.ryu.focus}
              </p>
            </article>
            <article className="rounded-[28px] bg-[#f5f5f7] px-7 py-8">
              <p className="text-[12px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
                {learners.partner.track}
              </p>
              <h3 className="mt-3 text-[28px] font-semibold tracking-[-0.02em]">
                {learners.partner.name}
              </h3>
              <p className="mt-3 text-[15px] leading-6 text-[#6e6e73]">
                {learners.partner.focus}
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="bg-[#f5f5f7] py-20 sm:py-28">
        <div className="apple-container">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-[560px]">
              <h2 className="apple-title">整周闭环（熟悉后）</h2>
              <p className="apple-body mt-4">
                材料 {accepted} 份已接受，{candidates} 份候选。每一步都对应「练完能说什么」，不是功能清单。
              </p>
            </div>
            <Link href="/pack" className="apple-link text-[15px]">
              查看内容包 →
            </Link>
          </div>

          <ol className="mt-12 divide-y divide-black/10 border-y border-black/10">
            {weeklyTasks.map((task, index) => (
              <li
                key={task.id}
                className="flex flex-col gap-4 py-7 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex gap-5">
                  <span className="w-8 shrink-0 text-[15px] font-semibold text-[#86868b]">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <p className="text-[19px] font-semibold tracking-[-0.015em]">
                      {task.title}
                    </p>
                    <p className="mt-1 text-[15px] leading-6 text-[#6e6e73]">
                      {task.detail}
                    </p>
                  </div>
                </div>
                <Link
                  href={task.href}
                  className={cn(
                    buttonVariants({ variant: "secondary", size: "sm" }),
                    "h-9 rounded-full px-4",
                  )}
                >
                  进入
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-[#1d1d1f] py-20 text-white sm:py-24">
        <div className="apple-container max-w-[720px] text-center">
          <h2 className="text-[32px] leading-tight font-semibold tracking-[-0.03em] sm:text-[40px]">
            从搜材料到跟读，闭环可跑。
          </h2>
          <p className="mt-5 text-[17px] leading-7 text-[#a1a1a6]">
            切片台可搜网、导入 YouTube 字幕/播客 shownotes 并切片进听力页。口语与讨论已接麦克风。
            登录与数据库仍不做；音视频原片不托管。
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/lab"
              className={cn(
                buttonVariants({ variant: "secondary", size: "sm" }),
                "h-9 rounded-full px-4 bg-white text-[#1d1d1f] hover:bg-white/90",
              )}
            >
              Voice Lab
            </Link>
            <Link
              href="/pipeline"
              className={cn(
                buttonVariants({ variant: "secondary", size: "sm" }),
                "h-9 rounded-full px-4 bg-white/10 text-white hover:bg-white/15",
              )}
            >
              内容切片
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
