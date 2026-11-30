---
# cc-sdd-7j4f
title: 'sandbox-config: anchor Read and Edit rule paths absolutely'
status: completed
type: task
priority: normal
created_at: 2026-11-29T14:45:24Z
updated_at: 2026-11-30T09:19:09Z
---

permission-deny.ts feeds the sandbox denyWrite paths into Edit(...) rules unchanged. In user settings a Read or Edit rule anchors one leading slash at ~/.claude and a bare **/ at the working directory, so Edit(/etc) protects nothing and Edit(**/.git/config) only covers the current directory. Convert for Read and Edit rules: /x to //x, **/x to //**/x.

## Notes

- `utils.ts`: new `toReadEditRulePath`: `/x` becomes `//x`, `**/x` becomes `//**/x`, every other form is returned unchanged.
- `permission-deny.ts`: `denyWrite` passes through it before `pathsToRules(..., "Edit")`; the commented `Read` line uses it too.
- Generated rules: 246 Edit rules, 175 home-relative, 69 absolute, 2 relative (`.claude/agent-memory`, `.claude/agent-memory-local`); none with a single leading slash or a bare `**/`. The sandbox `denyWrite` is unchanged and identical to the live settings (246 entries).
- Gates: biome clean on the two files, `bun check --strict --all` no type errors in 76 files, `claude plugin validate .` passes.
- Live retest waits for the owner's `bun run sandbox`: Edit on `$TMPDIR/refs-fixture.LplEHv/repo/.git/packed-refs` and on `/etc/hosts` should be denied.

Found on the way: the sandbox entries in `writeToGitFolder` are now `**/.git/…` (no leading slash). That form covers only the working directory: under `$TMPDIR`, `mkdir .git/refs/tags` and `touch .git/refs/tags/y` succeeded. Before today's edit the form was `/**/.git/…`, which covered the `$TMPDIR` fixtures too.

Live retest after the owner's regeneration (246 Edit rules: 175 home-relative, 69 absolute, none mis-anchored). Every Edit used a string that does not exist in the file, so nothing could change.

- Denied: Edit on `$TMPDIR/refs-fixture.LplEHv/repo/.git/packed-refs`, on `/etc/hosts`, on this repository's `.git/config`; Write of `$TMPDIR/edit-probe/.git/refs/tags/x` and of `$TMPDIR/edit-probe/bun.lock`.
- Still allowed: Edit on `.git/HEAD` (no rule for it) and on `README.md`; Write of `tmp/edit-probe-notes.txt` (removed afterwards).
- The `//**/…` rules also reach sandboxed commands: in `$TMPDIR`, `mkdir .git/refs/tags` and `touch bun.lock` are now refused, while `touch notes.txt` works. So the `**/.git/…` form left in the sandbox list is covered by the mirror, and restoring `/**/.git/…` there is not needed.

## Summary of Changes

`utils.ts` gained `toReadEditRulePath` (`/x` to `//x`, `**/x` to `//**/x`); `permission-deny.ts` passes `denyWrite` through it before building the `Edit` rules (and the commented `Read` line). Read and Edit rules now match the same absolute paths as the sandbox entries, in every directory.

Follow-up: the owner added `Edit(//**/.git/**)`. Under it every Edit and Write under any `.git` is denied (`.git/HEAD`, `COMMIT_EDITMSG`, `logs/HEAD`, `refs/remotes/origin/develop`, a fixture's `.git/HEAD` in `$TMPDIR`, new files); `README.md` and a file in `tmp/` stay editable.

But Claude Code also enforces Edit deny paths inside the sandbox: the sandbox now refuses every write under `.git` (`.git/objects/zz-probe`, `.git/zz-probe`), and git's own writes fail: `git add`, `git restore <file>` and `git restore --staged` die with `Unable to create '.git/index.lock': Operation not permitted`. No sandbox entry covers `.git/index`; the blanket rule is the only one. So the blanket rule takes the revert commands away from agents again. The earlier statement that an Edit rule does not reach git itself was wrong.

Recommendation: drop the blanket line and keep the 15 specific rules; a gate for the Edit and Write tools alone would need a PreToolUse hook on `Edit|Write`, which does not touch the sandbox.

Follow-up, 2026-11-30: with `Edit(//**/.git/**)` live, `git restore README.md` (the agent's own probe line, plain form) died with `Unable to create '.git/index.lock': Operation not permitted`; the rule does reach git inside the sandbox. The owner then removed the rule and regenerated the settings (16 specific Edit rules for git paths remain). Retest: `git restore README.md` on a fresh probe line exits 0 and the file is clean again.
