import { NARRATIVE_STYLES, POV } from "@definitions";
import { describe, expect, it, vi } from "vitest";
import { PURPOSE_CORES, compile_prompt, fetch_image_prompt, unwrap_taxonomy_keys } from "./prompts.js";

const entity = (over = {}) => ({
  id: "E1",
  handle: "HANK",
  name: "Hank",
  type: "character",
  dynamics: { chaos: 60 },
  eternal_physical: "[HEIGHT: ETERNAL_MARKER_BODY]",
  eternal_non_physical: "[PERSONA: ETERNAL_MARKER_MIND]",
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

describe("caretaker rendering", () => {
  it("keeps full eternals, presents, and key inventory for the single target entity", () => {
    const out = compile_prompt({
      core: "CARETAKER",
      round: 10,
      entities: { AI: entity(), USER: entity({ id: "E2", handle: "YOU" }), FRACTAL: fractal() },
      history: hist,
      task_options: { target_entity_key: "USER" },
    });
    expect(out).toContain("ETERNAL_MARKER_BODY");
    expect(out).toContain("ETERNAL_MARKER_MIND");
    expect(out).not.toContain("ETERNAL_MARKER_WORLD");
    expect(out).toContain("PRESENT_MARKER_HERE");
    expect(out).not.toContain("PRESENT_MARKER_AIR");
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

  it("carries condensed continuity, key reuse, syntax, and active-cast @HANDLE directives", () => {
    const out = compile_prompt({
      core: "CARETAKER",
      round: 10,
      entities: { AI: entity(), USER: entity({ id: "E2", handle: "YOU" }), FRACTAL: fractal() },
      history: hist,
      task_options: { target_entity_key: "USER" },
    });
    for (const directive of ["Delta & Scope", "Continuity", "Explicit Facts Only", "Key Reuse", "Syntax", "@HANDLE"]) {
      expect(out).toContain(directive);
    }
    expect(out).toContain("[KEY: none]");
  });

  it("keeps physical traits for VISUALIZER, drops FRACTAL non-physical lore, and hides FRACTAL | hide secrets from CHARACTER", () => {
    const ai = { id: "UUID-1", handle: "LYRA", name: "Lyra", eternal_physical: "[EYES: amber]", present_physical: "[POSE: alert]" };
    const frac = {
      id: "UUID-2",
      handle: "TARTARUS",
      name: "Tartarus",
      eternal_physical: "[ARCHITECTURE: sterile white corridors]",
      eternal_non_physical: "[SECRET_VAULT: hidden key | hide]",
      present_physical: "[LIGHTING: harsh blue glare]",
      present_non_physical: "[PARANOIA: technicians whispering]",
    };

    const visualizer = compile_prompt({ core: "VISUALIZER", round: 1, entities: { AI: ai, FRACTAL: frac }, history: [] });
    expect(visualizer).toContain("EYES: amber");
    expect(visualizer).toContain("ARCHITECTURE: sterile white corridors");
    expect(visualizer).toContain("LIGHTING: harsh blue glare");
    expect(visualizer).not.toContain("SECRET_VAULT");
    expect(visualizer).not.toContain("PARANOIA");

    const character = compile_prompt({ core: "CHARACTER", round: 1, entities: { AI: ai, FRACTAL: frac }, history: [] });
    expect(character).not.toContain("SECRET_VAULT");
    expect(visualizer).toContain("### Environment");
    expect(visualizer).toContain("### Conditions");
    expect(visualizer).not.toContain("### Permanent Truths");
    expect(visualizer).not.toContain("### Current State");
  });

  it("renders physics_cue inside CHARACTER task instructions only when non-empty", () => {
    const ai = entity();
    const without_cue = compile_prompt({
      core: "CHARACTER",
      round: 3,
      entities: { AI: ai, USER: entity({ id: "E2" }), FRACTAL: fractal() },
      history: hist,
      task_options: { physics_cue: "" },
    });
    expect(without_cue).not.toContain("Scene momentum check:");

    const with_physics = compile_prompt({
      core: "CHARACTER",
      round: 3,
      entities: { AI: ai, USER: entity({ id: "E2" }), FRACTAL: fractal() },
      history: hist,
      task_options: { physics_cue: "Scene momentum check: Shift the beat." },
    });
    expect(with_physics).toContain("Scene momentum check: Shift the beat.");
  });

  it("repeats only the critical-stall cue at the RECENT tail, after the history it must override", () => {
    const ai = entity();
    const base = { core: "CHARACTER", round: 3, entities: { AI: ai, USER: entity({ id: "E2" }), FRACTAL: fractal() }, history: hist };

    const critical = compile_prompt({ ...base, task_options: { physics_cue: "Scene momentum check (critical stall): BREAK." } });
    const critical_sites = critical.split("critical stall").length - 1;
    expect(critical_sites).toBe(2);
    const recent_close = critical.indexOf("</RECENT>");
    expect(recent_close).toBeGreaterThan(-1);
    expect(critical.indexOf("critical stall", recent_close)).toBeGreaterThan(recent_close);

    const persistent = compile_prompt({ ...base, task_options: { physics_cue: "Scene momentum check (persistent stall): MUST." } });
    expect(persistent.split("persistent stall").length - 1).toBe(1);

    // No RECENT block (empty history) -> critical cue renders only at the TASK site.
    const no_history = compile_prompt({ ...base, history: [], task_options: { physics_cue: "Scene momentum check (critical stall): BREAK." } });
    expect(no_history.split("critical stall").length - 1).toBe(1);
  });

  it("emits canonical handle attributes on XML entity tags instead of raw UUID ids", () => {
    const ai_uuid = "11111111-2222-3333-4444-555555555555";
    const user_uuid = "66666666-7777-8888-9999-000000000000";
    const fractal_uuid = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

    const out = compile_prompt({
      core: "CHARACTER",
      round: 1,
      entities: {
        AI: entity({ id: ai_uuid, handle: "HANK" }),
        USER: entity({ id: user_uuid, handle: "YOU" }),
        FRACTAL: { ...fractal(), id: fractal_uuid, handle: "NOVA" },
      },
      history: hist,
    });

    expect(out).toContain('<MAIN_CHARACTER handle="HANK"');
    expect(out).toContain('<COUNTERPART handle="YOU"');
    expect(out).toContain('<SCENARIO handle="NOVA"');
    expect(out).not.toContain(ai_uuid);
    expect(out).not.toContain(user_uuid);
    expect(out).not.toContain(fractal_uuid);
  });

  it("compiles VISUALIZER is_draft prompts with only SYSTEM and TASK blocks", () => {
    const out = compile_prompt({ core: "VISUALIZER", round: 1, entities: {}, task_options: { image_prompt: "poop poopie", target_type: "character" } });

    expect(out).toContain("<SYSTEM>");
    expect(out).toContain("<TASK ");
    expect(out).toContain("poop poopie");
    expect(out).not.toContain("<CHARACTERS>");
    expect(out).not.toContain("<REALITY>");
    expect(out).not.toContain("<SCENARIO");
  });

  it("strips taxonomy bracket keys from style prompts before they reach the visualizer", () => {
    expect(unwrap_taxonomy_keys("[PULP_COVER: loud gouache], [HEROIC_ACTION: dynamic composition], plain tail")).toBe(
      "loud gouache, dynamic composition, plain tail",
    );
    expect(unwrap_taxonomy_keys("no brackets here")).toBe("no brackets here");
    expect(unwrap_taxonomy_keys("")).toBe("");
    const prompt = fetch_image_prompt({ ...entity(), signature_color: "cyan" }, "pulp");
    expect(prompt).not.toContain("[PULP_COVER:");
    expect(prompt).not.toContain("[SIGNATURE_COLOR:");
    expect(prompt).toContain("electric cyan");
    expect(prompt).toContain("gouache");
  });

  it("compiles all three cores with the exact same Block 1 system/constitution", () => {
    const character = compile_prompt({ core: "CHARACTER", round: 1, entities: { AI: entity() } });
    const caretaker = compile_prompt({ core: "CARETAKER", round: 1, entities: { AI: entity() } });
    const visualizer = compile_prompt({
      core: "VISUALIZER",
      round: 1,
      entities: { AI: entity() },
      task_options: { image_prompt: "a hero", target_type: "character" },
    });
    const block_1 = (text) => text.slice(0, text.indexOf("</AXIOMATIC_CONSTITUTION>") + "</AXIOMATIC_CONSTITUTION>".length);

    expect(visualizer).toContain("<SYSTEM>");
    expect(visualizer).toContain("<AXIOMATIC_CONSTITUTION>");
    expect(visualizer).not.toContain("`eternal_physical`");
    expect(block_1(visualizer)).toBe(block_1(character));
    expect(block_1(caretaker)).toBe(block_1(character));
    expect(character).toContain("Never leak internal [KEY: value] brackets, XML tags, or @-tokens into the prose.");
    expect(caretaker).not.toContain("Never leak internal [KEY: value] brackets, XML tags, or @-tokens into the prose.");
    expect(visualizer).not.toContain("Never leak internal [KEY: value] brackets, XML tags, or @-tokens into the prose.");
  });

  it("prefills CHARACTER think blocks without the trailing parenthesis", () => {
    expect(PURPOSE_CORES.CHARACTER.start_with()).toBe("<think>\n");
  });
});

describe("FIELDS-driven block formatting", () => {
  const eternal_fractal = { ...fractal(), eternal_non_physical: "  [VIBE: ETERNAL_MARKER_AURA]  " };

  it("renders fractal REALITY with Environment and Permanent Truths headings", () => {
    const out = compile_prompt({
      core: "CHARACTER",
      round: 10,
      entities: { AI: entity(), USER: entity({ id: "E2", handle: "YOU" }), FRACTAL: eternal_fractal },
      history: hist,
      task_options: {},
    });
    expect(out).toContain(
      "  <REALITY>\n    ### Environment\n    [SIZE: ETERNAL_MARKER_WORLD]\n\n    ### Permanent Truths\n    [VIBE: ETERNAL_MARKER_AURA]\n  </REALITY>",
    );
  });

  it("renders character Personality, State of Mind, and merged Appearance in order", () => {
    const out = compile_prompt({
      core: "CHARACTER",
      round: 10,
      entities: {
        AI: entity({ eternal_non_physical: "  [PERSONA: ETERNAL_MARKER_MIND]  " }),
        USER: entity({ id: "E2", handle: "YOU" }),
        FRACTAL: eternal_fractal,
      },
      history: hist,
      task_options: {},
    });
    expect(out).toContain("      ### Personality\n      [PERSONA: ETERNAL_MARKER_MIND]");
    expect(out).toContain("      ### State of Mind\n      [MOOD: PRESENT_MARKER_MOOD]");
    expect(out).toContain("      ### Appearance\n      [HEIGHT: ETERNAL_MARKER_BODY], [LOCATION: PRESENT_MARKER_HERE]");
  });

  it("renders physical-only REALITY and drops non-physical eternals under VISUALIZER", () => {
    const out = compile_prompt({
      core: "VISUALIZER",
      round: 10,
      entities: { AI: entity(), USER: entity({ id: "E2", handle: "YOU" }), FRACTAL: eternal_fractal },
      history: hist,
      task_options: {},
    });
    expect(out).toContain("  <REALITY>\n    ### Environment\n    [SIZE: ETERNAL_MARKER_WORLD]\n  </REALITY>");
    expect(out).not.toContain("ETERNAL_MARKER_MIND");
    expect(out).not.toContain("ETERNAL_MARKER_AURA");
  });
});

describe("prompt pipeline fixes", () => {
  const make_entities = (over = {}) => ({
    AI: entity({
      id: "AI_1",
      handle: "LYRA",
      name: "Lyra",
      eternal_physical: "[EYES: amber]",
      eternal_non_physical: "[BOND: trusts @YOU and remembers @ORION]",
      present_physical: "[POSE: alert]",
      present_non_physical: "[MOOD: watching @YOU]",
      past: "[OATH: swore to protect @YOU]",
      future: "[GOAL: find @YOU], [SECRET_PLAN: steal key from @YOU | hide]",
      ...over.AI,
    }),
    USER: entity({
      id: "USR_1",
      handle: "ALICE",
      name: "Alice",
      eternal_physical: "[BUILD: lithe]",
      eternal_non_physical: "[SELF: @ME keeps secrets]",
      present_physical: "[POSE: poised]",
      present_non_physical: "[DOUBT: watches @YOU]",
      past: "[SCAR: @ME crossed the bridge]",
      future: "",
      ...over.USER,
    }),
    FRACTAL: {
      ...fractal(),
      id: "FRC_1",
      handle: "SPIRE",
      name: "The Spire",
      eternal_non_physical: "[LAW: watches @YOU]",
      present_non_physical: "[HUM: calls to @YOU]",
      past: "[MYTH: @YOU arrived before]",
      future: "[OMEN: waits for @YOU], [HIDDEN_OMEN: traps @YOU | hide]",
      ...over.FRACTAL,
    },
  });

  it("expands @YOU in AI fields and @ME in USER fields across entity, world, trajectory, and memory blocks", () => {
    const out = compile_prompt({ core: "CHARACTER", round: 2, entities: make_entities(), history: hist });
    expect(out).toContain("[BOND: trusts Alice and remembers @ORION]");
    expect(out).toContain("[MOOD: watching Alice]");
    expect(out).toContain("[SELF: Alice keeps secrets]");
    expect(out).toContain("[DOUBT: watches Lyra]");
    expect(out).toContain("[LAW: watches Lyra and Alice]");
    expect(out).toContain("[HUM: calls to Lyra and Alice]");
    expect(out).toContain("[OMEN: waits for Lyra and Alice], [GOAL: find Alice]");
    expect(out).not.toContain("@LYRA (Agenda):");
    expect(out).not.toContain("@SPIRE (Trajectory):");
    expect(out).toContain("[OATH: swore to protect Alice]");
    expect(out).not.toContain("[SCAR: Alice crossed the bridge]");
    expect(out).toContain("[MYTH: Lyra and Alice arrived before]");
    expect(out).not.toContain("@YOU");
    expect(out).not.toContain("@ME");
  });

  it("flattens <TRAJECTORY> into one comma-separated list without attribution headers while preserving | hide rules", () => {
    const entities = make_entities();
    const character = compile_prompt({ core: "CHARACTER", round: 2, entities, history: hist });
    const match = character.match(/<TRAJECTORY>\n([\s\S]*?)\n {2}<\/TRAJECTORY>/);
    expect(match).toBeTruthy();
    const body = match[1];
    expect(body).toBe("    [OMEN: waits for Lyra and Alice], [GOAL: find Alice], [SECRET_PLAN: steal key from Alice | hide]");
    expect(body).not.toContain("@SPIRE (Trajectory):");
    expect(body).not.toContain("@LYRA (Agenda):");
    expect(body).not.toContain("HIDDEN_OMEN");

    const caretaker_fractal = compile_prompt({ core: "CARETAKER", round: 2, entities, history: hist, task_options: { target_entity_key: "FRACTAL" } });
    expect(caretaker_fractal).toContain("  <TRAJECTORY>\n    [OMEN: waits for Lyra and Alice], [HIDDEN_OMEN: traps Lyra and Alice | hide]\n  </TRAJECTORY>");
    expect(caretaker_fractal).not.toContain("@SPIRE (Trajectory):");

    const visualizer = compile_prompt({ core: "VISUALIZER", round: 2, entities, history: [] });
    expect(visualizer).not.toContain("<TRAJECTORY>");
  });

  it("passes concrete entity handle @ORION through unchanged", () => {
    const out = compile_prompt({ core: "CHARACTER", round: 2, entities: make_entities(), history: hist });
    expect(out).toContain("@ORION");
  });

  it("strips hidden @YOU entries on the counterpart before expansion while preserving AI's own hidden future", () => {
    const entities = make_entities({ USER: { present_non_physical: "[SECRET: betrays @YOU | hide]" } });
    const character = compile_prompt({ core: "CHARACTER", round: 2, entities, history: hist });
    expect(character).not.toContain("SECRET: betrays");
    expect(character).not.toContain("HIDDEN_OMEN");
    expect(character).toContain("[SECRET_PLAN: steal key from Alice | hide]");

    const visualizer = compile_prompt({ core: "VISUALIZER", round: 2, entities, history: [] });
    expect(visualizer).not.toContain("SECRET: betrays");
    expect(visualizer).not.toContain("HIDDEN_OMEN");
    expect(visualizer).not.toContain("SECRET_PLAN");
  });

  it("names the listener in the CHARACTER anti-puppeting rule", () => {
    const out = compile_prompt({ core: "CHARACTER", round: 2, entities: make_entities(), history: hist });
    expect(out).toContain("Never write dialogue, thoughts, or actions for Alice. Alice speaks and acts for themselves.");
  });

  it("applies task_options.pov over ai.pov and never reads fractal.pov", () => {
    const third_desc = POV.third.description;
    const first_desc = POV.first.description;

    // Epilogue case: explicit third-person override beats a first-person AI entity.
    const epilogue = compile_prompt({
      core: "CHARACTER",
      round: 5,
      entities: make_entities({ AI: { pov: "first" }, FRACTAL: { pov: "first" } }),
      history: hist,
      task_options: { pov: "third" },
    });
    expect(epilogue).toContain(third_desc);
    expect(epilogue).not.toContain(first_desc);

    // Normal character turn: without override, ai.pov applies.
    const normal = compile_prompt({ core: "CHARACTER", round: 2, entities: make_entities({ AI: { pov: "first" } }), history: hist });
    expect(normal).toContain(first_desc);

    // fractal.pov is never read when ai omits pov.
    const no_ai_pov = compile_prompt({
      core: "CHARACTER",
      round: 2,
      entities: make_entities({ AI: { pov: undefined }, FRACTAL: { pov: "first" } }),
      history: hist,
    });
    expect(no_ai_pov).toContain(third_desc);
    expect(no_ai_pov).not.toContain(first_desc);
  });

  it("places <NARRATION> directly after Block 1 and before world blocks when provided", () => {
    const sample_style_key = Object.keys(NARRATIVE_STYLES).find((key) => key !== "default");
    expect(sample_style_key).toBeTruthy();

    const styled = compile_prompt({
      core: "CHARACTER",
      round: 2,
      entities: make_entities(),
      history: hist,
      task_options: { narrative_style: sample_style_key },
    });

    const markers = ["</AXIOMATIC_CONSTITUTION>", "<NARRATION", "<REALITY>", "<CHARACTERS>", "<SCENARIO", "<TRAJECTORY>", "<HISTORY>", "<TASK"];
    const positions = markers.map((marker) => styled.indexOf(marker));
    for (const pos of positions) expect(pos).toBeGreaterThan(-1);
    for (let i = 1; i < positions.length; i += 1) {
      expect(positions[i]).toBeGreaterThan(positions[i - 1]);
    }

    const no_reality = compile_prompt({
      core: "CHARACTER",
      round: 2,
      entities: make_entities({ FRACTAL: { eternal_physical: "", eternal_non_physical: "" } }),
      history: hist,
      task_options: { narrative_style: sample_style_key },
    });
    expect(no_reality).not.toContain("<REALITY>");
    expect(no_reality.indexOf("</AXIOMATIC_CONSTITUTION>")).toBeLessThan(no_reality.indexOf("<NARRATION"));
    expect(no_reality.indexOf("<NARRATION")).toBeLessThan(no_reality.indexOf("<CHARACTERS>"));

    for (const style of ["default", null, undefined]) {
      const unstyled = compile_prompt({ core: "CHARACTER", round: 2, entities: make_entities(), history: hist, task_options: { narrative_style: style } });
      expect(unstyled).not.toContain("<NARRATION");
    }

    const caretaker = compile_prompt({ core: "CARETAKER", round: 2, entities: make_entities(), history: hist, task_options: { target_entity_key: "AI" } });
    expect(caretaker).not.toContain("<NARRATION");

    const visualizer = compile_prompt({ core: "VISUALIZER", round: 2, entities: make_entities(), history: [], task_options: { image_prompt: "a hero" } });
    expect(visualizer).not.toContain("<NARRATION");
  });

  it("renders Borges <NARRATION> block at round 0 and warns on unknown non-default style keys", () => {
    const prologue = compile_prompt({
      core: "CHARACTER",
      round: 0,
      entities: make_entities({
        AI: { name: "Elias", handle: "ELIAS" },
        USER: { name: "Mara", handle: "MARA" },
        FRACTAL: { name: "Rain Building", handle: "RAIN_BUILDING" },
      }),
      history: [],
      task_options: { narrative_style: "borges", pov: "third" },
    });
    expect(prologue).toContain('<NARRATION style="Jorge Luis Borges">');
    expect(prologue.match(/<NARRATION/g)?.length).toBe(1);
    expect(prologue).toContain("<MAIN_CHARACTER");
    expect(prologue).toContain("You are Elias, the **main character** of Rain Building. Mara is also here.");
    expect(prologue).not.toContain("You are AI");

    const warn_spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const missing = compile_prompt({
      core: "CHARACTER",
      round: 1,
      entities: make_entities(),
      history: [],
      task_options: { narrative_style: "nonexistent_style" },
    });
    expect(missing).not.toContain("<NARRATION");
    expect(warn_spy).toHaveBeenCalledWith(expect.stringContaining("nonexistent_style"));
    warn_spy.mockRestore();
  });

  it("disambiguates duplicate handles across entities in one compiled prompt", () => {
    const prompt = compile_prompt({
      core: "CHARACTER",
      round: 1,
      entities: make_entities({
        AI: { name: "Elias", handle: "NEW_CHARACTER" },
        USER: { name: "Mara", handle: "NEW_CHARACTER" },
        FRACTAL: { name: "Rain Building", handle: "RAIN_BUILDING" },
      }),
      history: [],
    });
    expect(prompt).toContain('<MAIN_CHARACTER handle="NEW_CHARACTER" name="Elias">');
    expect(prompt).toContain('<COUNTERPART handle="NEW_CHARACTER_2" name="Mara">');
  });
});
