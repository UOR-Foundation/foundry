# MCP agent bridge

Authority: `FA-97` in `model/ids.toml`, scenario in `features/suites/mcp-agent-bridge.feature`. The decisions
are FA-96's (`verification/mcp-tool-grant.md`). Design: `verification/verdant-interop-design.md`.

An LLM agent, such as Claude Code, acts on Foundry through `foundry-mcp-bridge`, a stdio MCP server in its own
package on the visitor's computer. Foundry's side is the adapter at the end of `studio/shell/host.js`. It runs
only when Studio is opened with `#mcp`, so no other visit touches the local network.

## What the adapter does

1. **Connect.** Opens `ws://127.0.0.1:7357`. The bridge offers its P-256 key.
2. **Grant.** For a key it has no grant for, the adapter asks the visitor, in Foundry's own tab, to confirm the
   key's fingerprint. A second confirmation decides whether the grant may publish (class 2) or stops at editing
   (class 1). It then asks the kernel `grant ` kind 1 with these facts:
   - owner: the workspace opened;
   - live: the Prism id session has not expired;
   - consent: the visitor's answer;
   - the class.

   The grant is kept in the sealed workspace store (`refs`, `mcp:grant:<fingerprint>`) only on `ok`.
3. **Hello.** Signs a hello with the page's own P-256 key (`refs`, `mcp:key`, sealed). The bridge pins that key.
4. **Each call.** Checks that the call's signature verifies under the granted key over a fresh request (nonce
   unseen, time within a minute). It looks up the tool's index, then asks the kernel `grant ` kind 0. The handler
   the tool names runs only on `ok`:
   - `list-apps`
   - `get-app`
   - `read-app-file`
   - `list-versions`
   - `edit-app-file`
   - `holo:publish`

   A forged, stale or replayed call reaches the kernel as unsigned. An unknown tool reaches it as index 9, which
   is class 3, and no grant allows that.
5. **Answer.** Every answer (`ok`, or the kernel's refusal by name) is signed by the page's key. The bridge drops
   an answer whose signature fails.
6. **Revoke.** `#mcp=revoke` asks the kernel `grant ` kind 2 for each grant and marks it revoked.

**Bound.** The `bound` fact is 1 by construction: the grant is found by the fingerprint of the very key that
verified the call.

**Fail-closed.** If the kernel gives no answer, the adapter asks nothing more and runs nothing. Until
`studio/KERNEL_REV` is re-pinned through the `kernel-pin` flow, the guest Studio serves predates `grant `. It
answers neither `ok` nor a known refusal, so every grant and call is refused.

## Evidence

**The test.** `studio/tools/mcp_agent_bridge.test.mjs` lifts the adapter from `host.js` as written. It runs it
against a stand-in bridge with real WebCrypto keys and a stand-in kernel that records each request. Its five
tests check:

1. a consented grant is asked with consent 1, kept, and the hello verifies under the stored page key;
2. a declined grant is asked with consent 0, refused, and nothing is kept;
3. a call reaches the kernel with the facts the adapter established, runs only on `ok`, and its answer verifies;
   a refused publish runs nothing;
4. a forged, stale or replayed call is passed as unsigned, an unknown tool as index 9, and none runs;
5. offline is passed as such.

`mcp_agent_bridge_fa_97` in `crates/conformance/tests/in_tab_kernel_verdict.rs` runs it, through the Node runner it shares with FA-93 and FA-95, and requires exactly five
passes.

**Interop.** The real bridge (`createBridge`, Node crypto) was run against this adapter code (WebCrypto) over a
real WebSocket. It paired, `foundry_list_apps` and `foundry_read_app` returned signed answers that the bridge
verified, and the kernel was asked three times: once for the grant and once per call. That run is a one-off
check, not a gate.

## Planted defect

Run on 2026-11-30 on a throwaway copy of `host.js` and the test.

**Defect.** The adapter runs the handler on any answer: `if (answer === "ok") try` became `if (answer) try`.

**Command.** `node --test studio/tools/mcp_agent_bridge.test.mjs`

**Diagnostic.** Tests 3 and 4 fail (`# pass 3`, `# fail 2`): a refused publish and a forged or unknown call ran
their handlers.

**Restored.** `# pass 5`, `# fail 0`.

## Gate

`just vv` passed in the pinned SDK image, with verified attestation
`ba81b0d7969ade134255c1aca58d27f4af9d93a494688188b0b3e6e5752ca806`, on a container-local copy of the tree, as for
FA-96.

## Line budget

The adapter adds 43 lines of non-Prism code, the test file and the conformance test add their own, and nine
files are added or removed. The nine shell and awk scripts under `v2/build-speed/bench/` were retired to pay
for them, at the requester's choice. They remain at `de1e8292`. The report they produced stays.

## Not yet

- **Remote machines.** A bridge on another computer, over the stitch sealed channel, is not built.
- **Consent UI.** Consent is two `confirm` dialogs in Foundry's tab, not the frame's panel.
- **Grant scope.** A grant covers all six tools. Per-tool scope is in the wire, but no screen sets it.
