import { coachSystemPrompt } from "@/lib/roles"
import { chatCompletion, optionalText, parseJsonObject } from "@/lib/llm"

const MAX_CHARS = 2000

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return jsonError(400, "bad_request", "请求格式不对。")
  }

  const parsed = parseBody(body)
  if (!parsed.ok) return jsonError(400, "bad_request", parsed.message)

  const result = await chatCompletion(
    [
      {
        role: "system",
        content: coachSystemPrompt(parsed.task),
      },
      ...parsed.history,
      { role: "user", content: parsed.message },
    ],
    { temperature: 0.45 },
  )

  if (!result.ok) {
    return jsonError(result.status, result.error, result.message)
  }

  const data = parseJsonObject(result.content)
  const reply = optionalText(data?.reply, 800)
  if (!reply) {
    return jsonError(502, "bad_response", "这次回复的格式不对，请再试一次。")
  }

  return Response.json(
    {
      reply,
      notes: optionalText(data?.notes, 280),
      alternative: optionalText(data?.alternative, 320),
      scaffoldNext: optionalText(data?.scaffoldNext, 180),
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}

function parseBody(body: unknown) {
  if (!body || typeof body !== "object") {
    return { ok: false as const, message: "请求格式不对。" }
  }
  const record = body as Record<string, unknown>
  if (typeof record.message !== "string" || !record.message.trim()) {
    return { ok: false as const, message: "请先写一段英语。" }
  }
  if (record.message.trim().length > MAX_CHARS) {
    return { ok: false as const, message: "这段超过 2000 字了，缩短后再发。" }
  }
  if (!record.task || typeof record.task !== "object") {
    return { ok: false as const, message: "请求格式不对。" }
  }
  const task = record.task as Record<string, unknown>
  if (
    typeof task.title !== "string" ||
    typeof task.prompt !== "string" ||
    (task.track !== "research" &&
      task.track !== "engineering" &&
      task.track !== "both")
  ) {
    return { ok: false as const, message: "请求格式不对。" }
  }

  const history = Array.isArray(record.history)
    ? record.history
        .filter(
          (item): item is { role: "user" | "assistant"; content: string } =>
            Boolean(item) &&
            typeof item === "object" &&
            ((item as { role?: unknown }).role === "user" ||
              (item as { role?: unknown }).role === "assistant") &&
            typeof (item as { content?: unknown }).content === "string",
        )
        .slice(-12)
        .map((item) => ({
          role: item.role,
          content: item.content.slice(0, MAX_CHARS),
        }))
    : []

  return {
    ok: true as const,
    message: record.message.trim(),
    history,
    task: {
      track: task.track as "research" | "engineering" | "both",
      taskTitle: task.title,
      taskPrompt: task.prompt,
      scaffolds: Array.isArray(task.scaffolds)
        ? task.scaffolds.filter((x): x is string => typeof x === "string").slice(0, 6)
        : [],
      keywords: Array.isArray(task.keywords)
        ? task.keywords.filter((x): x is string => typeof x === "string").slice(0, 12)
        : [],
    },
  }
}

function jsonError(
  status: number,
  error: string,
  message: string,
) {
  return Response.json(
    { error, message },
    { status, headers: { "Cache-Control": "no-store" } },
  )
}
