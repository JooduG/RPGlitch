# aislop Known Pitfalls & RPGlitch Invariants

> **Tier 2 Empirical Scar Tissue**: Read this ledger before modifying `.aislop/config.yml`, `stop-hook.mjs`, or running `aislop fix` in `RPGlitch`.

---

## Pitfalls

### `[PF-001]` `aislop scan --json` Output Schema (Occurrences: 1)

- **Trigger**: Parsing `aislop scan --json` in hooks or scripts.
- **Wrong Behavior (Root Cause)**: Reading `scan.findings[]`, `f.ruleId`, or `f.file` returns empty/undefined.
- **Correct Behavior (Prevention Rule)**: Read `scan.diagnostics[]` with `f.rule` and `f.filePath`.

### `[PF-002]` Svelte 5 Rune Globals in `.aislop/config.yml` (Occurrences: 1)

- **Trigger**: Suppressing `eslint/no-undef` false positives for `$state`, `$derived`, and `$effect` in `.svelte.js` files.
- **Wrong Behavior (Root Cause)**: Creating `.oxlintrc.json` or using `ignore.rules:` in `.aislop/config.yml` (bundled `oxlint` ignores repo `.oxlintrc.json` and `ignore.rules:` is not the schema key).
- **Correct Behavior (Prevention Rule)**: Set `rules: { "eslint/no-undef": "off" }` in `.aislop/config.yml` (`RPGlitch`'s own `eslint.config.js` handles real `no-undef` checks).

### `[PF-003]` `aislop fix` Ignores `.aislop/config.yml` `rules:` Overrides (Occurrences: 1)

- **Trigger**: Running `aislop fix` when rules are disabled in `.aislop/config.yml`.
- **Wrong Behavior (Root Cause)**: In `aislop@0.24.3`, `aislop fix` runs against raw engine diagnostics and ignores `rules:` overrides.
- **Correct Behavior (Prevention Rule)**: Always preview with `aislop fix --dry-run` or `aislop scan --json` before running `aislop fix`.

### `[PF-004]` Decorative Comment Banners vs. `ai-slop/narrative-comment` (Occurrences: 1)

- **Trigger**: Writing section headers or JSDoc in `src/`.
- **Wrong Behavior (Root Cause)**: Using `// ========`, `// --- Title ---`, or `"Used by ..."` phrasing trips `ai-slop/narrative-comment`.
- **Correct Behavior (Prevention Rule)**: Use plain section labels (`// 1. Section name`), JSDoc tags, or `"why"` comments (`because`, `to avoid`, `workaround`).
