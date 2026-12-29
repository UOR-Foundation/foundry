# Foundry Web architecture

Observed source boundaries at `65e0a949af5dff3d4b6f91ed65b8d913cace8ad0`.

| Boundary | Canonical sources |
| --- | --- |
| Normative contract | [SPEC.md](../../SPEC.md), [IMPLEMENTATION.md](../../IMPLEMENTATION.md), [PUBLICATION-VERIFICATION.md](../../PUBLICATION-VERIFICATION.md) |
| Publication authority | [model/publication.json](../../model/publication.json), [model/publisher_binding.toml](../../model/publisher_binding.toml), [model/publication_pipeline.toml](../../model/publication_pipeline.toml) |
| Deployment and acceptance | [model/deployment_closure.toml](../../model/deployment_closure.toml), [model/deployment_policy.toml](../../model/deployment_policy.toml), [model/live_acceptance.toml](../../model/live_acceptance.toml) |
| Publisher and checks | [site](../../site), [scripts](../../scripts), [tests](../../tests), [crates/conformance](../../crates/conformance) |
| Publication workflow | [.github/workflows/pages.yml](../../.github/workflows/pages.yml) |
| Native acceptance | [Justfile](../../Justfile), [bootstrap](../../.github/workflows/bootstrap.yml), [VERIFICATION.md](../../VERIFICATION.md) |

This is the publisher, not the application producer. No accepted first release is established. Preserve producer authorization and live acceptance. [README PR #53](https://github.com/The-UOR-Foundation-Archive/foundry-web/pull/53) at `a6151110` passed both native acceptance contexts following a verified offline dependency repair; administrative context reconciliation [#49](https://github.com/The-UOR-Foundation-Archive/foundry-web/issues/49) remains outstanding, as does separate acceptance evidence #24. Accountable owner remains NOT_ESTABLISHED. This map grants no release, publication or policy exception.
