# KV-Prefix Spine Inversion (`<RECENT>` Above `<ENTITIES>`)

> **Status**: Exploratory proposal (`architect-blueprint` vault). Not live canon.

## 1. Token Math (`CHARS_PER_TOKEN = 3.35`)

- **Static top** (`<AXIOMATIC_CONSTITUTION>` + shared `<PROTOCOLS>` + `<REALITY>`): **~510 tokens** _(rarely changes)_
- **`<ENTITIES>`** (`<CHARACTERS>` + `<SCENARIO>` + `<SCENARIO_DIRECTIVES>` + `<TRAJECTORY>`): **~940 tokens** _(changes **every turn**—`dynamics` attrs sit directly on `<MAIN_CHARACTER>` / `<SCENARIO>`, and Caretaker mutates `present_*` every round)_
- **`<MEMORIES>`** (Sieve RAG `past`, 1700-char budget): **~500 tokens** _(changes whenever Caretaker adds `past` or RAG re-ranks)_
- **`<RECENT>`** (8–14 turns @ ~150 tok/turn): **~1,200–2,100 tokens**

---

## 2. Dialectic Synthesis: Option A vs. Option B

| Axis | Option A: `<ENTITIES>` Above `<HISTORY>` (Current) | Option B: `<RECENT>` Above `<ENTITIES>` + Batch Eviction |
| :-- | :-- | :-- |
| **Within-round KV cache** | **~510 tok (~15–20%)** — busted between `DIRECTOR` and `CHARACTER` once 1-turn dynamics lag fix lands | **~1,700–2,600 tok (~60–75%, 3×–5× gain)** — `DIRECTOR`, `CHARACTER`, `CARETAKER` share `<RECENT>` |
| **Cross-round KV cache** | **~510 tok** — `dynamics` ticks bust `<HISTORY>` on 100% of turns | **~1,700–2,600 tok** on **5 of 6 turns (83%)** when batch-flushing every `K = 6` caretaken turns |
| **Failure mode** | High cold-prefill latency on Perchance | Batch flush causes a 1-turn cache reset every `K` turns |

**Conditional Boundary**: Choose **Option B** when minimizing Perchance prefill latency across 3-turn rounds; keep **Option A** only if `<RECENT>` mutates on every turn anyway.

---

## 3. Required Mechanics & Gotchas

1. **Split `<MEMORIES>` from `<RECENT>`**: Keep `<RECENT>` right under `<REALITY>`, and move `<MEMORIES>` _below_ `<RECENT>` (alongside `<ENTITIES>`) so Caretaker memory writes do not invalidate `<RECENT>`.
2. **Batch-evict caretaken rounds**: Flush caretaken rounds older than `N` turns in a batch every `K = 6` turns instead of sliding off 1 round per turn.
3. **Drop `recency="newest"` on `<ROUND>`** (`src/simulation/prompts.js`): Moving `recency="newest"` off round `N-1` onto round `N` mutates the prior line every turn and breaks append-only prefix caching. The `number="..."` attribute already encodes recency.

---

## 4. Vertical Slice Impact

| File | Action | Rationale |
| :-- | :-- | :-- |
| `src/simulation/prompts.js` | `EDIT` | Reorder `<RECENT>` above `<ENTITIES>`, move `<MEMORIES>` below `<RECENT>`, drop `recency="newest"`. |
| `src/simulation/history.js` | `EDIT` | Batch eviction window helper for caretaken rounds. |
| `src/engine/turns.js` | `EDIT` | Track per-entity Caretaker completion for batch flush. |
| `.agents/skills/simulation/scripts/sim-check.test.js` | `EDIT` | Update spine order assertions. |
| `src/simulation/prompts.test.js` | `EDIT` | Verify prefix stability across `DIRECTOR` → `CHARACTER` → `CARETAKER`. |
