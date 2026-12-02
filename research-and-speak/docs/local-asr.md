# 本地 ASR：yt-dlp + whisper.cpp

官方项目：

- [yt-dlp](https://github.com/yt-dlp/yt-dlp)
- [whisper.cpp](https://github.com/ggml-org/whisper.cpp)

## 一键安装

```bash
npm run setup:local-asr
```

会安装/检查：

1. `yt-dlp`（pip）
2. `ffmpeg`（需系统已装）
3. `tools/whisper.cpp` + `ggml-tiny.en.bin` + `whisper-cli`

Apple Silicon：

```bash
brew install ffmpeg cmake
npm run setup:local-asr
```

## 在产品里怎么用

1. 重启 `npm run dev`
2. 打开 `/pipeline`
3. 勾选 **本地 ASR：yt-dlp + whisper.cpp**
4. 粘贴视频 / 播客 URL → 导入

管线顺序：

1. yt-dlp 尽量只拉英文字幕（不下载片子）
2. 没有可用字幕 → yt-dlp 抽音频 → whisper.cpp 转写
3. 结果按时间 cue 切片，可送进听力页

临时文件在 `.local-media/`，任务结束后删除；**不进 git**。

## 状态接口

- `GET /api/local-asr` — 工具是否就绪
- `POST /api/local-asr` `{ "url": "https://..." }` — 执行本地导入

## YouTube cookies

数据中心 IP 常被 YouTube 要求登录。浏览器导出 `cookies.txt` 后：

```bash
YTDLP_COOKIES=/absolute/path/cookies.txt
```

详见 [yt-dlp FAQ](https://github.com/yt-dlp/yt-dlp/wiki/FAQ#how-do-i-pass-cookies-to-yt-dlp)。
