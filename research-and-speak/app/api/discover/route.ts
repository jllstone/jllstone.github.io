import { discoverFromWeb } from "@/lib/ingest/web"
import { discoverSystemPrompt } from "@/lib/roles"
import { chatCompletion, isConfigured, optionalText, parseJsonObject } from "@/lib/llm"

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json(
      { error: "bad_request", message: "请求格式不对。" },
      { status: 400 },
    )
  }

  const record = body as Record<string, unknown>
  const query =
    typeof record.query === "string" && record.query.trim()
      ? record.query.trim().slice(0, 160)
      : "AI agents ReAct workflow"

  let items = await discoverFromWeb(query)

  if (isConfigured() && items.length > 0) {
    const compact = items.slice(0, 12).map((item, index) => ({
      i: index,
      kind: item.kind,
      title: item.title,
      source: item.source,
      snippet: item.snippet.slice(0, 160),
      url: item.url,
    }))
    const ranked = await chatCompletion(
      [
        { role: "system", content: discoverSystemPrompt() },
        {
          role: "user",
          content: `Learner query: ${query}\nCandidates:\n${JSON.stringify(compact)}`,
        },
      ],
      { temperature: 0.2 },
    )
    if (ranked.ok) {
      const data = parseJsonObject(ranked.content)
      const order = Array.isArray(data?.order)
        ? data.order.filter((value): value is number => typeof value === "number")
        : []
      const notes = optionalText(data?.notesZh, 220)
      if (order.length > 0) {
        const picked = order
          .map((index) => items[index])
          .filter(Boolean)
        const rest = items.filter((item) => !picked.includes(item))
        items = [...picked, ...rest]
        return Response.json(
          {
            query,
            items,
            notesZh: notes,
            providers: ["week1-curated", "hacker-news", "itunes-podcasts", "wikipedia"],
          },
          { headers: { "Cache-Control": "no-store" } },
        )
      }
    }
  }

  return Response.json(
    {
      query,
      items,
      notesZh:
        "结果来自本周策展种子 + Hacker News + iTunes Podcasts + Wikipedia。不是付费搜索引擎全网爬取。",
      providers: ["week1-curated", "hacker-news", "itunes-podcasts", "wikipedia"],
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}
