# Foundry v2: evidence so far

Start with [ARCHITECTURE.md](ARCHITECTURE.md). It holds the design, every decision, every measurement and what is not yet established. [PROMPT.md](PROMPT.md) is the brief the work follows.

| Path | What it is |
| --- | --- |
| `probe/` | The first counter model. Lean proved its two theorems about `step`. |
| `shell/` | The in-tab interpreter (`interp.mjs`), the presentation renderer (`render.mjs`), two pages and the tests. |
| `probe-payment/` | A payment approval app with a form, inputs and a table on that protocol. Lean verified all 9 modules. |
| `loop/` | The model loop: instructions for a model, the harness that checks, proves and runs what it writes, and a guest list an independent model wrote, with five theorems Lean proved. |
| `site/` | The v2 page as deployed under `v2/`: the apps running in the tab, with what Lean proved beside each. `node v2/site/build.mjs <out>` builds it. |
| `hosted-check/` | Checks a library-based spec from a browser tab on the hosted service; the studio page. Same verdicts as the SDK image on 17 files. |
| `reuse/` | Four address-based reuse mechanisms as a LexLean spec, 26 theorems, with adapters. |
| `build-speed/` | Why local builds stalled, the first probe holo, and a proposed GitHub workflow. Its report links to logs and a "before" copy that are not committed. |

Run:

```bash
node --test v2/shell/test.mjs v2/shell/test-payment.mjs v2/loop/test-guests.mjs v2/reuse/test.mjs v2/hosted-check/test.mjs v2/site/test.mjs
```

```bash
node v2/shell/serve.mjs
```

To build a probe, copy the repository's `prismpm.lock` beside it first. Local builds currently time out in the SDK's own runtime compile; see ARCHITECTURE.md.

Nothing here is wired into `just vv`. On this branch the gate's format, model audit, template and lock checks pass in the SDK image; the rest of `just vv` was not run locally.

`probe-app/`, `probe-view/` and `compare/` were retired to pay for the screen lock (FA-98, FA-99). They remain at `b2fa9507`, and ARCHITECTURE.md keeps what they showed.
