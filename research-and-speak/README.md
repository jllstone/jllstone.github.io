# Research & Speak · 本地演示包

AI 论文驱动的专业英语学习与交流演示。首期主题：**AI Agents — From Research to Engineering Practice**。

这不是完整产品，也不是通用聊天机器人。它演示一周学习闭环：

1. 本周主题与双人路径
2. 多来源内容包策展
3. 学习台（精读提纲 + Research Tutor）
4. 听力与跟读（浏览器 TTS / ASR + 文本重合度反馈）
5. 口语室（English Coach + 麦克风）
6. 双人讨论室（Moderator + 可选房间同步）
7. 内容切片台、本机能力曲线、Voice Lab
8. 复盘与知识迁移

## 在 Cursor 里打开

1. 用 Cursor 打开本项目文件夹。
2. 复制环境变量：

   ```bash
   cp .env.example .env
   ```

3. 在 `.env` 填入 `OPENAI_API_KEY`。若本机 Grok / 代理已配好 Sonnet，把 `OPENAI_BASE_URL` 与 `OPENAI_MODEL` 指到对应兼容端点即可。密钥只放本机，不要提交，也不要写进前端。
4. 安装并启动：

   ```bash
   npm install
   npm run dev
   ```

5. 打开 [http://127.0.0.1:38471](http://127.0.0.1:38471)。

没有密钥时，页面、内容包、听力 TTS/ASR、Voice Lab、本机曲线仍可用；Tutor / Coach / Moderator / 发音反馈 / 切片需要模型。改完 `.env` 后需重启 `npm run dev`。

## 部署给同伴试用

第三方 TTS / Tutor 等需要 Node 服务端，**完整版用 Vercel**：

- 完整版：https://speedy-cedar-124hp8f.tmp.now/
- 入口页：https://jllstone.github.io/research-and-speak-demo/

GitHub Pages 只能托管静态站（浏览器语音预览）：

```bash
npm run build:github-pages
# 默认输出到 ../jllstone.github.io/research-and-speak
```

静态预览：https://jllstone.github.io/research-and-speak/

## 环境变量

| 变量 | 说明 |
| --- | --- |
| `OPENAI_API_KEY` | 必填才能调用模型；只在服务端使用 |
| `OPENAI_BASE_URL` | 可选，默认 `https://llm.azopenai.com/v1` |
| `OPENAI_MODEL` | 可选，默认 `claude-sonnet-5-5` |

模型请求走 OpenAI 兼容 Chat Completions，由 `/api/tutor`、`/api/speak`、`/api/discuss`、`/api/pronounce`、`/api/pipeline` 转发。

## 语音能力（当前）

- **识别**：浏览器 Web Speech ASR（推荐 Chrome / Edge）
- **朗读（可切换）**
  - 浏览器：按句切分、术语预处理、慢速 / 学习速 / 原速
  - **网关 TTS**：复用 `OPENAI_API_KEY`，默认 `qwen-audio-3.1-tts-flash`（见 [docs/tts-providers.md](docs/tts-providers.md)）
  - **Boson Higgs TTS**：可选，填 `BOSON_API_KEY`
- **试听**：`/lab` 同句对比引擎；`/listen` 的「听原句」跟随所选引擎
- **发音反馈**：ASR 文本重合度 + 模型提示（非音素级评分）
- **双人语音**：讨论室房间 ID + 轮次麦克风（内存同步，非 WebRTC）

## 怎么学（小白路径）

首页「第一次来？」给出约 25 分钟路径：目标句 → 词块 → 听力跟读 → 精读对比 → 30 秒口语 → 复盘。听力页每句标明「本句用途 / 练完能说」。

## 内容发现与切片

`/pipeline` 与 `/pack` 已合入 `content/catalog.json`（已核验官方链接目录）：

1. **官方资料目录**：按 papers / engineering / talks / podcasts 筛选；展示 title、source、时长或年份、`why_fit`
2. **视频 / 播客**：优先 YouTube iframe（`embed_url`）；用户选择 `official_chapters` 时仅追加 `?start=`，不加 `end`、不自行下切
3. **论文 / 工程文**：外链 `official_url`（论文为 arXiv abs）；同时有 `embed_url` 时并列「看视频 / 打开官方页」
4. **自动搜网**：本周策展种子 + Hacker News + iTunes Podcasts + Wikipedia（有密钥时模型会重排）
5. **链接导入 / 切片**：YouTube 公开字幕、网页正文、RSS shownotes；可选云端 Whisper 或本地 **yt-dlp + whisper.cpp**；保存到本机听力列表

本 Demo **不下载、不转存、不裁切** 音视频，也不把目录摘要 / `why_fit` 写成逐字稿。播客里若 `official_url` 仅为节目主页，UI 会标明，不编造单集路径。

## 本周材料

- ReAct 论文（arXiv）— 亦保留在官方目录（`already_in_week1`）
- Anthropic《Building Effective Agents》
- YC《Inside YC's AI Playbook》、Latent Space《Why Agents Love Supabase》（含已核对官方章节起点）
- 另有约 400 条已核验公开资料可在内容包 / 切片台发现

## 明确未实现

- 登录、数据库、跨设备同步
- 跟读仍用浏览器 Web Speech；材料转写可用本地 yt-dlp + whisper.cpp（`npm run setup:local-asr`）或云端 Whisper 兼容口
- WebRTC 实时双人通话
- 付费搜索引擎级全网爬取 / 无字幕视频的视觉切片
- 标准化能力测评（当前是本机练习量曲线）

## 脚本

- `npm run dev`：本地开发（端口 38471；默认 `--webpack`，兼容 Intel Mac）
- `npm test`：LLM 请求组装与 JSON 解析
- `npm run lint` / `npm run build`
