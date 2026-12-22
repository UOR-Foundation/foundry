<picture>
  <source srcset="assets/readme-banner.webp" type="image/webp">
  <img src="assets/readme-banner.png" alt="Foundry Web: Foundry web portal, UOR Foundation" width="100%">
</picture>

# Foundry Web

> This directory is the former `UOR-Foundation/foundry-web` repository, imported into
> `UOR-Foundation/foundry` at `907feaff1d8c56c10f2d8a9714d9903cf3433ff5`. "This repository"
> below means this directory. The platform it publishes, formerly `uor-foundry`, is
> [`../platform/`](../platform/). The archived source, with its issues and pull requests, is
> <https://github.com/The-UOR-Foundation-Archive/foundry-web>; see
> [`../migration-history/`](../migration-history/README.md) to restore its history.
>
> Nothing in `UOR-Foundation/foundry` publishes this portal: the workflow files under
> [`.github/`](.github/workflows/) do not run from a subdirectory. On 2026-12-22
> `https://uor-foundation.github.io/foundry-web/` returned 404, and the earlier portal deployment
> was served from the archived repository at
> <https://the-uor-foundation-archive.github.io/foundry-web/>. The target, repository and ruleset
> named in [model/publication.json](model/publication.json) and
> [model/deployment_policy.toml](model/deployment_policy.toml) still describe the former
> repository and have not been re-authorized for this one.

**The publication boundary for the UOR Foundry platform.** It owns deployment of authorized artifacts, not the application model or its services. The committed closure model asserts acceptance; independently observed production acceptance is not established by that assertion.

[Current status](#status) · [Evaluate the publication boundary](#evaluate-the-publication-boundary) · [Platform source](../platform/) · [Publication contract](SPEC.md) · [Remaining work](IMPLEMENTATION.md) · [Publication evidence](PUBLICATION-VERIFICATION.md) · [Repository policy](AGENTS.md)

[![Deployment evidence: unresolved](https://img.shields.io/badge/deployment-evidence%20unresolved-718096)](#status) [![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-718096)](LICENSE-MIT)

The publication repository for the
[Foundry](../platform/) organizational platform.
`uor-foundry` owns the complete model, services, workflows, and stakeholder
Views; this repository publishes its verified, authorized output without
duplicating application logic. Organizations, including the UOR Foundation,
are created through normal modeled workflows. No organization, account, or
UOR-specific authority is preseeded.

The initial Pages deployment will use GitHub Actions under `/foundry-web/`.
The default address is `https://uor-foundation.github.io/foundry-web/`;
the requested `https://uor.foundation/foundry-web/` routing is not established.
The future `app.uor.foundation` address is not required for this deployment.

## Status

Created from
[UOR template](https://github.com/UOR-Foundation/template/tree/e0e11ecb1b38e202116d9806887363848629d439).
The authorized first functional release contains identity, roles, shared
workspaces, persistence, and messaging, not a draft preview. All other
producer-defined services and controls remain required; application roles do not
establish legal identity or organizational appointment.

| Boundary | Recorded state |
| --- | --- |
| Release selection | [model/publication.json](model/publication.json) now names an immutable OCI reference and declared policy, model, build and tree digests. Selection is not signature or producer-readiness verification. |
| Declared deployment closure | [model/deployment_closure.toml](model/deployment_closure.toml) asserts staged-core acceptance and closure; those declarations require independent support. |
| Repository verification | Both native jobs passed on [the inspected main revision](https://github.com/The-UOR-Foundation-Archive/foundry-web/actions/runs/45465515729). The [live-acceptance unit test](crates/conformance/tests/live_acceptance.rs) passes literal status and TLS/journey values and compares a digest array with itself; it does not collect live observations in that test. |
| Observed publication | [PUBLICATION-VERIFICATION.md](PUBLICATION-VERIFICATION.md) records failed live acceptance in September; the [ongoing publication tracker](https://github.com/The-UOR-Foundation-Archive/foundry-web/issues/24) records a later failed export and outstanding independent verification. No fresh deployment, byte comparison, or stakeholder journey is established by this README. |

Treat the differences between these records as unresolved evidence, not a
product acceptance or a new decision to reject an independently accepted
release. In particular, do not infer implementation of the five services from
a modeled matrix or a green bootstrap alone.
The publication contract is in [SPEC.md](SPEC.md); remaining work is tracked in
[IMPLEMENTATION.md](IMPLEMENTATION.md).

The SDK/template binding selects an authenticated development candidate.
Reviewed development infrastructure belongs on `main` after the complete
repository gate passes. Main-branch integration does not qualify the SDK or
portal for production release; publication retains its separate acceptance
requirements. Source checkouts and host tools are not substitutes for the
locked SDK.

Application source and acceptance belong in `uor-foundry`, including the
unaccepted draft-preview increment moved out of this repository.
Repository policy is in [AGENTS.md](AGENTS.md) and
[TEMPLATE-CONTRACT.md](TEMPLATE-CONTRACT.md).

## Evaluate the publication boundary

1. Read [SPEC.md](SPEC.md) for the producer/publisher ownership split, release
   identity and authorized target requirements.
2. Compare the committed [selection](model/publication.json) and
   [closure model](model/deployment_closure.toml) with the independent
   [verification record](PUBLICATION-VERIFICATION.md) and publication tracker.
3. In the [locked SDK devcontainer](.devcontainer/devcontainer.json), run the
   repository's complete `just vv` gate (see [Justfile](Justfile)). Its source
   and model checks do not authorize deployment. The diagnostic command
   `node tests/e2e/audit-deployed.mjs` is documented in the tracker and is
   not full product acceptance.

The [Pages workflow](.github/workflows/pages.yml) requires a successful exact
current main bootstrap, source-free export, protected deployment and a separate
live audit. Do not dispatch publication merely to try the repository. The
[ruleset reconciliation issue](https://github.com/The-UOR-Foundation-Archive/foundry-web/issues/49)
records conflicting required context names. No production action or fresh
runtime/visual verification was performed for this README.
