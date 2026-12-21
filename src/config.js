/**
 * @file src/config.js
 * ⚙️ RPGlitch Sovereign System Configuration & Subsystem Domain Agreements
 *
 * Promoted configuration surface providing canonical scales, physical boundaries,
 * and cross-module subsystem agreements across @engine, @data, @definitions,
 * @media, @utils, and @ui.
 * Follows P4 Pre-Beta Purity: zero backwards compatibility layers, zero magic numbers.
 */

// [SECTION 1: PLATFORM TIME & PATIENCE - no dependencies]

/**
 * Standard latency tiers (ms) for network probes, timeouts, and watchdog evaluation.
 */
export const TIMING_MS = Object.freeze({
  INTERACTION: 5000, // 5,000ms (5s): UI undo-delete toast window and background task preemption wait
  STEP: 30000, // 30,000ms (30s): Standard circuit breaker recovery probe timeout and prompt build vector budget
  CEILING: 120000, // 120,000ms (2m): Hard timeout for text-to-image neural diffusion synthesis
});

/**
 * Standard patience policy: retry counts, circuit breaker trip/heal thresholds.
 */
export const PATIENCE_POLICY = Object.freeze({
  SOFT_LIMIT: 2, // 2 strikes/attempts: consecutive successful probes required to heal circuit breaker
  HARD_LIMIT: 3, // 3 strikes/attempts: max retry attempts, failure trip threshold, max concurrent probes
});

/**
 * Priority tiers for the single-flight LLM request gate.
 */
export const LLM_PRIORITY = Object.freeze({ FOREGROUND: 10, BACKGROUND: 1 });

// [SECTION 2: CANONICAL DOMAIN HOMES - every number and shared vocabulary lives here exactly once]

/** Canonical string-length thresholds across simulation, ingestion, and bracketed fields. */
export const LENGTH_THRESHOLDS = Object.freeze({
  HANDLE_MIN: 2, // Min canonical @HANDLE length
  HANDLE_MAX: 36, // Max canonical @HANDLE length
  COMPACT: 200, // Physical & agenda baseline floor
  MEDIUM: 300, // Psychological & past memory floor
  EXPANSIVE: 500, // Core personality floor & expansive input cadence (>= 500)
  FIELD_CAP: 2000, // Max character length cap for a single merged tagged-field string
  INGESTION: 8000, // Ingestion extraction & readable truncation ceiling
});

/** Emotional weight multipliers and defaults for episodic memory retrieval and brackets. */
export const EMOTIONAL_WEIGHT = Object.freeze({
  DEFAULT_WEIGHT: 5, // Default bracketed entry weight when no explicit `w:` flag is present
});

/** Prompt context budget: Perchance window, safety margin, and the never-consolidated round floor. */
export const CONTEXT_BUDGET = Object.freeze({
  FALLBACK_MAX: 8192, // Context window in tokens when Perchance's idealMaxContextTokens is unavailable
  IDEAL_MAX_MULTIPLIER: 0.85, // Safety margin applied to the whole context window
  MIN_RECENT_ROUNDS: 3, // Newest rounds Caretaker never consolidates; always in <RECENT> and editable
  CARETAKER_HISTORY_TOKENS: 1500, // Token budget for consolidatable (non-context) Caretaker rows, oldest-first; bounds the <RECENT> backlog so a stalled cursor can't spiral the prompt past the context window
  MAX_BATCH_ROUNDS: 16, // Oldest-first FIFO cap on eligible Caretaker rounds per consolidation pass
  CHARS_PER_TOKEN: 3.35, // Token estimate when Perchance's tokenizer is unavailable
});

const IMAGE_RESOLUTIONS = Object.freeze({
  landscape: Object.freeze({ width: 768, height: 512 }),
  portrait: Object.freeze({ width: 512, height: 768 }),
  square: Object.freeze({ width: 768, height: 768 }),
  small_square: Object.freeze({ width: 512, height: 512 }),
});

/**
 * Single home for image tuning, resolutions, trigger cadence, and upload bounds.
 */
export const IMAGE_POLICY = Object.freeze({
  RESOLUTIONS: Object.freeze({
    ...IMAGE_RESOLUTIONS,
    fractal: IMAGE_RESOLUTIONS.landscape,
    character: IMAGE_RESOLUTIONS.portrait,
    story: IMAGE_RESOLUTIONS.landscape,
  }),
  UPLOAD: Object.freeze({
    MAX_IMAGE_SIZE_BYTES: 25 * 1024 * 1024, // 25 MB default maximum permissible image upload size
    ALLOWED_IMAGE_MIME_TYPES: Object.freeze(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]),
  }),
});

/** Canonical entity roles mapped to their accepted raw/subrole aliases. */
export const ROLES = Object.freeze({
  user: Object.freeze(["user", "user_persona"]),
  ai: Object.freeze(["ai", "ai_character", "model", "assistant"]),
  fractal: Object.freeze(["fractal", "prologue", "epilogue", "narrator"]),
  system: Object.freeze(["system", "telemetry"]),
});
