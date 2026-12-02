# TTS providers（试听对比）

学习例句若用浏览器 Web Speech，常会显得机械。本仓库支持在 **服务端** 切换云端 TTS，前端用 `<audio>` 播放，并保留浏览器作为对照。

## 已接入

| Provider | Env | Endpoint | Notes |
| --- | --- | --- | --- |
| Boson Higgs TTS | `BOSON_API_KEY` | `https://api.boson.ai/v1/audio/speech` | 李沐团队 / Boson AI；模型默认 `higgs-tts-3.1` |
| 网关 TTS（OpenAI 兼容） | 复用 `OPENAI_API_KEY`（默认开启） | `{OPENAI_TTS_BASE_URL\|OPENAI_BASE_URL}/audio/speech` | 默认 `qwen-audio-3.1-tts-flash` + `longanhuan_v3.1`（llm.azopenai.com 实测） |
| Browser | 无 | Web Speech API | 默认兜底；音色取决于本机 |

## 配置示例

```bash
# 推荐：Higgs
BOSON_API_KEY=bai-xxxx
BOSON_TTS_MODEL=higgs-tts-3.1

# 网关 TTS（与聊天共用密钥；llm.azopenai.com 可用）
OPENAI_TTS_ENABLED=true
OPENAI_TTS_MODEL=qwen-audio-3.1-tts-flash
```

说明（llm.azopenai.com `/v1/models` 扫到的语音相关 ID）：

| 模型 | 结果 |
| --- | --- |
| `qwen-audio-3.1-tts-flash` | **可用**（音色 `longanhuan_v3.1`） |
| `gpt-4o-mini-tts` / `tts-1` | 列表有，但当前分组 **无可用渠道** |
| `speech-2.6-hd` / `speech-2.8-hd` | 需 MiniMax 专用参数，当前网关转换失败 |

改完 `.env` 后重启 `npm run dev`。密钥只放服务端，不要提交。

## 试听入口

- `/lab` — 同句切换引擎
- `/listen` — 听力页「听原句」跟随所选引擎
- `GET /api/tts` — 查看哪些 provider 已配置
- `POST /api/tts` — `{ text, provider, voice }` → mp3

## 官方链接

- 试玩：https://www.boson.ai/workspace/avatar-preview
- Blog：https://www.boson.ai/blog/higgs-audio-v3-tts
- API：https://docs.boson.ai/models/higgs-audio-tts/overview
- HF：https://huggingface.co/bosonai/higgs-audio-v3-tts-4b
