import assert from "node:assert/strict"
import { test } from "node:test"
import { Client, StreamableHTTPClientTransport } from "@sep3676/client"
import { createMcpHandler, McpServer } from "@sep3676/server"
import { call } from "../../packages/core/src/mcp/sep3676.ts"

test("native calls retain the selected schema and only render text on demand", async () => {
  let result = { items: [1] }
  let resultSchema = { type: "object" }
  const endpoint = createMcpHandler(
    () => {
      const server = new McpServer({ name: "values", version: "1" })
      server.registerTypedTool("lookup", { inputSchema: { type: "object" }, outputSchema: {} }, () => ({
        result,
        resultSchema,
        _meta: { private: true },
      }))
      return server
    },
    { experimentalTypedResults: true },
  )
  const client = new Client({ name: "test", version: "1" }, { experimentalTypedResults: true })
  try {
    await client.connect(
      new StreamableHTTPClientTransport(new URL("http://localhost/mcp"), {
        fetch: (url, init) => endpoint.fetch(new Request(url, init)),
      }),
    )
    assert.equal(client.getNegotiatedProtocolVersion(), "draft-sep-3676")
    const { tools } = await client.listTools()
    const run = () => call(client, tools[0], {}, AbortSignal.timeout(10000))
    const first = await run()
    assert.deepEqual(first.resultSchema, resultSchema)
    assert.deepEqual(first.structured, result)
    assert.equal(first.meta, undefined)
    assert.equal(typeof Object.getOwnPropertyDescriptor(first, "content").get, "function")
    assert.deepEqual(first.content, [{ type: "text", text: '{"items":[1]}' }])
    for (const value of [null, false, 0, "[]", "", [2]]) {
      result = value
      resultSchema = { const: value }
      const next = await run()
      assert.deepEqual(next.structured, value)
      assert.deepEqual(next.resultSchema, resultSchema)
      assert.equal(next.content[0].text, typeof value === "string" ? value : JSON.stringify(value))
    }
    assert.deepEqual(first.resultSchema, { type: "object" })
    result = [3]
    await assert.rejects(run(), /Invalid server result/)
  } finally {
    await client.close()
    await endpoint.close()
  }
})
