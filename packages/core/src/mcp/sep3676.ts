export * as Typed from "./sep3676.js"

import { rememberResult } from "../codemode/typed-rows.ts"
import type { CallToolResult, Tool } from "./client.js"
import type { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client"
import type { CallToolRequestOptions } from "@sep3676/client"

export const revision = "draft-sep-3676"
export const origin = `http://127.0.0.1:${Number(process.env.OPENCODE_SEP3676_PORT ?? 8765)}`

export function limit(name: string) {
  const raw = process.env["OPENCODE_SEP3676_MAX_" + name]
  return raw === undefined ? undefined : Number(raw)
}

export const validationLimits = () => ({
  maxDepth: limit("DEPTH"),
  maxSchemaNodes: limit("SCHEMA_NODES"),
  maxSchemaChars: limit("SCHEMA_CHARS"),
  maxResultNodes: limit("RESULT_NODES"),
  maxResultChars: limit("RESULT_CHARS"),
  maxMediaBytes: limit("MEDIA_BYTES"),
})

// Only the loopback benchmark loads a second SDK. Both arms use its real
// transport, negotiation and client. The releases have private class fields,
// so keep the constructor compatibility assertion at this single boundary.
export async function driver() {
  const sdk = await import("@sep3676/client")
  return sdk as unknown as {
    Client: typeof Client
    StreamableHTTPClientTransport: typeof StreamableHTTPClientTransport
  }
}

export async function call(
  client: unknown,
  tool: Tool | undefined,
  args: Record<string, unknown>,
  signal: AbortSignal,
): Promise<CallToolResult> {
  const { Client, ToolError } = await import("@sep3676/client")
  if (!(client instanceof Client) || !tool?.outputSchema)
    throw new Error("Missing typed client or advertised result schema")
  try {
    const { result, resultSchema } = await client.callToolValueWithSchema(
      { name: tool.name, arguments: args },
      { signal, toolDefinition: tool as CallToolRequestOptions["toolDefinition"] },
    )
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
    if (!(error instanceof ToolError)) throw error
    return { isError: true, content: [{ type: "text", text: error.message }], blocks: [] }
  }
}
