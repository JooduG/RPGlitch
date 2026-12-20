/**
 * @file src/media/audio.svelte.js
 * 🔊 SENSORY CORTEX - PROCEDURAL AUDIO SYNTHESIZER
 *
 * Pure Web Audio procedural SFX synthesizer and lazy AudioContext management.
 */

// [SECTION 1: HARDWARE AUDIOCONTEXT & MASTER GAIN]

/** @type {AudioContext | null} */
let shared_audio_context = null;
/** @type {GainNode | null} */
let master_gain_node = null;
let current_master_volume = 1.0;
// Silent boot: SFX stay off until the user unmutes (Console mute toggle clears this).
let is_muted = $state(true);

const DEFAULT_NOTIFICATION_SOUND = "https://user.uploads.dev/file/50dc061d6ed6439719d283d042e9c172.wav";
/** @type {AudioBuffer | null} */
let cached_notification_buffer = null;
/** @type {Promise<AudioBuffer | null> | null} */
let pending_notification_fetch = null;
let notification_fetch_failed_until = 0;

/**
 * Lazily initializes and returns the shared hardware AudioContext.
 * @returns {AudioContext | null}
 */
function get_audio_context() {
  if (shared_audio_context) return shared_audio_context;
  if (typeof window === "undefined") return null;

  const AudioContextConstructor = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
  if (!AudioContextConstructor) return null;

  shared_audio_context = new AudioContextConstructor();
  master_gain_node = shared_audio_context.createGain();
  master_gain_node.gain.setValueAtTime(is_muted ? 0 : current_master_volume, shared_audio_context.currentTime);
  master_gain_node.connect(shared_audio_context.destination);
  return shared_audio_context;
}

async function init_audio_on_gesture() {
  const context = get_audio_context();
  if (context && context.state === "suspended") {
    // resume() stays pending until the first user gesture in autoplay-blocked
    // contexts (and boot awaits this fn). Race it against a timeout so no
    // caller - boot included - can hang forever on a black page. The pending
    // resume still fulfills on first gesture; unlock listeners below re-run it.
    const resume_attempt = context.resume();
    resume_attempt.catch(() => {
      /* Blocked by browser until gesture */
    });
    await Promise.race([resume_attempt, new Promise((resolve) => setTimeout(resolve, 1500))]);
  }
}

function close_audio_context() {
  if (shared_audio_context) {
    try {
      shared_audio_context.close();
    } catch {
      /* Safe no-op */
    }
    shared_audio_context = null;
    master_gain_node = null;
  }
}

/**
 * Sets up or updates the master gain level.
 */
function sync_master_gain() {
  if (master_gain_node && shared_audio_context) {
    master_gain_node.gain.setValueAtTime(is_muted ? 0 : current_master_volume, shared_audio_context.currentTime);
  }
}

// Auto-unlock on first user interaction if in browser
if (typeof document !== "undefined") {
  const unlock_listener = () => {
    init_audio_on_gesture();
  };
  ["click", "touchstart", "keydown"].forEach((evt) => document.addEventListener(evt, unlock_listener, { once: true }));
}

// [SECTION 2: PROCEDURAL SFX SYNTHESIS]

/**
 * Plays a procedurally synthesized sound effect.
 * Cleans up all nodes upon playback termination to prevent memory leaks.
 * @param {"click" | "pop" | "glitch" | "alert" | "subtle_hum" | string} type
 * @param {Object} [options={}]
 * @param {number} [options.volume=1.0]
 */
export function play_sfx(type, options = {}) {
  const context = get_audio_context();
  const master_gain = master_gain_node;
  if (!context || !master_gain || is_muted || typeof context.createOscillator !== "function") return;

  const volume = Math.max(0, Math.min(1, Number(options.volume ?? 1.0)));

  if (context.state === "closed") return;

  if (context.state === "suspended") {
    // Trigger gesture-resume without queuing suspended SFX bursts.
    if (typeof context.resume === "function") context.resume().catch(() => {});
    return;
  }

  if (type === "notification") {
    play_notification_cue(context, master_gain, volume);
  }
}
function cleanup_audio_nodes(source, gain) {
  if (source) {
    source.onended = null;
    try {
      source.disconnect();
    } catch (_err) {
      // Disconnect failure safe ignore
    }
  }
  if (gain) {
    try {
      gain.disconnect();
    } catch (_err) {
      // Disconnect failure safe ignore
    }
  }
}

function play_tone_cue(context, sfx_gain, now, { wave, frequencies, peak_gain, duration, attack_end = null }) {
  const osc = context.createOscillator();
  osc.type = wave;
  frequencies.forEach(([freq, offset, mode]) => {
    if (mode === "exp") osc.frequency.exponentialRampToValueAtTime(freq, now + offset);
    else osc.frequency.setValueAtTime(freq, now + offset);
  });
  if (attack_end !== null) {
    sfx_gain.gain.setValueAtTime(0.001, now);
    sfx_gain.gain.linearRampToValueAtTime(peak_gain, now + attack_end);
  } else {
    sfx_gain.gain.setValueAtTime(peak_gain, now);
  }
  sfx_gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(sfx_gain);
  osc.onended = () => cleanup_audio_nodes(osc, sfx_gain);
  osc.start(now);
  osc.stop(now + duration);
}

function play_notification_cue(context, master_gain, volume) {
  const play_buffer = (buffer) => {
    if (is_muted || context.state === "closed") return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, context.currentTime);
    source.connect(gain);
    gain.connect(master_gain);
    source.onended = () => cleanup_audio_nodes(source, gain);
    source.start(context.currentTime);
  };

  const play_procedural_fallback = () => {
    if (is_muted || context.state === "closed") return;
    const gain = context.createGain();
    gain.connect(master_gain);
    play_tone_cue(context, gain, context.currentTime, {
      wave: "sine",
      frequencies: [
        [587.33, 0, "set"],
        [880, 0.06, "set"],
      ],
      peak_gain: volume * 0.25,
      duration: 0.16,
    });
  };

  if (cached_notification_buffer) {
    play_buffer(cached_notification_buffer);
    return;
  }
  if (typeof fetch !== "function" || typeof context.decodeAudioData !== "function" || Date.now() < notification_fetch_failed_until) {
    play_procedural_fallback();
    return;
  }
  if (!pending_notification_fetch) {
    pending_notification_fetch = fetch(DEFAULT_NOTIFICATION_SOUND)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((buf) => (context.state === "closed" ? null : context.decodeAudioData(buf)))
      .then((decoded) => {
        if (decoded) cached_notification_buffer = decoded;
        return decoded;
      })
      .catch(() => {
        notification_fetch_failed_until = Date.now() + 60_000;
        return null;
      })
      .finally(() => {
        pending_notification_fetch = null;
      });
  }
  pending_notification_fetch.then((decoded) => {
    if (context.state === "closed") return;
    if (decoded) play_buffer(decoded);
    else play_procedural_fallback();
  });
}

// [SECTION 3: AUDIO SINGLETON FACADE]

class AudioEngine {
  notifications_enabled = $state(false);
  #volume_value = $state(1.0);

  get volume() {
    return this.#volume_value;
  }

  set volume(vol) {
    this.#volume_value = Math.max(0, Math.min(1, Number(vol)));
    current_master_volume = this.#volume_value;
    sync_master_gain();
  }

  get is_muted() {
    return is_muted;
  }

  set is_muted(val) {
    is_muted = Boolean(val);
    sync_master_gain();
  }

  play(sound_key) {
    if (sound_key === "notification" && !this.notifications_enabled) return;
    play_sfx(sound_key);
  }

  async init() {
    await init_audio_on_gesture();
  }

  destroy() {
    close_audio_context();
  }
}

export const Audio = new AudioEngine();
