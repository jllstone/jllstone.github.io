#!/usr/bin/env bash
# Install yt-dlp + build whisper.cpp (tiny.en) for local Research & Speak ASR.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TOOLS="$ROOT/tools"
WHISPER="$TOOLS/whisper.cpp"
MODEL_NAME="${WHISPER_CPP_MODEL:-ggml-tiny.en.bin}"

mkdir -p "$TOOLS" "$ROOT/.local-media"
touch "$ROOT/.local-media/.gitkeep"

echo "==> yt-dlp"
if ! command -v yt-dlp >/dev/null 2>&1 && [[ ! -x "$HOME/.local/bin/yt-dlp" ]]; then
  python3 -m pip install -U yt-dlp
fi
export PATH="$HOME/.local/bin:$PATH"
yt-dlp --version

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "!! ffmpeg not found. Install it (brew install ffmpeg / apt install ffmpeg)." >&2
fi

echo "==> whisper.cpp"
if [[ ! -d "$WHISPER/.git" ]]; then
  git clone --depth 1 https://github.com/ggml-org/whisper.cpp.git "$WHISPER"
fi

if [[ ! -f "$WHISPER/models/$MODEL_NAME" ]]; then
  (
    cd "$WHISPER"
    # download-ggml-model.sh expects names like tiny.en / base.en
    short="${MODEL_NAME#ggml-}"
    short="${short%.bin}"
    bash ./models/download-ggml-model.sh "$short"
  )
fi

if [[ ! -x "$WHISPER/build/bin/whisper-cli" ]]; then
  (
    cd "$WHISPER"
    rm -rf build
    # Prefer g++ when the default c++ is clang without libstdc++.
    if command -v g++ >/dev/null 2>&1; then
      CXX=g++ CC=gcc cmake -B build -DWHISPER_BUILD_TESTS=OFF
    else
      cmake -B build -DWHISPER_BUILD_TESTS=OFF
    fi
    cmake --build build -j "${WHISPER_BUILD_JOBS:-2}" --target whisper-cli
  )
fi

echo
echo "Ready:"
echo "  yt-dlp: $(command -v yt-dlp || echo "$HOME/.local/bin/yt-dlp")"
echo "  whisper-cli: $WHISPER/build/bin/whisper-cli"
echo "  model: $WHISPER/models/$MODEL_NAME"
echo
echo "Optional for YouTube bot checks:"
echo "  export YTDLP_COOKIES=/absolute/path/cookies.txt"
echo
echo "Then restart npm run dev and use Pipeline → 本地 yt-dlp + whisper.cpp"
