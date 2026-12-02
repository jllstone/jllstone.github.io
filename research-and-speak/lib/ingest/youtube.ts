import { YoutubeTranscript } from "youtube-transcript"
import type { IngestResult, TranscriptCue } from "@/lib/ingest/types"

export function extractYoutubeId(url: string) {
  try {
    const parsed = new URL(url)
    if (parsed.hostname.includes("youtu.be")) {
      return parsed.pathname.replace(/^\//, "").slice(0, 20) || null
    }
    if (parsed.hostname.includes("youtube.com")) {
      const id = parsed.searchParams.get("v")
      if (id) return id
      const shorts = parsed.pathname.match(/\/(?:shorts|embed|live)\/([^/?]+)/)
      if (shorts?.[1]) return shorts[1]
    }
  } catch {
    return null
  }
  return null
}

export async function ingestYoutube(url: string): Promise<IngestResult> {
  const id = extractYoutubeId(url)
  if (!id) {
    throw new Error("不是可识别的 YouTube 链接。")
  }

  let rows: Awaited<ReturnType<typeof YoutubeTranscript.fetchTranscript>>
  try {
    rows = await YoutubeTranscript.fetchTranscript(id)
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error)
    if (/disabled|not available|unavailable/i.test(raw)) {
      throw new Error(
        "这个视频没有开放字幕（或字幕被关闭）。请换有字幕的视频，或把公开转录粘贴到下方再切片。",
      )
    }
    throw new Error("拉取 YouTube 字幕失败。请检查链接，或改用粘贴转录。")
  }

  const cues: TranscriptCue[] = rows.map((row) => ({
    text: row.text,
    offsetMs: Number(row.offset) || 0,
    durationMs: Number(row.duration) || 0,
  }))
  const text = cues
    .map((cue) => cue.text)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()

  if (text.length < 40) {
    throw new Error("这个视频没有可用字幕，或字幕太短。可改用粘贴转录，或换有字幕的视频。")
  }

  return {
    kind: "youtube",
    title: `YouTube ${id}`,
    url: `https://www.youtube.com/watch?v=${id}`,
    text: text.slice(0, 12000),
    method: "youtube-captions",
    cues,
    warning:
      "使用公开字幕做时间切片，不下载、不托管视频文件。若频道关闭字幕会失败。",
  }
}
