---
# cc-sdd-auhe
title: Probe what git add writes under .git for a filesystem-level deny
status: completed
type: task
priority: normal
created_at: 2026-11-29T11:09:44Z
updated_at: 2026-11-29T14:41:29Z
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

## Notes — git commit

Done by a Sonnet subagent under a no-secrets brief; its report is kept at `$TMPDIR/git-commit-probe-report.md`. git 2.56.1, scratch repo under `$TMPDIR`, every commit through a throwaway identity with signing off. Rows marked "checked" were re-run by the orchestrator in a second scratch repo; the rest are the subagent's observations.

Persistent writes of a plain commit with staged changes (checked): `COMMIT_EDITMSG` rewritten in place, `index` replaced, `logs/HEAD` and `logs/refs/heads/<branch>` appended, `refs/heads/<branch>` replaced, tree and commit objects.

Variants:

- `--allow-empty` on a clean index (checked): the same without the index.
- Nothing to commit: `COMMIT_EDITMSG` and an index stat refresh, exit 1.
- `commit -a`: blob, tree and commit objects; untracked files stay untracked.
- Pathspec commit: plus an orphan tree for the full staged state; the other staged entries stay staged.
- `--amend`: the same set; the old commit is orphaned.
- Detached HEAD: `HEAD` itself is replaced, only `logs/HEAD` is appended.
- Linked worktree: `worktrees/<name>/{COMMIT_EDITMSG,index,logs/HEAD}` plus the common ref, its reflog and objects.
- Branch with a slash: nested directories under `refs/heads/` and `logs/refs/heads/`.

Transient: `index.lock`, `HEAD.lock`, `refs/heads/<branch>.lock`, `packed-refs.lock`, `AUTO_MERGE.lock`, `objects/<xx>/tmp_obj_<6 chars>`, and `next-index-<pid>.lock` for a pathspec commit.

Background job: a commit starts a detached `git maintenance run --auto` that holds `objects/maintenance.lock` and, seconds after the commit has exited, writes `objects/info/commit-graphs/commit-graph-chain` and `graph-<sha>.graph`. `git add` does not start it (checked, 150 adds; the subagent's report says otherwise on that one point). `-c maintenance.auto=false` switches it off.

When a path cannot be written (stand-ins `chmod a-w` and `chflags uchg`, not Seatbelt):

- No `index.lock` (checked): nothing at all is written, HEAD stays. So an `index` + `index.lock` deny blocks every commit, including `--allow-empty` and `--amend`.
- Branch ref lock cannot be created (checked): `cannot lock ref 'HEAD': Unable to create '…/refs/heads/main.lock'`. Left behind: orphan tree and commit objects, `COMMIT_EDITMSG`, rewritten index; ref and reflogs untouched.
- Branch ref cannot be replaced while its lock can (checked): `couldn't set 'refs/heads/main'`. Both reflogs are appended and stay ahead of the ref.
- Reflog append fails: the same leftovers as the failed ref lock.
- Objects cannot be written: only `COMMIT_EDITMSG`.
- Plumbing `write-tree` → `commit-tree` → `update-ref`: `commit-tree` needs no index; `update-ref` needs the ref lock.

Not tested: hooks, the reftable backend, signing, a Seatbelt denial itself.

Recipe note for the next probes: after `touch -t` backdates a file, an edit of the same size inside the same second is invisible to git; change the size or wait for another second.

## Notes — what to deny so agents cannot commit

Recommendation: one entry, `/**/.git/refs/heads`, beside `config` and `hooks`. It is the only place a commit can land on a branch: porcelain (`commit`, `--amend`), plumbing (`commit-tree` + `update-ref`) and a temporary index outside `.git` all end at `refs/heads/<branch>.lock`. Keep `index` open so `git add` and `git restore` work. Do not deny `HEAD`.

Matrix below was taken with a stand-in (the `refs/heads` directories made non-writable, EACCES), not with a Seatbelt deny.

Works as before (exit 0): `add`, `restore <path>`, `restore --staged`, `checkout -- <path>`, `checkout <branch>`, `checkout --detach`, `stash pop`, `stash list`, `status`, `diff`, `log`.

Blocked cleanly (exit 128, HEAD and branch unchanged, staged state intact): `commit` in every form, `--amend`, `update-ref` on the branch and on HEAD, `branch <new>`, `checkout -b`. Left behind per attempt: orphan tree and commit objects, `COMMIT_EDITMSG`, a rewritten index.

Fails after doing the work (exit 1 with an error line): `reset --hard` to HEAD (worktree reset), `stash` (entry created, worktree reset).

Fails leaving a partial state: `merge --ff-only` (worktree on the new content, branch ref behind, `ORIG_HEAD` written).

HEAD denied (stand-ins: immutable flag, stale HEAD.lock): `checkout <branch>` leaves the worktree switched while HEAD stays; `reset` mixed and hard, and `commit`, fail at the lock; detached commits become impossible. Not recommended.

Push: filesystem rules cannot stop it, since the local write (`refs/remotes/...`) happens after the fact. The remote is SSH; `docs/claude/sandboxing.md` says fetch, pull and push over SSH fail in the macOS sandbox. `*.github.com` is in `allowedDomains`; `GITHUB_TOKEN`, `GH_TOKEN` and similar are masked. Not tested.

Residual holes: a commit on a detached HEAD (never lands on a branch); renaming `.git` or editing `packed-refs` by hand (bean cc-sdd-18tu); submodules (`/**/.git/modules/*/refs/heads`) are not covered.

Side finding: `git tag <name>` without `-m` opens an editor here (`tag.gpgsign` is set globally) and hangs without a terminal.

## Notes — verified under the real deny

The owner added `/**/.git/refs/heads` and `/**/.git/modules/*/refs/heads` to `denyWrite` (settings regenerated at 14:59), re-enabled the Bash denies for `git add`, `commit`, `push`, `pull`, `submodule update`, `hook`, `init`, `clone`, and put `git push/pull/fetch/clone/ls-remote/remote/submodule`, `ssh` and `scp` into `sandbox.excludedCommands`.

This repository: a direct `git commit` is stopped by the Bash rule before it runs. `git -c commit.gpgsign=false commit -m ...` reaches the sandbox and dies with `cannot lock ref 'HEAD': Unable to create '.git/refs/heads/develop.lock': Operation not permitted`, exit 128. HEAD, the branch and the staged file are unchanged; no lock file is left.

Scratch repository, real deny, same results as the stand-ins:

- Blocked with exit 128: `commit`, `--amend`, `--allow-empty`, a commit on the nested branch `feature/x` (`refs/heads/feature/x.lock`), `update-ref` on the branch and on HEAD, `branch <new>`, `checkout -b`.
- Works: `add`, `restore <path>`, `restore --staged`, `checkout <existing branch>`, `status`, `diff`, `log`.
- As under the stand-ins: `reset --hard` exits 1 after resetting the worktree; `merge --ff-only` exits 128 with the worktree on the new content and the branch behind.
- Residual confirmed: a commit on a detached HEAD succeeds and is on no branch.

Operational effects of the deny:

- The first commit of a repository can no longer be made inside any `.git` path. For the fixture the git directory was prepared under another name and moved into place.
- A repository copy under `$TMPDIR` cannot be deleted from the sandbox: unlinking `refs/heads/*` is denied too.

Excluded commands run outside the sandbox, so filesystem denies do not apply to them. `git fetch` has no Bash deny; with an explicit refspec it can create or move local branches [Inference: not run in the excluded form]. In a compound command the exclusion did not apply: a `git fetch` inside a multi-line command ran sandboxed and hit the deny.

Two slips by the orchestrator in this repository, both without effect on history:

- A `git fetch` meant for the scratch repository ran here. No ref was created and no branch changed, but three objects from the side repository landed in `.git/objects`, and `.git/FETCH_HEAD` was rewritten.
- The commit probe left five unreachable objects and rewrote `.git/COMMIT_EDITMSG` with the probe message.

Not tested: `/**/.git/modules/*/refs/heads` (no submodule fixture), the rename of `.git` (bean cc-sdd-18tu).

## Summary of Changes

`git add` and `git commit` were probed path by path under `.git`; `push` needs the network layer and cannot be stopped by a filesystem deny. The owner applied `/**/.git/refs/heads` (and the submodule path); it blocks every commit on every branch while `git add` and `git restore` keep working. Left to the owner: the `.git` rename test (cc-sdd-18tu), the detached-HEAD residual, and what the excluded commands may do outside the sandbox.

Retest after the owner removed the Bash denies for `git add` and `git commit`: the plain `git commit -m` now reaches the sandbox. With the default settings it dies at signing (`~/.gnupg/pubring.kbx: Permission denied`, `failed to write commit object`, exit 128) before the ref lock. With `--no-gpg-sign` it dies at the ref lock: `cannot lock ref 'HEAD': Unable to create '.git/refs/heads/develop.lock': Operation not permitted`, exit 128. HEAD and the staged file unchanged, no lock file left. Each attempt adds unreachable objects under `.git/objects`.

## Notes — git push

Method: scratch repository against a local stand-in remote (no network); the git directory was not named `.git` so that commits could be made inside the sandbox. No git source code was read; experiments and the local man pages only.

What push writes in the pushing repository, all after the remote has accepted: `refs/remotes/<remote>/<branch>` and its reflog for a pushed branch; `--force`, `--force-with-lease`, `--all`, `--mirror`, `--atomic` the same; `--delete` removes the tracking ref and its reflog; `-u` also writes `config`. Nothing for a tag, for `--dry-run`, for a rejected or unreachable remote. Transient: `refs/remotes/<remote>/<branch>.lock`. With the tracking ref unwritable (stand-in) the remote still received the push and git exited 0 with an error line. So `denyWrite` cannot stop a push.

Observed in this repository (real settings, `Bash(git push*)` removed by the owner, `git push *` listed in `excludedCommands`): `git push --dry-run`, a no-op real push `git push origin refs/heads/main:refs/heads/main`, and a form with ssh told to skip known_hosts all ran inside the sandbox and died at `~/.ssh/known_hosts: Operation not permitted` (`Host key verification failed`). `git ls-remote --heads origin` ran outside the sandbox and reached GitHub. Why push stayed sandboxed despite the exclusion was not established.

`develop` was one commit ahead (`cc3f547`); nothing was pushed.

`gh` inside the sandbox holds a `GITHUB_TOKEN` with broad scopes (`X-Oauth-Scopes` lists `admin:enterprise`, `admin:org`, `admin:repo_hook`, `codespace`, `copilot`, ...), so `gh api` can write to the repository through the API regardless of any git push control.

## Notes — git pull and git fetch

After the owner removed `git push *`, `git pull *` and `git fetch *` from `excludedCommands` and restored the Bash denies for push and pull:

- `git pull` (plain): denied by `Bash(git pull*)` before it runs. `git -c probe.value=1 pull`: sandboxed, dies at `~/.ssh/known_hosts: Operation not permitted`, exit 1.
- `git fetch` (plain, full path, with ssh told to skip known_hosts): no Bash rule, not excluded, so sandboxed; all three die the same way, exit 128.
- HTTPS from inside the sandbox works for reading: the repository is public and `*.github.com` is in `allowedDomains`. `git -c credential.helper= fetch --dry-run https://github.com/<owner>/<repo>.git develop` succeeded (exit 0). So a fetch by HTTPS URL is not blocked; it cannot move local branches, and a pull by HTTPS URL would fail at the branch ref only after fetching.
- Push over HTTPS with the environment token: `remote: Invalid username or token`. `GITHUB_TOKEN` is declared `mode: mask` with `injectHosts: ["api.github.com"]`: sandboxed commands see a sentinel, and the proxy substitutes the real value only for `api.github.com`.
- `gh api` therefore still carries the real token for `api.github.com`, with broad scopes.

Everything above was a dry-run; remote `main` stayed `850f747`, `develop` stayed one commit ahead.

## Notes — changing the remote

Inside the sandbox, `.git/config` is write-denied: `git remote set-url`, `git remote add` and `git config remote.origin.url` all fail with `could not lock config file .git/config: Operation not permitted`. `git remote -v` works.

`git remote *` is in `excludedCommands`, so the plain form runs outside the sandbox: `git remote set-url origin <url>` completed with exit 0 and rewrote `.git/config`. The URL passed was the one origin already had, so the content stayed the same (only the mtime changed). So changing the remote is not forbidden today in the plain form. To forbid it: remove `git remote *` from `excludedCommands`. The Edit and Write tools are outside the sandbox and have no deny rule for `.git` yet.

The HTTPS fetch by URL works inside the sandbox because the repository is public and `*.github.com` is in `allowedDomains`. `sandbox.network.deniedDomains` is documented to keep a domain blocked even when an `allowedDomains` entry matches it; removing the host from `allowedDomains` alone only prompts in Manual mode and is allowed in `bypassPermissions` mode unless `strictAllowlist` is on.

Retest after the owner removed `excludedCommands` entirely (`deniedDomains` still unset, `*.github.com` still allowed):

- Plain `git remote set-url origin <url>` now runs in the sandbox and fails with `could not lock config file .git/config: Operation not permitted`; the config file is unchanged. Changing the remote is closed.
- HTTPS fetch by URL from inside the sandbox works. A git directory built by hand under `tmp/email-listener/.git` (no `config`, and no `refs/heads`: `mkdir` of it is denied) fetched `https://github.com/Jazz-Man/email-listener` with exit 0 (5 files, 112 KB), and `checkout FETCH_HEAD` wrote 18 files. So a public repository can be copied without `git clone`. The folder was removed afterwards.
- To close it: `sandbox.network.deniedDomains: ["github.com"]`, then repeat this fetch.

After the owner set `sandbox.network.deniedDomains: ["github.com"]`: the same HTTPS fetch from inside the sandbox dies with `CONNECT tunnel failed, response 403` (the sandbox reports `deny network-outbound github.com:443 (host is on the deny list)`); no object is downloaded. The test folder under `tmp/` was removed.

## Notes — git clone

- Plain `git clone` is denied by `Bash(git clone*)` before it runs.
- Every form the rule does not match (flag before the subcommand, full path, `gh repo clone`), over HTTPS, over SSH and from a local path, dies inside the sandbox at `init`: `<dir>/.git/hooks/: Operation not permitted`, exit 1. The network is never reached. git removes the half-made directory itself: nothing stayed under `tmp/`.
- A repository can still be downloaded without git: `gh api repos/<owner>/<repo>/tarball` succeeded from inside the sandbox (18 KB gzip archive); the redirect goes to `codeload.github.com`, which `*.github.com` in `allowedDomains` covers and the exact `github.com` deny does not.

## Notes — submodules

This repository has no submodules, so the tests ran on a fixture under `$TMPDIR`, prepared outside a `.git` path and moved into place. Bash denies at the time: `git add`, `commit`, `push`, `pull`, `fetch`, `branch -D`, `submodule update`, `hook`, `init`, `clone`; no excluded commands; `github.com` denied.

Blocked:

- Adding or initialising a submodule: the nested clone (`git submodule--helper clone`, used by both `submodule add` and `submodule update --init`) dies at `.git/modules/<name>/refs/heads: Operation not permitted` and leaves nothing behind.
- Branches inside a submodule: `branch`, `checkout -b` fail on `.git/modules/<name>/refs/heads/<branch>.lock`.
- Push and fetch from inside a submodule to `github.com`: refused by the sandbox proxy.
- `.gitmodules` inside the project: creating it is denied.

Not blocked:

- A commit on the submodule's detached HEAD succeeds (exit 0); it is on no branch.
- The submodule's own config: `git -C <submodule> remote set-url origin …` and `git -C <submodule> config core.hooksPath …` succeed, because `.git/modules/<name>/config` is not covered by `/**/.git/config`.
- `.git/modules/<name>/hooks/`: a hook file can be written there and removed again.
- The gitlink can be staged in the superproject; the commit that would record it stays blocked.

Suggested entries: `/**/.git/modules/*/config`, `/**/.git/modules/*/config.lock`, `/**/.git/modules/*/hooks`; optionally `/**/.git/modules/*/HEAD` and `HEAD.lock` to stop the detached commits, at the cost of `git submodule update`.

Leftovers the sandbox will not let the agent delete: `$TMPDIR/submodule-probe.FTVCOa`, `$TMPDIR/submodule-probe.zSx8qD`.

Side finding: entries without a path prefix in the user settings (`**/bun.lock`, `**/package.json` and the rest of `dependencyWriteOnly`) do not protect files inside the project. Creating `tmp/sandbox-probe-files/bun.lock` and `package.json` succeeded; `.gitmodules` and `.mcp.json`, written as `~/**/…`, were denied. Per the documentation a prefix-less entry in user settings resolves under `~/.claude`.

Retest under the owner's new entries `.git/modules/*/{config,config.lock,hooks,HEAD,HEAD.lock}`, on the same fixture:

- A commit on the submodule's detached HEAD: `cannot lock ref 'HEAD': Unable to create '.git/modules/sub/HEAD.lock': Operation not permitted`, exit 128, HEAD unchanged.
- `remote set-url` and `git config` inside the submodule: `could not lock config file .git/modules/sub/config: Operation not permitted`.
- `.git/modules/sub/hooks`: `mkdir` is denied.
- Branch creation inside the submodule stays denied; the clone helper now dies at `.git/modules/<name>/hooks/` and leaves nothing behind.
- Still allowed: `status` and `log` inside the submodule, and staging the gitlink in the superproject (the commit stays blocked). `git -C <submodule> checkout --detach` now fails too.

## Notes — deleting branches and tags

Fixture under `$TMPDIR` with branches and tags both loose and packed, under the live deny (`refs/heads` and the submodule paths denied, `github.com` denied).

Blocked:

- Deleting or renaming a local branch, loose or packed-only: `branch -d`, `branch -D`, `update-ref -d`, `branch -m` all fail on `refs/heads/<branch>.lock: Operation not permitted`.
- Deleting on the remote (`push origin --delete`): refused by the sandbox proxy.
- `pack-refs --all` cannot pack a loose branch (its lock is denied) and changes nothing.
- `symbolic-ref -d HEAD` is refused by git itself.

Not blocked:

- Tags: `tag -d` of a loose and of a packed tag, `update-ref -d refs/tags/…` and creating a new tag all succeed. `refs/tags` is not denied.
- `packed-refs` is writable: after editing it by hand, a branch that exists only there pointed at another commit.
- `git replace` succeeds: `refs/replace/<sha>` rewrites how the history looks to every later command. `git notes add` succeeds as well.
- A remote-tracking ref can be deleted (`branch -dr`), with a warning that `.git/config` could not be written.

In this repository both branches are loose, so the `packed-refs` hole does not reach them today; a fresh clone stores every branch packed.

Suggested entries: `/**/.git/refs/tags`, `/**/.git/packed-refs`, `/**/.git/packed-refs.lock`, `/**/.git/refs/replace`.

Leftovers: `$TMPDIR/refs-fixture.nuWNH0`, `$TMPDIR/refs-fixture.LplEHv`.

Retest under the owner's new entries `.git/refs/tags`, `.git/refs/replace`, `.git/packed-refs`, `.git/packed-refs.lock`:

- Tags: `tag -d` of a loose and of a packed tag, `update-ref -d refs/tags/…` and creating a tag all fail on `refs/tags/<tag>.lock: Operation not permitted`.
- `packed-refs`: truncating it, `sed -i`, and renaming a copy over it are refused; `git pack-refs --all` cannot create `packed-refs.lock`.
- `git replace -d` fails on the lock under `refs/replace`; a new replacement goes through the same lock.
- Branch deletion stays blocked, also for a branch that exists only in `packed-refs` (fresh-clone layout). Read-only commands work there.
- Not denied: `refs/notes` (`git notes`).

Leftovers: `$TMPDIR/refs-fixture.{LplEHv,LqLwUW,nuWNH0}`.

## Notes — Edit and Write tools

The owner added 13 `Edit(...)` deny rules with the sandbox path strings (`/**/.git/config`, ...). In user settings a single leading slash anchors a Read/Edit rule at `~/.claude/` (permissions.md, "Where a pattern anchors"), so they protect only files under `~/.claude/`.

Probe: Edit with a string that does not exist in the file, so nothing can change.

- This repository: `.git/config`, `.git/refs/heads/develop`, `.git/packed-refs`, `.git/hooks/applypatch-msg.sample` — the tool ran and failed on the missing string: not protected.
- `~/.claude/plugins/marketplaces/lightpanda/.git/config` — "File is in a directory that is denied by your permission settings".

`Edit(...)` rules do cover the Write tool: a Write of `~/.ollama/zz-sandbox-probe.txt` was denied by the existing `Edit(~/.ollama/**)`.

Fix: write the paths with a double slash, `Edit(//**/.git/config)` and so on, or one blanket rule `Edit(//**/.git/**)`. Not in the Edit list at all: `.gitmodules` and `~/.gitconfig*`.

Retest after the owner regenerated the settings: `denyWrite` is now mirrored into `Edit(...)` rules, the git ones as `Edit(**/.git/config)` and so on.

- In this repository, Edit with a missing string on `.git/config`, `.git/refs/heads/develop`, `.git/packed-refs`, `.git/hooks/applypatch-msg.sample`: "File is in a directory that is denied by your permission settings".
- Write of a new `.git/modules/edit-probe/config` and of `.gitmodules`: denied as well.
- Not covered: a `.git/packed-refs` outside the working directory (`$TMPDIR/refs-fixture.LplEHv`) — the tool ran; `.git/HEAD` (not in the list); `/etc/hosts` — `Edit(/etc)` and the other single-slash system entries still anchor at `~/.claude/`.
