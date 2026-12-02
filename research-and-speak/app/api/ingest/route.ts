import { ingestUrl } from "@/lib/ingest/ingest-url"
import { sliceTextLocally } from "@/lib/ingest/local-slice"
import { sliceCuesByTime } from "@/lib/ingest/slice-cues"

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
  const url = typeof record.url === "string" ? record.url.trim() : ""
  const audioUrl =
    typeof record.audioUrl === "string" ? record.audioUrl.trim() : null
  const transcribe = record.transcribe === true
  const localAsr = record.localAsr === true

  if (!url) {
    return Response.json(
      { error: "bad_request", message: "缺少 url。" },
      { status: 400 },
    )
  }

  try {
    const ingested = await ingestUrl(url, { transcribe, audioUrl, localAsr })
    const cueSlices =
      ingested.cues && ingested.cues.length > 0
        ? sliceCuesByTime(ingested.cues)
        : sliceTextLocally(ingested.text, { title: ingested.title })

    return Response.json(
      {
        ...ingested,
        cueSlices,
      },
      { headers: { "Cache-Control": "no-store" } },
    )
  } catch (error) {
    return Response.json(
      {
        error: "ingest_failed",
        message:
          error instanceof Error ? error.message : "导入失败，请换链接或粘贴文本。",
      },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    )
  }
}
