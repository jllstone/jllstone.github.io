export type MaterialType =
  | "paper"
  | "engineering"
  | "talk"
  | "podcast"
  | "launch"

export type MaterialStatus = "accepted" | "candidate" | "replaced" | "deferred"

export type Material = {
  id: string
  type: MaterialType
  title: string
  subtitle: string
  authors: string
  published: string
  duration: string
  difficulty: "入门" | "中阶" | "挑战"
  url: string
  shared: boolean
  forTracks: Array<"research" | "engineering" | "both">
  scores: {
    technical: number
    credibility: number
    language: number
    discussion: number
    practical: number
    fit: number
  }
  why: string
  languageValue: string
  caveats: string
  status: MaterialStatus
}

export type Claim = {
  id: string
  content: string
  sourceId: string
  locator: string
  type:
    | "Research Finding"
    | "Expert Opinion"
    | "Vendor Claim"
    | "Implementation Fact"
    | "Our Inference"
  confidence: "high" | "medium" | "low"
}

export type Term = {
  term: string
  gloss: string
  say: string
}

export type SpeakingTask = {
  id: string
  track: "research" | "engineering" | "both"
  title: string
  prompt: string
  scaffolds: string[]
  keywords: string[]
}

export type DiscussionCard = {
  id: string
  question: string
  why: string
}

export const week = {
  id: "week-1-agents",
  title: "AI Agents — From Research to Engineering Practice",
  weekLabel: "Week 1",
  status: "pilot-candidate",
  summary:
    "同一主题，两条路径：Ryu 看研究问题与方法创新；伙伴看架构、可靠性和工程取舍。随后各自用英语介绍，再一起讨论。",
  northStar:
    "Weekly Successful Topic Discussion：两人完成核心学习、各自英文介绍、完成实质性英文讨论，并各自带走一条知识迁移。",
} as const

export const learners = {
  ryu: {
    id: "ryu",
    name: "Ryu",
    track: "Research Track",
    focus: "研究问题、方法创新、HCI / Agent / 具身智能启发",
  },
  partner: {
    id: "partner",
    name: "学习伙伴",
    track: "Engineering Track",
    focus: "系统架构、可靠性、端侧部署、产品工程取舍",
  },
} as const

export const materials: Material[] = [
  {
    id: "react-paper",
    type: "paper",
    title: "ReAct: Synergizing Reasoning and Acting in Language Models",
    subtitle: "ICLR 2023 · Foundational paper",
    authors: "Yao, Zhao, Yu, Du, Shafran, Narasimhan, Cao",
    published: "2022-10 / ICLR 2023",
    duration: "45–70 分钟精读",
    difficulty: "中阶",
    url: "https://arxiv.org/abs/2210.03629",
    shared: true,
    forTracks: ["both"],
    scores: {
      technical: 24,
      credibility: 19,
      language: 14,
      discussion: 14,
      practical: 8,
      fit: 9,
    },
    why: "建立 Agent 的基础范式：把 reasoning trace 与 action 交错，而不是只做 CoT 或只做 action。",
    languageValue: "适合练学术复述：problem → method → contribution → limitation。",
    caveats: "写作偏学术长句。口语练习时先压缩成短句，再回到论文表达。",
    status: "accepted",
  },
  {
    id: "anthropic-agents",
    type: "engineering",
    title: "Building Effective Agents",
    subtitle: "Anthropic Engineering · Workflows vs Agents",
    authors: "Anthropic",
    published: "2024-12-19",
    duration: "30–45 分钟",
    difficulty: "入门",
    url: "https://www.anthropic.com/engineering/building-effective-agents",
    shared: true,
    forTracks: ["both"],
    scores: {
      technical: 20,
      credibility: 18,
      language: 18,
      discussion: 13,
      practical: 9,
      fit: 9,
    },
    why: "把研究概念落到工程实践：workflow、agent、何时该简单、如何评估。",
    languageValue: "产品/工程口语非常自然，适合训练解释 trade-off。",
    caveats: "工程文章会随产品更新。引用时保留发布日期，并区分 Workflow 与 Agent。",
    status: "accepted",
  },
  {
    id: "yc-ai-playbook",
    type: "talk",
    title: "Inside YC's AI Playbook",
    subtitle: "Y Combinator · Technical talk / product narrative",
    authors: "Y Combinator",
    published: "YouTube · 需复核发布时间戳",
    duration: "建议先看 10–15 分钟精华段",
    difficulty: "入门",
    url: "https://www.youtube.com/watch?v=B246K_G7mHU",
    shared: true,
    forTracks: ["both"],
    scores: {
      technical: 14,
      credibility: 15,
      language: 18,
      discussion: 12,
      practical: 8,
      fit: 8,
    },
    why: "练产品叙事与现场讲解语气。适合 Speaking Studio 的 listening → paraphrase。",
    languageValue: "母语者演讲节奏，适合跟读和即时复述。",
    caveats:
      "此前建议片段 07:20–18:23、27:10–40:49 需要重新核验。本 Demo 不内嵌视频文件，请点外部链接。",
    status: "candidate",
  },
  {
    id: "latent-space-supabase",
    type: "podcast",
    title: "Why Agents Love Supabase",
    subtitle: "Latent Space · Native-hosted podcast",
    authors: "Latent Space",
    published: "需重新核验节目日期与可用片段",
    duration: "建议先听 8–12 分钟讨论段",
    difficulty: "中阶",
    url: "https://podcasts.apple.com/us/podcast/why-agents-love-supabase/id1674008350?i=1000798219873",
    shared: false,
    forTracks: ["engineering"],
    scores: {
      technical: 16,
      credibility: 15,
      language: 19,
      discussion: 12,
      practical: 8,
      fit: 7,
    },
    why: "工程向听力材料：工具栈、agent 基础设施、真实对话中的澄清与追问。",
    languageValue: "自然专业对话，适合练 listening comprehension 与 follow-up questions。",
    caveats:
      "播客嘉宾观点不等于验证事实。本 Demo 不托管音频；正式纳入课程前需核验转录与版权使用方式。",
    status: "candidate",
  },
]

export function scoreTotal(material: Material) {
  const s = material.scores
  return (
    s.technical +
    s.credibility +
    s.language +
    s.discussion +
    s.practical +
    s.fit
  )
}

export const reactStudy = {
  sourceId: "react-paper",
  title: "ReAct 精读提纲",
  abstract:
    "While large language models (LLMs) have demonstrated impressive performance across tasks in language understanding and interactive decision making, their abilities for reasoning (e.g. chain-of-thought prompting) and acting (e.g. action plan generation) have primarily been studied as separate topics. In this paper, we explore the use of LLMs to generate both reasoning traces and task-specific actions in an interleaved manner...",
  sections: [
    {
      heading: "Problem",
      body: "Reasoning（如 CoT）和 Acting（如生成动作计划）通常被分开研究。只做 reasoning 容易幻觉、无法接地；只做 acting 又缺少高层计划与工作记忆。",
    },
    {
      heading: "Method",
      body: "ReAct 让模型交错生成 Thought / Action / Observation。Thought 更新内部上下文；Action 调用外部工具或环境；Observation 返回真实反馈。",
    },
    {
      heading: "Evidence",
      body: "在 HotpotQA、FEVER、ALFWorld、WebShop 上，相对只推理或只行动的基线更强；在交互任务上相对模仿/强化学习基线有明显成功率提升。",
    },
    {
      heading: "Limits",
      body: "论文主要在 prompting / few-shot 设置下验证；复杂长期任务、工具设计和训练扩展仍是开放问题。",
    },
  ],
  loop: ["Thought", "Action", "Observation"],
}

export const anthropicStudy = {
  sourceId: "anthropic-agents",
  title: "Building Effective Agents · 工程要点",
  points: [
    "Workflows：LLM 与工具沿预定义代码路径编排。",
    "Agents：LLM 动态决定过程与工具使用，并在多轮中保持控制。",
    "先找最简单可行方案；只有确有收益再增加复杂度。",
    "成功原则：保持简单、展示规划步骤、认真设计工具接口（ACI）。",
  ],
}

export const claims: Claim[] = [
  {
    id: "c1",
    content:
      "交错生成 reasoning traces 与 actions，可以让模型在行动中更新计划，并从外部环境获取信息。",
    sourceId: "react-paper",
    locator: "Abstract",
    type: "Research Finding",
    confidence: "high",
  },
  {
    id: "c2",
    content:
      "在 ALFWorld 与 WebShop 上，ReAct 相对 imitation / RL 方法分别提升约 34% 与 10% 绝对成功率（论文报告）。",
    sourceId: "react-paper",
    locator: "Abstract",
    type: "Research Finding",
    confidence: "high",
  },
  {
    id: "c3",
    content:
      "Anthropic 将 workflows 定义为预定义编排，agents 定义为由模型动态决定过程与工具使用。",
    sourceId: "anthropic-agents",
    locator: "What are agents?",
    type: "Expert Opinion",
    confidence: "high",
  },
  {
    id: "c4",
    content: "多数成功落地并不依赖最复杂框架，而是简单可组合的模式。",
    sourceId: "anthropic-agents",
    locator: "Opening",
    type: "Expert Opinion",
    confidence: "medium",
  },
  {
    id: "c5",
    content:
      "对本产品试点而言，Agent 的工程价值在于可观察的 Thought/Action/Observation 轨迹，便于纠错与讨论。",
    sourceId: "react-paper",
    locator: "Demo synthesis",
    type: "Our Inference",
    confidence: "medium",
  },
]

export const terms: Term[] = [
  {
    term: "ReAct",
    gloss: "Reasoning + Acting：交错生成推理轨迹与动作。",
    say: "ree-act",
  },
  {
    term: "Reasoning trace",
    gloss: "模型用语言写下的中间思考，用于规划、纠错和记忆。",
    say: "REE-zuh-ning trace",
  },
  {
    term: "Workflow",
    gloss: "预先写好的编排路径；LLM 在固定步骤中工作。",
    say: "WORK-flow",
  },
  {
    term: "Agent",
    gloss: "模型动态决定下一步与工具使用的系统。",
    say: "AY-junt",
  },
  {
    term: "Tool use / ACI",
    gloss: "Agent-Computer Interface：工具定义要像给初级工程师写文档一样清楚。",
    say: "tool use / A-C-I",
  },
  {
    term: "Grounding",
    gloss: "用外部观察把推理钉在事实上，减少幻觉。",
    say: "GROUN-ding",
  },
]

export const speakingTasks: SpeakingTask[] = [
  {
    id: "speak-react-research",
    track: "research",
    title: "用 90 秒介绍 ReAct 的研究贡献",
    prompt:
      "Explain ReAct to a researcher who knows CoT but has not read the paper. Cover the problem, the interleaved loop, and one limitation.",
    scaffolds: [
      "The core problem this paper addresses is...",
      "Unlike chain-of-thought alone, ReAct...",
      "One limitation I want to flag is...",
    ],
    keywords: [
      "reasoning trace",
      "action",
      "observation",
      "hallucination",
      "interpretability",
    ],
  },
  {
    id: "speak-agents-engineering",
    track: "engineering",
    title: "向产品团队解释 Workflow vs Agent",
    prompt:
      "You are talking to a hardware/product team. Explain when to use a workflow and when an agent is worth the cost and latency.",
    scaffolds: [
      "From an engineering perspective...",
      "I would start with the simplest option because...",
      "We should only add agent complexity when...",
    ],
    keywords: [
      "workflow",
      "latency",
      "cost",
      "evaluation",
      "tool interface",
      "reliability",
    ],
  },
  {
    id: "speak-transfer",
    track: "both",
    title: "知识迁移：这和你自己的工作有什么关系？",
    prompt:
      "Transfer this week's idea to your own work. Ryu: HCI / agents / embodied interaction. Partner: consumer hardware, on-device constraints, overseas product meetings.",
    scaffolds: [
      "If I apply this to my own work...",
      "The part that transfers is...",
      "What still does not transfer is...",
    ],
    keywords: ["transfer", "constraint", "interaction", "deployment", "trade-off"],
  },
]

export const discussionCards: DiscussionCard[] = [
  {
    id: "d1",
    question:
      "Is ReAct closer to Anthropic's 'agent', or can many ReAct systems still be implemented as workflows?",
    why: "逼双方区分研究范式与工程实现。",
  },
  {
    id: "d2",
    question:
      "When would a consumer-hardware team reject a fully autonomous agent even if accuracy looks higher?",
    why: "把 latency、cost、reliability、可调试性拉进讨论。",
  },
  {
    id: "d3",
    question:
      "What evidence would convince you that interleaved thoughts actually improve trust, not just verbosity?",
    why: "练追问证据与反驳。",
  },
  {
    id: "d4",
    question:
      "If we only had 20 minutes with an English-speaking collaborator, which claim from this week would you defend first?",
    why: "练优先级与专业表达。",
  },
]

export const weeklyTasks = [
  {
    id: "t1",
    title: "确认：这周要讨论什么",
    href: "/pack",
    detail: "选定共同材料。结束时你应能指出 2–3 个要带到讨论里的来源。",
  },
  {
    id: "t2",
    title: "弄清一个核心对比",
    href: "/study",
    detail: "ReAct vs CoT；workflow vs agent。练完能用英语各说一句。",
  },
  {
    id: "t2b",
    title: "把关键句说顺",
    href: "/listen",
    detail: "慢速听 → 跟读 → 知道这句用在什么场景。",
  },
  {
    id: "t3",
    title: "拼出你的 30 秒观点",
    href: "/speak",
    detail: "用模板说出 I think ___ because ___；Research / Engineering 各走一条。",
  },
  {
    id: "t4",
    title: "用上澄清与追问",
    href: "/discuss",
    detail: "双人短讨论；听不懂就用 just to make sure… 澄清。",
  },
  {
    id: "t5",
    title: "勾选：我现在能说了",
    href: "/growth",
    detail: "看本机练习量，带走 3 句可复用表达与 1 个未解决问题。",
  },
] as const
