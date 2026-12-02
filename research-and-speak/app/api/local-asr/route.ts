import { connection } from "next/server"
import { getLocalAsrStatus, ingestWithLocalAsr } from "@/lib/ingest/local-asr"
import { sliceCuesByTime } from "@/lib/ingest/slice-cues"
import { sliceTextLocally } from "@/lib/ingest/local-slice"

export async function GET() {
  await connection()
  return Response.json(getLocalAsrStatus(), {
    headers: { "Cache-Control": "no-store" },
  })
}

export async function POST(request: Request) {
  await connection()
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
  const url = typeof record.url === "string" ? record.url.trim() : ""
  if (!url) {
    return Response.json(
      { error: "bad_request", message: "缺少 url。" },
      { status: 400 },
    )
  }

  try {
    const ingested = await ingestWithLocalAsr(url)
    const cueSlices =
      ingested.cues && ingested.cues.length > 0
        ? sliceCuesByTime(ingested.cues)
        : sliceTextLocally(ingested.text, { title: ingested.title })

    return Response.json(
      {
        ...ingested,
        cueSlices,
        localAsr: getLocalAsrStatus(),
      },
      { headers: { "Cache-Control": "no-store" } },
    )
  } catch (error) {
    return Response.json(
      {
        error: "local_asr_failed",
        message:
          error instanceof Error ? error.message : "本地 ASR 失败。",
        localAsr: getLocalAsrStatus(),
      },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    )
  }
}
