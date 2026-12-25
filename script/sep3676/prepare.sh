#!/usr/bin/env bash
# Point only the evaluation path at the built SDK. Keep OpenCode dependencies intact.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
sdk="$(cd "${1:?path to TypeScript SDK checkout}" && pwd)"
cd "$sdk"
pnpm --filter @modelcontextprotocol/core --filter @modelcontextprotocol/client --filter @modelcontextprotocol/server build
mkdir -p "$root/node_modules/@sep3676"
for name in client server; do
  path="$root/node_modules/@sep3676/$name"
  test -f "$sdk/packages/$name/dist/index.mjs"
  if [[ -L "$path" && "$(readlink -f "$path")" == "$sdk/packages/$name" ]]; then continue; fi
  ln -sT "$sdk/packages/$name" "$path"
done
cd "$root"
bun -e 'import {Client} from "@sep3676/client"; import {McpServer} from "@sep3676/server"; if (!Client.prototype.callToolValueWithSchema || !McpServer.prototype.registerTypedTool) throw new Error("Build the SDK with SEP-3676 support")'
