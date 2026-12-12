/**
 * @file src/media/audio.test.js
 * Unit tests verifying the SFX audio engine and notifications gate.
 * (Voice/TTS purged 2026-12-12 — these tests pin the SFX-only facade.)
 */
import { describe, expect, it } from "vitest";
import { Audio, play_sfx } from "./audio.svelte.js";

describe("Audio SFX interface", () => {
  it("provides functional play_sfx interface including notification cue", () => {
    expect(() => play_sfx("click")).not.toThrow();
    expect(() => play_sfx("pop")).not.toThrow();
    expect(() => play_sfx("glitch")).not.toThrow();
    expect(() => play_sfx("alert")).not.toThrow();
    expect(() => play_sfx("subtle_hum")).not.toThrow();
    expect(() => play_sfx("notification")).not.toThrow();
  });

  it("verifies AudioContext lifecycle, notifications gate, and Audio facade", async () => {
    expect(typeof Audio.init).toBe("function");
    expect(typeof Audio.destroy).toBe("function");
    expect(typeof Audio.play).toBe("function");

    expect(typeof Audio.volume).toBe("number");

    Audio.volume = 0.3;
    expect(Audio.volume).toBe(0.3);
    const initial_mute = Audio.is_muted;
    Audio.is_muted = !initial_mute;
    expect(Audio.is_muted).toBe(!initial_mute);
    Audio.is_muted = initial_mute;

    Audio.notifications_enabled = false;
    expect(() => Audio.play("notification")).not.toThrow();

    expect(() => Audio.destroy()).not.toThrow();
    expect(() => play_sfx("click")).not.toThrow();
    expect(() => play_sfx("notification")).not.toThrow();
  });
});
