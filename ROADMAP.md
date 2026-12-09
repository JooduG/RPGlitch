# RPGlitch - Roadmap (Future Delta)

> **Temporal Mirror Rule**: This document tracks **only unbuilt work** (the delta between [README.md](./README.md) and the target product). Completed work moves to [CHANGELOG.md](./CHANGELOG.md).

---

## Next Up

_No committed active items - pull the next slice from Parking Lot._

---

## Parking Lot

- **Per-Entity Caretaken Tracking & Safe `<RECENT>` Eviction** (`src/engine/turns.js`, `src/simulation/history.js`, `src/simulation/prompts.js`): Track per-entity Caretaker completion per round so rounds older than `N` turns that have been consolidated for all 3 entities can drop from `<RECENT>` cleanly without a separate summarizer call.
- **Dynamic Perchance Token Budgeting (`idealMaxContextTokens`)** (`src/utils/text.js`, `src/simulation/prompts.js`, `src/simulation/retrieval.js`): Read `idealMaxContextTokens` from Perchance's `getMetaObject()` alongside existing `count_tokens()` to automatically scale `<RECENT>` and `<MEMORIES>` budgets instead of relying on hardcoded char/round caps.
