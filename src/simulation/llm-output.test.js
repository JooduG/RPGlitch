import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { clean_generated_prose, clean_image_prompts, parse_think_block, safe_parse_json, sanitize_visual_text, strip_cognition_blocks } from "./llm-output.js";
import { parse_message } from "./detox.js";
import { resolve_style } from "@utils";

describe("resolve_style (pure, no bridge)", () => {
  const registry = { monochrome: { id: "monochrome" }, none: { id: "none" } };
  it("prefers the explicit style", () => {
    expect(resolve_style("monochrome", "other", registry, "none")).toBe("monochrome");
  });
  it("falls back to the caller-provided app value", () => {
    expect(resolve_style(null, "monochrome", registry, "none")).toBe("monochrome");
  });
  it("returns fallback when nothing matches", () => {
    expect(resolve_style(null, null, registry, "none")).toBe("none");
  });
  it("treats 'default' as unset", () => {
    expect(resolve_style("default", "default", registry, "none")).toBe("none");
  });
});

describe("strip_cognition_blocks", () => {
  it("removes think blocks", () => {
    expect(strip_cognition_blocks("before <think>hidden</think> after")).toContain("before");
    expect(strip_cognition_blocks("before <think>hidden</think> after")).toContain("after");
    expect(strip_cognition_blocks("before <think>hidden</think> after")).not.toContain("hidden");
  });
});

describe("parse_think_block", () => {
  it("splits think and prose", () => {
    const parsed = parse_think_block("<think>planning</think>Action time.");
    expect(parsed.think).toContain("planning");
    expect(parsed.prose).toContain("Action time.");
  });
  it("returns empty think (never null) for plain prose", () => {
    const parsed = parse_think_block("Just prose.");
    expect(parsed.think).toBe("");
    expect(parsed.prose).toContain("Just prose.");
  });
});

describe("safe_parse_json", () => {
  it("extracts embedded JSON object from surrounding text", () => {
    const raw = `Here is your prompt: {"prompt": "cyberpunk alley", "negative_prompt": "blurry"} Hope you like it!`;
    expect(safe_parse_json(raw)).toEqual({ prompt: "cyberpunk alley", negative_prompt: "blurry" });
  });

  it("extracts embedded JSON array from surrounding text", () => {
    const raw = `Available targets: ["solo_entity", "story_scene"]`;
    expect(safe_parse_json(raw)).toEqual(["solo_entity", "story_scene"]);
  });

  it("returns null for non-JSON or invalid input", () => {
    expect(safe_parse_json("just text")).toBeNull();
    expect(safe_parse_json("")).toBeNull();
    expect(safe_parse_json(null)).toBeNull();
    expect(safe_parse_json("{ broken json ")).toBeNull();
  });

  it("handles startWith prefix option when model continues prefill", () => {
    const decapitated = 'thinking", "prompt": "neon city", "negative_prompt": "blurry"}';
    const prefix = '{"_thought_process": "';
    expect(safe_parse_json(decapitated, { prefix })).toEqual({ _thought_process: "thinking", prompt: "neon city", negative_prompt: "blurry" });
  });
});

describe("strip_cognition_blocks (extended)", () => {
  it("removes think tags and internal monologue from text", () => {
    expect(strip_cognition_blocks("<think>Planning next turn...</think>Hello world.")).toBe("Hello world.");
    expect(strip_cognition_blocks("Before <think>secret thought</think> After")).toBe("Before  After");
  });

  it("handles dangling closing think tags and model artifact prefixes", () => {
    expect(strip_cognition_blocks("Prose content.</think>")).toBe("Prose content.");
    expect(strip_cognition_blocks("Mattis. Archetypes: Hero\nReal story begins.")).toBe("Real story begins.");
  });

  it("strips leaked DYNAMICS state blocks that leaked into prose", () => {
    expect(strip_cognition_blocks("<DYNAMICS>\n  Chaos: 60 -> 58 (-2)\n  Intensity: 65 -> 70 (+5)\n</DYNAMICS>\n\nThe white light is too loud.")).toBe(
      "The white light is too loud.",
    );
    expect(strip_cognition_blocks("Stray <DYNAMICS> tag here.")).toBe("Stray");
    expect(strip_cognition_blocks("Stray </DYNAMICS> tag here.")).toBe("Stray  tag here.");
  });

  it("handles null or empty inputs", () => {
    expect(strip_cognition_blocks(null)).toBe("");
    expect(strip_cognition_blocks("")).toBe("");
  });
});

describe("visual prompt scrubbing", () => {
  it("clean_image_prompts strips image tags and markdown images", () => {
    expect(clean_image_prompts("Hello <image_prompt>x</image_prompt> <image>y</image> ![alt](url) world")).toBe("Hello    world");
  });

  it("sanitize_visual_text rescues JSON prose and strips @tokens and template braces", () => {
    const raw = '{"_thought_process": "ok", "prompt": "Rain on @ORION {coat}", "negative_prompt": "blurry"}';
    expect(sanitize_visual_text(raw)).toBe("Rain on ORION coat");
  });
});

describe("clean_generated_prose doubling, valency, pronoun & $1 regression", () => {
  it("avoids subject, particle, adjective, and object doubling across bare-verb and phrase rules", () => {
    const voice_rasps = clean_generated_prose("the voice rasps, cutting through the quiet.");
    expect(voice_rasps).not.toMatch(/\bvoice\s+voice\b/i);
    expect(voice_rasps).toMatch(/^the voice (croaks|grates|wheezes|growls), cutting through the quiet\.$/);

    const rasped_out = clean_generated_prose("he rasped out a reply.");
    expect(rasped_out).not.toMatch(/\bout\s+out\b/i);
    expect(rasped_out).toMatch(/^he (croaked|grated|wheezed|growled) out a reply\.$/);

    const sudden_spike = clean_generated_prose("a sudden spike of adrenaline hit him.");
    expect(sudden_spike).not.toMatch(/\bsudden\s+sudden\b/i);

    const rasping_reply = clean_generated_prose("she was rasping a reply.");
    expect(rasping_reply).toMatch(/^she was (croaking|grating|wheezing|growling) a reply\.$/);
  });

  it("avoids hardcoded gendered pronouns and interpolates captured emotion without literal $1", () => {
    const murmured = clean_generated_prose("she murmured softly.");
    expect(murmured).not.toMatch(/\b(his|himself)\b/i);
    expect(murmured).toMatch(/^she (muttered|whispered|spoke quietly|spoke low) softly\.$/);

    const pang = clean_generated_prose("a pang of guilt hit her.");
    expect(pang).not.toContain("$1");
    expect(pang).toMatch(/^a (knot|wave|stab|twinge) of guilt hit her\.$/);
  });

  it("preserves noun phrases for bare-noun matches", () => {
    expect(clean_generated_prose("the hum of the turbine grew louder.")).toMatch(
      /^the (steady drone|low tone|background note|vibration) of the turbine grew louder\.$/,
    );
    expect(clean_generated_prose("a rasp in the dark.")).toMatch(/^a (rough voice|gravel|low growl|raw scrape) in the dark\.$/);
  });

  it("preserves interrupted em-dash dialogue and present-tense antithesis", () => {
    expect(clean_generated_prose('"Wait—" he started.')).toBe('"Wait—" he started.');
    expect(clean_generated_prose("The door—rusted shut—held.")).toBe("The door—rusted shut—held.");
    expect(clean_generated_prose("He left — and never returned.")).toBe("He left, and never returned.");
    expect(clean_generated_prose("It isn't fear, it is exhaustion.")).toBe("It is exhaustion.");
    expect(clean_generated_prose("It wasn't fear, it was exhaustion.")).toBe("It was exhaustion.");
  });
});

describe("detox-at-persist / detox-at-render contract", () => {
  it("parse_message detoxes displayText while preserving rawThink verbatim and keeping clean_generated_prose pure", () => {
    const raw = "<think>sharp ozone</think>\nThe sharp ozone lingered.";
    const parsed = parse_message(raw);

    expect(parsed.rawThink).toBe("sharp ozone");
    expect(parsed.displayText).not.toContain("ozone");
    expect(parsed.think).not.toContain("ozone");
    expect(raw).toBe("<think>sharp ozone</think>\nThe sharp ozone lingered.");
  });

  it("persists detoxed prose (chrono calls clean_generated_prose)", () => {
    const chrono = fs.readFileSync(path.join("src", "engine", "chrono.svelte.js"), "utf8");
    expect(chrono.includes("clean_generated_prose")).toBe(true);
  });

  it("calls clean_generated_prose only at sanctioned LLM→DB persist sites", () => {
    const allowed = [path.join("src", "engine", "chrono.svelte.js")];
    const violators = [];
    for (const dir of ["src/engine", "src/data"]) {
      for (const file of fs.readdirSync(dir)) {
        if (!file.endsWith(".js") || file.endsWith(".test.js")) continue;
        const full = path.join(dir, file);
        if (allowed.includes(full)) continue;
        const content = fs.readFileSync(full, "utf8");
        if (content.includes("clean_generated_prose")) {
          violators.push(full);
        }
      }
    }
    expect(violators).toEqual([]);
  });
});
