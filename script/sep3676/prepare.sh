#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
cd "${1:?path to the installed TypeScript SDK checkout}/packages/server"
test "$(git rev-parse HEAD)" = 658b40e3fafa44ccc6995d9b9053bdb3c6bd480b
# Bundle the prototype from its own workspace so its SDK dependencies are resolved there.
../../node_modules/.pnpm/esbuild@0.27.4/node_modules/esbuild/bin/esbuild test/typed-results/contract.ts --bundle --platform=node --format=cjs \
  --outfile="$root/packages/core/src/mcp/sep3676-contract.cjs"
