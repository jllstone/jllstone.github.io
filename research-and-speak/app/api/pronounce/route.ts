import { pronunciationSystemPrompt } from "@/lib/roles"
import { chatCompletion, optionalText, parseJsonObject } from "@/lib/llm"
import { lexicalOverlap, missingKeywords, scoreBand } from "@/lib/voice/scoring"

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
  const target = typeof record.target === "string" ? record.target.trim() : ""
  const hypothesis =
    typeof record.hypothesis === "string" ? record.hypothesis.trim() : ""
  const keywords = Array.isArray(record.keywords)
    ? record.keywords.filter((item): item is string => typeof item === "string")
    : []

  if (!target || !hypothesis) {
    return Response.json(
      { error: "bad_request", message: "需要目标句和识别结果。" },
      { status: 400 },
    )
  }

  const overlap = lexicalOverlap(target, hypothesis)
  const band = scoreBand(overlap)
  const missing = missingKeywords(keywords, hypothesis)

  const result = await chatCompletion(
    [
      { role: "system", content: pronunciationSystemPrompt() },
      {
        role: "user",
        content: [
          `Target: ${target}`,
          `ASR hypothesis: ${hypothesis}`,
          `Lexical overlap: ${overlap.toFixed(3)}`,
          `Missing keywords: ${missing.join(", ") || "(none)"}`,
        ].join("\n"),
      },
    ],
    { temperature: 0.3 },
  )

  if (!result.ok) {
    return Response.json(
      {
        error: result.error,
        message: result.message,
        overlap,
        band,
        missing,
      },
      { status: result.status, headers: { "Cache-Control": "no-store" } },
    )
  }

  const data = parseJsonObject(result.content)
  return Response.json(
    {
      overlap,
      band,
      missing,
      feedbackZh:
        optionalText(data?.feedbackZh, 280) ??
        "只能根据识别文本判断，不能听到真实发音。",
      tipsZh:
        optionalText(data?.tipsZh, 220) ??
        "先把目标句听两遍，再慢速跟读关键词。",
      rephrase: optionalText(data?.rephrase, 320),
      suspectedIssues: Array.isArray(data?.suspectedIssues)
        ? data.suspectedIssues
            .filter((item): item is string => typeof item === "string")
            .slice(0, 6)
        : [],
      disclaimer:
        "本评分基于浏览器 ASR 文本与目标句对比，不是实验室级发音模型。",
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}
