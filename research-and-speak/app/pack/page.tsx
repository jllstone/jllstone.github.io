"use client"

import { useState } from "react"
import { CatalogBrowser } from "@/components/catalog-browser"
import { DemoBanner } from "@/components/demo-banner"
import { MaterialCard } from "@/components/material-card"
import { PageHeader } from "@/components/page-header"
import { readJson, writeJson } from "@/lib/browser-storage"
import {
  materials as seedMaterials,
  type Material,
  type MaterialStatus,
} from "@/lib/content/week1-agents"

const STORAGE_KEY = "rs-week1-pack-status-v1"

function loadMaterials(): Material[] {
  const saved = readJson<Record<string, MaterialStatus>>(STORAGE_KEY, {})
  return seedMaterials.map((item) =>
    saved[item.id] ? { ...item, status: saved[item.id]! } : item,
  )
}

export default function PackPage() {
  const [items, setItems] = useState<Material[]>(loadMaterials)

  function updateStatus(id: string, status: MaterialStatus) {
    setItems((current) => {
      const next = current.map((item) =>
        item.id === id ? { ...item, status } : item,
      )
      writeJson(
        STORAGE_KEY,
        Object.fromEntries(next.map((item) => [item.id, item.status])),
      )
      return next
    })
  }

  return (
    <div>
      <DemoBanner />
      <div className="pt-10 sm:pt-4">
        <PageHeader
          eyebrow="Content Curation"
          title="本周内容包"
          description="Week 1 策展材料保留在上；下方是已核验官方学习资料目录，可按类型发现论文、工程文、讲座与播客。"
        />
        <div className="apple-container grid gap-5 lg:grid-cols-2">
          {items.map((item) => (
            <MaterialCard
              key={item.id}
              material={item}
              onStatus={(status) => updateStatus(item.id, status)}
            />
          ))}
        </div>

        <div className="apple-container mt-8 mb-8">
          <CatalogBrowser
            title="可发现官方资料"
            description="论文 / 工程文 / 讲座 / 播客。只用 official_url 与 embed_url；已收录的 Week 1 四条保留在目录中。点击视频可 iframe 播放，官方章节仅追加 ?start=。"
          />
        </div>
      </div>
    </div>
  )
}
