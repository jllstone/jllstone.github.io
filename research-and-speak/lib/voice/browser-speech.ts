export type SpeechSupport = {
  recognition: boolean
  synthesis: boolean
  secureContext: boolean
}

export const RATE_PRESETS = {
  slow: 0.75,
  learn: 0.85,
  normal: 1,
} as const

export type RatePreset = keyof typeof RATE_PRESETS

const PREFERRED_VOICE_PATTERNS = [
  /google us english/i,
  /microsoft aria/i,
  /microsoft jenny/i,
  /microsoft guy/i,
  /samantha/i,
  /karen/i,
  /daniel/i,
  /natural/i,
  /neural/i,
  /premium/i,
  /enhanced/i,
]

/** Expand acronyms / symbols so Web Speech sounds less broken. */
export function prepareSpeechText(raw: string): string {
  let text = raw.replace(/\s+/g, " ").trim()
  if (!text) return ""

  const swaps: Array<[RegExp, string]> = [
    [/\bReAct\b/g, "Re Act"],
    [/\bRAG\b/g, "R A G"],
    [/\bMCP\b/g, "M C P"],
    [/\bLLM\b/g, "L L M"],
    [/\bLLMs\b/g, "L L M s"],
    [/\bAPI\b/g, "A P I"],
    [/\bAPIs\b/g, "A P I s"],
    [/\bGPT-4\b/g, "G P T four"],
    [/\bGPT-5\b/g, "G P T five"],
    [/\bGPT\b/g, "G P T"],
    [/\bVLA\b/g, "V L A"],
    [/\bYC\b/g, "Y C"],
    [/\bAI\b/g, "A I"],
    [/—|–/g, ", "],
    [/[/／]/g, " or "],
    [/["“”‘’]/g, ""],
    [/[()[\]{}]/g, " "],
  ]
  for (const [pattern, replacement] of swaps) {
    text = text.replace(pattern, replacement)
  }
  return text.replace(/\s+/g, " ").trim()
}

/** Split into short speakable chunks to avoid Chrome long-utterance stalls. */
export function splitIntoSpeechChunks(text: string, maxWords = 22): string[] {
  const prepared = prepareSpeechText(text)
  if (!prepared) return []

  const rough = prepared
    .split(/(?<=[.!?；;])\s+|\n+/)
    .map((part) => part.trim())
    .filter(Boolean)

  const chunks: string[] = []
  for (const part of rough) {
    const words = part.split(/\s+/)
    if (words.length <= maxWords) {
      chunks.push(part)
      continue
    }
    for (let i = 0; i < words.length; i += maxWords) {
      chunks.push(words.slice(i, i + maxWords).join(" "))
    }
  }
  return chunks
}

export function getSpeechSupport(): SpeechSupport {
  if (typeof window === "undefined") {
    return { recognition: false, synthesis: false, secureContext: false }
  }
  const Recognition =
    window.SpeechRecognition || window.webkitSpeechRecognition
  return {
    recognition: Boolean(Recognition),
    synthesis: "speechSynthesis" in window,
    secureContext: window.isSecureContext,
  }
}

export function listVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return []
  return window.speechSynthesis.getVoices()
}

function voiceScore(voice: SpeechSynthesisVoice): number {
  let score = 0
  const name = voice.name
  const lang = voice.lang.toLowerCase()
  if (lang === "en-us") score += 40
  else if (lang.startsWith("en-gb")) score += 28
  else if (lang.startsWith("en")) score += 18
  else score -= 50
  if (voice.localService) score += 12
  for (let i = 0; i < PREFERRED_VOICE_PATTERNS.length; i += 1) {
    if (PREFERRED_VOICE_PATTERNS[i]?.test(name)) {
      score += 30 - i
      break
    }
  }
  if (/compact|eloquence|espeak|novoice|robot/i.test(name)) score -= 25
  return score
}

export function rankEnglishVoices(voices: SpeechSynthesisVoice[]) {
  return voices
    .filter((voice) => voice.lang.toLowerCase().startsWith("en"))
    .slice()
    .sort((a, b) => voiceScore(b) - voiceScore(a))
}

export function pickEnglishVoice(
  voices: SpeechSynthesisVoice[],
  preferredName?: string | null,
) {
  if (preferredName) {
    const preferred = voices.find((voice) => voice.name === preferredName)
    if (preferred) return preferred
  }
  return rankEnglishVoices(voices)[0] || voices[0] || null
}

export function friendlyVoiceLabel(voice: SpeechSynthesisVoice): string {
  if (/google us english/i.test(voice.name)) return "清晰女声 · Google（推荐）"
  if (/microsoft aria/i.test(voice.name)) return "自然女声 · Microsoft Aria"
  if (/microsoft jenny/i.test(voice.name)) return "自然女声 · Jenny"
  if (/microsoft guy|david|mark/i.test(voice.name)) return "男声 · Microsoft"
  if (/samantha/i.test(voice.name)) return "清晰女声 · Samantha"
  if (/daniel/i.test(voice.name)) return "男声 · Daniel"
  return `${voice.name} · ${voice.lang}`
}

type SpeakQueue = {
  token: number
  keepAlive: number | null
}

let speakQueue: SpeakQueue = { token: 0, keepAlive: null }

function clearKeepAlive() {
  if (speakQueue.keepAlive != null) {
    window.clearInterval(speakQueue.keepAlive)
    speakQueue.keepAlive = null
  }
}

function startChromeKeepAlive() {
  clearKeepAlive()
  // Chrome sometimes pauses synthesis after ~15s; nudge it awake.
  speakQueue.keepAlive = window.setInterval(() => {
    if (!window.speechSynthesis.speaking) return
    window.speechSynthesis.pause()
    window.speechSynthesis.resume()
  }, 9000)
}

export function speakText(
  text: string,
  options: {
    rate?: number
    pitch?: number
    voice?: SpeechSynthesisVoice | null
    gapMs?: number
    onend?: () => void
    onerror?: (message: string) => void
    onchunk?: (chunk: string, index: number, total: number) => void
  } = {},
) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    options.onerror?.("当前浏览器不支持朗读。建议用 Chrome 或 Edge。")
    return null
  }

  const chunks = splitIntoSpeechChunks(text)
  if (chunks.length === 0) {
    options.onerror?.("没有可朗读的英文内容。")
    return null
  }

  stopSpeaking()
  const token = speakQueue.token + 1
  speakQueue.token = token
  startChromeKeepAlive()

  const rate = options.rate ?? RATE_PRESETS.learn
  const pitch = options.pitch ?? 1
  const gapMs = options.gapMs ?? 280
  const voice = options.voice ?? null
  let index = 0

  const speakNext = () => {
    if (speakQueue.token !== token) return
    if (index >= chunks.length) {
      clearKeepAlive()
      options.onend?.()
      return
    }
    const chunk = chunks[index]!
    options.onchunk?.(chunk, index, chunks.length)
    const utterance = new SpeechSynthesisUtterance(chunk)
    utterance.rate = rate
    utterance.pitch = pitch
    utterance.volume = 1
    if (voice) utterance.voice = voice
    utterance.lang = voice?.lang || "en-US"
    utterance.onend = () => {
      if (speakQueue.token !== token) return
      index += 1
      if (index >= chunks.length) {
        clearKeepAlive()
        options.onend?.()
        return
      }
      window.setTimeout(speakNext, gapMs)
    }
    utterance.onerror = () => {
      if (speakQueue.token !== token) return
      clearKeepAlive()
      options.onerror?.("朗读中断了，请再点一次。")
    }
    window.speechSynthesis.speak(utterance)
  }

  speakNext()
  return { token, chunks }
}

export function stopSpeaking() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return
  speakQueue.token += 1
  clearKeepAlive()
  window.speechSynthesis.cancel()
}

export type RecognitionHandlers = {
  onresult: (transcript: string, isFinal: boolean) => void
  onerror?: (message: string) => void
  onend?: () => void
}

export function createRecognizer(handlers: RecognitionHandlers) {
  if (typeof window === "undefined") return null
  const Recognition =
    window.SpeechRecognition || window.webkitSpeechRecognition
  if (!Recognition) return null

  const recognition = new Recognition()
  recognition.lang = "en-US"
  recognition.interimResults = true
  recognition.continuous = false
  recognition.maxAlternatives = 1

  recognition.onresult = (event: SpeechRecognitionEvent) => {
    let transcript = ""
    let isFinal = false
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i]
      if (!result) continue
      transcript += result[0]?.transcript ?? ""
      if (result.isFinal) isFinal = true
    }
    handlers.onresult(transcript.trim(), isFinal)
  }
  recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
    const map: Record<string, string> = {
      "not-allowed": "浏览器拒绝了麦克风权限。",
      "no-speech": "没有听到声音，请再试一次。",
      "audio-capture": "找不到麦克风。",
      network: "语音识别网络错误。可改用 Chrome 再试。",
      aborted: "识别已中断。",
    }
    handlers.onerror?.(map[event.error] ?? `识别失败：${event.error}`)
  }
  recognition.onend = () => handlers.onend?.()
  return recognition
}

declare global {
  interface Window {
    SpeechRecognition?: typeof SpeechRecognition
    webkitSpeechRecognition?: typeof SpeechRecognition
  }
}
