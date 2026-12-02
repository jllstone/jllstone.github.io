import { prepareSpeechText } from "@/lib/voice/browser-speech"
import {
  getCachedTts,
  setCachedTts,
  ttsCacheKey,
} from "@/lib/voice/tts-cache"

export type TtsProviderId = "boson" | "openai_compat"

export type TtsProviderStatus = {
  id: TtsProviderId
  label: string
  configured: boolean
  model: string | null
  baseUrlHost: string | null
  voices: string[]
  notesZh: string
}

const BOSON_PRESET_VOICES = [
  "mary",
  "adam",
  "erik",
  "lindsey",
  "zoe",
  "becky",
  "celine",
  "jonah",
  "alex",
  "ruskin",
  "murdock",
  "louise",
] as const

/** Classic OpenAI /audio/speech voices (need tts-1 / gpt-4o-mini-tts channel). */
const OPENAI_CLASSIC_VOICES = [
  "alloy",
  "echo",
  "fable",
  "onyx",
  "nova",
  "shimmer",
  "coral",
  "sage",
] as const

/** Verified on llm.azopenai.com with qwen-audio-3.1-tts-flash. */
const QWEN_FLASH_VOICES = ["longanhuan_v3.1"] as const

function voicesForOpenAiModel(model: string) {
  const lower = model.toLowerCase()
  if (lower.includes("qwen") || lower.includes("cosyvoice")) {
    return [...QWEN_FLASH_VOICES]
  }
  return [...OPENAI_CLASSIC_VOICES]
}

function defaultVoiceForOpenAiModel(model: string) {
  return voicesForOpenAiModel(model)[0] || "alloy"
}

/** AI / product terms that Web Speech and many TTS stacks misread. */
const PRONUNCIATION_DICTIONARY = [
  { text: "ReAct", pronunciation: "ree act" },
  { text: "LLM", pronunciation: "L L M" },
  { text: "LLMs", pronunciation: "L L M s" },
  { text: "API", pronunciation: "A P I" },
  { text: "APIs", pronunciation: "A P I s" },
  { text: "RAG", pronunciation: "R A G" },
  { text: "MCP", pronunciation: "M C P" },
  { text: "YC", pronunciation: "Y C" },
]

function nonempty(value: string | undefined, fallback: string) {
  const trimmed = value?.trim()
  return trimmed ? trimmed : fallback
}

function safeHost(url: string) {
  try {
    return new URL(url).host
  } catch {
    return null
  }
}

export function listTtsProviders(): TtsProviderStatus[] {
  const bosonKey = process.env.BOSON_API_KEY?.trim() ?? ""
  const bosonModel = nonempty(
    process.env.BOSON_TTS_MODEL,
    "higgs-tts-3.1",
  )
  const openaiKey = process.env.OPENAI_API_KEY?.trim() ?? ""
  const openaiBase = nonempty(
    process.env.OPENAI_TTS_BASE_URL,
    process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
  ).replace(/\/+$/, "")
  // Default to the Qwen flash TTS that is available on llm.azopenai.com.
  const openaiModel = nonempty(
    process.env.OPENAI_TTS_MODEL,
    "qwen-audio-3.1-tts-flash",
  )
  // Enabled by default when an API key exists; set OPENAI_TTS_ENABLED=false to opt out.
  const openaiEnabled =
    Boolean(openaiKey) &&
    process.env.OPENAI_TTS_ENABLED !== "0" &&
    process.env.OPENAI_TTS_ENABLED !== "false"

  return [
    {
      id: "boson",
      label: "Boson Higgs TTS（李沐团队 / Boson AI）",
      configured: Boolean(bosonKey),
      model: bosonKey ? bosonModel : null,
      baseUrlHost: "api.boson.ai",
      voices: [...BOSON_PRESET_VOICES],
      notesZh:
        "官方托管 API：https://api.boson.ai/v1/audio/speech。在 .env 填 BOSON_API_KEY（bai-…），可选 BOSON_TTS_MODEL。",
    },
    {
      id: "openai_compat",
      label: "网关 TTS（OpenAI 兼容）",
      configured: openaiEnabled,
      model: openaiEnabled ? openaiModel : null,
      baseUrlHost: safeHost(openaiBase),
      voices: voicesForOpenAiModel(openaiModel),
      notesZh:
        "复用 OPENAI_API_KEY + OPENAI_BASE_URL 的 /v1/audio/speech。当前默认模型 qwen-audio-3.1-tts-flash（音色 longanhuan_v3.1）。gpt-4o-mini-tts / tts-1 在本网关分组里暂无渠道。",
    },
  ]
}

export function getDefaultTtsProvider(): TtsProviderId | null {
  const providers = listTtsProviders()
  const boson = providers.find((item) => item.id === "boson" && item.configured)
  if (boson) return "boson"
  const openai = providers.find(
    (item) => item.id === "openai_compat" && item.configured,
  )
  if (openai) return "openai_compat"
  return null
}

export type SynthesizeResult =
  | {
      ok: true
      provider: TtsProviderId
      model: string
      voice: string
      contentType: string
      audio: ArrayBuffer
      cache: "hit" | "miss"
    }
  | {
      ok: false
      status: number
      error: string
      message: string
      provider?: TtsProviderId
    }

export async function synthesizeSpeech(options: {
  text: string
  provider?: TtsProviderId | null
  voice?: string | null
  fetchImpl?: typeof fetch
  skipCache?: boolean
}): Promise<SynthesizeResult> {
  const text = prepareSpeechText(options.text)
  if (!text) {
    return {
      ok: false,
      status: 400,
      error: "empty_text",
      message: "没有可合成的英文文本。",
    }
  }
  if (text.length > 2500) {
    return {
      ok: false,
      status: 400,
      error: "text_too_long",
      message: "单次合成请控制在约 2500 字符以内，便于试听对比。",
    }
  }

  const preferred =
    options.provider ?? getDefaultTtsProvider() ?? ("boson" as TtsProviderId)
  const providers = listTtsProviders()
  const status = providers.find((item) => item.id === preferred)
  if (!status?.configured) {
    return {
      ok: false,
      status: 503,
      error: "missing_tts_key",
      provider: preferred,
      message:
        preferred === "boson"
          ? "还没有配置 BOSON_API_KEY。到 boson.ai 领取密钥后写入 .env 并重启开发服务器。"
          : "OpenAI 兼容 TTS 未启用。设置 OPENAI_TTS_ENABLED=true，并确认端点支持 /audio/speech。",
    }
  }

  const voice =
    preferred === "boson"
      ? options.voice || "mary"
      : options.voice ||
        defaultVoiceForOpenAiModel(
          nonempty(process.env.OPENAI_TTS_MODEL, "qwen-audio-3.1-tts-flash"),
        )
  const model =
    preferred === "boson"
      ? nonempty(process.env.BOSON_TTS_MODEL, "higgs-tts-3.1")
      : nonempty(process.env.OPENAI_TTS_MODEL, "qwen-audio-3.1-tts-flash")
  const cacheKey = ttsCacheKey({
    provider: preferred,
    model,
    voice,
    text,
  })

  if (!options.skipCache) {
    const cached = getCachedTts(cacheKey)
    if (cached) {
      return {
        ok: true,
        provider: preferred,
        model: cached.model,
        voice: cached.voice,
        contentType: cached.contentType,
        audio: cached.audio,
        cache: "hit",
      }
    }
  }

  const fresh =
    preferred === "boson"
      ? await synthesizeBoson({
          text,
          voice,
          fetchImpl: options.fetchImpl,
        })
      : await synthesizeOpenAiCompat({
          text,
          voice,
          fetchImpl: options.fetchImpl,
        })

  if (!fresh.ok) return fresh

  setCachedTts(cacheKey, {
    provider: fresh.provider,
    model: fresh.model,
    voice: fresh.voice,
    contentType: fresh.contentType,
    audio: fresh.audio,
  })

  return { ...fresh, cache: "miss" }
}

type UpstreamResult =
  | {
      ok: true
      provider: TtsProviderId
      model: string
      voice: string
      contentType: string
      audio: ArrayBuffer
    }
  | Extract<SynthesizeResult, { ok: false }>

async function synthesizeBoson(options: {
  text: string
  voice: string
  fetchImpl?: typeof fetch
}): Promise<UpstreamResult> {
  const apiKey = process.env.BOSON_API_KEY!.trim()
  const model = nonempty(process.env.BOSON_TTS_MODEL, "higgs-tts-3.1")
  const fetchImpl = options.fetchImpl ?? fetch

  let response: Response
  try {
    response = await fetchImpl("https://api.boson.ai/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        input: options.text,
        voice: options.voice,
        response_format: "mp3",
        language: "eng",
        normalize: true,
        pronunciation_dictionary: PRONUNCIATION_DICTIONARY,
      }),
      signal: AbortSignal.timeout(60_000),
    })
  } catch (error) {
    return {
      ok: false,
      status: 502,
      error: "upstream",
      provider: "boson",
      message:
        error instanceof Error
          ? `Boson TTS 请求失败：${error.message}`
          : "Boson TTS 请求失败。",
    }
  }

  if (!response.ok) {
    const detail = await safeErrorText(response)
    return {
      ok: false,
      status: response.status,
      error: "upstream",
      provider: "boson",
      message: `Boson TTS 返回 ${response.status}${detail ? `：${detail}` : ""}`,
    }
  }

  return {
    ok: true,
    provider: "boson",
    model,
    voice: options.voice,
    contentType: response.headers.get("content-type") || "audio/mpeg",
    audio: await response.arrayBuffer(),
  }
}

async function synthesizeOpenAiCompat(options: {
  text: string
  voice: string
  fetchImpl?: typeof fetch
}): Promise<UpstreamResult> {
  const apiKey = process.env.OPENAI_API_KEY!.trim()
  const baseUrl = nonempty(
    process.env.OPENAI_TTS_BASE_URL,
    process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
  ).replace(/\/+$/, "")
  const model = nonempty(
    process.env.OPENAI_TTS_MODEL,
    "qwen-audio-3.1-tts-flash",
  )
  const voice = options.voice || defaultVoiceForOpenAiModel(model)
  const fetchImpl = options.fetchImpl ?? fetch

  let response: Response
  try {
    response = await fetchImpl(`${baseUrl}/audio/speech`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        input: options.text,
        voice,
        response_format: "mp3",
      }),
      signal: AbortSignal.timeout(60_000),
    })
  } catch (error) {
    return {
      ok: false,
      status: 502,
      error: "upstream",
      provider: "openai_compat",
      message:
        error instanceof Error
          ? `网关 TTS 失败：${error.message}`
          : "网关 TTS 失败。",
    }
  }

  if (!response.ok) {
    const detail = await safeErrorText(response)
    return {
      ok: false,
      status: response.status,
      error: "upstream",
      provider: "openai_compat",
      message: `网关 TTS 返回 ${response.status}${detail ? `：${detail}` : ""}`,
    }
  }

  const contentType = response.headers.get("content-type") || "audio/mpeg"
  const audio = await response.arrayBuffer()
  // Some gateways return JSON errors with HTTP 200.
  if (contentType.includes("json") || audio.byteLength < 500) {
    const preview = Buffer.from(audio).toString("utf8").slice(0, 240)
    if (preview.trim().startsWith("{")) {
      return {
        ok: false,
        status: 502,
        error: "upstream",
        provider: "openai_compat",
        message: `网关 TTS 未返回音频：${preview}`,
      }
    }
  }

  return {
    ok: true,
    provider: "openai_compat",
    model,
    voice,
    contentType,
    audio,
  }
}

async function safeErrorText(response: Response) {
  try {
    const text = await response.text()
    return text.slice(0, 240)
  } catch {
    return ""
  }
}
