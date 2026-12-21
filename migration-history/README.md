# Restoring imported main histories

Run from the repository root in a clean checkout. Each bundle preserves the original commit IDs and parent links through the listed source main. Nested workflows are retained as source files and do not run here.

## UOR-Foundation/uor-foundry at 08f861ba5d7756ebaf716b66b8fda3bcc89e0290

```sh
echo "b7534bcbacd8a0eb8fad9e494df58025e2e9d52bebe699c8faca50d2a28de2c8  migration-history/uor-foundry.bundle" | sha256sum -c -
git bundle verify migration-history/uor-foundry.bundle
git fetch migration-history/uor-foundry.bundle refs/heads/main
test "$(git rev-parse FETCH_HEAD)" = "08f861ba5d7756ebaf716b66b8fda3bcc89e0290"
git diff --exit-code FETCH_HEAD HEAD:platform
```

## UOR-Foundation/foundry-web at 907feaff1d8c56c10f2d8a9714d9903cf3433ff5

```sh
echo "dc251dc3bdce41a58f79cc0665157a5630194b69b7279e08e675802e04c36edb  migration-history/foundry-web.bundle" | sha256sum -c -
git bundle verify migration-history/foundry-web.bundle
git fetch migration-history/foundry-web.bundle refs/heads/main
test "$(git rev-parse FETCH_HEAD)" = "907feaff1d8c56c10f2d8a9714d9903cf3433ff5"
git diff --exit-code FETCH_HEAD HEAD:publisher
```
