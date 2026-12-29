# KV-Prefix Spine Inversion (Recent Turns Above Entities)

> **Status:** Exploratory proposal & Conceptual Reference

## 1. Token Math

- **Static top** (constitution + shared protocols + world framing): **~510 tokens** _(rarely changes)_
- **Entity state** (characters + scenario + future agendas): **~940 tokens** _(changes whenever consolidation updates present or future state)_
- **Retrieved memories** (token-budgeted episodic recall): **~500 tokens** _(changes whenever new memories land or recall re-ranks)_
- **Recent turns** (8–14 turns @ ~150 tokens/turn): **~1,200–2,100 tokens**

---

## 2. Dialectic Synthesis: Option A vs. Option B

| Axis | Option A: Entity State Above History (Current) | Option B: Recent Turns Above Entity State + Batch Eviction |
| :-- | :-- | :-- |
| **Within-round KV cache** | **~510 tok (~15–20%)** — busted when state updates mutate entity blocks between rounds | **~1,700–2,600 tok (~60–75%, 3×–5× gain)** — narrative, consolidation, and visual passes share recent turns |
| **Cross-round KV cache** | **~510 tok** — present-state updates bust history on every consolidation round | **~1,700–2,600 tok** on **5 of 6 turns (83%)** when batch-flushing every `K = 6` consolidated turns |
| **Failure mode** | High cold-prefill latency | Batch flush causes a 1-turn cache reset every `K` turns |

**Conditional Boundary**: Choose **Option B** when minimizing prefill latency across multi-pass rounds; keep **Option A** only if the recent-turn prefix already mutates on every turn.

---

## 3. Required Conceptual Mechanics

1. **Split Retrieved Memories from Recent Turns**: Place recent turns immediately under the static framing, and move retrieved memories _below_ recent turns (alongside entity state) so memory writes do not invalidate the recent-turn prefix.
2. **Batch-Evict Consolidated Rounds**: Flush older consolidated rounds in a batch every `K = 6` turns instead of sliding off one round per turn.
3. **Keep Turn Markers Append-Only**: Avoid moving a `"newest"` recency marker from round `N-1` to round `N` each turn — mutating a prior turn line breaks append-only prefix caching. Sequential round numbers already encode recency.
