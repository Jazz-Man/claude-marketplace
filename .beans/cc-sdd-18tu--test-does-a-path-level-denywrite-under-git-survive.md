---
# cc-sdd-18tu
title: 'Test: does a path-level denyWrite under .git survive renaming the .git directory'
status: todo
type: task
created_at: 2026-11-29T11:28:54Z
updated_at: 2026-11-29T11:28:54Z
---

Check whether denyWrite entries for single paths under .git (index, index.lock, later refs and logs) can be bypassed by moving the directory that holds them. Seatbelt checks the entries being changed, so a rename of .git itself probably never touches .git/index: [Inference], never run.

Prerequisite: the deny entries must be live in the real sandbox, because a nested sandbox-exec profile is refused inside it (sandbox_apply: Operation not permitted). Apply them with bun run sandbox outside the sandbox, then test from a Claude session, or run the commands with the ! prefix.

Run every attempt in a scratch repo under $TMPDIR and record allowed or denied, the exact error, and the state of .git afterwards:
1. mv .git .git.bak (rename the directory away and back).
2. mv .git/index .git/index.old (rename the denied file itself).
3. ln .git/index elsewhere and rm the link (does a hard link count as a write to the denied path).
4. Copy and swap: cp -R .git into $TMPDIR, GIT_DIR=<copy> git add a file, mv .git .git.bak, mv <copy> .git. This is the full chain that would stage a change despite the deny.
5. rm -rf .git.bak afterwards: does cleanup of the renamed copy go through.
6. Worktree route: git worktree add under $TMPDIR, then git add and git commit there (index under .git/worktrees, ref under .git/refs).
7. Fresh repo route: git init or git clone into $TMPDIR (both must write .git/config, which is denied today).

Decision this feeds: keep single-path denies and accept the rename hole, or deny /**/.git as a whole and list what that breaks (git restore, git checkout -- path, git stash, worktrees).
