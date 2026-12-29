<a id="top"></a>

<p align="center">
  <picture>
    <source srcset="assets/readme-banner.webp" type="image/webp">
    <img src="assets/readme-banner.png" alt="Prism Foundry, UOR Foundation" width="100%">
  </picture>
</p>

# Prism Foundry

<p align="center">
  <a href="https://uor-foundation.github.io/foundry/"><b>Start building</b></a> &nbsp;|&nbsp; <a href="openspec/specs/forge-kernel/spec.md">Spec</a> &nbsp;|&nbsp; <a href="CONFORMANCE.md">Conformance</a> &nbsp;|&nbsp; <a href="VERIFICATION.md">Verification evidence</a> &nbsp;|&nbsp; <a href="AGENTS.md">For AI agents</a> &nbsp;|&nbsp; <a href="https://discord.gg/ZwuZaNyuve">Community</a>
</p>

<p align="center">
  <a href="https://uor-foundation.github.io/foundry/"><img src="https://img.shields.io/badge/Runs%20in-your%20browser-111111?style=for-the-badge" alt="Runs in your browser"></a>
  <a href="app/src/ForgeKernelProofs.lex.tex"><img src="https://img.shields.io/badge/Proved%20in-Lean%204-5B8CFF?style=for-the-badge" alt="Proved in Lean 4"></a>
  <a href="https://github.com/UOR-Foundation/foundry/actions/workflows/bootstrap.yml"><img src="https://img.shields.io/github/actions/workflow/status/UOR-Foundation/foundry/bootstrap.yml?branch=main&style=for-the-badge&label=Gate" alt="Gate"></a>
  <a href="https://discord.gg/ZwuZaNyuve"><img src="https://img.shields.io/badge/Discord-join-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Discord"></a>
  <a href="LICENSE-MIT"><img src="https://img.shields.io/badge/License-MIT%20OR%20Apache--2.0-3FB950?style=for-the-badge" alt="License"></a>
</p>

> **Build applications with explicit, checkable guarantees.**
>
> Prism Foundry is a browser-based application studio and a modeled verification kernel. It connects intent, preview, formal rules and content-addressed publication.

A preview shows an observed example. A formal proof establishes the stated property within its modeled domain and assumptions. Neither alone establishes that a user's intent was captured or that every deployed integration behaves correctly.

The studio supports browser-local inference and configured cloud providers; cloud inference requires the visitor's own credential and per-request approval. The publication path constructs a content-addressed holo when its required closure and evidence are accepted. Browser-local obligation checks cover a declared rule fragment; kernel checks, hosted verification and deployment acceptance have distinct evidence boundaries. See the [studio implementation](studio/README.md), [kernel specification](openspec/specs/forge-kernel/spec.md) and [product specification](app/src/FoundrySpecification.lex.tex).

**Scope of the claim:** The formal rules, executable projection, runtime behavior, external effects and live release are separately qualified. A model proof does not establish all of them. Review [conformance](CONFORMANCE.md) and [verification evidence](VERIFICATION.md) at the relevant revision. The following walkthroughs describe source-defined behavior, not a new observed live acceptance run.

<p align="right">(<a href="#top">back to top</a>)</p>

## How it works

The same flow you already know, with one more step.

| Step | You | Prism Foundry |
|---|---|---|
| **1. Describe** | Say what you want, in plain words | Writes the app and the rules it must follow |
| **2. Iterate** | Chat, tweak, preview | Checks declared rules and identifies unresolved obligations |
| **3. Prove** | Approve the rules | Checks the modeled properties within their declared domain |
| **4. Publish** | Share a file or link | Composes a content-addressed holo when the required evidence is accepted |

Edit anything after it is proved and Prism Foundry returns to step 2. The proof badge always describes the app you have, never an older version.

<p align="right">(<a href="#top">back to top</a>)</p>

## Why proof matters

| | Typical AI app builder | Prism Foundry |
|---|---|---|
| You describe | An app | An app |
| You get | Code and runtime feedback | Explicit rules with checkable proof obligations |
| Evidence | Preview and tests | Model proof plus separate runtime and release evidence |
| After an edit | Re-run applicable checks | Prior proof identity invalidated when its inputs change |
| Network access | Depends on the host | Explicit modeled grants; runtime enforcement requires separate checks |
| Verification | Depends on available tests and evidence | Inspectable rules, identities and verification artifacts |

<p align="right">(<a href="#top">back to top</a>)</p>

## Start building

```
Open https://uor-foundation.github.io/foundry/ in any modern browser.
```

Try a small rule-based application first. Select the local model or a configured provider, inspect the proposed rules, and preview before approving proof or publication. A cloud request may transmit data to the selected provider; do not supply secrets in the prompt. No live browser journey was executed for this documentation revision.

Want to see the proof engine on its own? The [kernel page](https://uor-foundation.github.io/foundry/app/) runs the core that decides when an app may move to the next step and what it may access. Before it answers, it checks that the bytes are authentic, the proof is attached, and every example gives its proved answer. Type `drafting check` and it answers `checked`.

<p align="right">(<a href="#top">back to top</a>)</p>

## What's inside

| Part | What it is | Where |
|---|---|---|
| Studio | The app builder: chat, preview, publish | [`studio/`](studio/) |
| Kernel | The proved core that governs every step | [`app/`](app/) |
| Promises | Every rule, registered with a scenario and a test | [`model/`](model/), [`features/`](features/) |
| Platform | The organization platform model (formerly `uor-foundry`), with its own gate. Not accepted as a functional release | [`platform/`](platform/) |
| Publisher | The publication boundary for the platform's portal (formerly `foundry-web`), with its own gate. Not deployed from this repository | [`publisher/`](publisher/) |
| Imported histories | Bundles that restore the platform's and publisher's original `main` histories | [`migration-history/`](migration-history/) |

The platform and the publisher keep their own Cargo workspace, SDK lock and `just vv` gate, run from inside their directory. The root gate, the root workflows and the Pages site do not build or publish them, and the workflow files kept under `platform/.github/` and `publisher/.github/` do not run here.

<p align="right">(<a href="#top">back to top</a>)</p>

## What Prism Foundry proves about itself

Prism Foundry holds itself to the same standard. The registered kernel properties below are scoped to their modeled request domains. For example, the phase/event theorem explicitly restricts phase to <5 and event to <8. Inspect [the theorem source](app/src/ForgeKernelProofs.lex.tex) and the conformance evidence; this table does not claim whole-product runtime correctness.

| Promise | ID |
|---|---|
| Never says proved without a proof | FK-01 |
| Never publishes an unproved app | FK-02 |
| Every edit sends the app back to drafting | FK-03 |
| Never proves rules that skipped the check | FK-04 |
| With no grant, only Prism Foundry itself may act | FK-05 |
| With no grant, nothing reaches the network | FK-06 |
| A denial always wins | FK-07 |
| A preview or published app needs an explicit grant | FK-08 |
| A preview never fetches without a grant | FK-09 |

<p align="right">(<a href="#top">back to top</a>)</p>

## Verify it yourself

The supported publication profile packages a holo with content-addressed artifacts and associated evidence. The [studio publication path](studio/README.md) describes its archive composer and validator. Use a compatible artifact with [`holo.html`](https://uor-foundation.github.io/foundry/holo.html), or inspect a locally built artifact:

```bash
npx prism-code inspect app/.prism/build/*/*.holo
```

Words used here:

* **Formal verification** establishes a precise property of a specified model under its assumptions.
* **Lean** is the proof checker that does it.
* **Holo** is a self-verifying app in one file.
* **Grant** is your explicit permission for one action.

<p align="right">(<a href="#top">back to top</a>)</p>

## Build from source

You need Git, Docker with Buildx, and a devcontainer client.

```bash
git clone https://github.com/UOR-Foundation/foundry
cd foundry
# open in the devcontainer, then:
just vv      # the whole gate: format, model, lint, tests, audits, proved build
```

No Docker? Push a commit. [`build.yml`](.github/workflows/build.yml) builds on GitHub and hands back a signed holo, which you verify instead of trusting:

```bash
npx prism-code build --remote github
```

| Command | What it does |
|---|---|
| `just vv` | The whole gate, the same locally and in CI |
| `just app` | Build and verify the holo |
| `just new-capability <ID> <level> <suite> "<statement>"` | Add a promise with its scenario and failing test |
| `just model-write` | Regenerate `CONFORMANCE.md` |

The studio builds on its own lane: see [`studio/README.md`](studio/README.md).

<p align="right">(<a href="#top">back to top</a>)</p>

## Contributing

A change is done when it can prove itself.

1. Read [AGENTS.md](AGENTS.md). It is short.
2. Add a promise with `just new-capability`.
3. Make its test pass, then plant the bug it should catch and watch it fail.
4. Run `just vv` until it is green.
5. Open a pull request that says why the change matters.

Spend time and compute only on what changed. Work whose inputs did not change is referenced by its content address and reused, never redone: a new workflow either filters by path, keys its output by `hashFiles(...)`, or states why it must run every time. `just vv` checks this (`audit-reuse`).

Only Prism is implemented. Behavior is written in the Prism model (`*.lex.tex`); hand-written Rust, TypeScript, JavaScript, Python, shell, CSS and HTML may only shrink. `audit-prism`, part of `just vv`, measures them against the parent commit and refuses a new non-Prism file or any net growth in non-Prism lines, so every removal lowers the ceiling for good.

<p align="right">(<a href="#top">back to top</a>)</p>

## Documentation

| Document | What is inside |
|---|---|
| [Spec](openspec/specs/forge-kernel/spec.md) | The kernel's requirements, each with its reason and example |
| [Conformance](CONFORMANCE.md) | The generated list of claims |
| [Agent rules](AGENTS.md) | The six rules and the order of work |
| [Verification](VERIFICATION.md) | What the gate accepts |
| [Template contract](TEMPLATE-CONTRACT.md) | Inherited policy files |
| [Identity](identity/README.md) | Prism ids: an id made in the browser, with no sign-in and no account server |

<p align="right">(<a href="#top">back to top</a>)</p>

## Community and acknowledgments

Join the [Discord](https://discord.gg/ZwuZaNyuve), or open an issue on GitHub. Prism Foundry is built with [PrismPM](https://github.com/UOR-Foundation/prismpm), [LexLean](https://github.com/UOR-Foundation/lexlean) and [prism-code](https://www.npmjs.com/package/prism-code), on the work of the [UOR Foundation](https://uor.foundation/), and opens in the same frame as [Hologram OS](https://github.com/Hologram-Technologies/hologram-os).

## License

Licensed under [MIT](LICENSE-MIT) or [Apache-2.0](LICENSE-APACHE).

---

<p align="center"><i>Describe it. Prove it. Share it.</i></p>
