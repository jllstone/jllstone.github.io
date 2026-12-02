import { connection } from "next/server"
import { isConfigured, readModelConfig } from "@/lib/llm"
import { getDefaultTtsProvider, listTtsProviders } from "@/lib/voice/cloud-tts"

export async function GET(request: Request) {
  await connection()
  void request.headers.get("accept")
  const config = readModelConfig()
  const ttsProviders = listTtsProviders()
  return Response.json(
    {
      configured: isConfigured(),
      model: config.model,
      baseUrlHost: safeHost(config.baseUrl),
      tts: {
        defaultProvider: getDefaultTtsProvider(),
        bosonConfigured: Boolean(
          ttsProviders.find((item) => item.id === "boson")?.configured,
        ),
        openaiCompatConfigured: Boolean(
          ttsProviders.find((item) => item.id === "openai_compat")?.configured,
        ),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}

function safeHost(baseUrl: string) {
  try {
    return new URL(baseUrl).host
  } catch {
    return null
  }
}
