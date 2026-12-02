import { moderatorSystemPrompt } from "@/lib/roles"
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
  const mode =
    record.mode === "silent" || record.mode === "nudge" || record.mode === "intervene"
      ? record.mode
      : null
  const speaker =
    record.speaker === "ryu" || record.speaker === "partner" ? record.speaker : null
  const message =
    typeof record.message === "string" ? record.message.trim() : ""
  const card =
    typeof record.card === "string" ? record.card.trim() : ""

  if (!mode || !speaker || !message) {
    return Response.json(
      { error: "bad_request", message: "请求格式不对。" },
      { status: 400 },
    )
  }
  if (message.length > 2000) {
    return Response.json(
      { error: "bad_request", message: "这段超过 2000 字了。" },
      { status: 400 },
    )
  }

  const history = Array.isArray(record.history)
    ? record.history
        .filter(
          (item): item is { role: string; content: string } =>
            Boolean(item) &&
            typeof item === "object" &&
            typeof (item as { role?: unknown }).role === "string" &&
            typeof (item as { content?: unknown }).content === "string",
        )
        .slice(-16)
        .map((item) => `${item.role}: ${item.content.slice(0, 1200)}`)
        .join("\n")
    : ""

  const result = await chatCompletion(
    [
      { role: "system", content: moderatorSystemPrompt(mode) },
      {
        role: "user",
        content: [
          `Discussion card: ${card || "(open discussion)"}`,
          `Latest speaker: ${speaker}`,
          `Latest message: ${message}`,
          "Recent turns:",
          history || "(none)",
        ].join("\n"),
      },
    ],
    { temperature: 0.35 },
  )

  if (!result.ok) {
    return Response.json(
      { error: result.error, message: result.message },
      { status: result.status, headers: { "Cache-Control": "no-store" } },
    )
  }

  const data = parseJsonObject(result.content)
  if (!data || typeof data.shouldSpeak !== "boolean") {
    return Response.json(
      { error: "bad_response", message: "这次回复的格式不对，请再试一次。" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    )
  }

  const shouldSpeak = data.shouldSpeak
  const moderatorMessage = shouldSpeak ? optionalText(data.message, 420) : null
  if (shouldSpeak && !moderatorMessage) {
    return Response.json(
      { error: "bad_response", message: "这次回复的格式不对，请再试一次。" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    )
  }

  const target =
    data.target === "both" || data.target === "ryu" || data.target === "partner"
      ? data.target
      : shouldSpeak
        ? "both"
        : null

  return Response.json(
    {
      shouldSpeak,
      message: moderatorMessage,
      target,
      reason: optionalText(data.reason, 160) ?? "主持人观察中。",
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}
