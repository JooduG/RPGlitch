# Memory Retrieval — Unbuilt Extensions

> **Status:** Exploratory proposal & Conceptual Reference
>
> Core hybrid retrieval (lexical scoring, exact entity-handle matching, dense semantic fallback, and Int8-quantized caching) is already live. Only the **unbuilt future ideas** remain below.

---

## 1. Write-Time Reverse-HyDE Sidecar

At memory write time (asynchronously, off the critical turn path), generate:

- **3–5 thematic / emotional tags** describing what the memory _means_, not just its literal words.
- **One short (8–12 word) future trigger cue** summarizing the kind of situation that should surface this memory later.

Store these fields alongside the memory record for retrieval matching only — never inject them into narrative prose context. This bridges paraphrases and indirect callbacks at zero turn-time latency.

---

## 2. 1-Hop Causal Spreading Activation

When consolidating a new memory, show the top few existing memories that share active scene entities so the consolidator can emit **0–2 typed causal edges**:

- `causes` — new event is a consequence of the prior memory
- `contradicts` — new event conflicts with the prior memory
- `updates` — new event supersedes the prior state
- `echoes` — new event mirrors or rhymes with the prior memory

At retrieval time:

1. Run **one damped spreading pass** (`γ = 0.35`) over the top retrieved hits (`~12` candidates) to pull in causally connected context.
2. Damp superseded targets of `updates` edges (`0.4×`) unless the target is marked as an origin memory.

---

## 3. Chekhov's-Gun Decay Bypass

Apply gentle recency decay only to low-signal memories. Bypass decay whenever any of the following holds:

- Strong lexical match (`BM25 > 2.0`)
- Strong semantic match (`z-score > 1.8`)
- Marked as an **origin** memory
- Carries an unresolved narrative flag (`promise`, `secret`, `debt`)

This lets early foreshadowing and unfulfilled commitments resurface naturally in long stories without drowning recent beats.
