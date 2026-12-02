import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { parseVttCues } from "@/lib/ingest/local-asr"

describe("parseVttCues", () => {
  it("parses simple english vtt", () => {
    const raw = `WEBVTT

00:00:00.000 --> 00:00:02.500
Hello from Research and Speak.

00:00:02.500 --> 00:00:05.000
ReAct combines reasoning and acting.
`
    const cues = parseVttCues(raw)
    assert.equal(cues.length, 2)
    assert.equal(cues[0]?.text, "Hello from Research and Speak.")
    assert.equal(cues[0]?.offsetMs, 0)
    assert.equal(cues[1]?.offsetMs, 2500)
    assert.match(cues[1]?.text || "", /ReAct/)
  })
})
