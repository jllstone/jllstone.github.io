import { sliceTextLocally } from "@/lib/ingest/local-slice"
import { pipelineSystemPrompt } from "@/lib/roles"
import {
  chatCompletion,
  isConfigured,
  optionalText,
  parseJsonObject,
} from "@/lib/llm"

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json(
      { error: "bad_request", message: "请求格式不对。" },
      { status: 400 },
    )
  }

  const record = body as Record<string, unknown>
  const title = typeof record.title === "string" ? record.title.trim() : ""
  const source = typeof record.source === "string" ? record.source.trim() : ""
  const text = typeof record.text === "string" ? record.text.trim() : ""

  if (!text || text.length < 40) {
    return Response.json(
      { error: "bad_request", message: "请粘贴更完整的英文笔记或转录（至少约 40 字）。" },
      { status: 400 },
    )
  }
  if (text.length > 12000) {
    return Response.json(
      { error: "bad_request", message: "文本太长，先剪到 12000 字以内。" },
      { status: 400 },
    )
  }

  if (!isConfigured()) {
    const segments = sliceTextLocally(text, { title: title || "Practice" })
    if (segments.length === 0) {
      return Response.json(
        { error: "bad_request", message: "文本太短，切不出练习段。" },
        { status: 400 },
      )
    }
    return Response.json(
      {
        segments,
        mode: "local",
        message:
          "当前未配置模型密钥，已用本地规则切片。配置 OPENAI_API_KEY 后可得到更好的跟读段。",
      },
      { headers: { "Cache-Control": "no-store" } },
    )
  }

  const result = await chatCompletion(
    [
      { role: "system", content: pipelineSystemPrompt() },
      {
        role: "user",
        content: [
          `Title: ${title || "Untitled source"}`,
          `Source: ${source || "pasted notes"}`,
          "Material:",
          text,
        ].join("\n"),
      },
    ],
    { temperature: 0.35 },
  )

  if (!result.ok) {
    const fallback = sliceTextLocally(text, { title: title || "Practice" })
    if (fallback.length > 0) {
      return Response.json(
        {
          segments: fallback,
          mode: "local-fallback",
          message: `${result.message} 已回退到本地规则切片。`,
        },
        { headers: { "Cache-Control": "no-store" } },
      )
    }
    return Response.json(
      { error: result.error, message: result.message },
      { status: result.status, headers: { "Cache-Control": "no-store" } },
    )
  }

  const data = parseJsonObject(result.content)
  const segments = Array.isArray(data?.segments) ? data.segments : []
  const cleaned = segments
    .map((item) => {
      if (!item || typeof item !== "object") return null
      const row = item as Record<string, unknown>
      const segText = optionalText(row.text, 600)
      const segTitle = optionalText(row.title, 120)
      if (!segText || !segTitle) return null
      const level =
        row.level === "A2" || row.level === "B1" || row.level === "B2"
          ? row.level
          : "B1"
      return {
        title: segTitle,
        text: segText,
        level,
        focus: Array.isArray(row.focus)
          ? row.focus.filter((x): x is string => typeof x === "string").slice(0, 6)
          : [],
        shadowTip:
          optionalText(row.shadowTip, 160) ?? "先听整句，再按意群跟读。",
      }
    })
    .filter(Boolean)

  if (cleaned.length === 0) {
    const fallback = sliceTextLocally(text, { title: title || "Practice" })
    if (fallback.length > 0) {
      return Response.json(
        {
          segments: fallback,
          mode: "local-fallback",
          message: "模型没有抽出可用片段，已用本地规则切片。",
        },
        { headers: { "Cache-Control": "no-store" } },
      )
    }
    return Response.json(
      { error: "bad_response", message: "没有抽出可用片段，请换一段更清楚的英文材料。" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    )
  }

  return Response.json(
    { segments: cleaned, mode: "model" },
    { headers: { "Cache-Control": "no-store" } },
  )
}
