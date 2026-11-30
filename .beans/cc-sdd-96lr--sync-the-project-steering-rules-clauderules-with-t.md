---
# cc-sdd-96lr
title: Sync the project steering rules (.claude/rules) with the repository
status: completed
type: task
priority: normal
created_at: 2026-11-30T09:26:49Z
updated_at: 2026-11-30T09:47:58Z
---

steering skill, local scope, sync mode: draft additive updates for /Users/vasilsokolik/www/cc-sdd/.claude/rules/*.md from codebase drift, conflict-check them against the global rules, and apply after the owner's approval.

## Summary of Changes

Project rules synced with the repository through the steering skill (local scope, sync mode: draft subagent, conflict check, optimization subagent, owner approval). Four files changed, 23 insertions and 19 deletions; `.claude/rules/sdd.md` untouched.

- `product.md`: the rule is scoped to sdd (`plugins/sdd/`); the repository is named a local plugin marketplace, with a pointer to the root `CLAUDE.md` for layout. Loading is described as it really happens: the checkout is registered as the `sdd-local` marketplace.
- `structure.md`: everything under `plugins/` is plugin payload; a frame sentence says plugin-relative paths mean `plugins/sdd/`. New section "TypeScript sources: `packages/`" (workspace package per directory, what serves which plugin, dependency direction). The docs bullet now names `plugins/sdd/docs/guides/` and the root `docs/`.
- `tech.md`: frame line for paths; "no application code" is scoped to `plugins/sdd/`; the marketplace manifest is the root one; the toolchain lists `bun`, `biome` and `shellcheck` and names the TypeScript gates; `${CLAUDE_PLUGIN_ROOT}` is `plugins/sdd/`; `PreCompact` is a listed event; the Revision 9 note no longer points at a directory that now holds unrelated specs; manual testing names `/plugins/sdd` and the `sdd-local` marketplace.
- `code-style.md`: the dated biome 2.5.14 background and the "Owner directive" paragraph are gone; the export-ordering sentence says biome does not check it (`useExportsLast` is off in `biome.json`).

## Notes

- Conflicts with the global rules (`git-readonly.md`, `no-deps.md`, `no-workarounds.md`, `principles.md`): none found.
- `.claude/rules/sdd.md` and `plugins/sdd/assets/workflow-map.md`: bodies identical. The source asset has a defect of its own, tracked in a separate bean.
- Not changed: `bun test` is not a named gate (tests exist in `lsp-proxy` and `bin-builder` only); the `CLAUDE.md` ↔ `tech.md` duplications stay; the `--plugin-dir /plugins/sdd` form rests on the plugin README and the vendored docs, not on a run.
- Gates: `claude plugin validate .` passes; no double-brace placeholders in the rules.
