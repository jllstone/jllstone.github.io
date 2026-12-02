export type RoomSpeaker = "ryu" | "partner"

export type RoomMessage = {
  id: string
  speaker: RoomSpeaker | "moderator"
  text: string
  at: string
  via: "text" | "voice"
}

type RoomState = {
  id: string
  updatedAt: number
  mode: "silent" | "nudge" | "intervene"
  card: string
  messages: RoomMessage[]
}

const rooms = new Map<string, RoomState>()
const TTL_MS = 1000 * 60 * 60 * 6

function sweep() {
  const now = Date.now()
  for (const [id, room] of rooms) {
    if (now - room.updatedAt > TTL_MS) rooms.delete(id)
  }
}

export function getRoom(id: string) {
  sweep()
  return rooms.get(id) ?? null
}

export function upsertRoom(
  id: string,
  patch: Partial<Omit<RoomState, "id" | "updatedAt">> & {
    append?: RoomMessage
  },
) {
  sweep()
  const current =
    rooms.get(id) ??
    ({
      id,
      updatedAt: Date.now(),
      mode: "nudge",
      card: "",
      messages: [],
    } satisfies RoomState)

  const next: RoomState = {
    ...current,
    mode: patch.mode ?? current.mode,
    card: patch.card ?? current.card,
    messages: patch.messages ?? current.messages,
    updatedAt: Date.now(),
  }
  if (patch.append) {
    next.messages = [...next.messages, patch.append].slice(-40)
  }
  rooms.set(id, next)
  return next
}
