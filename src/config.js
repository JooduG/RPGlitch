// src/config.js

export const TIMING_MS = {
  STEP: 30_000, // Circuit breaker probe & prompt vector budget
  CEILING: 120_000, // Hard timeout for image generation
};

export const PATIENCE_POLICY = {
  SOFT_LIMIT: 2, // Consecutive successes to heal circuit breaker
  HARD_LIMIT: 3, // Max retries, trip threshold, max concurrent probes
};

export const LENGTH_THRESHOLDS = { HANDLE_MIN: 2, HANDLE_MAX: 36, COMPACT: 200, MEDIUM: 300, EXPANSIVE: 500, FIELD_CAP: 2000, INGESTION: 8000 };

export const EMOTIONAL_WEIGHT = { DEFAULT_WEIGHT: 5 };

export const CONTEXT_BUDGET = {
  FALLBACK_MAX: 8192,
  IDEAL_MAX_MULTIPLIER: 0.85,
  MIN_RECENT_ROUNDS: 3,
  CARETAKER_HISTORY_TOKENS: 1500,
  MAX_BATCH_ROUNDS: 16,
  CHARS_PER_TOKEN: 3.35,
};

const LANDSCAPE = { width: 768, height: 512 };
const PORTRAIT = { width: 512, height: 768 };

export const IMAGE_POLICY = {
  RESOLUTIONS: {
    landscape: LANDSCAPE,
    portrait: PORTRAIT,
    square: { width: 768, height: 768 },
    small_square: { width: 512, height: 512 },
    fractal: LANDSCAPE,
    character: PORTRAIT,
    story: LANDSCAPE,
  },
  UPLOAD: { MAX_IMAGE_SIZE_BYTES: 25 * 1024 * 1024, ALLOWED_IMAGE_MIME_TYPES: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"] },
};

export const ROLES = {
  user: ["user", "user_persona"],
  ai: ["ai", "ai_character", "model", "assistant"],
  fractal: ["fractal", "prologue", "epilogue", "narrator"],
  system: ["system", "telemetry"],
};
