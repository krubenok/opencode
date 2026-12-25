export const discoveryTool: { parse(value: unknown): import("./client.js").Tool }
export class ToolError extends Error {}
export function readJsonResponse(response: Response, maxResponseBytes?: number): Promise<unknown>
export function prepareResult(schema: Record<string, unknown>, limits?: Parameters<typeof readResult>[2]): void
export function readResult(
  schema: Record<string, unknown>,
  wire: unknown,
  limits?: {
    maxDepth?: number
    maxSchemaNodes?: number
    maxSchemaChars?: number
    maxResultNodes?: number
    maxResultChars?: number
  },
): { result: unknown; resultSchema: Record<string, unknown> }
