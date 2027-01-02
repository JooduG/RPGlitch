---
name: housekeeping
description: RPGlitch operational verification, Perchance local-folder bridge sync/preview, ignore sync, lifecycle hooks, L1 skill hygiene, and repository sweep workflow. Use when running pnpm run verify, syncing/previewing via .perchance/call.mjs, syncing ignore layers, auditing secrets/dead code, auditing PITFALLS.md graduation candidates, maintaining Antigravity hooks (gates.js), or checking L3 dev-database health (status, search_archive). Do NOT use for general architectural design (architect-blueprint), or non-RPGlitch global refactoring (refactor).
---

# Repository Housekeeping & Operational Spine

Maintain repository cleanliness, run verification gates (`pnpm run verify`), synchronize ignore layers (`ignores.master.json`), audit `.env` / P4 purity, keep L1 domain skills lean, and manage Antigravity lifecycle hooks in [`.agents/hooks.json`](../../hooks.json).

---

## 1. Repository Operational Scripts

Located in `.agents/skills/housekeeping/scripts/` and invoked via `pnpm run`:

| Command | Script Target | Purpose |
| :-- | :-- | :-- |
| `pnpm run verify` | `package.json` | Full CI gate: `lint` (`lint:js`, `lint:css`, `lint:md`, `lint:prettier`), `audit`, and `test`. |
| `pnpm run housekeeping` | `package.json` | Full operational sweep: `fix` (`design:sync`, `agent:sync`, `audit:design:code:fix`, `lint:fix`) and `verify` (`lint`, `audit`, `test`). |
| `pnpm run audit:hygiene` | `audit.js hygiene` | Phase A (code/security), Phase B (lexical), and Phase C (legislative/template) checks (`rules/hygiene.js`). |
| `pnpm run audit:aislop` | `.aislop/rules.yml` | Code-quality gate and 6-Rank layer boundary enforcement (`forbid_import_from_path`). |
| `pnpm run agent:sync:ignores` | `sync-ignores.js` | Diff-then-write fan-out from `ignores.master.json` to `.gitignore`, `.antigravityignore`, ESLint, Prettier, Stylelint, Markdownlint, VSCode, TSConfig, and Vitest. |
| `pnpm run agent:sync:hooks` | `gates.js --dump` | Regenerates `.agents/hooks.json` from `GATE_TABLE` (never hand-edit `hooks.json`; alias `sync:gates`). |
| `pnpm run agent:test:hooks` | `scripts/tests/` | Contract tests for every registered gate in `GATE_TABLE` plus `proxy.js` (alias `test:hooks`). |
| `node .agents/skills/housekeeping/scripts/audit.js all` | `audit.js all` | Combined `sync` + `hygiene` pass. |

> **Local `SKILL.md` Hygiene Guard (`rules/hygiene.js`)**: `audit:hygiene` rejects any `.agents/skills/*/SKILL.md` over `600` lines or with `> 3` `[UPPERCASE]` tokens (length `>= 3`, not followed by `(link)`) outside fenced code blocks; format tags such as `` `NEW` `` / `` `EDIT` `` / `` `DELETE` `` in backticks instead of square brackets.

### Windows PowerShell 5.1 & Concurrency Notes

- **Command Chaining**: PowerShell 5.1 rejects `&&`; chain dependent commands with `; if ($?) { ... }`.
- **Recursive Search**: `Select-String` has no `-Recurse` flag; pipe `Get-ChildItem -Recurse <dir> -Include *.js,*.svelte | Select-String -Pattern '...'`.
- **Inline Node Scripts**: Avoid `node -e "..."` with quotes or `@alias`; pipe single-quoted here-strings (`@' ... '@ | node -`).
- **Same-File Edits**: Serialize `edit_file` calls targeting the same file on Windows.

### Toolchain Invariants (pnpm 11 / Vite 8 / Vitest 5 / Oxlint)

- **pnpm v11 (`pnpm-workspace.yaml` & `.npmrc`)**: pnpm v11+ ignores `"pnpm"` fields in `package.json` (including `pnpm.overrides`). Keep dependency `overrides` in `pnpm-workspace.yaml`, keep `.npmrc` limited to pnpm-supported keys (`engine-strict=true`, `loglevel=error`), and invoke local binaries with `pnpm exec <bin>` (`preinstall: "npx only-allow pnpm"` is the sole intentional `npx` exception).
- **TypeScript 7 & `svelte-check` (`tsconfig.json`)**: TypeScript 7 requires `@sveltejs/ts-content-mapper` in `devDependencies` and top-level `"contentMappers": [{ "package": "@sveltejs/ts-content-mapper" }]` in `tsconfig.json`. Keep `svelte-check` at `0 errors, 0 warnings` (use `{const x = $derived(...)}` and `{@attach ...}` instead of deprecated `{@const}` and `use:` actions).
- **`aislop` + `knip` (`.aislop/config.yml` & `knip.json`)**: Keep `quality.knip: always` in `.aislop/config.yml` so dead-code analysis never silently skips; whitelist tooling paths/binaries in `knip.json` rather than disabling `knip/binaries` globally.
- **`js-yaml` v5 ESM**: `js-yaml` v5 removed its ESM default export — use `import * as yaml from "js-yaml"` (or named `{ load }`).

- **Vitest 5 `projects` (`vitest.config.js`)**: Pure-JS tests run in the `node` project and DOM/UI tests run in the `dom` (`jsdom`) project, both using `extends: true` to inherit `plugins: [svelte()]` and `ALIAS` from the root config — never re-declare `plugins: [svelte()]` inside an inline project (causes double-compilation `dollar_binding_invalid`). Keep `// @agent:ignore-start` wrapped inside `BASE_EXCLUDE_CONFIG` so `agent:sync:ignores` writes valid JS.
- **Oxlint on Windows (`lint:js`)**: `lint:js` runs `lint:ox` (`oxlint src`) and `lint:eslint` in parallel. On Windows, `oxlint` does not expand `**` glob strings — always pass directories or literal file paths.
- **Vite 8 Minifier (`vite.config.js`)**: Keep `build.minify: true` (native Oxc minifier); do not re-introduce `minify: "esbuild"`.

---

## 2. Repository & Knowledge Base Hygiene Sweep

- **Fix-First Mandate**: Actively fix every violation surfaced by `pnpm run housekeeping` and `pnpm run verify` (formatting, lexical casing, hygiene/lint failures, stale ignores/hooks) and loop until `pnpm run verify` exits `0` — never stop at a report-only summary unless a fix requires a destructive or architectural decision.

Run periodically, after large refactors, or before releases:

```mermaid
flowchart LR
    S1["1. Secrets & Ignores"] --> S2["2. L1 Skills & L3 DB"] --> S3["3. Hygiene & P4"] --> S4["4. Verification Gate"] --> S5["5. Changelog & Roadmap"]
```

1. **Secrets & Ignore Reconciliation**: Compare `.env` against `.env.example` (zero secrets in tracked templates) and run `pnpm run agent:sync:ignores`.
2. **L1 Skill Hygiene & L3 Database Alignment**: Audit `.agents/skills/*/SKILL.md` and `PITFALLS.md` for bloated rules, obsolete or unverified write-backs, and patterns reaching **4–5 occurrences** ready to graduate into `AGENTS.md` or automated tests. Check L3 `dev-database` health via `status` and `search_archive` as needed, keeping volatile local skill edits out of Pinecone and consulting [README.md](../../../README.md) as the authoritative system blueprint.
3. **Workspace Hygiene & P4 Purity**: Keep all transient scripts/logs inside `scratch/**` (never root), use repo-relative links (`./src/...#L12` or `../src/...#L12`) rather than `file:///` in workspace `.md` reports so they render cleanly in Markdown Preview, and triage `#TODO-AI` comments via `pnpm run audit:hygiene`.
4. **Verification Gate**: Run `pnpm run housekeeping` as the single sweep command — it runs `fix` and full `verify` (including hook tests) with warm lint caches. Use `pnpm run verify` standalone as a read-only gate, and `pnpm run clean` only when you explicitly want to wipe caches/build output.
   - **Quick `aislop` Triage (global `aislop` skill)**: Run `pnpm run audit:aislop` (or `aislop_scan`) during the sweep. Auto-fix small mechanical findings (`aislop_fix`, unused symbols, trivial cleanups), and **report or ask** before undertaking larger structural/complexity refactors (e.g., `complexity/function-too-long`, `complexity/deep-nesting`, or multi-file splits).
5. **Pulse Synchronization**: Before concluding any non-workshop (`scratch/workshop.flag` absent) turn with substantive `src/` edits, format touched files (`pnpm exec prettier --write <files>` or `pnpm run lint:fix`) prior to `pnpm run verify`, append a new bullet under `[Unreleased]` in `CHANGELOG.md` — checking the full `[Unreleased]` block for an existing `### Added`/`### Changed`/`### Fixed`/`### Removed` heading so you never introduce a duplicate heading (`MD024`, never retro-edit a prior commit's bullet) — and prune shipped items from `ROADMAP.md` so `planning-handoff-gate` passes on the first stop. When `CHANGELOG_UNRELEASED_SIZE` triggers (`>= 10` entries or `> 100` lines) and no feature is mid-flight, propose or cut a `0.y.z` release in `CHANGELOG.md` (never cut mid-feature). When `CHANGELOG.md` exceeds `150 KB` (flagged by `audit:hygiene`), roll older releases into `C:\Users\johng\.gemini\archive\rpglitch-changelog-<year>.md` and leave a link to the archive.
6. **Workshop Mode (`scratch/workshop.flag`)**: When the user asks to enter workshop mode, create `scratch/workshop.flag` (bypasses `planning-handoff` and workshop-gated hooks for rapid iteration without doc/test ceremony); delete `scratch/workshop.flag` and run `pnpm run verify` when exiting workshop mode.

---

## 3. Antigravity Lifecycle Hooks (`gates.js`)

[`.agents/hooks.json`](../../hooks.json) is generated from `GATE_TABLE` in `scripts/gates.js` (`pnpm run agent:sync:hooks`):

- **PreToolUse**: `destructive-command-guard` (`command-guard` 3-tier `run_command` gate), `sequential-thinking-gate` (spine/multi-file/thrash cognitive check), `mcp-argument-normalizer`, and `file-architecture-gate` (new `src/` headers & changelogs).
- **PostToolUse**: `grep-truncation-breaker` (`50`-match truncation stop) and `strike-circuit-breaker` (`3` consecutive tool failures — halts guessing, invokes `mcp-sequentialthinking-tools`, and triggers an L1 cache-miss escalation via `ground-context` with provisional `PITFALLS.md` write-back).
- **Stop**: `planning-handoff-gate` (`src/` changes reflected in `CHANGELOG.md` / `ROADMAP.md`) and `workspace-hygiene-gate` (blocks transient root debris).

Hook Invariants: commands run relative to `.agents/` (`node skills/housekeeping/scripts/hooks.js <subcommand>`), read `stdin` synchronously, fail open on parse errors, and must pass `pnpm run agent:test:hooks` after edits. Antigravity caches `.agents/hooks.json` at session startup; after moving or renaming a hook script, update `gates.js` + `hooks.json` cleanly and reload the session before invoking `run_command` verification gates.

---

## 4. Perchance Local-Folder Bridge & Live Preview

RPGlitch syncs with `https://perchance.org/rpglitch` via `.perchance/call.mjs` (official docs and 11 plugin skills live in `.perchance/docs/index.json` and `.perchance/docs/skills/*.md`—no separate Perchance MCP plugin required):

1. **Build & Sync Loop**: Edit `src/` (or `main.pjs`) -> run `pnpm run build` -> run `node .perchance/call.mjs page_refresh` and verify `perchanceErrors`, `consoleOutput`, and `syntaxErrors`.
2. **Sequential RPCs Only**: Run `.perchance/call.mjs` commands one at a time (never in parallel; concurrent calls hit `TAB_BUSY`).
3. **Visual Inspection**: Capture into `scratch/` with `node .perchance/call.mjs screenshot` (for mobile 1:1, run `set_viewport_size --width 390 --height 844 --fullscreen true` -> `screenshot` -> `set_viewport_size --reset true`).
4. **Publishing**: `page_refresh` / `sync` updates the live editor buffer immediately; ask the user to click **Save** in the Perchance browser tab to publish publicly.
