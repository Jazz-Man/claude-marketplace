---
# cc-sdd-vz3z
title: Rewrite the global git-readonly rule as a deny-list
status: completed
type: task
priority: normal
created_at: 2026-11-30T09:12:40Z
updated_at: 2026-11-30T09:12:40Z
---

Replace the allow-list in ~/.claude/rules/git-readonly.md with a deny-list of what agents must not do with git, matching the sandbox and permission layers verified on 2026-11-29.

## Summary of Changes

`~/.claude/rules/git-readonly.md` rewritten through the steering skill (draft subagent, conflict check, optimization subagent, owner approval).

- Deny-list only: commits in every form, merge, rebase, cherry-pick, revert, history rewriting; creating, moving or deleting refs, switching branches, worktrees, stash; configuration, hooks, remotes, submodules, by-hand edits under `.git`, `git init`, `git clone`; push, fetch, pull and the same writes through `gh api`. The bans hold even when the owner asks in a session.
- Allowed: reading; discarding the agent's own changes by file path; unstaging a file the agent staged itself.
- On `Operation not permitted`: stop and report, nothing to debug.

## Notes

Outside the rule and not changed: the harness texts (Bash tool "Commit or push only when the user asks", `EnterWorktree`, the beans "WHEN COMMITTING" guide) and the superpowers skills `using-git-worktrees`, `finishing-a-development-branch`, `writing-plans` prescribe commands the rule forbids. `CLAUDE.md` of this repository still says "Commit messages include the bean file changes alongside code" without naming who commits.
