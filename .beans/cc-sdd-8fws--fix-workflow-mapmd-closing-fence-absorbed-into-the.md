---
# cc-sdd-8fws
title: 'Fix: workflow-map.md closing fence absorbed into the skill table'
status: todo
type: bug
created_at: 2026-11-30T09:47:58Z
updated_at: 2026-11-30T09:47:58Z
---

plugins/sdd/assets/workflow-map.md line 72 is a table row: '| </EXTREMELY_IMPORTANT> |'. Commit 096d591 (bun fmt, 2026-10-18) pulled the closing fence of the wrapper into the skill table, so the asset has no line that is only the fence. The init skill's sed pipeline (/^<\/EXTREMELY_IMPORTANT>$/d) cannot match that line: a fresh /sdd:init would write a stray table row into the target project's .claude/rules/sdd.md, and the SessionStart injection delivers the map with an unclosed wrapper. This repo's own .claude/rules/sdd.md (67 lines) is the correct image. Fix: put the closing fence on its own line after the table with a blank line before it, so the next format run cannot absorb it again; then run the battery from CLAUDE.md Verification and re-apply the init pipeline to compare against .claude/rules/sdd.md.
