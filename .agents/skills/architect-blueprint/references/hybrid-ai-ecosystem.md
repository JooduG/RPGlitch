# Hybrid AI Ecosystem: Antigravity ↔ Gemini ↔ Gemma ↔ Perchance

> **Status:** Non-canon exploratory architecture synthesis & Conceptual Reference. Captures cross-workspace integration patterns across **RPGlitch**, a companion browser extension (**Varde**), **Antigravity**, and **Perchance**.

---

## 1. 4-Node Compute & Capability Topology

Rather than treating these tools as competing chat interfaces, each node occupies a distinct tier with non-overlapping strengths:

| Node | Unique Superpower | Hard Constraint |
| :-- | :-- | :-- |
| **Gemma 4 + Chrome Built-in AI (`Varde`)** | Lives inside authenticated Chrome sessions; \$0 local summarization, translation, open-tab semantic search, OCR, and `WebMCP`. | 9,216-token Chrome `LanguageModel` quota; no filesystem/shell; crash-breaker risk. |
| **Gemini (via Antigravity)** | Frontier reasoning, multi-step architecture, codebase/shell/terminal access, subagents, and persistent L3 memory. | Consumes frontier quota; blind to live authenticated browser tabs unless bridged. |
| **Antigravity (Hub & Python SDK)** | Local MCP host, `ConversationService` HTTP API, `google-antigravity` Python SDK (`LiteRTAgentConfig`, `LocalOpenAIAgentConfig`), and background automations. | Requires edge bridges to reach live browser/iframe sandboxes. |
| **Perchance** | Free cloud text + image diffusion, realtime multiplayer state, CDN hosting, live sandboxed web apps. | Cross-origin sandboxed iframe; bridged locally for live preview sync. |

### Chrome Extension vs. Antigravity Python SDK (`LiteRTAgentConfig`)

| Dimension | Chrome Extension (`Varde`) | Antigravity Python SDK (`LiteRTAgentConfig`) |
| :-- | :-- | :-- |
| **Model & Context** | Chrome's built-in Gemma 4 (E2B/E4B), **9,216-token** cap | **Gemma 4 26B A4B** (MoE, ~4B active params), **65K KV cache** (40,960-token auto-compaction), KV prefix caching |
| **Windows Speed** | Browser-throttled | **NVIDIA TensorRT-RTX** (`backend="npu"`) + **MTP speculative decoding** (~3x decode + 1.2–1.45x MTP on RTX 30+ 16 GB VRAM) |
| **Tooling & Access** | Authenticated tabs, DOM selection, `WebMCP`, zero-install Task APIs | Direct filesystem, shell, MCP servers, `from_file()` vision, thought streaming, Python orchestration |
| **Bridge Overhead** | Needs localhost sidecar + extension messaging | **Native in-process** (`pip install google-antigravity litert-lm`) |

**Conditional Boundary**: Keep **Varde** as the zero-setup _browser_ cockpit (bridging it to Antigravity only when Gemini needs live authenticated tabs or `WebMCP`). Use a **Python CLI on the Antigravity SDK** for heavy local **Antigravity ↔ Gemini ↔ Gemma** coding, QA, and multi-agent loops.

---

## 2. Five High-Synergy Architecture Patterns

### Pattern 1: Hybrid Cloud-Architect + On-Device Swarm

_Adapted from [`antigravity-hybrid-orchestrator`](https://github.com/google-gemma/cookbook/tree/main/apps/antigravity-hybrid-orchestrator)._

1. Send **only AST/contract skeletons** (`imports`, `globals`, `defs`, architectural edges — ~150 tokens, zero function bodies or secrets) to **Gemini**.
2. Gemini returns a locked `{ role, strategy, invariant }` JSON blueprint and goes **`IDLE`**.
3. Local **Gemma 4 26B A4B** (`LiteRTAgentConfig`) runs **Builder A (`minimal`)** vs. **Builder B (`defensive`)** → **Blind Critic** (shuffled, unlabelled) → runs the repo's verification suite in a loop until green.

- **Fit**: Mechanical cleanups, framework migrations, and unit-test-gated refactors at \$0 marginal cloud tokens.

### Pattern 2: Single-Model Multi-Agent `PASS` Gating

_Adapted from [`Gembassy`](https://github.com/google-gemma/gembassy)._

- Load **one** Gemma 4 checkpoint in memory and cycle N specialist system prompts through a shared conversation where each persona sees _only its own data slice_ and outputs `PASS` when silent, while deterministic code mutates state.
- **Fit**:
  - **Offline Narrative Stress-Tester**: Local CLI harness running 50 turns of `PASS`-gated NPCs against live simulation physics to catch state drift before deployment.
  - **Local Goldfish Council**: Parallel review personas sharing one loaded Gemma 4 26B A4B instance with `PASS` gating to suppress fabricated nitpicks.

### Pattern 3: WebMCP (`document.modelContext`) as Universal Bus

- Register typed `document.modelContext` tools on live web app pages (e.g., world-state inspection, entity listing, memory-sieve checks, dry-run turns, prompt-envelope inspection).
- **Dual-Consumer Payoff**: Works immediately inside **Varde** (local Gemma 4 QA beside the live tab with fail-closed confirmation), and becomes an **Antigravity MCP tool** once Pattern 4's sidecar is connected.

### Pattern 4: Varde ↔ Antigravity Bidirectional Bridge

- **Antigravity → Varde (MCP)**: Expose Varde's headless memory search, tab reading, OCR, and `invoke_webmcp` over a localhost sidecar so Gemini queries live authenticated tabs via Gemma's \$0 edge compression.
- **Varde → Antigravity**: One-click **"Escalate to Antigravity"** creates a conversation with pre-compacted chat summary, tab chunks, or OCR snips attached; **"Pin to Dev DB"** distills open tabs into persistent archive memory at zero frontier cost.

### Pattern 5: Local Multimodal Memory & \$0 Visual QA

- **[EmbeddingGemma 2](https://gemma.ai/models/embeddinggemma/model-card-v2/)** (740M full, **440M** text+vision, **270M** text+code): Unifies text, code, images, video, and audio into 768d vectors with **256d Matryoshka (MRL)** truncation (L2 re-normalized), task prefixes (`CodeRetrieval`, `SearchQuery`, `FactChecking`, `Clustering`), and `bfloat16`/`float32` precision (avoid `float16` NaNs). Enables offline search across repos, screenshots, and generated portraits.
- **Visual QA Gate**: `LiteRTAgentConfig` (`from_file("screenshot.png")`) audits live preview captures against the design spec locally, escalating to Gemini only on real visual regressions.
- **Skill Sync**: `npx skills add google-gemma/gemma-skills --skill gemma-dev --global` keeps local tooling current on Gemma 4 checkpoints, MTP assistants, and EmbeddingGemma 2 prefixes.

---

## 3. System One Decisions API (`window.DecisionModel`)

Chrome's proposed **[Decisions API](https://github.com/explainers-by-googlers/decisions-api)** (`window.DecisionModel`) skips autoregressive text generation and evaluates `boolean`, `choice`, and `score` questions in a **single forward pass** with schema-guaranteed labels and calibrated `confidence` scores (demonstrated in [GoogleChromeLabs/web-ai-demos](https://github.com/GoogleChromeLabs/web-ai-demos) via `built-in-ai-task-apis-polyfills`).

| Target App | `DecisionModel` Fit & Boundary |
| :-- | :-- |
| **Varde (browser extension)** | **High Fit**. Extensions bypass cross-origin iframe blocks — well-suited for pre-turn intent routing, OCR gating, reflex bars, and factual-drift checks. |
| **Sandboxed iframe web apps** | **Blocked for Native API**. Native `window.DecisionModel` reuses the `"language-model"` Permissions Policy, which cross-origin iframes omit. Keep in-app retrieval on local lexical/semantic hybrid ranking (with optional unbuilt extensions tracked in [memory-retrieval.md](./memory-retrieval.md)). |

---

## 4. Candidate Next Experiments

1. **Varde — System One `DecisionModel` Router**: Wire `built-in-ai-task-apis-polyfills` into the browser extension for pre-turn intent routing and benchmark against direct tool selection.
2. **Antigravity SDK — Local Gemma 4 Hybrid CLI**: Prototype a `google-antigravity` + `LiteRTAgentConfig` script (Gemini AST blueprint → local Gemma 4 patch + test loop) to benchmark local hardware speed.

---

## 5. References

- **Vault Notes**: [memory-retrieval.md](./memory-retrieval.md)
- **Antigravity & Gemma**: [Antigravity SDK Local Models](https://antigravity.google/docs/sdk/local-models/), [Gemma Get Started](https://gemma.ai/get-started/), [gemma-dev SKILL.md](https://github.com/google-gemma/gemma-skills/blob/main/skills/gemma-dev/SKILL.md)
- **Hybrid & Multi-Agent Cookbooks**: [antigravity-hybrid-orchestrator](https://github.com/google-gemma/cookbook/tree/main/apps/antigravity-hybrid-orchestrator), [Gembassy](https://github.com/google-gemma/gembassy)
- **Embeddings & System One Web AI**: [EmbeddingGemma 2 Model Card](https://gemma.ai/models/embeddinggemma/model-card-v2/), [Decisions API Explainer](https://github.com/explainers-by-googlers/decisions-api), [GoogleChromeLabs/web-ai-demos](https://github.com/GoogleChromeLabs/web-ai-demos)
