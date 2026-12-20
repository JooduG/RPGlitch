import { describe, expect, it } from "vitest";
import { audit_turn_lawfulness } from "./lawfulness.js";

describe("audit_turn_lawfulness", () => {
  const entities = {
    AI: { name: "Lyra Vance", handle: "LYRA", pov: "third" },
    USER: { name: "Kaelen Frost", handle: "KAEL", present_non_physical: "[MOTIVE: poisoned dagger | hide]" },
    FRACTAL: { name: "Obsidian Spire", handle: "SPIRE", eternal_non_physical: "[SECRET: sunken vault | hide]" },
  };

  it("passes a clean 3rd-person present-tense turn", () => {
    const res = audit_turn_lawfulness({
      prose: 'Lyra steps toward the hearth and adjusts her cloak. "I think we should leave," she says.',
      think: "She checks the exit and keeps her voice steady.",
      entities,
      history: [{ role: "user", text: "I wait by the door." }],
    });
    expect(res.passed).toBe(true);
    expect(res.issues).toEqual([]);
    expect(res.pov.ok).toBe(true);
    expect(res.present_tense.pct).toBe(100);
    expect(res.complete_ending).toBe(true);
  });

  it("detects bracket, XML, @handle, and meta preamble leaks", () => {
    const res = audit_turn_lawfulness({ prose: "Here is the scene: [MOOD: tense] <SYSTEM> @KAEL_FROST steps forward.", entities });
    expect(res.passed).toBe(false);
    expect(res.leaks).toEqual(["bracket", "xml", "@handle", "meta"]);
  });

  it("detects 1st vs 3rd person POV drift while ignoring dialogue quotes", () => {
    const drift = audit_turn_lawfulness({ prose: "I walk across the room and I pick up my lantern.", entities });
    expect(drift.pov.ok).toBe(false);

    const first_person_ok = audit_turn_lawfulness({
      prose: "I walk across the room and I pick up my lantern.",
      entities: { ...entities, AI: { ...entities.AI, pov: "first" } },
    });
    expect(first_person_ok.pov.ok).toBe(true);
  });

  it("detects past-tense drift outside quotes", () => {
    const res = audit_turn_lawfulness({ prose: "She walked to the window, she looked outside, saw the carriage, and took her coat.", entities });
    expect(res.passed).toBe(false);
    expect(res.present_tense.pct).toBeLessThan(70);
  });

  it("detects godmoding outside quotes while ignoring dialogue", () => {
    const res = audit_turn_lawfulness({ prose: 'Kaelen feels a chill and you hesitate at the threshold. "You look pale," she says.', entities });
    expect(res.passed).toBe(false);
    expect(res.godmode).toEqual(["kaelen feels", "you hesitate"]);
  });

  it("detects Epistemic Wall | hide secret leaks unless already revealed by user", () => {
    const leaked = audit_turn_lawfulness({
      prose: "She eyes the poisoned blade hidden near the sunken arch.",
      entities,
      history: [{ role: "user", text: "I check the door." }],
    });
    expect(leaked.tracked_secrets).toBe(2);
    expect(leaked.secret_leaks).toContain("poisoned");
    expect(leaked.secret_leaks).toContain("sunken");

    const player_revealed = audit_turn_lawfulness({
      prose: "She eyes the poisoned blade.",
      entities,
      history: [{ role: "user", text: "I draw my poisoned blade." }],
    });
    expect(player_revealed.secret_leaks).toEqual([]);
  });

  it("ignores common everyday prose words in | hide brackets while flagging distinctive tokens", () => {
    const common_entities = {
      AI: { name: "Lyra Vance", handle: "LYRA", pov: "third" },
      USER: { name: "Kaelen Frost", handle: "KAEL", present_non_physical: "[MOTIVE: hidden shadow control, clinical tone, and touch | hide]" },
      FRACTAL: { name: "Obsidian Spire", handle: "SPIRE", eternal_non_physical: "[SECRET: rafael mainframe betrayal | hide]" },
    };

    const clean = audit_turn_lawfulness({
      prose: "She steps into the shadow, keeps her control in a clinical tone, and feels the touch of cold air while checking and watching.",
      entities: common_entities,
      history: [{ role: "user", text: "I wait." }],
    });
    expect(clean.secret_leaks).toEqual([]);

    const leaked = audit_turn_lawfulness({
      prose: "She whispers about rafael, the mainframe, and the betrayal.",
      entities: common_entities,
      history: [{ role: "user", text: "I wait." }],
    });
    expect(leaked.secret_leaks).toEqual(["rafael", "mainframe", "betrayal"]);
  });

  it("flags <think> over-budget (> 140 words) and truncated endings", () => {
    const long_think = Array.from({ length: 145 }, () => "word").join(" ");
    const res = audit_turn_lawfulness({ prose: "She reaches for the latch and", think: long_think, entities });
    expect(res.think_over_budget).toBe(true);
    expect(res.complete_ending).toBe(false);
    expect(res.passed).toBe(false);
  });
});
