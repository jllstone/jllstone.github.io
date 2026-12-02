import { getRoom, upsertRoom, type RoomMessage } from "@/lib/room-store"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")?.trim()
  if (!id) {
    return Response.json(
      { error: "bad_request", message: "缺少房间 id。" },
      { status: 400 },
    )
  }
  const room = getRoom(id) ?? upsertRoom(id, {})
  return Response.json(room, { headers: { "Cache-Control": "no-store" } })
}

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
  const id = typeof record.id === "string" ? record.id.trim() : ""
  if (!id) {
    return Response.json(
      { error: "bad_request", message: "缺少房间 id。" },
      { status: 400 },
    )
  }

  const mode =
    record.mode === "silent" ||
    record.mode === "nudge" ||
    record.mode === "intervene"
      ? record.mode
      : undefined
  const card = typeof record.card === "string" ? record.card : undefined

  let append: RoomMessage | undefined
  if (record.message && typeof record.message === "object") {
    const message = record.message as Record<string, unknown>
    const speaker =
      message.speaker === "ryu" ||
      message.speaker === "partner" ||
      message.speaker === "moderator"
        ? message.speaker
        : null
    const text = typeof message.text === "string" ? message.text.trim() : ""
    const via = message.via === "voice" ? "voice" : "text"
    if (speaker && text) {
      append = {
        id: crypto.randomUUID(),
        speaker,
        text: text.slice(0, 2000),
        at: new Date().toISOString(),
        via,
      }
    }
  }

  const room = upsertRoom(id, {
    mode,
    card,
    append,
    messages: Array.isArray(record.messages)
      ? (record.messages as RoomMessage[]).slice(-40)
      : undefined,
  })

  return Response.json(room, { headers: { "Cache-Control": "no-store" } })
}
