"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { Button } from "@/components/ui/button"
import {
  createRecognizer,
  friendlyVoiceLabel,
  getSpeechSupport,
  listVoices,
  pickEnglishVoice,
  RATE_PRESETS,
  rankEnglishVoices,
  speakText,
  stopSpeaking,
  type RatePreset,
  type SpeechSupport,
} from "@/lib/voice/browser-speech"
import { cn } from "@/lib/utils"

const SSR_SUPPORT: SpeechSupport = {
  recognition: false,
  synthesis: false,
  secureContext: false,
}
const EMPTY_VOICES: SpeechSynthesisVoice[] = []

const VOICE_NAME_KEY = "rs-voice-name"
const RATE_PRESET_KEY = "rs-rate-preset"

let cachedSupport: SpeechSupport | null = null
let cachedVoices: SpeechSynthesisVoice[] = EMPTY_VOICES

function subscribeSpeechSupport() {
  return () => {}
}

function getClientSpeechSupport() {
  cachedSupport ??= getSpeechSupport()
  return cachedSupport
}

function getServerSpeechSupport() {
  return SSR_SUPPORT
}

function subscribeVoiceName(onChange: () => void) {
  const handler = (event: StorageEvent) => {
    if (event.key === null || event.key === VOICE_NAME_KEY) onChange()
  }
  window.addEventListener("storage", handler)
  return () => window.removeEventListener("storage", handler)
}

function readVoiceName() {
  return window.localStorage.getItem(VOICE_NAME_KEY)
}

function getServerVoiceName() {
  return null
}

function subscribeRatePreset(onChange: () => void) {
  const handler = (event: StorageEvent) => {
    if (event.key === null || event.key === RATE_PRESET_KEY) onChange()
  }
  window.addEventListener("storage", handler)
  return () => window.removeEventListener("storage", handler)
}

function readRatePreset(): RatePreset {
  const raw = window.localStorage.getItem(RATE_PRESET_KEY)
  if (raw === "slow" || raw === "learn" || raw === "normal") return raw
  return "learn"
}

function getServerRatePreset(): RatePreset {
  return "learn"
}

function subscribeVoices(onChange: () => void) {
  const synth = window.speechSynthesis
  const refresh = () => {
    cachedVoices = listVoices()
    onChange()
  }
  synth.addEventListener("voiceschanged", refresh)
  const timer = window.setTimeout(refresh, 0)
  return () => {
    synth.removeEventListener("voiceschanged", refresh)
    window.clearTimeout(timer)
  }
}

function getClientVoices() {
  return cachedVoices
}

function getServerVoices() {
  return EMPTY_VOICES
}

export function useBrowserVoice() {
  const support = useSyncExternalStore(
    subscribeSpeechSupport,
    getClientSpeechSupport,
    getServerSpeechSupport,
  )
  const storedVoiceName = useSyncExternalStore(
    subscribeVoiceName,
    readVoiceName,
    getServerVoiceName,
  )
  const storedRatePreset = useSyncExternalStore(
    subscribeRatePreset,
    readRatePreset,
    getServerRatePreset,
  )
  const voices = useSyncExternalStore(
    subscribeVoices,
    getClientVoices,
    getServerVoices,
  )
  const [voiceOverride, setVoiceOverride] = useState<string | null | undefined>(
    undefined,
  )
  const [rateOverride, setRateOverride] = useState<RatePreset | undefined>(
    undefined,
  )
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [activeChunk, setActiveChunk] = useState<string | null>(null)
  const [interim, setInterim] = useState("")
  const [error, setError] = useState<string | null>(null)
  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const voiceName = voiceOverride !== undefined ? voiceOverride : storedVoiceName
  const ratePreset = rateOverride ?? storedRatePreset
  const englishVoices = rankEnglishVoices(voices)

  useEffect(() => {
    return () => {
      stopSpeaking()
      recognitionRef.current?.abort()
    }
  }, [])

  function chooseVoice(name: string) {
    window.localStorage.setItem(VOICE_NAME_KEY, name)
    setVoiceOverride(name)
  }

  function chooseRatePreset(preset: RatePreset) {
    window.localStorage.setItem(RATE_PRESET_KEY, preset)
    setRateOverride(preset)
  }

  function play(text: string, rate?: number) {
    const resolvedRate = rate ?? RATE_PRESETS[ratePreset]
    setError(null)
    setSpeaking(true)
    setActiveChunk(null)
    const voice = pickEnglishVoice(voices, voiceName)
    speakText(text, {
      rate: resolvedRate,
      voice,
      onchunk: (chunk) => setActiveChunk(chunk),
      onend: () => {
        setSpeaking(false)
        setActiveChunk(null)
      },
      onerror: (message) => {
        setSpeaking(false)
        setActiveChunk(null)
        setError(message)
      },
    })
  }

  function stopPlay() {
    stopSpeaking()
    setSpeaking(false)
    setActiveChunk(null)
  }

  function startListen(onFinal: (transcript: string) => void) {
    setError(null)
    setInterim("")
    const recognition = createRecognizer({
      onresult: (transcript, isFinal) => {
        setInterim(transcript)
        if (isFinal && transcript) onFinal(transcript)
      },
      onerror: (message) => {
        setError(message)
        setListening(false)
      },
      onend: () => setListening(false),
    })
    if (!recognition) {
      setError("当前浏览器不支持语音识别。建议使用 Chrome，并允许麦克风。")
      return
    }
    recognitionRef.current = recognition
    setListening(true)
    recognition.start()
  }

  function stopListen() {
    recognitionRef.current?.stop()
    setListening(false)
  }

  return {
    support,
    voices,
    englishVoices,
    voiceName,
    chooseVoice,
    ratePreset,
    chooseRatePreset,
    listening,
    speaking,
    activeChunk,
    interim,
    error,
    play,
    stopPlay,
    startListen,
    stopListen,
    setError,
  }
}

export function VoiceSupportNote({
  support,
}: {
  support: SpeechSupport
}) {
  return (
    <p className="text-[13px] leading-5 text-[#6e6e73]">
      朗读与跟读用浏览器能力：朗读{" "}
      {support.synthesis ? "可用" : "不可用"}，识别{" "}
      {support.recognition ? "可用" : "不可用"}。
      {!support.secureContext
        ? " 当前不是安全上下文，麦克风可能被拦截。"
        : null}{" "}
      音色因设备而异；推荐 Chrome / Edge。听不清就改慢速、逐句听。
    </p>
  )
}

export function RatePresetButtons({
  value,
  onChange,
  disabled,
}: {
  value: RatePreset
  onChange: (preset: RatePreset) => void
  disabled?: boolean
}) {
  const options: Array<{ id: RatePreset; label: string }> = [
    { id: "slow", label: "慢速" },
    { id: "learn", label: "学习速" },
    { id: "normal", label: "原速" },
  ]
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <Button
          key={option.id}
          type="button"
          size="sm"
          disabled={disabled}
          variant={value === option.id ? "default" : "secondary"}
          className="h-8 rounded-full px-3"
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </Button>
      ))}
    </div>
  )
}

export function RecommendedVoicePicker({
  voices,
  voiceName,
  onChoose,
}: {
  voices: SpeechSynthesisVoice[]
  voiceName: string | null
  onChoose: (name: string) => void
}) {
  const top = voices.slice(0, 6)
  if (top.length === 0) {
    return (
      <p className="text-[13px] text-[#86868b]">
        还没读到可用英文音色。点一次「听原句」再回来选。
      </p>
    )
  }
  return (
    <div className="flex flex-wrap gap-2">
      {top.map((voice) => (
        <button
          key={`${voice.name}-${voice.lang}`}
          type="button"
          onClick={() => onChoose(voice.name)}
          className={cn(
            "rounded-full px-3 py-1.5 text-[12px] transition-colors",
            voiceName === voice.name
              ? "bg-[#1d1d1f] text-white"
              : "bg-white text-[#1d1d1f] ring-1 ring-black/5 hover:bg-[#f5f5f7]",
          )}
        >
          {friendlyVoiceLabel(voice)}
        </button>
      ))}
    </div>
  )
}

export function MicButton({
  listening,
  disabled,
  onStart,
  onStop,
}: {
  listening: boolean
  disabled?: boolean
  onStart: () => void
  onStop: () => void
}) {
  return (
    <Button
      type="button"
      variant={listening ? "default" : "secondary"}
      className="h-10 rounded-full px-4"
      disabled={disabled}
      onClick={() => (listening ? onStop() : onStart())}
    >
      {listening ? "停止识别" : "开始跟读"}
    </Button>
  )
}
