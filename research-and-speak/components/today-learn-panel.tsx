import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { beginnerPath, todayOutcome } from "@/lib/content/beginner-path"
import { cn } from "@/lib/utils"

export function TodayLearnPanel() {
  return (
    <section className="bg-white py-16 sm:py-20">
      <div className="apple-container">
        <div className="mx-auto max-w-[720px] text-center">
          <p className="text-[12px] font-semibold tracking-[0.08em] text-[#86868b] uppercase">
            第一次来？先走这条路
          </p>
          <h2 className="apple-title mt-3">{todayOutcome.headline}</h2>
          <p className="apple-body mt-4">{todayOutcome.promise}</p>
        </div>

        <div className="mx-auto mt-8 max-w-[720px] rounded-[28px] bg-[#f5f5f7] p-6 sm:p-8">
          <p className="text-[13px] font-semibold tracking-[0.06em] text-[#86868b] uppercase">
            今天结束时你能说
          </p>
          <ul className="mt-4 space-y-3">
            {todayOutcome.sentences.map((sentence) => (
              <li
                key={sentence}
                lang="en"
                className="rounded-2xl bg-white px-4 py-3 text-[15px] leading-7 text-[#1d1d1f]"
              >
                {sentence}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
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
              href="/study"
              className={cn(
                buttonVariants({ variant: "secondary", size: "lg" }),
                "h-11 rounded-full px-5 text-[15px]",
              )}
            >
              先看精读提纲
            </Link>
          </div>
        </div>

        <ol className="mx-auto mt-10 max-w-[820px] divide-y divide-black/10 border-y border-black/10">
          {beginnerPath.map((step, index) => (
            <li
              key={step.id}
              className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex gap-4">
                <span className="w-10 shrink-0 text-[14px] font-semibold text-[#86868b]">
                  {String(index + 1).padStart(2, "0")}
                  <span className="mt-1 block text-[11px] font-medium normal-case tracking-normal">
                    {step.minutes} 分
                  </span>
                </span>
                <div>
                  <p className="text-[18px] font-semibold tracking-[-0.015em]">
                    {step.title}
                  </p>
                  <p className="mt-1 text-[14px] leading-6 text-[#6e6e73]">
                    学：{step.learn}
                  </p>
                  <p className="mt-1 text-[14px] leading-6 text-[#6e6e73]">
                    练：{step.practice}
                  </p>
                  <p lang="en" className="mt-2 text-[14px] leading-6 text-[#1d1d1f]/90">
                    练完能说：{step.canSay}
                  </p>
                </div>
              </div>
              <Link
                href={step.href}
                className={cn(
                  buttonVariants({ variant: "secondary", size: "sm" }),
                  "h-9 shrink-0 rounded-full px-4",
                )}
              >
                {step.cta}
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
