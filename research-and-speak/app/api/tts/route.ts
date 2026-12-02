import { connection } from "next/server"
import {
  getDefaultTtsProvider,
  listTtsProviders,
  synthesizeSpeech,
  type TtsProviderId,
} from "@/lib/voice/cloud-tts"

export async function GET() {
  await connection()
  const providers = listTtsProviders()
  return Response.json(
    {
      defaultProvider: getDefaultTtsProvider(),
      providers,
      playground: "https://www.boson.ai/workspace/avatar-preview",
      docs: "https://docs.boson.ai/models/higgs-audio-tts/overview",
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}

export async function POST(request: Request) {
  await connection()
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json(
      { error: "bad_json", message: "请求体需要是 JSON。" },
      { status: 400 },
    )
  }

  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {}
  const text = typeof record.text === "string" ? record.text : ""
  const provider =
    record.provider === "boson" || record.provider === "openai_compat"
      ? (record.provider as TtsProviderId)
      : null
  const voice = typeof record.voice === "string" ? record.voice : null

  const result = await synthesizeSpeech({ text, provider, voice })
  if (!result.ok) {
    return Response.json(
      {
        error: result.error,
        message: result.message,
        provider: result.provider ?? provider,
      },
      { status: result.status },
    )
  }

  return new Response(result.audio, {
    status: 200,
    headers: {
      "Content-Type": result.contentType,
      // Browser HTTP cache is off; same-text replay uses our in-memory TTS cache.
      "Cache-Control": "no-store",
      "X-TTS-Provider": result.provider,
      "X-TTS-Model": result.model,
      "X-TTS-Voice": result.voice,
      "X-TTS-Cache": result.cache,
    },
  })
}
