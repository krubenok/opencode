import { rememberResult } from "../codemode/typed-rows.ts"
import type { CallToolResult, Tool } from "./client.js"
import contract from "./sep3676-contract.cjs"

const revision = "draft-sep-3676"
const port = Number(process.env.OPENCODE_SEP3676_PORT ?? 8765)
export const origin = `http://127.0.0.1:${port}`
const endpoint = `${origin}/sep-3676`

function limit(name: string) {
  const raw = process.env["OPENCODE_SEP3676_MAX_" + name]
  return raw === undefined ? undefined : Number(raw)
}

const validationLimits = () => ({
  maxDepth: limit("DEPTH"),
  maxSchemaNodes: limit("SCHEMA_NODES"),
  maxSchemaChars: limit("SCHEMA_CHARS"),
  maxResultNodes: limit("RESULT_NODES"),
  maxResultChars: limit("RESULT_CHARS"),
})

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

// Only the isolated benchmark gateway uses this experimental wire profile.
async function rpc(method: string, params: Record<string, unknown>, signal: AbortSignal) {
  const id = crypto.randomUUID()
  const res = await fetch(endpoint, {
    method: "POST",
    signal,
    redirect: "error",
    headers: { "Content-Type": "application/json", "MCP-Protocol-Version": revision },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method,
      params: { ...params, _meta: { "io.modelcontextprotocol/protocolVersion": revision } },
    }),
  })
  if (!res.ok) throw new Error("Toolathlon HTTP error " + res.status)
  const body = await contract.readJsonResponse(res, limit("RESPONSE_BYTES"))
  if (!isObject(body) || body.id !== id || body.jsonrpc !== "2.0") throw new Error("Invalid Toolathlon response")
  if (body.error || !isObject(body.result) || body.result.resultType !== "complete")
    throw new Error("Toolathlon protocol error " + (isObject(body.error) ? body.error.code : "invalid response"))
  return body.result
}

export async function list(signal: AbortSignal): Promise<{ tools: Tool[] }> {
  const server = await rpc("server/discover", {}, signal)
  if (!Array.isArray(server.supportedVersions) || !server.supportedVersions.includes(revision))
    throw new Error("Missing experimental revision")
  const listing = await rpc("tools/list", {}, signal)
  if (listing.nextCursor || !Array.isArray(listing.tools)) throw new Error("Expected a single-page tool catalog")
  const tools = listing.tools.map((t: unknown) => contract.discoveryTool.parse(t))
  for (const tool of tools) contract.prepareResult(tool.outputSchema!, validationLimits())
  return { tools }
}

export async function call(tool: Tool | undefined, args: unknown, signal: AbortSignal): Promise<CallToolResult> {
  if (!tool?.outputSchema) throw new Error("Missing advertised result schema")
  const wire = await rpc("tools/call", { name: tool.name, arguments: args }, signal)
  try {
    const { result, resultSchema } = contract.readResult(tool.outputSchema, wire, validationLimits())
    rememberResult(result, resultSchema)
    let text: string | undefined
    return {
      isError: false,
      structured: result,
      resultSchema,
      get content() {
        text ??= typeof result === "string" ? result : JSON.stringify(result)
        return [{ type: "text" as const, text }]
      },
      blocks: [],
    }
  } catch (error) {
    if (!(error instanceof contract.ToolError)) throw error
    return { isError: true, content: [{ type: "text", text: error.message }], blocks: [] }
  }
}
