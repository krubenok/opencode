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

The [original adapter](https://github.com/krubenok/opencode/tree/818a73471664b3724f550ca3d6cee4e5941e6262/script/sep3676) remains pinned for the older Toolathlon and PTC-Bench runs. That adapter used a different gateway and a bundled validator.
