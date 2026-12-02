import { tutorSystemPrompt } from "@/lib/roles"
import { chatCompletion, optionalText, parseJsonObject } from "@/lib/llm"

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
  const question =
    typeof record.question === "string" ? record.question.trim() : ""
  if (!question) {
    return Response.json(
      { error: "bad_request", message: "请先写下你的问题。" },
      { status: 400 },
    )
  }
  if (question.length > 1500) {
    return Response.json(
      { error: "bad_request", message: "问题太长了，缩短后再问。" },
      { status: 400 },
    )
  }

  const result = await chatCompletion(
    [
      { role: "system", content: tutorSystemPrompt() },
      { role: "user", content: question },
    ],
    { temperature: 0.3, timeoutMs: 120_000 },
  )
  if (!result.ok) {
    return Response.json(
      { error: result.error, message: result.message },
      { status: result.status, headers: { "Cache-Control": "no-store" } },
    )
  }

  const data = parseJsonObject(result.content)
  const answer = optionalText(data?.answer, 1200)
  if (!answer) {
    return Response.json(
      { error: "bad_response", message: "这次回复的格式不对，请再试一次。" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    )
  }

  const claimType =
    data?.claimType === "Research Finding" ||
    data?.claimType === "Expert Opinion" ||
    data?.claimType === "Our Inference"
      ? data.claimType
      : null

  return Response.json(
    {
      answer,
      chineseNote: optionalText(data?.chineseNote, 280),
      followUp: optionalText(data?.followUp, 220),
      claimType,
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}
