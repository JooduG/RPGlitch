# Hybrid AI Ecosystem: Antigravity ↔ Gemini ↔ Gemma ↔ Perchance

> **Status**: Non-canon exploratory architecture synthesis & Conceptual Reference. Captures cross-workspace integration patterns across **RPGlitch**, **Varde** (`gemma-sidebar`), **Antigravity**, and **Perchance**. Promote individual slices into `ROADMAP.md` (or `gemma-sidebar/BACKLOG.md`) only after scope lock.

---

## 1. 4-Node Compute & Capability Topology

Rather than treating these tools as competing chat interfaces, each node occupies a distinct tier with non-overlapping superpowers:

| Node | Unique Superpower | Hard Constraint |
| :-- | :-- | :-- |
| **Gemma 4 + Chrome Built-in AI (`Varde`)** | Lives inside authenticated Chrome sessions; \$0 local `Summarizer`, `Translator`, `SemanticEmbedder` (open-tab RAG), `TextDetector` OCR, and `WebMCP`. | 9,216-token Chrome `LanguageModel` quota; no filesystem/shell; crash-breaker risk. |
| **Gemini (via Antigravity)** | Frontier reasoning, multi-step architecture, codebase/shell/terminal access, subagents, and persistent L3 memory (`developer-database`). | Consumes frontier quota; blind to live authenticated browser tabs unless bridged. |
| **Antigravity (Hub & Python SDK)** | Local MCP host, `ConversationService` HTTP API, `google-antigravity` Python SDK (`LiteRTAgentConfig`, `LocalOpenAIAgentConfig`), and background automations. | Requires edge bridges to reach live browser/iframe sandboxes. |
| **Perchance** | Free cloud text + image diffusion (`ai-text-plugin`, `text-to-image-plugin`), 50 MiB realtime multiplayer state (`server-plugin`), CDN hosting, live web apps (RPGlitch). | Cross-origin sandboxed iframe; already bridged to Antigravity via Companion Bridge (`127.0.0.1:8765`). |

### Chrome Extension vs. Antigravity Python SDK (`LiteRTAgentConfig`)

| Dimension | Chrome Extension (`Varde`) | Antigravity Python SDK (`LiteRTAgentConfig`) |
| :-- | :-- | :-- |
| **Model & Context** | Chrome's built-in Gemma 4 (E2B/E4B), **9,216-token** cap | **Gemma 4 26B A4B** (MoE, ~4B active params), **65K KV cache** (40,960-token auto-compaction), KV prefix caching |
| **Windows Speed** | Browser-throttled | **NVIDIA TensorRT-RTX** (`backend="npu"`) + **MTP speculative decoding** (~3x decode + 1.2–1.45x MTP on RTX 30+ 16 GB VRAM) |
| **Tooling & Access** | Authenticated tabs, DOM selection, `WebMCP`, zero-install Task APIs | Direct filesystem, shell, MCP servers, `from_file()` vision, thought streaming, Python orchestration |
| **Bridge Overhead** | Needs localhost sidecar + extension messaging | **Native in-process** (`pip install google-antigravity litert-lm`) |

**Conditional Boundary**: Keep **Varde** as the zero-setup _browser_ cockpit (and only bridge it to Antigravity when Gemini needs live authenticated tabs or `WebMCP`). Use a **Python CLI on the Antigravity SDK** for heavy local **Antigravity ↔ Gemini ↔ Gemma** coding, QA, and multi-agent loops.

---

## 2. Five High-Synergy Architecture Patterns

### Pattern 1: Hybrid Cloud-Architect + On-Device Swarm

_Adapted from [`antigravity-hybrid-orchestrator`](https://github.com/google-gemma/cookbook/tree/main/apps/antigravity-hybrid-orchestrator)._

1. Send **only AST/contract skeletons** (`imports`, `globals`, `defs`, `README.md` / `graph-it` edges — ~150 tokens, zero function bodies or secrets) to **Gemini**.
2. Gemini returns a locked `{ role, strategy, invariant }` JSON blueprint and goes **`IDLE`**.
3. Local **Gemma 4 26B A4B** (`LiteRTAgentConfig`) runs **Builder A (`minimal`)** vs. **Builder B (`defensive`)** → **Blind Critic** (shuffled, unlabelled) → runs the repo's test suite (`npm run verify` / `npm run check`) in a loop until green.

- **Fit**: `prune-execute` cleanups, Svelte 5 migrations, and RPGlitch unit-test-gated refactors at \$0 marginal cloud tokens.

### Pattern 2: Single-Model Multi-Agent `PASS` Gating

_Adapted from [`Gembassy`](https://github.com/google-gemma/gembassy)._

- Load **one** Gemma 4 checkpoint in memory and cycle N specialist system prompts through a shared conversation where each persona sees _only its own data slice_ and outputs `PASS` when silent, while plain deterministic code mutates state.
- **Fit**:
  - **Offline RPGlitch Stress-Tester**: Local CLI harness running 50 turns of `PASS`-gated NPCs against real `src/simulation/` physics and `detoxicon` to catch state drift before Perchance deploys.
  - **Local Goldfish Council**: Parallel EGM review personas sharing one loaded Gemma 4 26B A4B instance with `PASS` gating to suppress fabricated nitpicks.

### Pattern 3: WebMCP (`document.modelContext`) as Universal Bus

- Register typed `document.modelContext` tools on RPGlitch / Perchance pages (e.g., `get_world_state`, `inspect_cast`, `check_memory_sieve`, `dry_run_turn`, `inspect_prompt_envelope`, plus Perchance `generate_image` / `generate_text` wrappers).
- **Dual-Consumer Payoff**: Works immediately _today_ in **Varde** (local Gemma 4 QA right beside the live Perchance tab with fail-closed confirmation and `spotlightUntrusted`), and automatically becomes an **Antigravity MCP tool** once Pattern 4's sidecar is connected.

### Pattern 4: Varde ↔ Antigravity Bidirectional Bridge

- **Antigravity → Varde (MCP)**: Expose Varde's headless `search_memory`, `read_tabs(mode="chunks"|"digest")`, `extractTextFromBlob` OCR, and `invoke_webmcp` over a localhost sidecar (`127.0.0.1`) so Gemini queries live authenticated tabs via Gemma's \$0 edge compression.
- **Varde → Antigravity**: One-click **"Escalate to Antigravity"** calls `ConversationService` (`CreateConversation`) with pre-compacted chat summary, tab chunks, or OCR snips attached; **"Pin to Dev DB"** distills open tabs into `developer-database` at zero frontier cost.

### Pattern 5: Local Multimodal Memory & \$0 Visual QA

- **[EmbeddingGemma 2](https://gemma.ai/models/embeddinggemma/model-card-v2/)** (740M full, **440M** text+vision with `audio_config: None`, **270M** text+code): Unifies text, code (78.68 MTEB Code), images, video, and audio into 768d vectors with **256d Matryoshka (MRL)** truncation (L2 re-normalized), task prefixes (`CodeRetrieval`, `SearchQuery`, `FactChecking`, `Clustering`), and `bfloat16`/`float32` precision (avoid `float16` NaNs). Enables offline search across repos + UI screenshots + Perchance portraits.
- **Visual QA Gate**: `LiteRTAgentConfig` (`from_file("screenshot.png")`) audits `perchance_snapshot` captures against `DESIGN.md` locally, escalating to Gemini only on real visual regressions.
- **Skill Sync**: `npx skills add google-gemma/gemma-skills --skill gemma-dev --global` keeps Antigravity current on Gemma 4 QAT checkpoints, MTP assistant repos, and EmbeddingGemma 2 prefixes.

---

## 3. System One Decisions API (`window.DecisionModel`) & `memory-retrieval.md` Boundary

Chrome's proposed **[Decisions API](https://github.com/explainers-by-googlers/decisions-api)** (`window.DecisionModel`) skips autoregressive text generation and evaluates `boolean`, `choice`, and `score` questions in a **single forward pass** with schema-guaranteed labels and calibrated `confidence` scores (demonstrated in [GoogleChromeLabs/web-ai-demos](https://github.com/GoogleChromeLabs/web-ai-demos) `wikipedia-spam-detector` via `built-in-ai-task-apis-polyfills`).

| Target App | `DecisionModel` Fit & Boundary |
| :-- | :-- |
| **Varde (`gemma-sidebar`)** | **High Fit**. Extensions are outside cross-origin iframe blocks. Ideal for Varde's deferred **Pre-Turn Intent Router** (`direct_chat` / `tab_manage` / `multi_tab_research` / `webmcp_action`, mirroring `Jev × WebMCP`), **OCR Photo Gate**, **Reflex Bar**, and **Factual-Drift Check**—testable today via `built-in-ai-task-apis-polyfills` (`open-jev` / `laya-LiteRT`). |
| **RPGlitch (Perchance iframe)** | **Blocked for Native API; Keep Retrieval on `memory-retrieval.md`**. Native `window.DecisionModel` reuses the `"language-model"` Permissions Policy, which Perchance's cross-origin iframe omits. Keep RPGlitch memory retrieval on [memory-retrieval.md](./memory-retrieval.md)'s progressive **Tier 0 (`< 2 ms` BM25 + `@ENTITY_ID` + Caretaker tags + Gated RRF `k=15` + 1-hop causal edges) → Tier 1 (`Supabase/gte-small` q8 WASM) → opt-in Tier 2 (`EmbeddingGemma 2` WebGPU)** stack. Only a tiny WASM ONNX `open-jev` model could fit `< 100 ms` turn-time UI routing if ever needed. |

---

## 4. Candidate Next Experiments (Standalone Slices)

1. **RPGlitch — Tier 0 Memory Retrieval**: Implement the zero-dependency `< 2 ms` baseline from [memory-retrieval.md](./memory-retrieval.md) (BM25 + `@ENTITY_ID` + Caretaker thematic tags + Signal-Gated RRF `k=15` + 1-hop causal edges).
2. **Varde — System One `DecisionModel` Router**: Wire `built-in-ai-task-apis-polyfills` (`open-jev`) into `gemma-sidebar` for the Pre-Turn Intent Router + Reflex Bar and benchmark against direct Gemma 4 tool selection.
3. **Antigravity SDK — Local Gemma 4 Hybrid CLI**: Prototype a `google-antigravity` + `LiteRTAgentConfig` script (Gemini AST blueprint → local Gemma 4 patch + test loop) to benchmark local hardware speed.

---

## 5. References

- **Local Vault & Backlog**: [memory-retrieval.md](./memory-retrieval.md), `gemma-sidebar/BACKLOG.md`
- **Antigravity & Gemma**: [Antigravity SDK Local Models](https://antigravity.google/docs/sdk/local-models/), [Gemma Get Started](https://gemma.ai/get-started/), [gemma-dev SKILL.md](https://github.com/google-gemma/gemma-skills/blob/main/skills/gemma-dev/SKILL.md)
- **Hybrid & Multi-Agent Cookbooks**: [antigravity-hybrid-orchestrator](https://github.com/google-gemma/cookbook/tree/main/apps/antigravity-hybrid-orchestrator), [Gembassy](https://github.com/google-gemma/gembassy)
- **Embeddings & System One Web AI**: [EmbeddingGemma 2 Model Card](https://gemma.ai/models/embeddinggemma/model-card-v2/), [Decisions API Explainer](https://github.com/explainers-by-googlers/decisions-api), [GoogleChromeLabs/web-ai-demos](https://github.com/GoogleChromeLabs/web-ai-demos)
