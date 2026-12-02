# Research & Speak — 问题与上下文交接

> 日期：2026-12-02（Asia/Shanghai）  
> 用途：给同事快速了解当前进度、已知坑、本机跑通方式  
> **安全：本文与代码包均不含真实 API Key。请各自使用自己的密钥，写入本机 `.env`，勿提交仓库。**

---

## 1. 项目是什么

**Research & Speak**：中文界面的英语口语练习演示（AI Agents 主题）。

典型路径：

1. 内容包 / 搜索 / **切片台**导入材料  
2. 切片保存到 **听力** 跟读  
3. **学习台** Tutor、**口语室** 任务（当前仍以 Week 1 内置教材为主）

技术栈：Next.js 16（App Router）+ TypeScript + Tailwind + shadcn。

本地 ASR：`yt-dlp` + `whisper.cpp`（可选）。  
云端能力：兼容 OpenAI 的 LLM / TTS（如 `llm.azopenai.com`）、可选 Boson Higgs TTS。

---

## 2. 今天已跑通的事

在 **Intel Mac** 上已验证：

| 能力 | 状态 |
|------|------|
| `npm install` + Webpack 开发服 | ✅ |
| 网页链接导入（如 arXiv） | ✅ |
| 粘贴英文稿 → 文本切片 | ✅ |
| 本地 ASR 工具安装（yt-dlp / ffmpeg / whisper.cpp tiny.en） | ✅ |
| YouTube + 本地 ASR → 切片 → 听力（`imported`） | ✅ |

**关键本机命令（同事可照抄）：**

```bash
cd research-and-speak
cp .env.example .env
# 编辑 .env：填 OPENAI_API_KEY；YouTube 建议加：
# YTDLP_COOKIES_FROM_BROWSER=chrome

export PATH="$HOME/Library/Python/3.9/bin:$HOME/bin:$HOME/.local/bin:$PATH"
npm install
# Intel Mac 无 Webpack（不要用默认 Turbopack）
npx next dev --webpack --port 38501
```

浏览器打开：<http://127.0.0.1:38501>

建议固定用 **38501**，避免与 Cursor 云端端口转发（常见 38471）撞车。

---

## 3. 架构关系（容易误解）

```
切片台 ──「保存到听力页」──► 听力页（本机 localStorage）
                                 │
内容包 / 学习台 / 口语室 ◄────────┘ 目前基本不自动同步
         ▲
         └── 仍以代码内置「Week 1 · AI Agents」为主
```

要点：

- **导入切片只进入听力**，左侧标 `imported ·`。  
- **学习台 / 口语室不会自动出现导入内容**；主题碰巧相关，但不是同一条数据。  
- UX 分组、跨页串联已列为后续改造，今天优先跑通 YouTube 本地 ASR。

---

## 4. 问题清单与处理

### 4.1 在家目录跑 `npm` → ENOENT

**现象：** `npm run setup:local-asr` 报找不到 `package.json`。  
**原因：** 不在项目目录。  
**处理：** `cd …/research-and-speak` 再执行。

### 4.2 GitHub 分支缺本地 ASR 脚本

**现象：** `Missing script: "setup:local-asr"`。  
**原因：** 旧分支未同步。  
**处理：** `git pull` 含 `setup:local-asr` 的分支后再装。

### 4.3 Homebrew / Intel Mac

**现象：** 官方安装脚本提示不支持，或没有 `brew`。  
**处理：** 不依赖 Homebrew：

- `yt-dlp`：`pip install --user`  
- `cmake`：`pip install --user cmake`  
- `ffmpeg`：evermeet 静态包放到 `~/bin`  
- PATH：`~/Library/Python/3.9/bin` 与 `~/bin`

### 4.4 `yt-dlp: command not found`（已 pip 安装）

**原因：** macOS pip 装到 `~/Library/Python/3.9/bin`，不在默认 PATH。  
**处理：** 写入 `~/.zprofile` 并 `export PATH=...`。

### 4.5 模型下载连不上 Hugging Face

**现象：** `curl` 超时 `huggingface.co`。  
**处理：** 用镜像，例如：

```bash
curl -fL -o tools/whisper.cpp/models/ggml-tiny.en.bin \
  "https://hf-mirror.com/ggerganov/whisper.cpp/resolve/main/ggml-tiny.en.bin"
```

安装脚本已优先尝试 `hf-mirror.com`。

### 4.6 Turbopack 在 darwin/x64 不可用

**现象：** `Turbopack is not supported on this platform (darwin/x64)`。  
**处理：** `next dev --webpack`；`package.json` 的 `dev`/`build` 已默认加 `--webpack`。

### 4.7 `@next/swc-darwin-x64` 损坏

**现象：** `dlopen` / `__TEXT ... beyond end of file`，退回 WASM 极慢。  
**处理：** 重装原生包，确认约 80MB+：

```bash
rm -rf node_modules/@next/swc-darwin-x64 .next
npm install @next/swc-darwin-x64@16.4.6 --force
```

### 4.8 `Cannot find module '@tailwindcss/postcss'`

**原因：** Webpack 路径需要 PostCSS 插件（Turbopack 用另一套）。  
**处理：** 已加 `postcss.config.mjs` 与 `@tailwindcss/postcss` 依赖；`npm install` 后重启。

### 4.9 YouTube「要求登录校验」

**原因：** yt-dlp 被 YouTube bot/登录墙拦截。  
**推荐（已在 Mac 跑通）：**

```bash
YTDLP_COOKIES_FROM_BROWSER=chrome
```

Chrome 保持登录 <https://www.youtube.com>。备选：扩展导出 `cookies.txt` + `YTDLP_COOKIES=/绝对路径`。

### 4.10 终端 yt-dlp 通、页面仍报无 cookies

**现象：** 命令行 `--cookies-from-browser chrome` 能打印标题，页面仍「未加载到有效 cookies」。  
**根因 A：** Next 路由未读到 `.env` 中的自定义变量。  
**修复：** `lib/ingest/local-asr.ts` 运行时直接读 `.env` / `.env.local`。  
**根因 B：** 浏览器打开的是 **Cursor 云端转发的 38471**，不是本机 Next（状态里出现 `/home/ubuntu`、`/agent/repos`）。  
**处理：** 本机改用 **38501**，并用下面命令确认：

```bash
curl -s http://127.0.0.1:38501/api/local-asr | python3 -m json.tool
```

期望：

- `path` 含 `/Users/你的用户名/...`  
- `cookies.configured: true`  
- `cookies.path: "browser:chrome"`

### 4.11 「导入链接」点不动 / 像卡住

按钮仅在「导入中」或 URL 为空时禁用。若文字变成「导入中…」是在跑 yt-dlp/whisper，可等 1–3 分钟；看本机 next 终端是否有 `POST /api/local-asr`。

---

## 5. 环境变量（勿提交真实值）

复制 `.env.example` → `.env`：

| 变量 | 说明 |
|------|------|
| `OPENAI_BASE_URL` | 兼容 OpenAI 的网关，如 `https://llm.azopenai.com/v1` |
| `OPENAI_API_KEY` | **私钥，勿分享、勿入库** |
| `OPENAI_MODEL` | 如 `claude-sonnet-5-5`（以网关可用模型为准） |
| `OPENAI_TTS_*` | 云端朗读；网关实测可用 qwen TTS 系列 |
| `BOSON_API_KEY` | 可选 Higgs TTS |
| `YTDLP_COOKIES_FROM_BROWSER` | 推荐 `chrome` |
| `YTDLP_COOKIES` | 可选，cookies 文件绝对路径 |

---

## 6. 给同事的最短路径

1. 解压本代码包，进入 `research-and-speak/`  
2. `cp .env.example .env`，只在本地填密钥  
3. `npm install`  
4. （可选）`npm run setup:local-asr`；国内模型用 hf-mirror  
5. Intel Mac：`npx next dev --webpack --port 38501`  
6. YouTube：`.env` 设 `YTDLP_COOKIES_FROM_BROWSER=chrome`，Chrome 已登录  
7. `curl` 检查 `/api/local-asr` 后再在切片页导入  

**不要**把 `.env`、cookies 文件、密钥截图发到群聊或提交 Git。

---

## 7. 后续建议（未做）

1. UX：听力区分「我的导入 / 本周教材」；导入材料能否进入学习台/口语室  
2. 端口/环境说明写进 README（避免云端 38471 混淆）  
3. Python 3.9 对 yt-dlp 已弃用警告，可升级 3.10+  
4. GitHub Pages 为静态导出；完整 TTS/API 需可跑 Node 的环境（如已认领的 Vercel）

---

## 8. 包内文件说明

| 路径 | 说明 |
|------|------|
| `research-and-speak/` | 应用源码（无 `node_modules` / `.env` / `.next` / whisper 构建产物） |
| `docs/handoff-context.md` | 本文 |
| `docs/handoff-context.html` | 同内容 HTML |

安装依赖与本地 ASR 需同事本机执行；`tools/whisper.cpp` 需 `setup:local-asr` 生成。
