# Prism Foundry architecture

Status: implemented

Observed source boundaries at `c5e7ede513bbd072a697dc87138d2a6d580f42a0`. The platform, publisher and imported-history rows describe the import merged as `0ed550e388d9e9b8f7e1d5ff5ddaaf7ed310704d`.

| Boundary | Canonical source |
| --- | --- |
| Application and kernel | [FoundrySpecification](../../app/src/FoundrySpecification.lex.tex), [ForgeKernel](../../app/src/ForgeKernel.lex.tex), [ForgeKernelProofs](../../app/src/ForgeKernelProofs.lex.tex) |
| In-tab verification | [InTabKernel](../../app/src/InTabKernel.lex.tex), [InTabKernelProofs](../../app/src/InTabKernelProofs.lex.tex) |
| Architecture and security | [Architecture](../../app/src/Architecture.lex.tex), [Security](../../app/src/Security.lex.tex), [Design](../../app/src/Design.lex.tex) |
| Claims and evidence | [model](../../model/), [features](../../features/), [verification](../../verification/), [CONFORMANCE.md](../../CONFORMANCE.md) |
| Native qualification and reuse | [Justfile](../../Justfile), [bootstrap](../../.github/workflows/bootstrap.yml), [CLAUDE.md](../../CLAUDE.md), [prismpm.lock](../../prismpm.lock) |
| Publication and prototypes | [Pages](../../.github/workflows/pages.yml), [site](../../site/), [v2](../../v2/) |
| Organization platform (imported, own gate) | [platform](../../platform/), [its architecture](../../platform/docs/architecture/uor-foundry.md) |
| Portal publisher (imported, own gate) | [publisher](../../publisher/), [its architecture](../../publisher/docs/architecture/foundry-web.md) |
| Imported histories | [migration-history](../../migration-history/README.md) |

Keep prototypes outside published build inputs as declared by CLAUDE.md. Preserve source ownership, exact proof-input identity and the distinction between modeled guarantees, observed browser/host behavior and actual deployment. Accountable owner remains NOT_ESTABLISHED.
