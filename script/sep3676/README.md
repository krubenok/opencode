# OpenCode with the SEP-3676 SDK

This branch runs the [PTC-Bench comparison](https://github.com/krubenok/harbor/tree/sep/3676-toolathlon/induction/sep3676/sdk-ptc) using OpenCode's full persistent Code Mode. The reproduction guide pins the SDK, simulator, trials and report. The draft revision is experimental.

From the OpenCode checkout after installing SDK workspace dependencies, run the following commands on Linux with Node 24, pnpm 10.26.1 and Bun 1.4.4.

```sh
bun install --frozen-lockfile --ignore-scripts
./script/sep3676/prepare.sh ../typescript-sdk
(cd packages/core && bun test ../../script/sep3676/typed-result.test.mjs)
```

The preparation script builds the SDK and links its public client and server packages under `node_modules/@sep3676`. In benchmark mode only the configured loopback gateway named `gw` uses the linked SDK. The control uses `Client.callTool` with the output schema from discovery. The experimental client uses `Client.callToolValueWithSchema`, passes the native value to the program and retains the runtime schema for display. Both use `StreamableHTTPClientTransport`. The SDK handles negotiation, validation and errors.

For live inference use `./script/sep3676/copilot.sh login` in a private profile outside the checkout. The benchmark runner supplies the loopback address, selected protocol, permissions and Code Mode flags. Keep raw traces, databases and credentials private.

## Optional discovery guidance

The [inference cost experiment](https://github.com/krubenok/harbor/tree/sep/3676-toolathlon/induction/sep3676/optimization) sets `OPENCODE_SEP3676_GUIDANCE=types` to add one short Code Mode instruction. It asks the model to show TypeScript signatures and the next cursor from `search`, consult descriptions when signatures are ambiguous and check a small sample before acting. Leave this setting unset for the original prompt.

The [first experiment](https://github.com/krubenok/opencode/commit/cf8e1562f6682ad4629078645b720a263bf94203) used the same switch with an example that dropped the cursor. The follow-up keeps `next` so the model can see when a search has more results.

The instruction is advisory. Programs still receive complete values and can request tool and argument descriptions through `search`. The SDK validates the same schemas either way. The released control in this experiment also advertises output schemas and returns structured values, so it can use identical guidance. A host should first check whether a server offers that contract before applying the hint to older tools.

The [pilot build](https://github.com/krubenok/opencode/commit/f688d59ea4eae0a4dc449a6908f4092900c928db) also tested loading all signatures up front. We removed that option after it reduced completions.

The [original adapter](https://github.com/krubenok/opencode/tree/818a73471664b3724f550ca3d6cee4e5941e6262/script/sep3676) remains pinned for the older Toolathlon and PTC-Bench runs. That adapter used a different gateway and a bundled validator.
