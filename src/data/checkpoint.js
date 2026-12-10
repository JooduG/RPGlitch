/**
 * src/data/checkpoint.js
 * ============================================================================
 * 💾 ROUND CHECKPOINT — in-flight round survival across reloads
 * ============================================================================
 *
 * Remembers only the in-memory round counter so a reload during an in-flight
 * turn doesn't walk the round back. Everything else is derived from durable
 * state: the active story pointer lives in `kv_settings` (db.js) and the
 * round lives on the story row — so this stash carries no story id, no phase,
 * and no cross-storage fallbacks. RAM first, `sessionStorage` second.
 * Pure, no runes, no upward imports.
 * ============================================================================
 */

/** Storage key for the round checkpoint in sessionStorage. */
const ROUND_CHECKPOINT_KEY = "rpglitch.round_checkpoint";

/** @type {number | null} */
let _in_memory_round = null;

/**
 * Stashes the current round; applied on next sync only when it runs ahead of
 * the persisted story row (i.e. a turn was in-flight during reload).
 * @param {number | null | undefined} round
 */
export function save_round_checkpoint(round) {
  const value = Number(round);
  if (!Number.isFinite(value)) return;
  _in_memory_round = value;
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.setItem(ROUND_CHECKPOINT_KEY, String(value));
    }
  } catch {
    /* Storage disabled or restricted sandbox — RAM copy still applies this session */
  }
}

/**
 * Reads the stashed round, or null when absent or corrupt.
 * @returns {number | null}
 */
export function load_round_checkpoint() {
  if (_in_memory_round != null) return _in_memory_round;
  try {
    const raw = typeof window !== "undefined" ? window.sessionStorage?.getItem(ROUND_CHECKPOINT_KEY) : null;
    if (raw == null || raw === "") return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * Clears the stashed round after a successful session restoration.
 */
export function clear_round_checkpoint() {
  _in_memory_round = null;
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.removeItem(ROUND_CHECKPOINT_KEY);
    }
  } catch {
    /* Storage removal error */
  }
}
