import { extractYoutubeId, ingestYoutube } from "@/lib/ingest/youtube"
import { ingestGenericUrl } from "@/lib/ingest/web"
import { ingestWithLocalAsr } from "@/lib/ingest/local-asr"
import { transcribeAudioUrl } from "@/lib/ingest/transcribe"
import type { IngestResult } from "@/lib/ingest/types"

export async function ingestUrl(
  url: string,
  options: {
    transcribe?: boolean
    audioUrl?: string | null
    localAsr?: boolean
  } = {},
): Promise<IngestResult> {
  const trimmed = url.trim()
  if (!/^https?:\/\//i.test(trimmed)) {
    throw new Error("请提供以 http(s) 开头的链接。")
  }

  if (options.localAsr) {
    return ingestWithLocalAsr(trimmed)
  }

  if (extractYoutubeId(trimmed)) {
    return ingestYoutube(trimmed)
  }

  if (options.audioUrl && options.transcribe) {
    try {
      const audio = await transcribeAudioUrl(options.audioUrl)
      return {
        kind: "audio",
        title: "Podcast / audio transcript",
        url: trimmed,
        text: audio.text,
        method: audio.method,
        audioUrl: options.audioUrl,
        warning: "音频经兼容 Whisper 接口转录；Demo 限制文件大小。",
      }
    } catch (error) {
      const fallback = await ingestGenericUrl(trimmed)
      return {
        ...fallback,
        audioUrl: options.audioUrl,
        warning: `${error instanceof Error ? error.message : "转录失败"}；已回退到页面/RSS 文字。`,
      }
    }
  }

  if (/\.(mp3|m4a|wav|ogg)(\?|$)/i.test(trimmed) && options.transcribe !== false) {
    const audio = await transcribeAudioUrl(trimmed)
    return {
      kind: "audio",
      title: "Audio transcript",
      url: trimmed,
      text: audio.text,
      method: audio.method,
      audioUrl: trimmed,
      warning: "直链音频已转录。",
    }
  }

  const page = await ingestGenericUrl(trimmed)
  if (page.audioUrl && options.transcribe) {
    try {
      const audio = await transcribeAudioUrl(page.audioUrl)
      return {
        ...page,
        kind: "podcast",
        text: `${audio.text}\n\n---\nShownotes:\n${page.text}`.slice(0, 12000),
        method: `${audio.method}+${page.method}`,
        warning: "音频转录 + shownotes 合并。",
      }
    } catch (error) {
      return {
        ...page,
        warning: `${error instanceof Error ? error.message : "转录失败"}；保留 shownotes。`,
      }
    }
  }

  return page
}
