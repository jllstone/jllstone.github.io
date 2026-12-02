const DEFAULT_BASE_URL = "https://llm.azopenai.com/v1"
const DEFAULT_MODEL = "claude-sonnet-5-5"

export type ModelEnv = {
  OPENAI_API_KEY?: string
  OPENAI_BASE_URL?: string
  OPENAI_MODEL?: string
}

export type ChatMessage = {
  role: "system" | "user" | "assistant"
  content: string
}

export function isConfigured(env: ModelEnv = currentEnv()) {
  return Boolean(env.OPENAI_API_KEY?.trim())
}

export function currentEnv(): ModelEnv {
  return {
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    OPENAI_BASE_URL: process.env.OPENAI_BASE_URL,
    OPENAI_MODEL: process.env.OPENAI_MODEL,
  }
}

export function readModelConfig(env: ModelEnv = currentEnv()) {
  return {
    apiKey: env.OPENAI_API_KEY?.trim() ?? "",
    baseUrl: nonempty(env.OPENAI_BASE_URL, DEFAULT_BASE_URL).replace(/\/+$/, ""),
    model: nonempty(env.OPENAI_MODEL, DEFAULT_MODEL),
  }
}

export async function chatCompletion(
  messages: ChatMessage[],
  options: {
    temperature?: number
    timeoutMs?: number
    env?: ModelEnv
    fetchImpl?: typeof fetch
  } = {},
) {
  const config = readModelConfig(options.env)
  if (!config.apiKey) {
    return {
      ok: false as const,
      status: 503,
      error: "missing_key" as const,
      message:
        "还没有配置 OPENAI_API_KEY。请复制 .env.example 为 .env，填入密钥后重启开发服务器。",
    }
  }
  if (!/^https?:\/\//i.test(config.baseUrl)) {
    return {
      ok: false as const,
      status: 500,
      error: "upstream" as const,
      message: "OPENAI_BASE_URL 需要以 http:// 或 https:// 开头。",
    }
  }

  const fetchImpl = options.fetchImpl ?? fetch
  // Some Claude routes on OpenAI-compatible gateways reject non-default temperature.
  const payload: Record<string, unknown> = {
    model: config.model,
    messages,
  }
  const temperature = options.temperature ?? 0.4
  if (/claude/i.test(config.model)) {
    if (temperature === 1) payload.temperature = 1
  } else {
    payload.temperature = temperature
  }

  let response: Response
  try {
    response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(options.timeoutMs ?? 90_000),
    })
  } catch (error) {
    const name = error instanceof Error ? error.name : "Error"
    console.error("llm request failed", name)
    if (name === "TimeoutError" || name === "AbortError") {
      return {
        ok: false as const,
        status: 504,
        error: "upstream" as const,
        message: "模型响应较慢，超时了。请再试一次，或把问题缩短一点。",
      }
    }
    return {
      ok: false as const,
      status: 502,
      error: "upstream" as const,
      message: "连不上语言模型服务。请检查网络和 OPENAI_BASE_URL。",
    }
  }

  if (!response.ok) {
    console.error("llm upstream status", response.status)
    return {
      ok: false as const,
      status: 502,
      error: "upstream" as const,
      message: upstreamMessage(response.status),
    }
  }

  let completion: unknown
  try {
    completion = await response.json()
  } catch {
    return {
      ok: false as const,
      status: 502,
      error: "bad_response" as const,
      message: "这次回复的格式不对，请再试一次。",
    }
  }

  const content = textFromCompletion(completion).trim()
  if (!content) {
    return {
      ok: false as const,
      status: 502,
      error: "bad_response" as const,
      message: "这次回复是空的，请再试一次。",
    }
  }

  return { ok: true as const, content, model: config.model }
}

export function parseJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim()
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim()
  const start = unfenced.indexOf("{")
  const end = unfenced.lastIndexOf("}")
  if (start < 0 || end <= start) return null
  try {
    const value = JSON.parse(unfenced.slice(start, end + 1))
    if (!value || typeof value !== "object" || Array.isArray(value)) return null
    return value as Record<string, unknown>
  } catch {
    return null
  }
}

export function optionalText(value: unknown, max = 400): string | null {
  if (typeof value !== "string") return null
  const text = value.trim()
  if (!text) return null
  const lower = text.toLowerCase()
  if (lower === "null" || lower === "none" || lower === "n/a" || text === "无") {
    return null
  }
  return text.length <= max ? text : `${text.slice(0, max).trimEnd()}…`
}

function textFromCompletion(payload: unknown) {
  if (!payload || typeof payload !== "object") return ""
  const choices = (payload as { choices?: unknown }).choices
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== "object") {
    return ""
  }
  const choice = choices[0] as { message?: { content?: unknown }; text?: unknown }
  return messageText(choice.message?.content) || messageText(choice.text)
}

function messageText(content: unknown): string {
  if (typeof content === "string") return content
  if (!Array.isArray(content)) return ""
  return content
    .map((part) => {
      if (typeof part === "string") return part
      if (
        part &&
        typeof part === "object" &&
        "text" in part &&
        typeof part.text === "string"
      ) {
        return part.text
      }
      return ""
    })
    .join("")
}

function upstreamMessage(status: number) {
  if (status === 401 || status === 403) {
    return "密钥没有通过。请检查 .env 里的 OPENAI_API_KEY，保存后重启开发服务器。"
  }
  if (status === 404) {
    return "没有找到这个模型或接口。请检查 OPENAI_BASE_URL 和 OPENAI_MODEL。"
  }
  if (status === 429) return "请求有点频繁，等一会儿再试。"
  return "模型服务暂时没有回应。可以再试一次。"
}

function nonempty(value: string | undefined, fallback: string) {
  const trimmed = value?.trim()
  return trimmed ? trimmed : fallback
}
