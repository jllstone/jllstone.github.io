import assert from "node:assert/strict"
import test from "node:test"
import { chatCompletion, parseJsonObject } from "./llm"

test("parseJsonObject accepts fenced JSON", () => {
  const value = parseJsonObject('```json\n{"reply":"Hello","notes":null}\n```')
  assert.equal(value?.reply, "Hello")
  assert.equal(value?.notes, null)
})

test("chatCompletion refuses to call upstream without a key", async () => {
  let called = false
  const result = await chatCompletion(
    [{ role: "user", content: "hi" }],
    {
      env: { OPENAI_API_KEY: " " },
      fetchImpl: async () => {
        called = true
        throw new Error("should not fetch")
      },
    },
  )
  assert.equal(called, false)
  assert.equal(result.ok, false)
  if (!result.ok) assert.equal(result.error, "missing_key")
})

test("chatCompletion posts to the default OpenAI-compatible endpoint", async () => {
  let url = ""
  let authorization = ""
  const result = await chatCompletion(
    [
      { role: "system", content: "sys" },
      { role: "user", content: "hello" },
    ],
    {
      env: {
        OPENAI_API_KEY: "test-key-should-not-leak",
        OPENAI_BASE_URL: "https://llm.azopenai.com/v1/",
        OPENAI_MODEL: "claude-sonnet-5-5",
      },
      fetchImpl: async (input, init) => {
        url = String(input)
        authorization = new Headers(init?.headers).get("authorization") ?? ""
        return Response.json({
          choices: [{ message: { content: '{"reply":"ok"}' } }],
        })
      },
    },
  )

  assert.equal(result.ok, true)
  assert.equal(url, "https://llm.azopenai.com/v1/chat/completions")
  assert.equal(authorization, "Bearer test-key-should-not-leak")
  if (result.ok) {
    assert.equal(result.content.includes("ok"), true)
    assert.equal(JSON.stringify(result).includes("test-key-should-not-leak"), false)
  }
})
