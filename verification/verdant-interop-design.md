# VerdantUI interop applied to Foundry

Status: design, plus two increments: `FA-96` (`verification/mcp-tool-grant.md`) and the tab adapter `FA-97`
(`verification/mcp-agent-bridge.md`). Nothing here beyond them is implemented or claimed.

Source pattern: afflom/VerdantUI at its single public commit, read on 2026-11-30. Target: this repository at
`de1e829`.

## Thesis

Foundry already has the stronger trust model. Its Prism kernel decides every effect, and its effect gate fails
closed (`ForgeKernel::gateAllows`). Its device merge is proved (`WorkspaceProofs`), and records are sealed
(`Workspace`).

VerdantUI has the wider reach. It has:

- a capability grant lattice;
- compartments;
- a propose, promote and compose pipeline for third-party parts;
- erasure-coded content custody across several relays;
- a declared MCP tool surface;
- a live event stream.

The design takes VerdantUI's ideas and rebuilds each one as a Foundry kernel module. Adapters may carry bytes
and do cryptography. They never decide.

## Decided direction (requester, 2026-11-30)

**Goal.** Align Foundry's backend and network architecture with VerdantUI, including seamless, secure and fast LLM
connectivity via MCP.

**Decisions.**

1. **Both directions, server first.** First, external LLM agents (Claude Code and others) drive Foundry through
   MCP, as VerdantUI's `verdant-mcp-server` does. Second, Foundry calls MCP tool servers the visitor has granted.
   FA-96 gates both directions with the same call, grant and revoke decisions.
2. **FA-87 stays intact.** External LLMs act on Foundry as granted agents. Foundry's own chat is never answered
   by them, and Prism R4 is unchanged.
3. **The bridge is its own package.** It lives outside this repository, because a browser tab cannot be a stdio
   MCP server and `audit-prism` forbids new non-Prism files here. All decisions stay in the kernel; the bridge
   carries bytes only.

These are the requester's decisions. They are not owner approval; `MAINTAINERS.md` still records owners as
NOT_ESTABLISHED.

### Connectivity architecture

```
LLM agent --stdio MCP--> bridge (Node, own package)
                           |  1. 127.0.0.1 WebSocket   (same machine: fastest; Chrome asks local-network permission once)
                           |  2. stitch sealed channel (other machine: WebRTC direct, ntfy relay only for signaling)
                           v
                 Foundry tab: host adapter -> kernel `grant ` -> existing Studio command -> answer
```

**Pairing.** The bridge makes a P-256 ECDSA key (the primitives Foundry's Prism id already uses). The visitor pairs it in the frame's panel. That pairing is the
only way a FA-96 grant comes into being: owner, live session and consent are facts the frame sets. The grant
stores:

- the key's full SHA-256 fingerprint;
- the tool scope;
- the effect class.

**Each call.** The bridge signs the canonical request (tool, arguments, nonce, time). The tab verifies the
signature with WebCrypto, checks the fingerprint against the grant, and asks `grant ` kind 0. Only then does it
run the tool. The tab answers only when the kernel says `ok`. If no kernel answer arrives, it refuses.

**Speed.**

- Same machine: one local socket, with no relay on the call path.
- Other machine: a direct data channel after one sealed rendezvous.
- The kernel check is an in-tab wasm call.

**Tool surface (server side).** Every tool maps to an existing Studio command in
`studio/shell/command-registry-data.mjs`. No new behavior is created for the bridge:

| Tool | Studio command | Effect class |
| --- | --- | --- |
| Read an app's model and proof status | read | 0 |
| Propose a model change | `propose ` route | 1 |
| Build and prove | build | 1 |
| Preview | `preview ` | 0 |
| Publish a holo | publish | 2 |

**Client side, later.** The renderer's `mcp:*` channels become available only through the same adapter and the
same gate, with servers the visitor names. The transport is Streamable HTTP, since a tab cannot spawn stdio
processes.

**Line budget.** The tab-side adapter is non-Prism code. It must delete at least as many non-Prism lines as it
adds. Decisions it needs beyond FA-96 go into `.lex.tex` first.

## Verified claims the design depends on

Each claim below was checked in the code, with its location. Claims about VerdantUI cite its repository.

| Claim | Where | Result |
| --- | --- | --- |
| VerdantUI skips kernel checks when the holo is unverified | VerdantUI `src/engine/stitchKernelCustody.ts:1541,1705`, `src/engine/verdantRootPrism.ts:1547` (`if (holoHost && holoHost.isVerified())`) | confirmed |
| VerdantUI's journal check is exercised for a prismId and a host, not for a key binding | VerdantUI `src/engine/stitchKernelCustody.test.ts:235-239` | confirmed as a test; the absence of the binding is from the survey, not re-read |
| Foundry's renderer `mcp:*` channels are `unavailable` and owned by `capabilityAvailabilityBoundary` | `studio/shell/command-registry-data.mjs:2172-2302` | confirmed |
| Foundry's workspace wire and merge theorems exist as surveyed | `app/src/Workspace.lex.tex:89`, `app/src/WorkspaceProofs.lex.tex:349` | confirmed |
| Foundry routes `workspace ` ahead of the protocols in `dispatchApplication` | `app/src/ForgeKernel.lex.tex` `dispatchApplication` | confirmed; FA-96 adds `grant ` beside it |
| Foundry adds no non-Prism lines net | `CLAUDE.md`, `xtask/src/audit.rs` (`audit-prism`) | confirmed; FA-96's Rust test is paid for by folding two duplicated Node runners into one helper |

All other survey statements in the source prompt are unverified. Treat them as leads, not facts.

## Mapping

| VerdantUI artifact | Foundry equivalent | Decision | Reason |
| --- | --- | --- | --- |
| `VerdantUI.Grants.decideGrant` (organ × cap, denial wins) | `ForgeKernel::gateAllows` (origin × effect) | adapt | Foundry's gate is the same idea for origins. FA-96 extends it to MCP servers and tools. |
| Self-attested `/_verdant/mcp` | none | reject | Its scope defaults to every tool, and it verifies no signature. |
| `surface/mcp-tools.json` manifest | renderer `mcp:*` channels | adapt | Each tool is declared with its effect class and decided by `grant `. |
| `VerdantUI.Consent` | frame panel confirmation | adapt | Consent is a fact the frame establishes; FA-96's grant requires it. |
| `VerdantUI.Compartment` (personal, work, shared) | `Workspace` (one owner) | adapt, later | Shared compartments need multi-owner sealing. That is module 4 below. |
| Contributor link `agent=maintainer` | none | reject | The pairing is a literal string, not a key. |
| Studio propose, promote, compose | `ProposalAdmission`, `CompositionProtocol` | adapt, later | Foundry already admits proposals. Third-party parts need a digest-bound promote. That is module 2. |
| Mirror and relay decisions | stitch relay over ntfy | adapt, later | Foundry imports stitch's relay rules. Redundancy is an owner decision. |
| STCH2_RS 4-of-8 shards, `catalog-pin.json` | `.holo` by κ, frame.lock | adapt, later | k-of-n custody of published holos, verified by address on read. That is module 3. |
| `bootstrap-manifest.json` with several `pinRelays` | Pages only | adapt, later | Part of module 3. |
| SSE event names (`proposal.created`, ...) | `EventProtocol` | adapt, later | Foundry's event wire is already typed. Name the events there. |
| Frame postMessage `VERDANT_*` | `live/*`, `hologram/cover*` | reject | Foundry's frame messages already cover this. |
| IPNS mailbox via `delegated-ipfs.dev` | none | reject for now | It adds a third-party router with no retention guarantee. |
| Push (`verdant/push-frame/1`) | none | reject | It is not wired in VerdantUI either. |
| `verdant/signed-journal-batch/1` | `hologram-forge/export/1` over sealed WebRTC | reject | Foundry's sync is sealed and merge-proved. VerdantUI's batch does not bind the key to the id. |
| Unsigned `live-bundle.json` | shell closure served by the SW | reject | Foundry already serves only a verified closure. |
| Optional local Node host | none | reject | It conflicts with "only Prism is implemented" and with static hosting. |

## Modules

Every module follows the `workspace ` pattern:

- a versioned wire of little-endian words, with a byte cap;
- refusal names, where the first refusal wins;
- `breaks` theorems proved by `linear_arithmetic`;
- `*Words_` evaluation theorems, each replayed as an acceptance vector.

### 1. MCP tool grant (FA-96, implemented)

The module decides three kinds of request: a call, a grant and a revocation. The wire, refusals and theorems
are in `verification/mcp-tool-grant.md`.

The adapter must establish each fact before it passes the fact as a word:

- **granted, live, scope, allowed class.** Read from the visitor's sealed workspace record of grants. The read
  itself passes `workspace ` kind 1, so a tampered grant record never reaches `grant `.
- **signed.** Verified in the tab with WebCrypto over the canonical request bytes.
- **bound.** The signing key's full SHA-256 fingerprint must equal the grant's. This closes VerdantUI's 32-bit
  prismId fingerprint gap.
- **need.** Taken from the tool's declared effect class in the server's manifest. An undeclared tool counts as
  class 2.
- **offline.** Read from the shell's own state.
- **owner, live session.** Taken from `prism-id`, exactly as `workspace ` kind 0 uses them.
- **consent.** Set only by a click in the frame's panel. Never set by a page, an agent or a server.

Failing closed is the adapter's duty, because the guest cannot see its own absence. If no guest answer arrives,
the adapter makes no call and stores no grant.

The adapter is FA-97. Not yet done: moving the `mcp:*` channels from `unavailable`. Doing that before an MCP
client exists would break R4 (nothing stubbed).

### 2. Contribution admission (design)

Request kinds:

1. propose a part: a linked contributor key, a citation, a schema, a probe;
2. check it: Lean and the acceptance vectors pass in the tab;
3. promote it: the owner, a blake3/κ digest equal to the checked bytes, consent;
4. compose it: only promoted parts.

Theorems to prove:

- nothing composes unpromoted;
- nothing promotes without the owner;
- the promoted digest is the checked digest.

### 3. Redundant content custody (design)

Request kinds:

1. place: k ≤ n, each shard named by κ;
2. read: at least k shards whose addresses re-derive, and a reassembled κ equal to the pin;
3. repair.

Theorems to prove:

- no read succeeds with fewer than k verified shards;
- a reassembly whose κ differs from the pin is always refused.

The relays and gateways are owner decisions.

### 4. Shared compartments (design)

The approach extends `Workspace` with a member set sealed under a group key. Theorems to prove:

- a member's removal rotates the key before the next store;
- merge convergence holds per member.

This needs a group key agreement. MLS (RFC 9420) is the candidate. VerdantUI names MLS but does not implement
it.

## Threats to add to `Production/ThreatModel` and `Security`

| Threat | Control |
| --- | --- |
| MCP scope escalation (VerdantUI defect 2) | FA-96 `toolOutOfScope`, `effectBeyondGrant`, theorem `callNeverBeyondGrantHolds` |
| Key or id substitution (defect 3) | FA-96 `callKeyNotBound`, theorem `callOnlyByBoundKeyHolds`, full-length fingerprint |
| Gate skipped when the kernel is unverified (defect 1) | The adapter makes no call without a guest answer; a planted-defect test is required with the adapter change |
| Facts asserted by the caller (defect 6) | Each fact's source is named above; only the frame sets consent |
| Unsigned releases (defect 4) | Already covered by Foundry's sigstore provenance and verified shell closure |
| Relay withholding and retention | Module 3: k-of-n across independent relays |
| Shard poisoning, compromised gateway | Module 3: addresses re-derived on read |
| Hostile contributor | Module 2: promote needs the owner and a digest |
| Same-origin script | Open. Same as `prismIdBoundary`: not protected. |

## Open owner actions

`MAINTAINERS.md` records owner appointment as NOT_ESTABLISHED. Each item below is a recommendation, not a
decision.

| Decision | Recommendation |
| --- | --- |
| Which MCP transports Foundry speaks first | Streamable HTTP to servers the visitor names; no local stdio, since the tab cannot spawn processes |
| Signature scheme for MCP calls | P-256 ECDSA over domain-separated canonical bytes (`foundry/mcp-bridge/1`), fingerprint = full SHA-256 of the raw key; reference: foundry-mcp-bridge `src/wire.mjs` |
| Relay operator and redundancy | Keep ntfy.sh, and add one independent relay before module 3 ships |
| Shard k and n | 4-of-8, matching stitch's STCH2_RS, if stitch exposes it as a library |
| Contributor trust root | The owner's Prism id only, until owners are appointed |
| Release signing | Keep sigstore build provenance; add a signed pointer for the shell closure |

## UOR MCP repositories: what Foundry reuses

These repositories were read on 2026-11-30: UOR-Foundation/mcp at `2f307e2` and UOR-Foundation/lexlean-mcp at
`bea7b6d`.

### UOR-Foundation/mcp

**What it is.** A proved MCP *server* protocol core in LexLean 1.2 (`mcp-core`, prefix `UorMcp`, lexicon
`language/mcp.core`). Its parts:

- the JSON codec, JSON-RPC, capabilities, validation, decode, dispatch and refusals;
- a host-effect step machine (`HostEffect`, `StepServe.serveStep`);
- law modules (`ToolLaws`, `TransportLaws`, `StepLaws`, `JsonRoundTrip`, ...).

**Protocol and transport.** It targets MCP revision 2026-07-28, which is stateless: `server/discover`, no
`initialize`. Its transport is Streamable HTTP only. It has no client role, no stdio and no authorization.

**How others consume it.** By git pin. lexlean-mcp vendors it with a byte-for-byte identity check
(`gateway/mcp-identities.sh`).

**Use: yes, as Foundry's in-tab MCP frame layer.** The plan:

1. Vendor `UorMcp` at a pinned rev, checked the same way lexlean-mcp checks it.
2. Have the kernel decode, validate and dispatch each MCP frame.
3. Make FA-96 `grant ` the gate on its tool `Provider`.

Then the bridge forwards signed raw frames and holds no tool surface of its own.

**Blocker: revision.** The Node SDK in the bridge speaks up to 2025-11-25 (`SUPPORTED_PROTOCOL_VERSIONS`).
Agents today send `initialize`. Until agents speak 2026-07-28, the bridge must either answer the lifecycle
itself and forward only `tools/*`, or keep its own tool list, as version 0.1.0 does.

### UOR-Foundation/lexlean-mcp

**What it is.** The LexLean gateway: a Streamable HTTP MCP server on `127.0.0.1:5395`, built on the vendored
core.

- Tools: `lexlean_check`, `lexlean_verify`, `lexlean_draft_*`, `lexlean_export` and others.
- Authorization: none. It accepts one principal, and risk R10 records that any local process can call it.
- Deployment: loopback only. `mcp.uor.foundation` is named only in Foundry's `v2/hosted-check/UPSTREAM.md`.
  Its public deployment, authorization and TLS are outside any model.

**Use: limited.**

- It is not a bridge, and it does not run in a browser.
- It is the worked example of `serveStep` over a custom provider. Follow it if the bridge ever becomes a Prism
  server application.
- Its effect wire (`Effects.lex.tex`, `decodeSound`/`decodeEncode`) is the pattern to copy for the bridge
  envelope.

**Risk it confirms.** Drafts of stateful apps that Foundry sends to the hosted checker are "unlisted, not
private". The fix is in-tab proving, which Foundry is moving to (`studio/shell/prism.js`), not this server.

### Resulting plan

| Step | What |
| --- | --- |
| 1 | FA-96 `grant ` (this branch) |
| 2 | FA-97 tab adapter: WebSocket client, signature checks, `grant ` before each call (consent by `confirm`, not yet a panel) |
| 3 | Vendor `UorMcp` and move tool decoding into the kernel; the bridge forwards frames |
| 4 | Client direction: new work; neither repository has a client role |
