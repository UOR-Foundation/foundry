# Restoring imported main histories

Two repositories were imported into this one by commit
`cea62def17d6a7091c93faf7e92c660502fca1a9`, merged to `main` as
`0ed550e388d9e9b8f7e1d5ff5ddaaf7ed310704d`:

| Source | Imported at | Now under | Archived source |
| --- | --- | --- | --- |
| `UOR-Foundation/uor-foundry` | `08f861ba5d7756ebaf716b66b8fda3bcc89e0290` | [`platform/`](../platform/) | <https://github.com/The-UOR-Foundation-Archive/uor-foundry> |
| `UOR-Foundation/foundry-web` | `907feaff1d8c56c10f2d8a9714d9903cf3433ff5` | [`publisher/`](../publisher/) | <https://github.com/The-UOR-Foundation-Archive/foundry-web> |

Run the commands below from the repository root in a clean checkout. Each bundle
preserves the original commit IDs and parent links through the listed source
`main`. The comparison is against the import commit, not `HEAD`: files under
`platform/` and `publisher/` change after the import, and the bundles do not.
Nested workflows are retained as source files and do not run here.

## uor-foundry at 08f861ba5d7756ebaf716b66b8fda3bcc89e0290

```sh
echo "b7534bcbacd8a0eb8fad9e494df58025e2e9d52bebe699c8faca50d2a28de2c8  migration-history/uor-foundry.bundle" | sha256sum -c -
git bundle verify migration-history/uor-foundry.bundle
git fetch migration-history/uor-foundry.bundle refs/heads/main
test "$(git rev-parse FETCH_HEAD)" = "08f861ba5d7756ebaf716b66b8fda3bcc89e0290"
git diff --exit-code FETCH_HEAD cea62def17d6a7091c93faf7e92c660502fca1a9:platform
```

## foundry-web at 907feaff1d8c56c10f2d8a9714d9903cf3433ff5

```sh
echo "dc251dc3bdce41a58f79cc0665157a5630194b69b7279e08e675802e04c36edb  migration-history/foundry-web.bundle" | sha256sum -c -
git bundle verify migration-history/foundry-web.bundle
git fetch migration-history/foundry-web.bundle refs/heads/main
test "$(git rev-parse FETCH_HEAD)" = "907feaff1d8c56c10f2d8a9714d9903cf3433ff5"
git diff --exit-code FETCH_HEAD cea62def17d6a7091c93faf7e92c660502fca1a9:publisher
```

## What the bundles do not hold

Each bundle holds one ref, the source `main`. These stay only in the archived
source repositories, which are read-only:

- branches that were never merged to `main`, and pull request heads;
- issues, pull request discussion, and workflow run records;
- the source repositories' Pages site, environments and rulesets.

Neither source had a tag or a release.

The studio under [`studio/`](../studio/) was brought in earlier by `git subtree`
(merge `0cf2ca1b020328285ca82f10de85e24e6339a925`), so its history is part of
this repository's own graph and needs no bundle.
