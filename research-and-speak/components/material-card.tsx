import { Button, buttonVariants } from "@/components/ui/button"
import {
  scoreTotal,
  type Material,
  type MaterialStatus,
} from "@/lib/content/week1-agents"
import { cn } from "@/lib/utils"

const typeLabel: Record<Material["type"], string> = {
  paper: "论文",
  engineering: "工程文章",
  talk: "技术演讲",
  podcast: "播客",
  launch: "产品发布",
}

const statusLabel: Record<MaterialStatus, string> = {
  accepted: "已接受",
  candidate: "候选",
  replaced: "已替换",
  deferred: "暂存",
}

export function MaterialCard({
  material,
  onStatus,
}: {
  material: Material
  onStatus?: (status: MaterialStatus) => void
}) {
  const total = scoreTotal(material)

  return (
    <article className="rounded-[28px] bg-[#f5f5f7] p-7 transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_40px_rgba(0,0,0,0.06)]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-semibold tracking-[0.04em] text-[#86868b] uppercase">
        <span>{typeLabel[material.type]}</span>
        <span>·</span>
        <span>{statusLabel[material.status]}</span>
        <span>·</span>
        <span>{material.shared ? "共同材料" : "个性化候选"}</span>
        <span>·</span>
        <span>{total}/100</span>
      </div>
      <h3 className="mt-4 text-[24px] leading-tight font-semibold tracking-[-0.02em] text-[#1d1d1f]">
        {material.title}
      </h3>
      <p className="mt-2 text-[15px] text-[#6e6e73]">{material.subtitle}</p>
      <p className="mt-5 text-[15px] leading-6 text-[#1d1d1f]/85">{material.why}</p>
      <dl className="mt-5 grid gap-2 text-[13px] text-[#6e6e73] sm:grid-cols-2">
        <div>作者 / 来源：{material.authors}</div>
        <div>时间：{material.published}</div>
        <div>预计时长：{material.duration}</div>
        <div>难度：{material.difficulty}</div>
      </dl>
      <p className="mt-5 text-[14px] leading-6 text-[#6e6e73]">
        语言训练价值：{material.languageValue}
      </p>
      <p className="mt-2 text-[14px] leading-6 text-[#86868b]">{material.caveats}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <a
          href={material.url}
          target="_blank"
          rel="noreferrer"
          className={cn(
            buttonVariants({ variant: "default", size: "sm" }),
            "h-9 rounded-full px-4",
          )}
        >
          打开原始来源
        </a>
        {onStatus ? (
          <>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-9 rounded-full px-4"
              onClick={() => onStatus("accepted")}
            >
              接受
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-9 rounded-full px-4"
              onClick={() => onStatus("deferred")}
            >
              暂存
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9 rounded-full px-4"
              onClick={() => onStatus("replaced")}
            >
              先不用
            </Button>
          </>
        ) : null}
      </div>
    </article>
  )
}
