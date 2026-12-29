# Template repository verification

This repository's `just vv` instantiates the universal verification policy in
`VERIFICATION.md` for Prism Foundry, whose kernel is the Prism application in
`app/`. This record began in the UOR template. What it says about the template's
own contract checker (`TC-01`) is kept as history: Foundry's `app/` holds the
kernel instead, and `TC-01` is not in its register.

| `just` recipe | Enforces | ID classes |
| --- | --- | --- |
| `just fmt-check` | the diff is reviewable | --- |
| `just model` | R1, R4, R5, the bootstrap trust root and reuse by address, in one `xtask validate` | `CM-01` |
| `just template-check` | immutable SDK selection and template drift, checked by the SDK | --- |
| `just lint` | Clippy at `-D warnings`, every target, every optional feature | --- |
| `just test` | the workspace suite, including the R3 meta-gate | `CM-02`, `CM-03` |
| `just deny` | R6 over the dependency graph | --- |
| `just app` | the Prism application: LexLean format and lock, then `prismpm verify`, which builds the holo and checks it | `FK` |

Each check runs once per `just vv`. `just bdd` runs only the meta-gate while a
scenario is being written; `just test` already includes it.

The register in `model/ids.toml` is populated, so the meta-gate checks real
rows, real scenarios and real tests. It is an error to add an ID, scenario,
or test without the other two.

## Planted defects

| Gate | Planted defect | Result |
| --- | --- | --- |
| `check-model` | `CONFORMANCE.md` disagrees with the register | rejected |
| `audit-deferral` | a deferral marker in a crate and in the gate's own source | both rejected |
| honesty meta-gate | an ID with no test | rejected |
| `contract_tc_01` | `Conformant` drops the `bootstrap` conjunct, or `dispatch` answers on `true` instead of `conformant` | both rejected |
| `prismpm verify` | an acceptance vector set without the exact guest-allocation boundary | rejected (PP2009) |
| `audit-bootstrap` | a floating/copied action, mutable SDK tag, changed universal file, narrowed boundary, shallow/credential-retaining checkout, copied project renderer, omitted standards lock, acceptance bypass, deploy-job signing privilege, incomplete release lifecycle, or a bootstrap that drops a native architecture from main or tags, cancels or replaces a main run, or skips runs by path, condition or matrix exclusion | all rejected |
| `audit-prism` | a new non-Prism file (`studio/tools/planted.mjs`); 800 lines added to the gate's own source, `xtask/src/audit.rs`, beyond what the change removed; a shallow clone that hides the parent | all rejected: `1 new non-Prism file(s): studio/tools/planted.mjs`; `non-Prism implementation grew by 93 lines (483631 to 483724); grown: xtask/src/audit.rs +1203`; `the clone is shallow, so the parent commit, the ratchet's ceiling, cannot be read`. Comment and blank lines added to `studio/shell/host.js` pass. Moves, 2026-11-17: the refusal `if !added.is_empty()` restored in place of the file-count test made `admits_shrinking_and_growth_paid_for_by_deletion` fail on its moved file (`b/a.mjs`); restored, 9 passed, and the `studio/vendor/dyad` to `studio/vendor/prism` move measured 454,872 lines in 2,666 files against 454,875 in 2,666 |
| `audit-reuse` | a push or pull-request trigger with no path filter, no `hashFiles` address and no stated exemption: `try-codespace.yml` without its `paths-ignore` on push, and on pull request; `pages.yml` with its keys no longer hashing files; `build.yml` with an empty exemption | all rejected |

### Forge kernel capability gate, FK-05 to FK-09

The kernel answers `gate ORIGIN EFFECT RECORD GRANTED DENIED` with `allow` or `deny` through `gateAllows` in `app/src/ForgeKernel.lex.tex`. Five theorems in `app/src/ForgeKernelProofs.lex.tex` state that no request breaks deny by default, deny wins, or no preview fetch without a grant. Sixteen acceptance vectors cover allowed, denied and malformed gate requests.

| Gate | Planted defect | Result |
| --- | --- | --- |
| Lean, hosted `lexlean verify` (task-59, 79 s) | `gateAllows` admits everything when no grant record exists, the rule Forge's old service worker used (`sw.template.js:165` in hologram-forge) | refused with LLV7002: `noRecordOnlyForgeHolds`, `noRecordNoFetchHolds`, `outsideForgeNeedsGrantHolds`, `previewNoNetworkWithoutGrantHolds`; `denyWinsHolds` still held, as it should |
| `forge_kernel_fk_07` | `breaksGateDenyWins` tests `denied =? 2`, a condition no request meets | rejected: "the condition of breaksGateDenyWins changed"; 8 passed, 1 failed |

Restored results, 2026-11-09:

- Hosted `lexlean verify`, task-58, 170 s: verified, attestation `09ea4af02fc554df4b471d2ba0e3dda92f2c8a9d51563e0bb907fc0736f2a1dd`.
- `just vv` in the locked SDK image, under WSL Docker with a 4.5 GB memory cap: passed in 419 s.
- `prismpm verify` attestation: `627bde120b9106f8d7a956971026a6eb7c87bc1cd9059267d914e2e747d263a5`.
- The built `Forge kernel.holo` is 23,700 bytes.
- `forge_kernel` suite: 9 passed.

What is proved: the five gate properties, for every request that decodes. What is tested: parsing of gate requests, through the acceptance vectors replayed against the built guest. What is not covered here: matching a request's origin against a list of granted endpoints. The runner reduces that to the GRANTED and DENIED flags, and it remains unmodeled.

`audit-deferral` reads every crate and `xtask`, including itself. Its token
construction therefore cannot exempt the very gate in which a deferral could
otherwise be hidden.

## One pull-request run, complete native coverage on main and tags

Every instance inherits this bootstrap. Before this change, each pull request
and each main push ran the complete `just vv` on both native runners, and
nothing cancelled a superseded pull-request run. Those runner minutes are
shared across the organization (UOR-Foundation/PrismPM#187). Repeating a
deterministic gate on the same inputs adds time, not evidence
(UOR-Foundation/PrismPM#210, UOR-Foundation/prism-code#25).

A pull request now runs the complete gate once, natively on amd64, and a newer
push to the same pull request cancels its older run. Every main push and every
tag runs the complete gate on both native architectures. Each non-pull-request
run has a concurrency group of its own. GitHub keeps at most one pending run
per group, so a shared main group would replace a queued commit's run before
it produced a verdict. The pull request's arm64 evidence therefore arrives on
the merge commit, before any tag of it publishes.

`native_coverage_is_complete`, part of `audit-bootstrap`, keeps that saving
sound. It requires the main and tag triggers, one of exactly two runner
matrices, and either no concurrency or exactly the pull-request-only
cancellation. The two admissible matrices are both architectures on every
event, or amd64 on pull requests and both elsewhere. The gate also rejects job
conditions, `continue-on-error`, matrix inclusions or exclusions, and path,
branch or tag filters.

The new test, `dropped_native_coverage_plant_is_rejected`, failed against the
previous workflow bytes: `assertion failed: native_coverage_is_complete(bootstrap)`.
It passes against the changed workflow, and rejects eight planted defects:
- arm64 removed from main and tags;
- the two matrix legs swapped;
- the tag trigger removed;
- unconditional cancellation;
- one shared main group;
- a `paths-ignore` filter;
- a job condition that skips arm64;
- a matrix exclusion of arm64.

Running both architectures on every event without concurrency stays
admissible, because it is stronger than the policy.

All 15 `xtask` tests, including both invoked Node cases, passed with the pinned
Rust 1.97.1 on `x86_64-pc-windows-gnu`, locked. Formatting passed, and
all-target Clippy with warnings denied passed for `xtask`. These ran outside
the SDK image, because no Docker host was available. Workspace Clippy on that
target also reports `result_large_err` in `repo-model` on unchanged `main`; it
is not part of this change. The change's own pull-request run on GitHub
evaluated both expressions and started exactly one job,
`acceptance / ubuntu-24.04`. That job then stopped before the gate, as every
template run does, because the template commits no `prismpm.lock`. The main,
tag and cancellation behavior have not yet run on a hosted runner.

## Platform-indexed SDK bootstrap

The `/2` SDK lock renderer delegates index and inventory validation to the
SDK-owned `platform-lock.mjs` helper. Transport extracts inventory and standards
files from each exact `linux/amd64` and `linux/arm64` image child using Docker
without executing the foreign architecture. The template native audit compares
the detected platform's complete inventory and bytes; the legacy `/1` branch
keeps its original exact comparison.

All 10 template `xtask` tests and all-target Clippy passed, locked and offline,
inside the existing PrismPM SDK as UID 1000. The new negative test rejects a
swapped native inventory, missing platform, and legacy architecture drift.
Shell and Node syntax checks passed. An isolated ignored Cargo target was used
because older root-owned fingerprints prevented reuse of the default target;
those unrelated artifacts were not changed. These focused tests do not claim
the template's full `just vv` has accepted an unpublished candidate SDK. A real
immutable multi-platform candidate and policy-input commit are still required
before generating and committing the new locks.

The initial standards binding adds two executable Node cases, also invoked
by the ordinary `xtask` test suite: absent and matching locks preserve the
exact supplied bytes; a differing existing lock is rejected without changing
it. The complete 11-test `xtask` suite, all-target Clippy and shell/Node syntax
checks passed inside the SDK as UID 1000. This is byte-binding evidence, not a
claim that the project has adopted or conforms to every referenced standard.

## Private Buildx state with read-only credentials

Foundry bootstrap run `35104180230` failed on both runner architectures before
the repository gate: Buildx tried to create `.docker/buildx` inside the
read-only credentials mount. The exact amd64 SDK candidate
`ghcr.io/uor-foundation/prismpm-sdk-candidate@sha256:c2e0e50437e13d9b2e382d3af4ae7a962b469721b9b80f14f215d9254e8ed78f`
reproduced `mkdir /tmp/prismpm-home/.docker/buildx: read-only file system`
under UID 1000, with network disabled, an empty test-only credentials file
mounted read-only, the socket's group, and the same private `/tmp` tmpfs.
No owner credentials were read or mounted.

With `BUILDX_CONFIG=/tmp/prismpm-buildx` and `umask 077`, actual `docker buildx
version` and `docker buildx inspect --bootstrap` passed. The state directory
was mode 0700, credentials stayed read-only and byte-identical, and no state
was created inside the credential directory. The default Docker driver was
inspected; no builder was created, selected, or removed. The disposable
container's state vanished when it exited. This is native amd64 execution,
not a claim that the updated hosted ARM job has already passed.

The native guard's planted missing-state regression failed before the fix.
It now rejects missing/duplicate configuration, paths inside either the
credentials directory or its parent, missing tmpfs and permissive creation.
An additional real-workflow mutation pair reproduced that the initial guard
accepted an appended `umask 022` before Buildx and a `umask 077` moved after
inspection. Both now fail: the scoped container-script check requires exactly
one umask directive, exactly 077, before its first Buildx command. The final
12-test xtask suite, both invoked Node tests, formatting and Clippy passed
again; the actual Docker workflow was already correct and remained unchanged.
All 20 workspace Rust tests (including all 12 xtask tests), both invoked
Node tests, locked offline Clippy, all-features/all-target checks, formatting,
model comparison and YAML/embedded-shell syntax passed under that exact SDK.
The YAML check used the SDK's existing `js-yaml`; no tooling was installed.
Raw RED/GREEN logs are retained under `target/template-buildx-*`.

The template remains unbound: these component checks do not replace its
required complete `just vv`, accept a production SDK, or waive universal
policy. Downstream repositories must receive the changed workflow and policy
through their normal reviewed template update.

## SDK-owned dependency maintenance

Dependabot uses canonical JSON-form YAML, checked structurally by
`audit-dependency-updates` within `audit-bootstrap`. Duplicate keys, malformed
values, missing or broader exclusions, and disabled maintenance are rejected.
Only the SHA-pinned `UOR-Foundation/PrismPM/action` and byte-bound
`.github/workflows/bootstrap.yml` use the reviewed SDK/template update flow.
Other Actions and Cargo dependencies retain their weekly schedules and groups;
both now request Conventional Commit prefixes.

GitHub documents [dependency ignores and path exclusions](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference).
The upstream [SHA-pinned subpath parser](https://github.com/dependabot/dependabot-core/blob/dc25739e082c6d97399b476ad4eb06b5559895e7/github_actions/lib/dependabot/github_actions/file_parser.rb#L148)
confirms the exact action dependency name. The existing SDK's `js-yaml` 4.3.2
independently parsed the configuration and preserved the prior schedules and
groups; this inspection is not a new SDK API or general YAML conformance claim.

The previous configuration failed the new gate. A canonical broad `*` ignore
also failed the actual command; restoring the exact action passed. Negative
tests cover omitted/wrong/extra exclusions, disabled or duplicate ecosystems,
removed Cargo coverage, altered scheduling, and duplicate JSON keys.
The byte-wise SHA formatter preserves exact empty-string and `abc` digests
with unchanged sha2 0.10.9; the same correction fixes sha2 0.11 compilation in
the separately verified Foundry dependency update. No dependency was changed
here. Logs are retained under `target/template-dependabot-*` and
`target/template-maintenance-*`.

In the exact native AMD64 SDK above, all 22 workspace Rust tests and both
invoked Node tests, formatting, Clippy, all-feature/all-target compilation,
model/limit/deferral audits and dependency checks passed. Full `just vv`
passes the new policy check, then rejects the template's existing absent
`prismpm.lock`. No universal policy bytes changed or release gate was waived.

## Each check once, and the R3 scaffold

`just vv` used to run `check-model` and `audit-bootstrap` twice (once in
`template-check`, again inside `xtask validate`), the `repo-conformance` tests
twice (`test`, then `bdd`), and the workspace through two compilers that differ
only in features (`lint` at the default features, then `features`, a
`cargo check --all-features`). Repeating a deterministic check on the same
inputs adds time, not evidence. Now `model` is the one `xtask validate`,
`template-check` is only the SDK's two checks, `lint` is Clippy with
`--all-features` (so an optional feature is still compiled, with its tests, and
now also linted), and `test` compiles the default features. Every Cargo
invocation passes `--locked`, so no part of the gate can resolve a dependency
the lock does not name (R6). The `cargo vv` alias, which ran `xtask validate`
and so was not the gate its name claimed, is removed.

`cargo xtask new-capability <ID> <level> <suite> <statement>` (`just
new-capability`) writes the register row, the tagged scenario and a test named
`<suite>_<id>` that fails until the capability is built, then regenerates
`CONFORMANCE.md`. Its tests run the honesty meta-gate on a scratch copy of the
register: two scaffolded capabilities leave it clean, and a lowercase ID, a
missing hyphen or number, an unknown level, an uppercase or path-escaping
suite, an empty or two-line statement, too few arguments and a duplicate ID
are all refused with the register byte-identical and no suite file written.

On a copy of this repository, `just new-capability CX-01 build parsing ...`
produced files that passed `cargo fmt --check` and all-feature Clippy, and
`cargo test` then failed exactly at `parsing_cx_01`, as R3 requires. The 18
`xtask` tests, all-target all-feature Clippy, formatting and `audit-deferral`
passed with the pinned Rust 1.97.1 on `x86_64-unknown-linux-gnu`, locked,
outside the SDK image; the SDK checks run in the pull request's bootstrap job.

## The template contract checker

In the template, `app/` is a Prism text application modeled in `app/src/Contract.lex.tex`. Its
request is 384 bytes: for each universal policy file, in `template.lock`
`policy_files` order, the locked SHA-256 then the observed SHA-256. It answers
`conformant`, or `drift:` followed by each drifted path after a space, or
`invalid request` for any
other length. Lean proves, with only `propext`, that the executable verdict is
both sound and complete for the specification:

- `conformant_decides`: `conformant observation = true ↔ Conformant observation`.

The proof is `simplify` over the definitions and Lean's `Bool.and_eq_true` and
`Nat.beq_eq`, not `linear_arithmetic`. A `linear_arithmetic` proof makes the
generated module import `LexLeanRuntime.Laws`, and `prismpm build` then
compiles that module to C, which did not finish within the build's ten-minute
limit in CI or in 25 minutes locally (without C generation it takes four
seconds). The first CI run of this app failed exactly there, with
`PP5007: application-lean timed out`. The second failed in code generation
(`PP4102`), because the drift report was a `List String` built as an
intermediate value. It is now `Bytes` appended straight into the response.

`Conformant` is the conjunction of six digest equalities, one per universal
policy path. A digest is four big-endian 64-bit words, because generated code
represents a `Nat` as a checked `u64`, and `SameDigest` requires all four words
to be equal, so two digests are the same exactly when their 32 bytes are. `contract_tc_01` reads the model as text and requires the theorem
statement, its axiom list, one `Conformant` conjunct for each path in
`template-contract.json` other than `template.lock` (which cannot pin its own
digest), each path in the drift report, and a `dispatch` decided by
`conformant`. The nine acceptance vectors (conformant, four drift cases, 383,
385, 0 and 512 bytes) are executed against the compiled guest by the build
that `prismpm verify` runs before it checks the resulting holo, so the proof, the code
and the observed behaviour ship as one artifact.

Locally, with LexLean 0.3.0 (the SDK's compiler), `lexlean check` and
`lexlean verify` passed, verifying three modules; both planted defects in the
table above made `contract_tc_01` fail with a message naming the defect. The
holo build and verify run in the pull request's bootstrap job inside the
locked SDK. `just app` runs only `prismpm verify`: it begins with the same
build `prismpm build` performs, so running both built the holo twice. In the
first green run, `prismpm build` took 82 seconds and `prismpm verify` 6
minutes 14 seconds.

## Prism accounts: the remembered passkey

The sign-in page (`identity/id.mjs`) remembers which passkey this device last
signed in with, so the browser asks for that one and skips its chooser, and
it names the device's authenticator ("Secured by Windows Hello"). The hint
must never decide that a device has no passkey: if it could, someone with an
account whose remembered passkey was removed would be sent to Create account
and end up with a second account.

| Gate | Planted defect | Result |
| --- | --- | --- |
| `npm run test:identity`, "a remembered passkey that is gone asks for any passkey, never straight to a new account" | the branch that forgets a remembered passkey which did not answer, removed from `run()` | rejected: `locator.waitFor: Timeout 10000ms exceeded` waiting for `#go-label` to read `Sign in`; restored, 20 of 20 pass |
| `npm run test:identity`, "a click the bar is redrawn under still opens the panel" | the frame before this fix, which opened the panel it was clicked on even after the bar was redrawn (found on holo-search: a first click right after load did nothing) | rejected: `not ok 2`, waiting for `#account-panel:popover-open`; fixed, 21 of 21 pass |
| same test, after the account panel became a centred dialog and the button reads "Continue with Windows Hello" | the same branch removed again | rejected: the button read `Create account` where `Continue with Windows Hello` was required; restored, 21 of 21 pass |

## The workspace page

The standard page became the workspace: a header row, the app's surface
beside a rail for its result, actions and history, and a spec that opens
beside the window (the frame's window and bar narrow by `--prism-aside`)
and loads only when opened. Plain dark replaced immersive as the default
theme. The page gates were run on three apps built with these files, as
`frame-sync.mjs --pin` gives them (Leap year, Luhn check, Legal chess, each
with its own holo and LexLean source):

| Gate | Result |
| --- | --- |
| `node bootstrap/screens.mjs site screens`, six size classes in three themes, the spec open and closed | every class passes in every theme, all three apps |
| `lhci autorun`, three runs each | 100 in all four categories, CLS 0, LCP about 1.21 s; 105 KiB (Leap year, Luhn) and 122,701 of 122,880 bytes (Legal chess, whose live page was already within 1 KiB of the budget) |
| `npm run test:identity`, `npm run test:try` | 21 of 21, 1 of 1 |

The screens gate's new check, that the workspace fits the screen, was first
written as "the page does not scroll". A planted defect showed it could not
fail: the page hides its overflow, so a workspace taller than the screen is
cut off rather than scrolled.

| Gate | Planted defect | Result |
| --- | --- | --- |
| `screens.mjs`, the workspace fits the screen (scroll only) | `main` made 4 rem taller than the screen | passed: the defect went unseen |
| same, checking that `main` ends inside the screen and holds its content | the same 4 rem | rejected in all 18 cases: `the workspace does not fit the screen: the page would scroll or cut it off`; restored, the three apps pass |

Lighthouse found two more before the change was done: the display's type
shrank once the script set its width (CLS 0.009 on Luhn check, fixed by
setting the first width in the hashed stylesheet), and `app.mjs` crossed the
unminified-JavaScript allowance (2,458 bytes against 2,048, fixed by moving
the spec into `site/spec.mjs`, loaded on first open, and shortening comments).

## Only Prism is implemented

Rule: Foundry is a Prism model, so behavior is written in LexLean and built by
PrismPM. Every other language that executes is non-Prism implementation, and it
may only shrink. `audit-prism` (`xtask/src/audit.rs`, part of `xtask validate`)
is the shrink-only ratchet of `afflom/rule30` (Python may not grow) and
`afflom/verdant-resonance` (hand-written modules may not grow), over every
non-Prism language at once: `.rs`, `.ts`, `.tsx`, `.mts`, `.cts`, `.js`, `.mjs`,
`.cjs`, `.jsx`, `.css`, `.scss`, `.c`, `.h`, `.cpp`, `.html`, `.py`, `.sh`,
`.bash`, `.awk` and host `.lean`. It counts tracked lines that are neither blank
nor comments, so a comment that says why costs nothing. Prism output that a
Prism lock binds byte for byte is Prism's and is not counted while its bytes
equal the lock: the frame `frame.lock` pins to the template, and the Prism id
`identity/stitch.lock` generates from stitch's model. A lock binds only when it names its upstream (`source` in
`frame.lock`, `repository` in `stitch.lock`). Since `UOR-Foundation/template#91`
the frame list includes `frame/` and `identity/`, so a template re-pin no longer
counts against the ratchet; the gate's code is the template's, kept identical
here.

The ceiling is measured, not recorded: it is the commit's first parent. A pull
request or merge queue run checks out a merge whose first parent is the base
branch, and main's first parent is the previous main, so a removal lowers the
ceiling as it merges, nothing is regenerated, and no file can raise it. Refused:
more non-Prism files than the parent had, and net growth in non-Prism lines. A
moved or renamed file is not new: git cannot pair a rename that rewrites a short
file's every line, so the gate counts files rather than following paths, and
lines added in a move still count as growth. A shallow
clone fails rather than passing without its ceiling.

Baseline when the gate landed, measured on main at `c7ad40f`: 483,631 lines in
2,897 files. The change that added it removed Hollama, the second chat app, and
four unreferenced tools, leaving 482,924 lines in 2,808 files. The Quality
facet carries it as "Only Prism is implemented", measure "Non-Prism growth",
threshold 0.

## Work runs only on what changed

Rule: time and compute go to the change; everything else is referenced by
its content address. `audit-reuse` (`xtask/src/reuse.rs`, part of `xtask
validate`) holds every workflow that a push or pull request starts to one of
three declarations: a path filter under every such trigger; an address, a
cache key computed with `hashFiles(...)` and restored through `actions/cache`;
or `# reuse-exempt: <reason>` for a workflow whose every run is an explicit
request to redo the work. It checks that the declaration exists, not that a
key names every input; that argument is written beside each key.

Applied with it: `pages.yml` addresses the Prism page and Forge's site and
republishes them unchanged when their inputs are; `try-page.yml` and
`try-codespace.yml` skip `studio/` and `v2/`, which they do not read, on main
as well as on pull requests; `build.yml` states its exemption.
`bootstrap.yml` is universal policy and already addresses its proof on pull
requests; reusing it on main is proposed to the template.

Planted in the pinned SDK image (`cd3b47d7…`): the push trigger of
`try-codespace.yml` without its `paths-ignore` made `xtask validate` fail with
"try-codespace.yml runs on every push without a path filter, an address (a
hashFiles cache key) or a stated `# reuse-exempt:` reason". Restored byte for
byte, it passed. `redone_work_plants_are_rejected` rejects four plants and
`every_workflow_declares_its_reuse` passes for every workflow; all 21 `xtask`
tests passed and formatting was clean.

## A newer frame may add a file

`frame-sync.mjs --pin` judged a target commit's lock by this checkout's own
frame list, so the first frame to add files (`site/spec.css`, `site/spec.mjs`)
could not be pinned by any app that had an older script. The target is now
judged by its own frame: its `frame-sync.mjs`, matched to its lock, names the
files, read as text and never run, and each must sit under `bootstrap/` or
`site/` (or be `lighthouserc.json`). `--check` is unchanged. Run against real
commits and against mirrors served with `PRISM_TEMPLATE_RAW`:

| Case | Result |
| --- | --- |
| the old logic with the old fourteen-file list pins `128d80d` | refused: `frame.lock at 128d80d… is not a prism/frame-lock/1 lock of this frame` (the defect) |
| the new logic with the old list pins `128d80d` | pinned; `--check` then passes, 16 files |
| the new logic pins back to `76bdeb0` | pinned; `site/spec.css` and `site/spec.mjs` reported as no longer part of the frame |
| a mirror serves `site/app.mjs` with one line added | refused: its digest against the lock's; nothing written |
| a mirror's lock names a file its frame does not | refused: the lock's list against the frame's; nothing written |
| a mirror's frame and lock both add `.github/workflows/x.yml` | refused: `names files outside the page`; nothing written |
| an untouched mirror | pinned |
