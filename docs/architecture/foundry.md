# Prism Foundry architecture

Observed source boundaries at `c5e7ede513bbd072a697dc87138d2a6d580f42a0`.

| Boundary | Canonical source |
| --- | --- |
| Application and kernel | [FoundrySpecification](../../app/src/FoundrySpecification.lex.tex), [ForgeKernel](../../app/src/ForgeKernel.lex.tex), [ForgeKernelProofs](../../app/src/ForgeKernelProofs.lex.tex) |
| In-tab verification | [InTabKernel](../../app/src/InTabKernel.lex.tex), [InTabKernelProofs](../../app/src/InTabKernelProofs.lex.tex) |
| Architecture and security | [Architecture](../../app/src/Architecture.lex.tex), [Security](../../app/src/Security.lex.tex), [Design](../../app/src/Design.lex.tex) |
| Claims and evidence | [model](../../model/), [features](../../features/), [verification](../../verification/), [CONFORMANCE.md](../../CONFORMANCE.md) |
| Native qualification and reuse | [Justfile](../../Justfile), [bootstrap](../../.github/workflows/bootstrap.yml), [CLAUDE.md](../../CLAUDE.md), [prismpm.lock](../../prismpm.lock) |
| Publication and prototypes | [Pages](../../.github/workflows/pages.yml), [site](../../site/), [v2](../../v2/) |

Keep prototypes outside published build inputs as declared by CLAUDE.md. Preserve source ownership, exact proof-input identity and the distinction between modeled guarantees, observed browser/host behavior and actual deployment. Accountable owner remains NOT_ESTABLISHED.
