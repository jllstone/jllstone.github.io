#!/usr/bin/env bash
# Install yt-dlp + build whisper.cpp (tiny.en) for local Research & Speak ASR.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TOOLS="$ROOT/tools"
WHISPER="$TOOLS/whisper.cpp"
MODEL_NAME="${WHISPER_CPP_MODEL:-ggml-tiny.en.bin}"

mkdir -p "$TOOLS" "$ROOT/.local-media"
touch "$ROOT/.local-media/.gitkeep"

# macOS pip --user puts bins under ~/Library/Python/<ver>/bin (not ~/.local/bin).
for pybin in "$HOME"/Library/Python/*/bin; do
  [[ -d "$pybin" ]] && PATH="$pybin:$PATH"
done
export PATH="$HOME/bin:$HOME/.local/bin:$PATH"

resolve_yt_dlp() {
  if command -v yt-dlp >/dev/null 2>&1; then
    command -v yt-dlp
    return 0
  fi
  for candidate in \
    "$HOME/.local/bin/yt-dlp" \
    "$HOME"/Library/Python/*/bin/yt-dlp \
    /usr/local/bin/yt-dlp \
    /opt/homebrew/bin/yt-dlp; do
    if [[ -x "$candidate" ]]; then
      echo "$candidate"
      return 0
    fi
  done
  return 1
}

echo "==> yt-dlp"
if ! resolve_yt_dlp >/dev/null; then
  python3 -m pip install -U --user yt-dlp
  for pybin in "$HOME"/Library/Python/*/bin; do
    [[ -d "$pybin" ]] && PATH="$pybin:$PATH"
  done
  export PATH
fi
YT_DLP_BIN="$(resolve_yt_dlp)" || {
  echo "!! yt-dlp still not found after pip install." >&2
  echo "   Try: export PATH=\"\$HOME/Library/Python/3.9/bin:\$PATH\"" >&2
  exit 1
}
"$YT_DLP_BIN" --version

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "!! ffmpeg not found." >&2
  echo "   Without Homebrew, download a static binary:" >&2
  echo "     mkdir -p \"\$HOME/bin\" && cd /tmp" >&2
  echo "     curl -L -o ffmpeg.zip https://evermeet.cx/ffmpeg/getrelease/ffmpeg/zip" >&2
  echo "     unzip -o ffmpeg.zip && mv ffmpeg \"\$HOME/bin/\" && chmod +x \"\$HOME/bin/ffmpeg\"" >&2
  echo "     export PATH=\"\$HOME/bin:\$PATH\"" >&2
fi

echo "==> cmake (needed to build whisper.cpp)"
if ! command -v cmake >/dev/null 2>&1; then
  echo "cmake missing — installing via pip --user"
  python3 -m pip install -U --user cmake
  for pybin in "$HOME"/Library/Python/*/bin; do
    [[ -d "$pybin" ]] && PATH="$pybin:$PATH"
  done
  export PATH
fi
if ! command -v cmake >/dev/null 2>&1; then
  echo "!! cmake still not found. Install Xcode CLT + cmake, then re-run." >&2
  exit 1
fi
cmake --version | head -1

echo "==> whisper.cpp"
if [[ ! -d "$WHISPER/.git" ]]; then
  git clone --depth 1 https://github.com/ggml-org/whisper.cpp.git "$WHISPER"
fi

if [[ ! -f "$WHISPER/models/$MODEL_NAME" ]]; then
  short="${MODEL_NAME#ggml-}"
  short="${short%.bin}"
  dest="$WHISPER/models/$MODEL_NAME"
  mkdir -p "$WHISPER/models"

  # whisper.cpp's download script hardcodes huggingface.co, which is often
  # unreachable from mainland China. Prefer mirrors, then official, then script.
  mirrors=(
    "${WHISPER_MODEL_URL:-}"
    "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/${MODEL_NAME}"
    "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/${MODEL_NAME}"
  )

  downloaded=0
  for url in "${mirrors[@]}"; do
    [[ -z "$url" ]] && continue
    echo "==> model download: $url"
    if curl -fL --connect-timeout 20 --retry 2 --retry-delay 2 -o "$dest.partial" "$url"; then
      mv "$dest.partial" "$dest"
      downloaded=1
      break
    fi
    rm -f "$dest.partial"
  done

  if [[ "$downloaded" -ne 1 ]]; then
    echo "==> falling back to whisper.cpp download-ggml-model.sh"
    (
      cd "$WHISPER"
      bash ./models/download-ggml-model.sh "$short"
    ) || {
      echo "!! Could not download $MODEL_NAME." >&2
      echo "   Manual (China mirror):" >&2
      echo "   mkdir -p \"$WHISPER/models\"" >&2
      echo "   curl -fL -o \"$dest\" \"https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/${MODEL_NAME}\"" >&2
      exit 1
    }
  fi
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
echo "  yt-dlp: $YT_DLP_BIN"
echo "  whisper-cli: $WHISPER/build/bin/whisper-cli"
echo "  model: $WHISPER/models/$MODEL_NAME"
echo "  ffmpeg: $(command -v ffmpeg || echo MISSING)"
echo
echo "Keep this PATH in your shell (add to ~/.zprofile if needed):"
echo "  export PATH=\"\$HOME/Library/Python/3.9/bin:\$HOME/bin:\$HOME/.local/bin:\$PATH\""
echo
echo "Optional for YouTube bot checks:"
echo "  export YTDLP_COOKIES=/absolute/path/cookies.txt"
echo
echo "Then restart npm run dev and use Pipeline → 本地 yt-dlp + whisper.cpp"
