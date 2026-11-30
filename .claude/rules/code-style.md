# Code style

## No file-path label comments

No comment that is only a file path — `// src/core/payload.ts`, `// # src/x.ts`, `/* FILE: ... */` — may land in any source file. The filesystem already knows the path, and the label goes stale the moment the file moves. Comments in code carry knowledge (why, invariants, quirks), never identity.

Plans, briefs, and review packages that hold several code blocks label each block in the surrounding document text (heading or sentence naming the file) — never as a first-line comment inside the block, so verbatim transcription cannot carry the label into files.

biome does not enforce this rule; it binds by convention.

## Comments carry invariants, never history

A comment states only what a maintainer must know to avoid breaking the
code — a timeless invariant, quirk, or contract the code cannot express.
Never a changelog: no dates, no task/round/bean numbers, no "owner
decision" provenance, no version-history narratives. When a decision was
made and why it changed is git blame's job, not the comment's. Long
prose comments confuse future agents more than no comment at all.

## No trailing export blocks

Never end a module with an `export { ... }` re-export statement. The
`export` keyword goes inline on the declaration itself (`export function
foo`, `export const BAR`), and the file is ordered private-helpers-first,
exported-declarations-last — biome does not check this (`useExportsLast` is
off in `biome.json`); the ordering binds by this rule.
