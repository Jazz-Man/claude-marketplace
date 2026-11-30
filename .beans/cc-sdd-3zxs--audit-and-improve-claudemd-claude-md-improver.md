---
# cc-sdd-3zxs
title: Audit and improve CLAUDE.md (claude-md-improver)
status: completed
type: task
priority: normal
created_at: 2026-11-30T09:20:55Z
updated_at: 2026-11-30T09:25:16Z
---

Run the claude-md-improver audit over the repository's CLAUDE.md files, report the quality, and apply targeted updates after the owner's approval.

## Summary of Changes

`CLAUDE.md` (project root) updated with the claude-md-improver skill after the owner's go-ahead. Audit score before: 69/100.

- Development workflow: dropped "keep its checklist current" (contradicted `.claude/rules/sdd.md` and `product.md`: a checklist in a bean body is a defect) and named the addressee: the human reviews, commits, and includes the bean file changes in the commit.
- New section on `packages/sandbox-config`: what it generates, that only the human runs `bun run sandbox`, the `bun -e` check that prints the config without writing it, the path syntax difference between the sandbox lists and the Read/Edit rules (`toReadEditRulePath`), and that Edit deny rules hold inside the sandbox too.
- Verification: TypeScript changes also get `biome check <changed files>`.

## Notes

Left as found: lines that repeat `.claude/rules/product.md` and `sdd.md` (the editing prohibitions belong to CLAUDE.md by `product.md`); the invariant greps are still described in words, the third pattern (skill names with a Kiro prefix) has no verified form. The `bun -e` check imports `src/config.ts`; the owner is restructuring that part (`src/config/sandbox.ts` is untracked), so the path may move.
