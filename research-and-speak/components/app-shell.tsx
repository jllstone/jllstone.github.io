"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

const links = [
  { href: "/", label: "本周" },
  { href: "/pack", label: "内容包" },
  { href: "/study", label: "学习台" },
  { href: "/listen", label: "听力" },
  { href: "/speak", label: "口语室" },
  { href: "/discuss", label: "讨论室" },
  { href: "/pipeline", label: "切片" },
  { href: "/growth", label: "曲线" },
  { href: "/lab", label: "语音Lab" },
  { href: "/reflect", label: "复盘" },
]

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isHome = pathname === "/"

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-black/5 bg-white/72 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[980px] flex-col gap-2 px-5 py-2.5 sm:h-12 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-6 sm:py-0">
          <Link
            href="/"
            className="shrink-0 text-[12px] font-semibold tracking-[-0.01em] text-[#1d1d1f] sm:text-[13px]"
          >
            Research&nbsp;&amp;&nbsp;Speak
          </Link>
          <nav className="flex flex-wrap items-center gap-1 sm:justify-end">
            {links.map((link) => {
              const active =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href)
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[12px] whitespace-nowrap transition-colors sm:px-3 sm:text-[13px]",
                    active
                      ? "bg-[#1d1d1f] text-white"
                      : "text-[#1d1d1f]/80 hover:bg-black/5 hover:text-[#1d1d1f]",
                  )}
                >
                  {link.label}
                </Link>
              )
            })}
          </nav>
        </div>
      </header>
      <main className={cn(isHome ? "" : "pb-20 pt-10 sm:pt-14")}>{children}</main>
    </div>
  )
}
