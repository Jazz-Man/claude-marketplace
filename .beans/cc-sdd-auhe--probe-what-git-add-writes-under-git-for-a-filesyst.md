---
# cc-sdd-auhe
title: Probe what git add writes under .git for a filesystem-level deny
status: in-progress
type: task
priority: normal
created_at: 2026-11-29T11:09:44Z
updated_at: 2026-11-29T11:32:09Z
---

Investigate which paths inside .git/ the git add command creates, rewrites or removes (persistent changes and transient lock/temp files), per add variant, so that add can be blocked through sandbox.filesystem.denyWrite alone. Scratch repo only; .git/config and .git/hooks are never written.

## Notes — git add

Method: scratch repo assembled by hand under $TMPDIR (`git init` would write `.git/config` and `.git/hooks`, which the sandbox denies). Every path under `.git` is snapshotted before and after each command (type, inode, size, mtime, ctime, content hash); a polling observer lists transient files. git 2.56.1 (Homebrew) with the owner's global config; none of `core.splitIndex`, `core.untrackedCache`, `core.fsmonitor`, `core.hooksPath` is set on this machine.

Persistent changes under `.git`:

- `index` — rewritten by every add that changes anything: new file, modification, deletion (`add -A`), `touch` without a content change, `add -N`. It gets a new inode each time (`index.lock` renamed over it). An add with nothing to do on a warm index writes nothing.
- `objects/<xx>/<38 hex>` — one loose object per new content; `add -N` writes the empty blob. No object when the blob already exists (old content restored, deletion, touch-only); then the existing object's mtime is updated.
- Linked worktree: `worktrees/<name>/index` instead of `index`; objects go to the common `objects/`.
- `core.splitIndex=true`: also `sharedindex.<sha>` beside `index`. `core.untrackedCache=true`: `index` only. `core.fsmonitor`: not tested.
- `GIT_INDEX_FILE` moves the index elsewhere; the real `index` stays untouched.
- `git status` and `git diff` rewrite `index` too, when a file's stat info is stale.

Transient: `index.lock` for the whole command, including adds with nothing to do; `objects/<xx>/tmp_obj_<6 chars>` per new object; `worktrees/<name>/index.lock` in a worktree.

Never touched by add: `config`, `hooks`, `HEAD`, `refs`, `logs`, `COMMIT_EDITMSG`.

Failure behaviour — measured through proxies (pre-created `index.lock`, `chmod a-w .git`, `chflags uchg index`), because a nested `sandbox-exec` profile is refused here (`sandbox_apply: Operation not permitted`); not yet confirmed under the real Seatbelt deny:

- `index.lock` cannot be created: add dies with `Unable to create '…/index.lock'`, exit 128, nothing written (the lock is taken before any object).
- Lock creatable, `index` cannot be replaced: add dies with `unable to write new index file`, exit 128; the blob is written (orphan object); no stale `index.lock`.
- `git update-index --add` writes the blob before it fails on the lock.
- `status`, `diff`, `diff --cached`, `log`, `ls-files`, `show`, `stash list`, `branch`: exit 0, no warning, no write, with the lock unavailable.

Minimum deny for add: `.git/index` and `.git/index.lock`; plus `worktrees/*/index` and `worktrees/*/index.lock` for linked worktrees. Denying `objects/` alone does not block adds whose blob already exists.

Recorded for the next step: one initial `git commit` wrote `COMMIT_EDITMSG`, `index`, `logs/HEAD`, `logs/refs/heads/main`, `refs/heads/main`, a tree object and a commit object.

Scratch: `$TMPDIR/git-add-probe.4zZktk`, tools `$TMPDIR/git-add-tools.3LOXKy` (kept for commit and push).

## Notes — rollback under the live deny

The deny entries went live at 13:28: `.git/index`, `.git/index.lock`, `worktrees/*/index(.lock)`, `modules/*/index(.lock)`.

This repository, the test lines in `README.md`:

- `git restore README.md` and `git checkout -- README.md` die with `Unable to create '.git/index.lock': Operation not permitted`, exit 128; the file is left as it was.
- `git checkout-index -f -- README.md` restores it: exit 0, byte-identical to HEAD, no stale lock.

Scratch repo, same live deny:

- Work: `git diff -- <path> | git apply -R`, `git show HEAD:<path> > <path>` (shell redirect), `git clean -f <untracked path>`, `git checkout-index -f -- <deleted tracked path>`.
- Die at the lock and change nothing under `.git`: `git stash push`, `git reset --hard`, `git checkout HEAD -- <path>`, `git restore <deleted tracked path>`.

No skill, rule or hook text under `plugins/` or `.claude/` tells an agent to run a rollback command; the only mentions are in the global `git-readonly.md`.

`checkout-index` restores from the index, not from HEAD. The two are the same file content while nothing can be staged inside the sandbox; for the committed version regardless of the index: `git show HEAD:<path> > <path>`.

Consequence for the remaining probes: a scratch repo can no longer be prepared with `git add` inside the sandbox.
