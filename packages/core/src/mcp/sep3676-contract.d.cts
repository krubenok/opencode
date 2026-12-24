export const discoveryTool: { parse(value: unknown): import("./client.js").Tool }
export class ToolError extends Error {}
export function readResult(schema: Record<string, unknown>, wire: unknown): { result: unknown; resultSchema: unknown }
