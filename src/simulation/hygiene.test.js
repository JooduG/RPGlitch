import { describe, expect, it } from "vitest";
import { analyze_session_hygiene } from "./hygiene.js";

describe("analyze_session_hygiene", () => {
  const entities = {
    AI: { name: "Lyra Vance", handle: "LYRA" },
    USER: { name: "Kaelen", handle: "KAEL" },
    FRACTAL: {
      name: "Obsidian Spire",
      handle: "SPIRE",
      eternal_physical: "[ARCHITECTURE: basalt arches | show]",
      present_physical: "[WEATHER: Ashfall | show]",
      eternal_non_physical: "[THEME: clockwork | hide]",
    },
  };

  it("returns empty cue when narrator prose is clean", () => {
    const history = [
      { role: "user", text: "I open the heavy iron door and step inside." },
      { role: "ai", text: "Rain drums against the glass. She turns toward the hearth, resting a hand on the mantle." },
    ];
    const { cue } = analyze_session_hygiene({ history, entities });
    expect(cue).toBe("");
  });

  it("ignores user and fractal turns and strips double-quoted dialogue", () => {
    const history = [
      { role: "user", text: "lantern lantern lantern lantern" },
      { role: "fractal", text: "lantern lantern lantern lantern" },
      { role: "ai", text: '"Lantern, lantern, lantern!" she laughs.' },
      { role: "ai", text: '"Lantern, lantern, lantern!" she repeats.' },
      { role: "ai", text: '"Lantern, lantern, lantern!" she whispers.' },
    ];
    const { cue } = analyze_session_hygiene({ history, entities });
    expect(cue).toBe("");
  });

  it("whitelists Fractal setting vocabulary and newest user turn words", () => {
    const history = [
      { role: "user", text: "I inspect the copper compass carefully." },
      { role: "ai", text: "Basalt arches loom while clockwork hums and the compass spins." },
      { role: "ai", text: "Basalt arches echo with clockwork as the compass settles." },
      { role: "ai", text: "Basalt arches frame the clockwork beside the compass." },
    ];
    const { cue } = analyze_session_hygiene({ history, entities });
    expect(cue).toBe("");
  });

  it("fires opener streak from Turn 1 while gating word/bigram repetition to >= 3 AI turns", () => {
    const two_turns = [
      { role: "ai", text: "Shadowed hallways stretch ahead. Shadowed alcoves hide." },
      { role: "ai", text: "Shadowed pillars rise. Shadowed arches curve." },
    ];
    expect(analyze_session_hygiene({ history: two_turns, entities }).cue).toBe("");

    const streak_turn = [{ role: "ai", text: "She steps forward. She glances left. She draws her blade." }];
    const res = analyze_session_hygiene({ history: streak_turn, entities });
    expect(res.cue).toContain('starting consecutive sentences with "she"');
  });

  it("detects cross-turn narrator word/bigram repetition when >= 3 AI turns exist", () => {
    const history = [
      { role: "ai", text: "A crimson velvet curtain sways." },
      { role: "ai", text: "The crimson velvet drapes ripple." },
      { role: "ai", text: "Beneath crimson velvet shadows gather." },
    ];
    const { cue } = analyze_session_hygiene({ history, entities });
    expect(cue).toContain("crimson");
    expect(cue).toContain("crimson velvet");
  });

  it("detects stock syntax patterns outside quotes", () => {
    const history = [
      { role: "ai", text: "It wasn't fear, it was relief. The blade — sharp and cold — rested." },
      { role: "ai", text: "It isn't anger, it is resolve. The wind — brisk and dry — howled." },
    ];
    const { cue } = analyze_session_hygiene({ history, entities });
    expect(cue).toContain("'not X, but Y' framing");
    expect(cue).toContain("spaced em-dashes");
  });

  it("applies 25-word user floor for adaptive length-balloon guard", () => {
    const short_user = [{ role: "user", text: "I nod." }];
    const medium_ai = [{ role: "ai", text: Array.from({ length: 200 }, () => "word").join(" ") }];
    expect(analyze_session_hygiene({ history: [...short_user, ...medium_ai], entities }).telemetry.length_balloon_tripped).toBe(false);

    const long_user = [{ role: "user", text: Array.from({ length: 30 }, () => "word").join(" ") }];
    expect(analyze_session_hygiene({ history: [...long_user, ...medium_ai], entities }).telemetry.length_balloon_tripped).toBe(true);
  });

  it('raises the "i" opener-streak threshold to >= 4 in 1st-person POV', () => {
    const first_pov = { ...entities, AI: { ...entities.AI, pov: "first" } };
    const three_i = [{ role: "ai", text: "I step inside. I glance around. I exhale slowly." }];
    expect(analyze_session_hygiene({ history: three_i, entities: first_pov }).cue).toBe("");

    const four_i = [{ role: "ai", text: "I step inside. I glance around. I exhale slowly. I draw my coat." }];
    expect(analyze_session_hygiene({ history: four_i, entities: first_pov }).cue).toContain('starting consecutive sentences with "i"');
  });
});
