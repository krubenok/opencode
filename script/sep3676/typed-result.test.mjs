import assert from "node:assert/strict"
import { test } from "node:test"
import { call, list } from "../../packages/core/src/mcp/sep3676.ts"

test("native calls retain the selected schema and only render text on demand", async (t) => {
  let result = { items: [1] }
  let resultSchema = { type: "object" }
  const tool = { name: "lookup", inputSchema: { type: "object" }, outputSchema: {} }
  t.mock.method(globalThis, "fetch", async (_, options) => {
    const { id, method } = JSON.parse(options.body)
    const response =
      method === "server/discover"
        ? { supportedVersions: ["draft-sep-3676"] }
        : method === "tools/list"
          ? { tools: [tool] }
          : { result, resultSchema }
    return Response.json({ jsonrpc: "2.0", id, result: { resultType: "complete", ...response } })
  })
  const signal = AbortSignal.timeout(10000)
  const { tools } = await list(signal)
  const first = await call(tools[0], {}, signal)
  assert.deepEqual(first.resultSchema, resultSchema)
  assert.deepEqual(first.structured, result)
  const stringify = t.mock.method(JSON, "stringify")
  assert.deepEqual(first.content, [{ type: "text", text: '{"items":[1]}' }])
  assert.equal(first.content[0].text, '{"items":[1]}')
  assert.equal(stringify.mock.callCount(), 1)
  stringify.mock.restore()
  for (const value of [null, false, 0, "[]", "", [2]]) {
    result = value
    resultSchema = { const: value }
    const next = await call(tools[0], {}, signal)
    assert.deepEqual(next.structured, value)
    assert.deepEqual(next.resultSchema, resultSchema)
    assert.equal(next.content[0].text, typeof value === "string" ? value : JSON.stringify(value))
  }
  assert.deepEqual(first.resultSchema, { type: "object" })
  result = [3]
  await assert.rejects(call(tools[0], {}, signal), /Invalid tool value/)
})
