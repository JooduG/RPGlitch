---
name: housekeeping
description: RPGlitch operational verification, ignore sync, lifecycle hooks, L1 skill hygiene, and repository sweep workflow. Use when running npm run verify, syncing ignore layers, auditing secrets/dead code, auditing PITFALLS.md graduation candidates, maintaining Antigravity hooks (gates.js), or checking L3 dev-database health (status, search_archive). Do NOT use for general architectural design (architect-blueprint), or non-RPGlitch global refactoring (refactor).
---

# Repository Housekeeping & Operational Spine

Maintain repository cleanliness, run verification gates (`npm run verify`), synchronize ignore layers (`ignores.master.json`), audit `.env` / P4 purity, keep L1 domain skills lean, and manage Antigravity lifecycle hooks in [`.agents/hooks.json`](../../hooks.json).

---

## 1. Repository Operational Scripts

Located in `.agents/skills/housekeeping/scripts/` and invoked via `npm run`:

| Command | Script Target | Purpose |
| :-- | :-- | :-- |
| `npm run verify` | `package.json` | Full CI gate: `lint` (`lint:js`, `lint:css`, `lint:md`, `lint:prettier`, `lint:svelte`), `audit`, and `test`. |
| `npm run housekeeping` | `package.json` | Full operational sweep: `clean`, `lint:svelte:fix`, and `fix` (`design:sync`, `agent:sync`, `audit:design:code:fix`, `lint:fix`). |
| `npm run audit:hygiene` | `audit.js hygiene` | Phase A (code/security), Phase B (lexical), and Phase C (legislative/template) checks (`rules/hygiene.js`). |
| `npm run audit:layers` | `audit.js layers` | Layer boundary gate enforcing the 6-Rank DAG in `graphit.architecture.json`. |
| `npm run audit:dead-code` | `scan-dead-code.js` | Dead-code audit filtering `.svelte` template and `export *` barrel false positives. |
| `npm run agent:sync:ignores` | `sync-ignores.js` | Diff-then-write fan-out from `ignores.master.json` to `.gitignore`, `.antigravityignore`, ESLint, Prettier, Stylelint, Markdownlint, VSCode, TSConfig, and Vitest. |
| `npm run agent:sync:hooks` | `gates.js --dump` | Regenerates `.agents/hooks.json` from `GATE_TABLE` (never hand-edit `hooks.json`; alias `sync:gates`). |
| `npm run agent:test:hooks` | `scripts/tests/` | Contract tests for every registered gate in `GATE_TABLE` plus `proxy.js` (alias `test:hooks`). |
| `node .agents/skills/housekeeping/scripts/audit.js all` | `audit.js all` | Combined `sync` + `hygiene` + `layers` pass. |

> **Local `SKILL.md` Hygiene Guard (`rules/hygiene.js`)**: `audit:hygiene` rejects any `.agents/skills/*/SKILL.md` over `600` lines or with `> 3` `[UPPERCASE]` tokens (length `>= 3`, not followed by `(link)`) outside fenced code blocks; format tags such as `` `NEW` `` / `` `EDIT` `` / `` `DELETE` `` in backticks instead of square brackets.

### Windows PowerShell 5.1 & Concurrency Notes

- **Command Chaining**: PowerShell 5.1 rejects `&&`; chain dependent commands with `; if ($?) { ... }`.
- **Recursive Search**: `Select-String` has no `-Recurse` flag; pipe `Get-ChildItem -Recurse <dir> -Include *.js,*.svelte | Select-String -Pattern '...'`.
- **Inline Node Scripts**: Avoid `node -e "..."` with quotes or `@alias`; pipe single-quoted here-strings (`@' ... '@ | node -`).
- **Same-File Edits**: Serialize `edit_file` calls targeting the same file on Windows.

---

## 2. Repository & Knowledge Base Hygiene Sweep

- **Fix-First Mandate**: Actively fix every violation surfaced by `npm run housekeeping` and `npm run verify` (formatting, lexical casing, hygiene/lint failures, stale ignores/hooks) and loop until `npm run verify` exits `0` — never stop at a report-only summary unless a fix requires a destructive or architectural decision.

Run periodically, after large refactors, or before releases:

```mermaid
flowchart LR
    S1["1. Secrets & Ignores"] --> S2["2. L1 Skills & L3 DB"] --> S3["3. Hygiene & P4"] --> S4["4. Verification Gate"] --> S5["5. Changelog & Roadmap"]
```

1. **Secrets & Ignore Reconciliation**: Compare `.env` against `.env.example` (zero secrets in tracked templates) and run `npm run agent:sync:ignores`.
2. **L1 Skill Hygiene & L3 Database Alignment**: Audit `.agents/skills/*/SKILL.md` and `PITFALLS.md` for bloated rules, obsolete or unverified write-backs, and patterns reaching **4–5 occurrences** ready to graduate into `GEMINI.md` or automated tests. Check L3 `dev-database` health via `status` and `search_archive` as needed, keeping volatile local skill edits out of Pinecone and consulting [README.md](../../../README.md) as the authoritative system blueprint.
3. **Workspace Hygiene & P4 Purity**: Keep all transient scripts/logs inside `tmp/**` (never root), use repo-relative links (`./src/...#L12` or `../src/...#L12`) rather than `file:///` in workspace `.md` reports so they render cleanly in Markdown Preview, triage `#TODO-AI` comments via `npm run audit:backlog`, and prune dead exports via `npm run audit:dead-code`.
4. **Verification Gate**: If `npm run agent:sync` / `npm run agent:sync:hooks` regenerated `.agents/hooks.json`, run `npx prettier --write .agents/hooks.json` before `npm run agent:test:hooks; if ($?) { npm run verify }`.
5. **Pulse Synchronization**: When shipping tracked work, update `[Unreleased]` in `CHANGELOG.md` and prune shipped items from `ROADMAP.md`.
6. **Workshop Mode (`tmp/workshop.flag`)**: When the user asks to enter workshop mode, create `tmp/workshop.flag` (bypasses `planning-handoff` and workshop-gated hooks for rapid iteration without doc/test ceremony); delete `tmp/workshop.flag` and run `npm run verify` when exiting workshop mode.

---

## 3. Antigravity Lifecycle Hooks (`gates.js`)

[`.agents/hooks.json`](../../hooks.json) is generated from `GATE_TABLE` in `scripts/gates.js` (`npm run agent:sync:hooks`):

- **PreToolUse**: `destructive-command-guard` (`command-guard` 3-tier `run_command` gate), `sequential-thinking-gate` (spine/multi-file/thrash cognitive check), `mcp-argument-normalizer`, and `file-architecture-gate` (new `src/` headers & changelogs).
- **PostToolUse**: `grep-truncation-breaker` (`50`-match truncation stop) and `strike-circuit-breaker` (`3` consecutive tool failures — halts guessing, invokes `mcp-sequentialthinking-tools`, and triggers an L1 cache-miss escalation via `ground-context` with provisional `PITFALLS.md` write-back).
- **Stop**: `planning-handoff-gate` (`src/` changes reflected in `CHANGELOG.md` / `ROADMAP.md`) and `workspace-hygiene-gate` (blocks transient root debris).

Hook Invariants: commands run relative to `.agents/` (`node skills/housekeeping/scripts/hooks.js <subcommand>`), read `stdin` synchronously, fail open on parse errors, and must pass `npm run agent:test:hooks` after edits. Antigravity caches `.agents/hooks.json` at session startup; after moving or renaming a hook script, update `gates.js` + `hooks.json` cleanly and reload the session before invoking `run_command` verification gates.

- **`.npmrc` `prefer-offline=true` & `@latest` CLIs**: Repo `.npmrc` sets `prefer-offline=true`, which causes `npx <pkg>@latest` and `npm view` (even with `--prefer-online`) to serve stale cached packages. Pass `--prefer-offline=false` (and clear stale `%LOCALAPPDATA%\npm-cache\_npx` entries if needed) when pulling or checking `@latest` CLIs like `modern-web-guidance@latest`.

### Graph-It Audit Invariants

- Root `tsconfig.json` (`baseUrl` + `paths`) must stay in sync with `vite.config.js`, or `audit:layers` and `audit:dead-code` silently drop `@alias` edges.
- On Windows, spawn `node_modules/@magic5644/graph-it-live/dist/graph-it.js` via `process.execPath`, not `npx.cmd` (`EINVAL`).
- Keep `graphit.architecture.json` globs disjoint (avoid mixing trailing-slash directory rules with `!*.test.js`).
- `audit:dead-code` scans `*.test.js`, so test-only exports appear live and need manual verification during P4 purges.
