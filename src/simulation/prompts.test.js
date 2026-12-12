import { describe, expect, it } from "vitest";
import { compile_prompt } from "./prompts.js";

const entity = (over = {}) => ({
  id: "E1",
  handle: "HANK",
  name: "Hank",
  type: "character",
  dynamics: { chaos: 60 },
  eternal_physical: "[HEIGHT: ETERNAL_MARKER_BODY]",
  eternal_non_physical: "[CORE: ETERNAL_MARKER_MIND]",
  present_physical: "[LOCATION: PRESENT_MARKER_HERE]",
  present_non_physical: "[MOOD: PRESENT_MARKER_MOOD]",
  past: "[BURN: palm blistered] [TRADE: copper for passage]",
  future: "[OBJECTIVE: reach vault]",
  ...over,
});
const fractal = () => ({
  id: "F",
  handle: "NOVA",
  name: "Nova",
  type: "fractal",
  dynamics: {},
  eternal_physical: "[SIZE: ETERNAL_MARKER_WORLD]",
  eternal_non_physical: "",
  present_physical: "[SMELL: PRESENT_MARKER_AIR]",
  present_non_physical: "",
  past: "",
  future: "",
});
const hist = [{ id: "h1", round: 1, role: "user", origin: "Hank", text: "hello there" }];

describe("caretaker slim rendering (bug #6)", () => {
  it("drops eternals but keeps presents + key inventory", () => {
    const out = compile_prompt({
      core: "CARETAKER",
      round: 10,
      entities: { AI: entity(), USER: entity({ id: "E2", handle: "YOU" }), FRACTAL: fractal() },
      history: hist,
      task_options: { target_entity_key: "USER" },
    });
    expect(out).not.toContain("ETERNAL_MARKER_BODY");
    expect(out).not.toContain("ETERNAL_MARKER_MIND");
    expect(out).not.toContain("ETERNAL_MARKER_WORLD");
    expect(out).toContain("PRESENT_MARKER_HERE");
    expect(out).toContain("PRESENT_MARKER_AIR");
    expect(out).toContain("Existing Keys");
    expect(out).toContain("BURN");
    expect(out).toContain("TRADE");
  });

  it("keeps full eternals for CHARACTER core (no regression)", () => {
    const out = compile_prompt({
      core: "CHARACTER",
      round: 10,
      entities: { AI: entity(), USER: entity({ id: "E2" }), FRACTAL: fractal() },
      history: hist,
      task_options: {},
    });
    expect(out).toContain("ETERNAL_MARKER_BODY");
    expect(out).toContain("ETERNAL_MARKER_WORLD");
  });

  it("omits the key line when the target has no past", () => {
    const noPast = entity({ past: "" });
    const out = compile_prompt({
      core: "CARETAKER",
      round: 2,
      entities: { AI: noPast, USER: noPast },
      history: hist,
      task_options: { target_entity_key: "AI" },
    });
    expect(out).not.toContain("Existing Keys");
  });

  it("carries the disposal + promise directives (drive-3 nits)", () => {
    const out = compile_prompt({
      core: "CARETAKER",
      round: 10,
      entities: { AI: entity(), USER: entity({ id: "E2", handle: "YOU" }), FRACTAL: fractal() },
      history: hist,
      task_options: { target_entity_key: "USER" },
    });
    for (const directive of ["Consequential Trivia", "Key Reuse", "Location Currency", "No Upgrading", "Disposal Currency", "Promise Currency"]) {
      expect(out).toContain(directive);
    }
    expect(out).toContain("[KEY: none]");
  });
});
