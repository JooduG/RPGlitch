# In-Browser Memory Retrieval Architecture (Progressive 3-Tier Hybrid)

> **Status**: Exploratory proposal (`architect-blueprint` vault). Not live canon.

## 1. Progressive 3-Tier Architecture

Designed for a single-file HTML bundle (`<= 4.00 MB`) running inside a cross-origin Perchance.org iframe without blocking critical-path turns.

| Tier | Stack | Size / RAM | Latency | Activation |
| :-- | :-- | :-- | :-- | :-- |
| **Tier 0** _(Baseline)_ | Zero-dep JS: BM25 (`k1=1.2`, `b=0.75`) + exact `@ENTITY_ID` + write-time Caretaker tags | 0 MB / `< 5 MB` heap (`~4–6 KB` bundle) | `< 2 ms` | Turn 1, offline, strict CSP |
| **Tier 1** _(Default Semantic)_ | Blob-URL Web Worker + `@huggingface/transformers@4.3.2`, single-thread WASM (`numThreads=1`), `Supabase/gte-small` (`q8`, 384d, mean-pool, no prefix) | 34 MB + `~4 MB` gzip ORT WASM (`~60–90 MB` RAM) | `28–75 ms` | Lazy 2–3 s post-paint if free storage `>= 150 MB` and `!saveData` |
| **Tier 2** _(WebGPU Opt-In)_ | `onnx-community/embeddinggemma-2-ONNX` (`q4`, text-only, 256d MRL + L2 renorm) + optional `ettin-reranker-17m-v1` (top-8) | 175 MB (`~191 MB` RAM) | `15–40 ms` | Explicit user toggle only after `navigator.gpu?.requestAdapter()` |

- **Tier 1 Low-Resource Fallback**: If `navigator.deviceMemory <= 4` or 10-item warmup averages `> 85 ms/item`, drop to `Xenova/all-MiniLM-L6-v2` (`q8`, 23 MB, 15–40 ms) or `SmartComponents/bge-micro-v2` (`q8`, 17.4 MB).
- **Pinned CDN**: `https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js` (and matching `wasmPaths`).

---

## 2. Model Evaluation & NO-GO Verdicts

| Candidate | Quality / Fit | Verdict |
| :-- | :-- | :-- |
| **`Supabase/gte-small` (q8, 34 MB)** | MTEB Ret 49.46, **STS 82.07** (best compact), SciFact 0.719; prefix-free symmetry fits narrative prose | **Recommended Tier 1** |
| **`Xenova/bge-small-en-v1.5` (q8, 34 MB)** | MTEB Ret 51.68, STS 81.59; needs `pooling: 'cls'` + query prefix; higher negation failure | Runner-up |
| **`Xenova/all-MiniLM-L6-v2` (q8, 23 MB)** | SciFact 0.658, STSB 82.17; `1.7–2x` faster than 12L models | **Low-resource fallback** |
| **`SmartComponents/bge-micro-v2` (q8, 17.4 MB)** | 3 layers, `~2.4x` faster than MiniLM, STSB 82.51 | **Ultra-light fallback** |
| **`Snowflake/snowflake-arctic-embed-xs` (q8, 23 MB)** | MTEB Ret 50.15, **STSB 69.27** (over-tuned for QA) | Skip for fiction |
| **`minishlab/blink-8M-int8` (~8 MB)** | Static lookup, `< 1.5 ms`, weak on subtle paraphrases; needs `EmbeddingBag` | Niche JS-only fallback |
| **`onnx-community/embeddinggemma-2-ONNX` (q4, 175 MB)** | SciFact 0.831 @ 256d, **fails on WASM** (`GatherBlockQuantized` missing, `ERROR_CODE: 9`) | **Tier 2 WebGPU only** |
| **`Xenova/ms-marco-MiniLM-L-6-v2` (q8, 23 MB)** | 253–1,268 ms (5–20 pairs, 1-thread CPU); breaches `< 100 ms` turn budget | **NO-GO on WASM** |
| **Local SLMs (SmolLM2, Qwen2.5-0.5B, Gemma 3, Llama 3.2 1B)** | 180–695 MB eviction risk; 12x–25x over `< 100 ms` ceiling | **NO-GO** |
| **Chrome Built-in AI (`LanguageModel` / Nano)** | Desktop-only, no Web Worker, blocked in cross-origin Perchance iframes | **NO-GO** |

---

## 3. Hybrid Fusion & Narrative-Specific Rules

1. **Strip Syntax & Decouple `@ENTITY_ID` Before Embedding**: Raw brackets waste >50% of WordPiece tokens on boilerplate, and dense bi-encoders show near-100% entity-swap confusion. Strip `[KEY: ...]`, `| flags`, and `is_origin`; map `@ENTITY_ID` to plain names for dense embedding, and score exact handles in a dedicated deterministic channel.
2. **Signal-Gated, Weight-Normalized RRF (`k = 15`)**:
   - Avoid raw linear blends (BM25 dominates 5x–10x) and Min-Max blends (noise inflation).
   - Lower `k` from `60` to `15` so `is_origin` (`1.5x`) gives an ~8–9 rank lift instead of letting Rank #31 beat Rank #1.
   - Gate dense hits on per-query cosine `z-score > 0.75` and exclude zero-match documents so irrelevant Chapter-1 `is_origin` rows cannot enter `<MEMORIES>`.
   - Normalize active channel weights to sum to `1.0` so score cutoffs stay stable between Tier 0 and Tier 1.
3. **Write-Time Caretaker Sidecar (Async Reverse-HyDE)**: Emit 3–5 thematic/emotional tags + one 8–12 word future trigger cue per bracket at write time (stored in Dexie, never injected into `<MEMORIES>`) to bridge paraphrases at zero turn-time latency.
4. **1-Hop Causal Spreading Activation**: Show top-5 existing keys sharing scene `@ENTITY_ID`s to Caretaker so it can emit 0–2 typed edges (`causes`, `contradicts`, `updates`, `echoes`). Run 1 damped pass (`γ=0.35`) over top-12 fused hits (`< 0.2 ms`); damp older targets of `updates` edges by `0.4x` (unless `is_origin`).
5. **Chekhov's-Gun Decay Bypass**: Apply gentle recency decay only to low-signal memories; bypass decay when `BM25 > 2.0`, `z_cos > 1.8`, `is_origin === true`, or unresolved flags (`flag:promise`, `flag:secret`, `flag:debt`) are present.

---

## 4. Perchance Iframe & WASM Operational Gotchas

- **Pin Single-Threaded WASM**: Set `env.backends.onnx.wasm.numThreads = 1` and `proxy = false` inside the Blob-URL worker to avoid `SharedArrayBuffer` errors and nested proxy worker CSP blocks.
- **Strict Serial Queue**: Overlapping `session.run()` calls crash WASM with stack corruption. Serialize all worker inference through a single `Promise` queue, dispose tensors immediately, and transfer `Float32Array` buffers zero-copy.
- **Non-Shrinking WASM Heap**: `onnxruntime-web` linear memory grows but never shrinks until the worker is terminated. Recycle the worker after heavy backfills or idle thresholds.
- **All-or-Nothing Origin Eviction**: Browser storage eviction wipes an entire origin together. Caching bloated 175–530 MB models on the same origin as Dexie.js raises the risk of losing player save data alongside the model cache.
- **Deferred Blob Revocation**: Defer `URL.revokeObjectURL()` until worker ready/teardown (required for Safari async module fetch). Silently fall back to Tier 0 on CSP or network failure.
