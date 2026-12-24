import type { CallToolResult, Tool } from "./client.js"
import contract from "./sep3676-contract.cjs"

const revision = "draft-sep-3676"
const port = Number(process.env.OPENCODE_SEP3676_PORT ?? 8765)
export const origin = `http://127.0.0.1:${port}`
const endpoint = `${origin}/sep-3676`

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
  const body = await res.json()
  if (body.id !== id || body.jsonrpc !== "2.0" || body.error || body.result?.resultType !== "complete")
    throw new Error("Toolathlon protocol error " + (body.error?.code ?? "invalid response"))
  return body.result
}

export async function list(signal: AbortSignal): Promise<{ tools: Tool[] }> {
  const server = await rpc("server/discover", {}, signal)
  if (!server.supportedVersions.includes(revision)) throw new Error("Missing experimental revision")
  const listing = await rpc("tools/list", {}, signal)
  if (listing.nextCursor) throw new Error("Expected the single-page sales-accounting catalog")
  return { tools: listing.tools.map((t: unknown) => contract.discoveryTool.parse(t)) }
}

export async function call(tool: Tool | undefined, args: unknown, signal: AbortSignal): Promise<CallToolResult> {
  if (!tool?.outputSchema) throw new Error("Missing advertised result schema")
  const wire = await rpc("tools/call", { name: tool.name, arguments: args }, signal)
  try {
    const { result } = contract.readResult(tool.outputSchema, wire)
    const text = typeof result === "string" ? result : JSON.stringify(result)
    return { isError: false, structured: result, content: [{ type: "text", text }], blocks: [] }
  } catch (error) {
    if (!(error instanceof contract.ToolError)) throw error
    return { isError: true, content: [{ type: "text", text: error.message }], blocks: [] }
  }
}
