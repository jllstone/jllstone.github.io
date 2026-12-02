import { currentEnv, readModelConfig } from "@/lib/llm"
import { UA } from "@/lib/ingest/web"

const MAX_BYTES = 4_500_000

export async function transcribeAudioUrl(audioUrl: string): Promise<{
  text: string
  method: string
}> {
  const config = readModelConfig(currentEnv())
  if (!config.apiKey) {
    throw new Error(
      "转录需要 OPENAI_API_KEY，并指向支持 /audio/transcriptions 的兼容端点。",
    )
  }

  const audio = await fetch(audioUrl, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(45_000),
    redirect: "follow",
  })
  if (!audio.ok) {
    throw new Error(`音频下载失败（HTTP ${audio.status}）。`)
  }

  const bytes = new Uint8Array(await audio.arrayBuffer())
  if (bytes.byteLength < 2000) {
    throw new Error("音频文件太小，可能不是有效媒体。")
  }
  if (bytes.byteLength > MAX_BYTES) {
    throw new Error(
      `音频超过 Demo 上限（${Math.round(MAX_BYTES / 1_000_000)}MB）。请换短集，或先用 shownotes 切片。`,
    )
  }

  const contentType = audio.headers.get("content-type") || "audio/mpeg"
  const filename = guessFilename(audioUrl, contentType)
  const form = new FormData()
  form.append(
    "file",
    new Blob([bytes], { type: contentType }),
    filename,
  )
  form.append(
    "model",
    process.env.OPENAI_TRANSCRIBE_MODEL?.trim() || "whisper-1",
  )
  form.append("response_format", "json")

  const response = await fetch(`${config.baseUrl}/audio/transcriptions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: form,
    signal: AbortSignal.timeout(90_000),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => "")
    console.error("transcribe failed", response.status, detail.slice(0, 200))
    throw new Error(
      "转录接口失败。请确认本机兼容端点支持 Whisper，或改用字幕/shownotes。",
    )
  }

  const payload = (await response.json()) as { text?: string }
  const text = payload.text?.replace(/\s+/g, " ").trim() || ""
  if (text.length < 40) {
    throw new Error("转录结果太短，换一集或改用字幕。")
  }

  return {
    text: text.slice(0, 12000),
    method: "whisper-compatible",
  }
}

function guessFilename(url: string, contentType: string) {
  try {
    const path = new URL(url).pathname
    const base = path.split("/").pop()
    if (base && /\.[a-z0-9]+$/i.test(base)) return base.slice(0, 80)
  } catch {
    // ignore
  }
  if (contentType.includes("mp4")) return "audio.m4a"
  if (contentType.includes("wav")) return "audio.wav"
  return "audio.mp3"
}
