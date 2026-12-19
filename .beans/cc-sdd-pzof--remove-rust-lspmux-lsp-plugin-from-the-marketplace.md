---
# cc-sdd-pzof
title: Remove rust-lspmux-lsp plugin from the marketplace
status: completed
type: task
priority: normal
created_at: 2026-12-19T18:54:42Z
updated_at: 2026-12-19T18:55:30Z
---

Remove the rust-lspmux-lsp entry from .claude-plugin/marketplace.json so the plugin is no longer listed in the sdd-local marketplace.

## Summary of Changes

- Removed the `rust-lspmux-lsp` entry from `.claude-plugin/marketplace.json` (5 lines); the plugin is no longer listed in the `sdd-local` marketplace.
- `claude plugin validate .` passes. Its only output is advice about missing README install lines for sdd, lsp-proxy and grepai, files this change did not touch.
- No other file references the plugin by name; `plugins/lsp-proxy/lsp-proxy.config.json` keeps `/opt/homebrew/bin/lspmux` as a downstream server and was not touched.
- `plugins/rust-lspmux-lsp/` (`.claude-plugin/plugin.json`, `.lsp.json`) stays on disk, unregistered; whether to delete it is the human's call.
