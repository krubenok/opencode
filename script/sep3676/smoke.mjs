import assert from "node:assert/strict"
import { list, call } from "../../packages/core/src/mcp/sep3676.ts"
import { typedRows } from "../../packages/core/src/codemode/typed-rows.ts"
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
if (process.env.OPENCODE_SEP3676_ROWS === "1") {
  const full = await run("excel-read_data_from_excel", { filepath, sheet_name, end_cell: "H121" })
  const before = JSON.stringify(full)
  const display = typedRows()
  display.collect(full)
  const after = display.render(structuredClone(full))
  assert(after && after.length < before.length)
  const shown = JSON.parse(after.split("\n")[1])
  const {columns, rows, shared} = shown.cells
  if (process.env.SEP3676_CONSTANTS === "1") assert.deepEqual(shared, {validation:{has_validation:false}})
  shown.cells = rows.map(row => ({...shared, ...Object.fromEntries(columns.map((key,i) => [key,row[i]]))}))
  assert.deepEqual(shown, full)
  assert.equal(JSON.stringify(full), before)
  console.log({records: rows.length, originalChars: before.length, displayChars: after.length})
}
assert((await call(tools.find(t => t.name === "memory-open_nodes"), {}, signal)).isError)
// The workbook is a disposable copy. Prove a typed value can feed another server.
await run("excel-write_data_to_excel", { filepath, sheet_name, start_cell: "A1", data: [[names[0]]] })
const updated = await run("excel-read_data_from_excel", { filepath, sheet_name, end_cell: "A1" })
assert.equal(updated.cells[0].value, names[0])
// JSON-looking file contents must remain a string when reused as a cell value.
const path = filepath.slice(0, filepath.lastIndexOf("/")) + "/literal.json"
const literal = '{"id": 9007199254740993, "labels": []}'
await run("filesystem-write_file", { path, content: literal })
const source = await run("filesystem-read_file", { path })
assert.equal(source, literal)
await run("excel-write_data_to_excel", { filepath, sheet_name, start_cell: "B1", data: [[source]] })
const copy = await run("excel-read_data_from_excel", { filepath, sheet_name, start_cell: "B1", end_cell: "B1" })
assert.equal(copy.cells[0].value, literal)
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
