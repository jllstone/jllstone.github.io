export type AudioSegment = {
  id: string
  sourceId: string
  title: string
  kind: "paper" | "engineering" | "talk" | "podcast" | "drill"
  level: "A2" | "B1" | "B2"
  durationHint: string
  text: string
  focus: string[]
  shadowTip: string
  /** Why this sentence exists in the learning path */
  purposeZh?: string
  /** What the learner should be able to say after practice */
  canSayZh?: string
  /** Short Chinese gloss — UI only, never spoken by TTS */
  zhHint?: string
}

export const week1Segments: AudioSegment[] = [
  {
    id: "seg-react-loop",
    sourceId: "react-paper",
    title: "ReAct loop in one breath",
    kind: "paper",
    level: "B1",
    durationHint: "20–30 秒",
    text: "ReAct asks a language model to interleave reasoning traces and actions. A thought updates the plan. An action queries an external tool or environment. An observation comes back and grounds the next thought.",
    focus: ["interleave", "reasoning traces", "observation", "grounds"],
    shadowTip: "把 Thought / Action / Observation 三个重音读清楚，不要一口气糊过去。",
    purposeZh: "建立本周核心图景：模型如何一边想、一边做、一边用观察校正。",
    canSayZh: "能用英语说清 Thought → Action → Observation 闭环。",
    zhHint: "ReAct 让模型交错产生推理痕迹与行动；观察会把下一步思考钉在现实上。",
  },
  {
    id: "seg-react-vs-cot",
    sourceId: "react-paper",
    title: "Why CoT alone is not enough",
    kind: "paper",
    level: "B2",
    durationHint: "25–35 秒",
    text: "Chain-of-thought reasoning can be powerful, but it stays inside the model's own knowledge. Without actions, the model cannot fetch missing facts, and hallucinations can compound across steps.",
    focus: ["chain-of-thought", "hallucinations", "compound"],
    shadowTip: "hallucinations 的重音在 lu，不要读成四个平均音节。",
    purposeZh: "练一个可拿去讨论的对比：纯思考 vs 带行动的推理。",
    canSayZh: "能解释为什么只靠 chain-of-thought 不够。",
    zhHint: "思维链很强，但仍困在模型已有知识里；没有行动就补不了缺失事实。",
  },
  {
    id: "seg-workflow-vs-agent",
    sourceId: "anthropic-agents",
    title: "Workflow versus agent",
    kind: "engineering",
    level: "B1",
    durationHint: "20–30 秒",
    text: "A workflow follows predefined code paths. An agent lets the model decide which tools to use and how to continue. Start simple. Add agent complexity only when flexibility is worth the latency and cost.",
    focus: ["workflow", "predefined", "latency", "cost"],
    shadowTip: "workflow 和 agent 对比时，用轻微停顿分开两个定义。",
    purposeZh: "工程路径关键句：先简单工作流，再决定要不要上 agent。",
    canSayZh: "能向同事说明 workflow 与 agent 的取舍。",
    zhHint: "工作流走预定路径；agent 让模型自己选工具。复杂系统只有在灵活性值得延迟与成本时才加。",
  },
  {
    id: "seg-when-not-agent",
    sourceId: "anthropic-agents",
    title: "When not to build an agent",
    kind: "engineering",
    level: "B1",
    durationHint: "15–25 秒",
    text: "For many products, a single well-prompted model call with retrieval is enough. Agentic systems trade latency and cost for better performance on open-ended tasks.",
    focus: ["retrieval", "trade", "open-ended"],
    shadowTip: "trade A for B 读成一个意群：用延迟和成本，换开放性任务的表现。",
    purposeZh: "学会说“什么时候不要做 agent”，讨论里更有说服力。",
    canSayZh: "能判断何时单次调用 + retrieval 就够。",
    zhHint: "很多产品一次写好的提示加检索就够；agent 用延迟和成本换开放性任务表现。",
  },
  {
    id: "seg-product-pitch",
    sourceId: "yc-ai-playbook",
    title: "Product narrative drill",
    kind: "talk",
    level: "B1",
    durationHint: "20–30 秒",
    text: "We are building a learning loop for researchers and engineers. They study the same AI topic, practice speaking separately, then meet for a short English discussion with an AI moderator.",
    focus: ["learning loop", "separately", "moderator"],
    shadowTip: "这是产品叙事语气：稳、清楚，不要学术腔太重。",
    purposeZh: "把本产品说清楚——口语室与讨论室都用得上。",
    canSayZh: "能用 20 秒介绍 Research & Speak 在做什么。",
    zhHint: "我们做一个学习闭环：同一主题、各自练说、再短时英文讨论，并由 AI 主持人协助。",
  },
  {
    id: "seg-clarify",
    sourceId: "latent-space-supabase",
    title: "Clarification move",
    kind: "podcast",
    level: "A2",
    durationHint: "10–15 秒",
    text: "Sorry, just to make sure I follow you — are you saying the bottleneck is tool reliability, or the orchestration layer?",
    focus: ["just to make sure", "bottleneck", "orchestration"],
    shadowTip: "这是讨论里的澄清句，升调落在最后的选择问。",
    purposeZh: "讨论室救命句：听不懂时先澄清，而不是假装听懂。",
    canSayZh: "能在双人讨论里礼貌地确认对方意思。",
    zhHint: "抱歉确认一下——你是说瓶颈在工具可靠性，还是编排层？",
  },
  {
    id: "seg-terms",
    sourceId: "react-paper",
    title: "Technical terms burst",
    kind: "drill",
    level: "A2",
    durationHint: "10–15 秒",
    text: "ReAct. Reasoning trace. Tool use. Grounding. Workflow. Agent. Evaluation. Reliability.",
    focus: ["ReAct", "Grounding", "Reliability"],
    shadowTip: "术语要咬字清楚；每个词后留半拍。",
    purposeZh: "先把术语咬清楚，后面跟读长句才不会糊。",
    canSayZh: "能单独、清楚地读出本周关键词。",
    zhHint: "本周核心术语清单：先读准，再放进完整句子。",
  },
]
