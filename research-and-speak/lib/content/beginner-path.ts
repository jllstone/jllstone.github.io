export type BeginnerStep = {
  id: string
  minutes: number
  title: string
  learn: string
  practice: string
  canSay: string
  href: string
  cta: string
}

/** First-visit 25-minute path: purpose → practice → transferable speech. */
export const beginnerPath: BeginnerStep[] = [
  {
    id: "goal",
    minutes: 3,
    title: "知道今天要说出什么",
    learn: "本周主题：AI Agents。目标不是背单词，而是能用英语讲清一个观点。",
    practice: "先看目标句，听一遍慢速朗读，不懂也听完。",
    canSay:
      "I'd say ReAct interleaves thoughts and actions so the model can check the world.",
    href: "/listen",
    cta: "听目标句",
  },
  {
    id: "chunks",
    minutes: 5,
    title: "先拿稳 6 个词块",
    learn: "I'd say / in my opinion / reasoning trace / tool use / workflow / latency",
    practice: "点词听音 → 跟读两遍 → 用 I'd say 造半句。",
    canSay: "I'd say we should start with a workflow, not a full agent.",
    href: "/listen",
    cta: "练词块",
  },
  {
    id: "listen",
    minutes: 6,
    title: "听懂一段结构",
    learn: "观点 → 理由 → 例子。听不清很正常，先抓结构。",
    practice: "逐句慢速听 → 看提示 → 遮字再听。",
    canSay: "ReAct grounds the next thought with an observation.",
    href: "/listen",
    cta: "去听力跟读",
  },
  {
    id: "study",
    minutes: 5,
    title: "弄清一个对比",
    learn: "ReAct vs chain-of-thought；workflow vs agent。各用一句话。",
    practice: "打开精读提纲，问 Tutor 一个对比问题。",
    canSay:
      "Chain-of-thought stays inside the model; ReAct can fetch missing facts with actions.",
    href: "/study",
    cta: "去精读",
  },
  {
    id: "speak",
    minutes: 4,
    title: "拼成你自己的 30 秒",
    learn: "模板：I think ___ because ___. For example, ___.",
    practice: "口语室里说一遍；卡住就回听力页跟读卡住的那句。",
    canSay:
      "I think we should start with a workflow because agents add latency and cost.",
    href: "/speak",
    cta: "去口语室",
  },
  {
    id: "reflect",
    minutes: 2,
    title: "勾选：我现在能说了",
    learn: "带走 3 句可复用的话，留给下次讨论。",
    practice: "在复盘页记下迁移与未解决问题。",
    canSay: "Today I can explain workflow versus agent in English.",
    href: "/reflect",
    cta: "去复盘",
  },
]

export const todayOutcome = {
  headline: "25 分钟，学会用英语聊 AI Agents",
  promise: "不是背单词清单；结束时你要能开口说出 3 句完整观点。",
  sentences: [
    "I'd say ReAct interleaves thoughts and actions.",
    "Chain-of-thought alone cannot fetch missing facts.",
    "Start with a workflow before you build a full agent.",
  ],
}
