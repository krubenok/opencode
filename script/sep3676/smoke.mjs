import assert from "node:assert/strict"
import { list, call } from "../../packages/core/src/mcp/sep3676.ts"
const signal = AbortSignal.timeout(30000)
const { tools } = await list(signal)
const run = async (name, args = {}) => {
  const result = await call(tools.find(t => t.name === name), args, signal)
  assert.equal(result.isError, false, name)
  return result.structured
}
const graph = await run("memory-read_graph")
assert(graph.entities.length > 0)
const names = [(await run("memory-search_nodes", { query: "iPhone" })).entities[0].name]
assert.equal((await run("memory-open_nodes", { names })).entities[0].name, names[0])
const [filepath, sheet_name] = process.argv.slice(2)
assert((await run("filesystem-list_directory", { path: filepath.slice(0, filepath.lastIndexOf("/")) })).includes("Account_Book.xlsx"))
const sheet = await run("excel-read_data_from_excel", { filepath, sheet_name, end_cell: "B2" })
assert.equal(sheet.cells.length, 4)
assert((await call(tools.find(t => t.name === "memory-open_nodes"), {}, signal)).isError)
// The workbook is a disposable copy. Prove a typed value can feed another server.
await run("excel-write_data_to_excel", { filepath, sheet_name, start_cell: "A1", data: [[names[0]]] })
const updated = await run("excel-read_data_from_excel", { filepath, sheet_name, end_cell: "A1" })
assert.equal(updated.cells[0].value, names[0])
const endpoint = "http://127.0.0.1:8765/sep-3676"
const revision = "draft-sep-3676"
for (const version of [revision, "2026-07-28"]) {
  const response = await fetch(endpoint, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", "MCP-Protocol-Version": version },
    body: JSON.stringify({ jsonrpc: "2.0", id: 42, method: version === revision ? "tools/call" : "tools/list",
      params: { name: "absent", _meta: { "io.modelcontextprotocol/protocolVersion": version } } }),
  })
  assert.equal((await response.json()).error.code, -32602)
}
console.log({ tools: tools.length, entities: graph.entities.length, cells: sheet.cells.length })
