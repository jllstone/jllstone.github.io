import { createHash, randomBytes } from "node:crypto"
import { spawn, spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join, resolve } from "node:path"
import type { IngestResult, TranscriptCue } from "@/lib/ingest/types"

const ROOT = resolve(process.cwd())
const TOOLS_DIR = join(ROOT, "tools")
const WHISPER_DIR = join(TOOLS_DIR, "whisper.cpp")
const MEDIA_ROOT = join(ROOT, ".local-media")
const MAX_AUDIO_SECONDS = 20 * 60
const MAX_TEXT = 12_000

export type LocalAsrStatus = {
  ready: boolean
  ytDlp: { ok: boolean; path: string | null; version: string | null }
  ffmpeg: { ok: boolean; path: string | null }
  whisper: {
    ok: boolean
    cli: string | null
    model: string | null
    modelName: string
  }
  cookies: { configured: boolean; path: string | null }
  notesZh: string[]
}

function firstExisting(paths: string[]) {
  for (const path of paths) {
    if (path && existsSync(path)) return path
  }
  return null
}

function which(bin: string) {
  const pathEnv = process.env.PATH || ""
  for (const dir of pathEnv.split(":")) {
    const candidate = join(dir, bin)
    if (existsSync(candidate)) return candidate
  }
  return null
}

function macPythonUserBins(bin: string) {
  const home = process.env.HOME || ""
  if (!home) return [] as string[]
  const root = join(home, "Library/Python")
  if (!existsSync(root)) return []
  try {
    return readdirSync(root)
      .map((ver) => join(root, ver, "bin", bin))
      .filter((p) => existsSync(p))
  } catch {
    return []
  }
}

const LOCAL_ASR_ENV_KEYS = [
  "YTDLP_COOKIES",
  "YT_DLP_COOKIES",
  "YTDLP_COOKIES_FROM_BROWSER",
  "YT_DLP_COOKIES_FROM_BROWSER",
  "YT_DLP_PATH",
  "FFMPEG_PATH",
  "WHISPER_CPP_CLI",
  "WHISPER_CPP_MODEL",
  "WHISPER_CPP_MODEL_PATH",
] as const

/** Next may not surface every .env key to route handlers; read them from disk. */
function ensureLocalAsrEnvFromFiles() {
  for (const name of [".env.local", ".env"] as const) {
    const file = join(ROOT, name)
    if (!existsSync(file)) continue
    let raw = ""
    try {
      raw = readFileSync(file, "utf8")
    } catch {
      continue
    }
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith("#")) continue
      const eq = trimmed.indexOf("=")
      if (eq <= 0) continue
      const key = trimmed.slice(0, eq).trim()
      if (
        !LOCAL_ASR_ENV_KEYS.includes(
          key as (typeof LOCAL_ASR_ENV_KEYS)[number],
        )
      ) {
        continue
      }
      let value = trimmed.slice(eq + 1).trim()
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1)
      }
      // Prefer explicit process env; otherwise fill from file.
      if (!process.env[key]?.trim()) {
        process.env[key] = value
      }
    }
  }
}

export function resolveLocalAsrPaths() {
  ensureLocalAsrEnvFromFiles()

  const ytDlp =
    process.env.YT_DLP_PATH?.trim() ||
    firstExisting([
      which("yt-dlp") || "",
      join(process.env.HOME || "", ".local/bin/yt-dlp"),
      ...macPythonUserBins("yt-dlp"),
      join(process.env.HOME || "", "bin/yt-dlp"),
      "/usr/local/bin/yt-dlp",
      "/opt/homebrew/bin/yt-dlp",
    ])

  const ffmpeg =
    process.env.FFMPEG_PATH?.trim() ||
    firstExisting([
      which("ffmpeg") || "",
      join(process.env.HOME || "", "bin/ffmpeg"),
      "/usr/bin/ffmpeg",
      "/opt/homebrew/bin/ffmpeg",
      "/usr/local/bin/ffmpeg",
    ])

  const whisperCli =
    process.env.WHISPER_CPP_CLI?.trim() ||
    firstExisting([
      join(WHISPER_DIR, "build/bin/whisper-cli"),
      join(WHISPER_DIR, "build/bin/main"),
      which("whisper-cli") || "",
    ])

  const modelName =
    process.env.WHISPER_CPP_MODEL?.trim() || "ggml-tiny.en.bin"
  const whisperModel =
    process.env.WHISPER_CPP_MODEL_PATH?.trim() ||
    firstExisting([
      join(WHISPER_DIR, "models", modelName),
      join(WHISPER_DIR, "models", "ggml-base.en.bin"),
      join(WHISPER_DIR, "models", "ggml-tiny.en.bin"),
    ])

  const cookies =
    process.env.YTDLP_COOKIES?.trim() ||
    process.env.YT_DLP_COOKIES?.trim() ||
    null
  const cookiesFromBrowser =
    process.env.YTDLP_COOKIES_FROM_BROWSER?.trim() ||
    process.env.YT_DLP_COOKIES_FROM_BROWSER?.trim() ||
    null

  return {
    ytDlp,
    ffmpeg,
    whisperCli,
    whisperModel,
    modelName,
    cookies,
    cookiesFromBrowser,
  }
}

export function getLocalAsrStatus(): LocalAsrStatus {
  const paths = resolveLocalAsrPaths()
  const notesZh: string[] = []

  let ytVersion: string | null = null
  if (paths.ytDlp) {
    try {
      ytVersion = runCapture(paths.ytDlp, ["--version"], {
        timeoutMs: 8_000,
      }).trim()
    } catch {
      ytVersion = null
    }
  } else {
    notesZh.push("未找到 yt-dlp。运行 npm run setup:local-asr 或 pip install -U yt-dlp。")
  }

  if (!paths.ffmpeg) {
    notesZh.push("未找到 ffmpeg（yt-dlp 抽音频需要）。")
  }
  if (!paths.whisperCli || !paths.whisperModel) {
    notesZh.push(
      "未找到 whisper.cpp CLI 或模型。运行 npm run setup:local-asr（Apple Silicon / Linux 本地构建）。",
    )
  }
  if (paths.cookiesFromBrowser) {
    notesZh.push(
      `已配置 YTDLP_COOKIES_FROM_BROWSER=${paths.cookiesFromBrowser}（从本机浏览器读登录态）`,
    )
  } else if (paths.cookies) {
    if (existsSync(paths.cookies)) {
      notesZh.push(`已配置 YTDLP_COOKIES=${paths.cookies}`)
    } else {
      notesZh.push(
        `YTDLP_COOKIES 指向的文件不存在：${paths.cookies}。请检查路径或改用 YTDLP_COOKIES_FROM_BROWSER=chrome`,
      )
    }
  } else {
    notesZh.push(
      "YouTube 若提示 bot 校验：推荐 .env 设 YTDLP_COOKIES_FROM_BROWSER=chrome；或导出 cookies.txt 后设 YTDLP_COOKIES=绝对路径。",
    )
  }

  const ready = Boolean(
    paths.ytDlp && paths.ffmpeg && paths.whisperCli && paths.whisperModel,
  )

  return {
    ready,
    ytDlp: { ok: Boolean(paths.ytDlp), path: paths.ytDlp, version: ytVersion },
    ffmpeg: { ok: Boolean(paths.ffmpeg), path: paths.ffmpeg },
    whisper: {
      ok: Boolean(paths.whisperCli && paths.whisperModel),
      cli: paths.whisperCli,
      model: paths.whisperModel,
      modelName: paths.modelName,
    },
    cookies: {
      configured: Boolean(
        paths.cookiesFromBrowser ||
          (paths.cookies && existsSync(paths.cookies)),
      ),
      path: paths.cookiesFromBrowser
        ? `browser:${paths.cookiesFromBrowser}`
        : paths.cookies && existsSync(paths.cookies)
          ? paths.cookies
          : paths.cookies,
    },
    notesZh,
  }
}

type RunResult = { code: number; stdout: string; stderr: string }

function runCapture(
  command: string,
  args: string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv; timeoutMs?: number } = {},
) {
  const timeoutMs = options.timeoutMs ?? 180_000
  const result = spawnSync(command, args, {
    cwd: options.cwd,
    env: options.env,
    encoding: "utf8",
    timeout: timeoutMs,
  })
  if (result.error) throw result.error
  if ((result.status ?? 1) !== 0) {
    throw new Error(
      `${basename(command)} 失败：${String(result.stderr || result.stdout).slice(0, 400)}`,
    )
  }
  return String(result.stdout || "")
}

async function runAsync(
  command: string,
  args: string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv; timeoutMs?: number } = {},
): Promise<RunResult> {
  const timeoutMs = options.timeoutMs ?? 300_000
  return await new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env,
      stdio: ["ignore", "pipe", "pipe"],
    })
    let stdout = ""
    let stderr = ""
    const timer = setTimeout(() => {
      child.kill("SIGKILL")
      reject(
        new Error(
          `${basename(command)} 超时（>${Math.round(timeoutMs / 1000)}s）。`,
        ),
      )
    }, timeoutMs)
    child.stdout.on("data", (chunk) => {
      stdout += String(chunk)
    })
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk)
    })
    child.on("error", (error) => {
      clearTimeout(timer)
      reject(error)
    })
    child.on("close", (code) => {
      clearTimeout(timer)
      resolvePromise({ code: code ?? 1, stdout, stderr })
    })
  })
}

function ensureMediaRoot() {
  mkdirSync(MEDIA_ROOT, { recursive: true })
  const keep = join(MEDIA_ROOT, ".gitkeep")
  if (!existsSync(keep)) writeFileSync(keep, "")
}

function makeWorkDir(url: string) {
  ensureMediaRoot()
  const stamp = createHash("sha1").update(url).digest("hex").slice(0, 10)
  const dir = mkdtempSync(join(MEDIA_ROOT, `job-${stamp}-`))
  return dir
}

function cleanupDir(dir: string) {
  try {
    rmSync(dir, { recursive: true, force: true })
  } catch {
    // ignore
  }
}

function parseTimestampToMs(value: string) {
  const clean = value.trim().replace(",", ".")
  const parts = clean.split(":")
  if (parts.length === 3) {
    const [h, m, s] = parts
    return (
      (Number(h) * 3600 + Number(m) * 60 + Number(s)) * 1000
    )
  }
  if (parts.length === 2) {
    const [m, s] = parts
    return (Number(m) * 60 + Number(s)) * 1000
  }
  return Number(clean) * 1000
}

export function parseVttCues(raw: string): TranscriptCue[] {
  const lines = raw.replace(/\r/g, "").split("\n")
  const cues: TranscriptCue[] = []
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (!line.includes("-->")) continue
    const [startRaw, endRaw] = line.split("-->").map((part) => part.trim())
    const startMs = parseTimestampToMs(startRaw.split(" ")[0] || "0")
    const endMs = parseTimestampToMs((endRaw || "0").split(" ")[0] || "0")
    const textLines: string[] = []
    for (let j = i + 1; j < lines.length; j += 1) {
      const next = lines[j]
      if (!next.trim()) break
      if (next.includes("-->")) break
      textLines.push(
        next
          .replace(/<[^>]+>/g, " ")
          .replace(/&nbsp;/g, " ")
          .trim(),
      )
    }
    const text = textLines.join(" ").replace(/\s+/g, " ").trim()
    if (!text) continue
    cues.push({
      text,
      offsetMs: Math.max(0, Math.round(startMs)),
      durationMs: Math.max(0, Math.round(endMs - startMs)),
    })
  }
  return cues
}

type WhisperJson = {
  transcription?: Array<{
    text?: string
    offsets?: { from?: number; to?: number }
    timestamps?: { from?: string; to?: string }
  }>
}

function cuesFromWhisperJson(raw: string): { text: string; cues: TranscriptCue[] } {
  const parsed = JSON.parse(raw) as WhisperJson
  const rows = parsed.transcription || []
  const cues: TranscriptCue[] = []
  for (const row of rows) {
    const text = (row.text || "").replace(/\s+/g, " ").trim()
    if (!text) continue
    const from =
      typeof row.offsets?.from === "number"
        ? row.offsets.from
        : row.timestamps?.from
          ? parseTimestampToMs(row.timestamps.from)
          : 0
    const to =
      typeof row.offsets?.to === "number"
        ? row.offsets.to
        : row.timestamps?.to
          ? parseTimestampToMs(row.timestamps.to)
          : from
    cues.push({
      text,
      offsetMs: Math.max(0, Math.round(from)),
      durationMs: Math.max(0, Math.round(to - from)),
    })
  }
  const text = cues
    .map((cue) => cue.text)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
  return { text, cues }
}

function findFirstFile(dir: string, extensions: string[]) {
  const files = readdirSync(dir)
  for (const file of files) {
    const lower = file.toLowerCase()
    if (extensions.some((ext) => lower.endsWith(ext))) {
      return join(dir, file)
    }
  }
  return null
}

async function ytDlpFetch(
  url: string,
  workDir: string,
  mode: "subs" | "audio",
) {
  const paths = resolveLocalAsrPaths()
  if (!paths.ytDlp) {
    throw new Error("未安装 yt-dlp。请先运行 npm run setup:local-asr。")
  }
  if (mode === "audio" && !paths.ffmpeg) {
    throw new Error("未安装 ffmpeg，无法把媒体转成 wav 给 whisper.cpp。")
  }

  const outputTemplate = join(workDir, "%(id)s.%(ext)s")
  const args = [
    "--no-playlist",
    "--newline",
    "-o",
    outputTemplate,
    "--print",
    "after_move:%(filepath)s",
    "--print",
    "%(title)s",
    "--print",
    "%(id)s",
    "--print",
    "%(duration)s",
  ]

  if (paths.cookiesFromBrowser) {
    args.push("--cookies-from-browser", paths.cookiesFromBrowser)
  } else if (paths.cookies && existsSync(paths.cookies)) {
    args.push("--cookies", paths.cookies)
  } else if (paths.cookies) {
    throw new Error(
      `YTDLP_COOKIES 文件不存在：${paths.cookies}。请核对绝对路径，或改用 YTDLP_COOKIES_FROM_BROWSER=chrome。`,
    )
  }

  if (mode === "subs") {
    args.push(
      "--skip-download",
      "--write-subs",
      "--write-auto-subs",
      "--sub-langs",
      "en.*,en",
      "--convert-subs",
      "vtt",
    )
  } else {
    args.push(
      "-f",
      "bestaudio/best",
      "-x",
      "--audio-format",
      "wav",
      "--audio-quality",
      "0",
      "--write-subs",
      "--write-auto-subs",
      "--sub-langs",
      "en.*,en",
      "--convert-subs",
      "vtt",
    )
  }

  args.push(url)

  const result = await runAsync(paths.ytDlp, args, {
    cwd: workDir,
    timeoutMs: mode === "subs" ? 120_000 : 420_000,
    env: {
      ...process.env,
      PATH: `${dirname(paths.ytDlp)}:${process.env.PATH || ""}`,
    },
  })

  if (result.code !== 0) {
    const detail = `${result.stderr}\n${result.stdout}`
    if (/sign in to confirm|not a bot|cookies/i.test(detail)) {
      const via = paths.cookiesFromBrowser
        ? `当前用浏览器配置 ${paths.cookiesFromBrowser}`
        : paths.cookies && existsSync(paths.cookies)
          ? `当前已加载 cookies 文件 ${paths.cookies}`
          : "当前未加载到有效 cookies"
      throw new Error(
        `YouTube 要求登录校验（${via}）。请确认 Chrome 已登录 youtube.com；.env 设 YTDLP_COOKIES_FROM_BROWSER=chrome 后重启 npm run dev；或重新导出 cookies.txt 并设置 YTDLP_COOKIES=绝对路径。`,
      )
    }
    throw new Error(
      `yt-dlp 失败：${detail.replace(/\s+/g, " ").trim().slice(0, 360)}`,
    )
  }

  const printed = result.stdout
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
  // yt-dlp prints may interleave; discover files on disk instead.
  const vtt = findFirstFile(workDir, [".vtt"])
  const audio =
    findFirstFile(workDir, [".wav", ".mp3", ".m4a", ".webm", ".opus"]) || null
  const title =
    printed.find((line) => !line.includes("/") && line.length > 3) ||
    "Local media"
  const durationLine = printed.find((line) => /^\d+(\.\d+)?$/.test(line))
  const durationSec = durationLine ? Number(durationLine) : null

  if (
    mode === "audio" &&
    durationSec &&
    Number.isFinite(durationSec) &&
    durationSec > MAX_AUDIO_SECONDS
  ) {
    throw new Error(
      `音频约 ${Math.round(durationSec / 60)} 分钟，超过本地 Demo 上限（${MAX_AUDIO_SECONDS / 60} 分钟）。请换短片或先下字幕。`,
    )
  }

  return { title, vtt, audio, rawLog: result.stderr.slice(0, 500) }
}

async function whisperTranscribe(audioPath: string, workDir: string) {
  const paths = resolveLocalAsrPaths()
  if (!paths.whisperCli || !paths.whisperModel) {
    throw new Error("whisper.cpp 未就绪。请运行 npm run setup:local-asr。")
  }

  // whisper.cpp prefers wav; convert if needed.
  let wavPath = audioPath
  if (!audioPath.toLowerCase().endsWith(".wav")) {
    if (!paths.ffmpeg) {
      throw new Error("需要 ffmpeg 把音频转成 wav。")
    }
    wavPath = join(workDir, `whisper-${randomBytes(4).toString("hex")}.wav`)
    const converted = await runAsync(
      paths.ffmpeg,
      ["-y", "-i", audioPath, "-ar", "16000", "-ac", "1", wavPath],
      { timeoutMs: 120_000 },
    )
    if (converted.code !== 0) {
      throw new Error(`ffmpeg 转码失败：${converted.stderr.slice(0, 240)}`)
    }
  }

  const outBase = join(workDir, "whisper-out")
  const libDir = dirname(paths.whisperCli)
  const result = await runAsync(
    paths.whisperCli,
    [
      "-m",
      paths.whisperModel,
      "-f",
      wavPath,
      "-l",
      "en",
      "-oj",
      "-of",
      outBase,
      "-np",
    ],
    {
      timeoutMs: 600_000,
      env: {
        ...process.env,
        LD_LIBRARY_PATH: `${libDir}${process.env.LD_LIBRARY_PATH ? `:${process.env.LD_LIBRARY_PATH}` : ""}`,
        DYLD_LIBRARY_PATH: `${libDir}${process.env.DYLD_LIBRARY_PATH ? `:${process.env.DYLD_LIBRARY_PATH}` : ""}`,
      },
    },
  )

  if (result.code !== 0) {
    throw new Error(
      `whisper.cpp 失败：${(result.stderr || result.stdout).slice(0, 360)}`,
    )
  }

  const jsonPath = `${outBase}.json`
  if (!existsSync(jsonPath)) {
    const txtPath = `${outBase}.txt`
    if (existsSync(txtPath)) {
      const text = readFileSync(txtPath, "utf8").replace(/\s+/g, " ").trim()
      return { text, cues: [] as TranscriptCue[] }
    }
    throw new Error("whisper.cpp 没有写出 JSON/文本结果。")
  }

  return cuesFromWhisperJson(readFileSync(jsonPath, "utf8"))
}

export async function ingestWithLocalAsr(url: string): Promise<IngestResult> {
  const status = getLocalAsrStatus()
  if (!status.ready) {
    throw new Error(status.notesZh.join(" ") || "本地 ASR 工具未就绪。")
  }

  const workDir = makeWorkDir(url)
  try {
    // 1) Prefer yt-dlp English subs (no media bytes) when available.
    try {
      const subsOnly = await ytDlpFetch(url, workDir, "subs")
      if (subsOnly.vtt && statSync(subsOnly.vtt).size > 40) {
        const cues = parseVttCues(readFileSync(subsOnly.vtt, "utf8"))
        const text = cues
          .map((cue) => cue.text)
          .join(" ")
          .replace(/\s+/g, " ")
          .trim()
        if (text.length >= 40) {
          return {
            kind: "youtube",
            title: subsOnly.title,
            url,
            text: text.slice(0, MAX_TEXT),
            method: "yt-dlp-subs",
            cues,
            warning:
              "使用 yt-dlp 拉取英文字幕（未下载音视频）。临时文件仅存本机 .local-media/。",
          }
        }
      }
    } catch {
      // Fall through to audio + whisper.cpp.
    }

    // 2) Download audio via yt-dlp, then local whisper.cpp.
    const media = await ytDlpFetch(url, workDir, "audio")
    if (media.vtt && statSync(media.vtt).size > 40) {
      const cues = parseVttCues(readFileSync(media.vtt, "utf8"))
      const text = cues
        .map((cue) => cue.text)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim()
      if (text.length >= 40) {
        return {
          kind: "youtube",
          title: media.title,
          url,
          text: text.slice(0, MAX_TEXT),
          method: "yt-dlp-subs+audio",
          cues,
          warning:
            "yt-dlp 在下载音频时顺带拿到字幕；已用字幕切片，未跑 whisper.cpp。",
        }
      }
    }

    if (!media.audio) {
      throw new Error("yt-dlp 没有产出音频文件。")
    }

    const whispered = await whisperTranscribe(media.audio, workDir)
    if (whispered.text.length < 40) {
      throw new Error("whisper.cpp 转录太短，换一条有清晰英语人声的材料。")
    }

    return {
      kind: "audio",
      title: media.title,
      url,
      text: whispered.text.slice(0, MAX_TEXT),
      method: "yt-dlp+whisper.cpp",
      cues: whispered.cues.length > 0 ? whispered.cues : undefined,
      warning:
        "本地管线：yt-dlp 下载音频 → whisper.cpp 转写。媒体只暂存在本机 .local-media/，不会上传仓库。",
    }
  } finally {
    // Keep disk tidy in the Demo VM / laptops.
    cleanupDir(workDir)
  }
}
