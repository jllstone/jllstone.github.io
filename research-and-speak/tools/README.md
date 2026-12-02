# Local ASR tools

Research & Speak can ingest media with:

- [yt-dlp](https://github.com/yt-dlp/yt-dlp) — download audio / available subtitles
- [whisper.cpp](https://github.com/ggml-org/whisper.cpp) — local speech-to-text (incl. Apple Silicon)

## Setup

From the project root:

```bash
npm run setup:local-asr
```

This clones `tools/whisper.cpp`, downloads `ggml-tiny.en.bin`, builds `whisper-cli`, and ensures `yt-dlp` is on your PATH.

On macOS (Apple Silicon):

```bash
brew install ffmpeg cmake
npm run setup:local-asr
```

## Runtime

Temporary media lands in `.local-media/` (gitignored) and is deleted after each job.

Optional `.env`:

```bash
YTDLP_COOKIES=/absolute/path/cookies.txt
WHISPER_CPP_MODEL=ggml-tiny.en.bin
# WHISPER_CPP_CLI=/custom/path/whisper-cli
# YT_DLP_PATH=/custom/path/yt-dlp
```

YouTube may require browser cookies in cloud / datacenter IPs.

## Not for GitHub Pages

Static Pages has no Node server, so this path only works with `npm run dev` / a Node host (e.g. Vercel is unrelated — these binaries run on the machine hosting the API).
