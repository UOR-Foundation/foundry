# MCP tool grant

Authority: `FA-96` in `model/ids.toml`, scenario in `features/suites/mcp-tool-grant.feature`. Design context:
`verification/verdant-interop-design.md`.

**Where the decisions live**

- `app/src/ToolGrant.lex.tex` holds the decisions.
- `app/src/ToolGrantProofs.lex.tex` holds their theorems.
- `ForgeKernel::dispatchApplication` sends a request that starts with `grant ` to `ToolGrant::dispatchGrant`. It
  sits beside `workspace `, ahead of the protocols.

**Request kinds.** The kernel answers three:

1. Call an MCP tool.
2. Grant a tool to a server.
3. Revoke a grant.

**Answers.** Each answer is `ok` or the first refusal, by name:

- `toolNotGranted`
- `grantRevoked`
- `callUnsigned`
- `callKeyNotBound`
- `toolOutOfScope`
- `effectBeyondGrant`
- `networkRefusedOffline`
- `grantNotOwner`
- `grantSessionExpired`
- `grantWithoutConsent`

Any other shape is `malformedGrantRequest`. More than 128 bytes is `grantRequestTooLarge`. `grantWireBoundary`
states the wire.

**Effect classes.**

- 0: reads nothing outside the call.
- 1: writes the visitor's workspace.
- 2: reaches the network.

**Tools.** The kernel holds the table (`toolEffect`), so a caller never names a class:

| Tool | Name | Class |
| --- | --- | --- |
| 0 | `foundry_list_apps` | 0 |
| 1 | `foundry_read_app` | 0 |
| 2 | `foundry_read_file` | 0 |
| 3 | `foundry_list_versions` | 0 |
| 4 | `foundry_edit_file` | 1 |
| 5 | `foundry_publish` | 2 |

Any other tool is class 3, which no grant allows. A tool may not need a class above the one its grant allows.

**Signed.** The `signed` fact means the signature verifies over a fresh request: its nonce is unseen and its time
is within a minute.

## Evidence

**Eleven theorems.** Each states that no request meets a `breaks` condition. Together they say:

- A call proceeds only when granted, only while the grant is live, only signed, and only by the key the grant
  names.
- A call proceeds only in scope, never beyond the granted class, and never to the network offline.
- A grant is made only by the owner, only in a live session, and only with consent.
- The owner's revocation is never refused.

**Twenty-three `grantWords_` theorems.** Lean proves each by evaluation, and each is also an acceptance vector the
compiled guest replays (`grantAcceptance`, between `workspaceAcceptance` and `previewAcceptance`). They cover:

- every answer;
- a fact word of 2, which counts as no;
- an unknown effect class;
- a wrong version, a trailing word and an unknown kind.

**The test.** `mcp_tool_grant_fa_96` in `crates/conformance/tests/in_tab_kernel_verdict.rs` holds the theorems and
vectors to each other and to dispatch:

- the dispatch arm and `grantAcceptance` are present;
- the number of `grantWords_` theorems equals the number of `grant ` vectors;
- all eleven theorems are named.

**Non-Prism line budget.** The test's lines are paid for: the two copies of the Node runner in
`private_workspace_fa_93` and `private_workspace_fa_95` become one helper, `pinned_guest_passes`.

## What the guest does not do

- It does not verify signatures.
- It does not hold grants.
- It does not call tools.

The adapter establishes each fact (`verification/verdant-interop-design.md`, module 1). If no guest answer
arrives, the adapter neither calls nor stores. Studio asks `grant ` through the tab adapter (FA-97, `verification/mcp-agent-bridge.md`). The renderer's `mcp:*`
channels, Foundry as an MCP client, stay `unavailable` until that client exists, as R4 requires.

## Planted defects

Run on 2026-11-30 in the SDK image pinned by `prismpm.lock`
(`ghcr.io/afflom/prismpm-sdk-patched@sha256:3dfa5f72…`). Each run used a throwaway copy of the tree.

### 1. A call is allowed without the bound key

**Defect.** In `callCode`, `(if (not (bound =? 1)) then 4 else` was changed to `(if false then 4 else`.

**Command.** `cd app && lexlean verify src/ToolGrantProofs.lex.tex`

**Diagnostic.** Lean rejected the module twice:

- `error[LLV7002]: Lean rejected PrismForgeKernel.ToolGrantProofs (error): omega could not prove the goal`.
  This is `callOnlyByBoundKeyHolds`.
- `error[LLV7002]: ... Tactic rfl failed`. This is `grantWords_callKeyNotBoundRefused`.

**Restored.** The same command exits 0.

### 2. A vector leaves the `grant ` prefix

**Defect.** The first `grant ` vector's request was changed from `0x6772616e7420` to `0x6772616e7421`.

**Command.** `cargo test --locked -p repo-conformance --test in_tab_kernel_verdict mcp_tool_grant_fa_96`

**Diagnostic.** `assertion left == right failed, left: 22, right: 21 (run before the tool table, when there were 22 vectors)` at `in_tab_kernel_verdict.rs:127`.

**Restored.** `test result: ok. 1 passed`.

## Gate

`just vv` passed in the pinned SDK image, with verified attestation
`b348d4d4147ebbc389e49e3b2dd0ac9944c15456c450de6faca66640f43d708f`.

**Where it ran.** The run used a copy of the tree in the container's own filesystem. On this machine, Docker runs
in WSL, and the Lean build through the `/mnt/c` bind mount exceeds `application-lean`'s time limit (PP5007). The
inputs were identical.
