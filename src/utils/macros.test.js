import { describe, expect, it } from "vitest";
import { FALLBACK_LABELS, create_relational_context, mask_entity_names, parse_macros, resolve_display_macro_segments } from "./macros.js";

describe("Universal @ENTITY Macro Engine", () => {
  const user = { id: "usr_protagonist", name: "Alice", type: "user" };
  const ai = { id: "char_julien", name: "Julien", type: "character", signature_color: "Rose" };
  const fractal = { id: "fractal_spire", name: "The Spire", type: "fractal", signature_color: "Green" };
  const entities = { USER: user, AI: ai, FRACTAL: fractal };

  describe("parse_macros", () => {
    it("resolves role tokens from AI perspective", () => {
      expect(parse_macros("@SPEAKER observes @LISTENER within @FRACTAL.", ai, entities)).toBe("Julien observes Alice within The Spire.");
    });

    it("resolves @ME and @YOU from User perspective", () => {
      expect(parse_macros("@ME speaks to @YOU.", user, entities)).toBe("Alice speaks to Julien.");
    });

    it("resolves @USER and @CHAR explicitly regardless of perspective", () => {
      const text = "A pact between @USER and @CHAR.";
      expect(parse_macros(text, ai, entities)).toBe("A pact between Alice and Julien.");
      expect(parse_macros(text, user, entities)).toBe("A pact between Alice and Julien.");
    });

    it("preserves concrete @JULIEN token verbatim", () => {
      expect(parse_macros("A message meant for @JULIEN.", user, entities)).toBe("A message meant for @JULIEN.");
    });

    it("does not parse legacy curly braces", () => {
      expect(parse_macros("{me} speaks to {you}.", user, entities)).toBe("{me} speaks to {you}.");
    });

    it("resolves diegetic fallbacks when entities are absent", () => {
      expect(parse_macros("@CHAR observes @USER.", null, {})).toBe("the companion observes the traveler.");
    });

    it("supports frozen RelationalContext tuple resolving @ME, @YOU, @SPEAKER, @LISTENER, @TARGET", () => {
      const target = { id: "char_silvers", name: "Silvers" };
      const context = create_relational_context({ me: ai, you: user, speaker: ai, listener: user, target });
      expect(Object.isFrozen(context)).toBe(true);
      expect(parse_macros("@SPEAKER says to @LISTENER: behold @TARGET! (Signed: @ME to @YOU)", context, entities)).toBe(
        "Julien says to Alice: behold Silvers! (Signed: Julien to Alice)",
      );
    });
  });

  describe("resolve_display_macro_segments & render_display_macros", () => {
    it("segments text as canonical @HANDLE handles and attaches referenced entity", () => {
      const segments = resolve_display_macro_segments("Hello @CHAR and @USER", null, entities);
      expect(segments).toHaveLength(4);
      expect(segments[0]).toEqual({ text: "Hello ", macro: null, entity: null });
      expect(segments[1].text).toBe("@CHAR_JULIEN");
      expect(segments[1].entity).toBe(ai);
      expect(segments[2]).toEqual({ text: " and ", macro: null, entity: null });
      expect(segments[3].text).toBe("@USR_PROTAGONIST");
      expect(segments[3].entity).toBe(user);
    });

    it("resolves concrete entity tokens against active entities and entities.ALL", () => {
      const beast = { id: "beast", name: "Beast", type: "character", signature_color: "#f97316" };
      const orion = { id: "orion_id", name: "Orion the Pink Protector", type: "character", signature_color: "#ec4899" };
      const roster_entities = { ...entities, ALL: [beast, orion] };

      const segments = resolve_display_macro_segments("Architect of @BEAST and @ORION", null, roster_entities);
      expect(segments).toHaveLength(4);
      expect(segments[1]).toEqual({ text: "@BEAST", macro: "BEAST", entity: beast });
      expect(segments[3]).toEqual({ text: "@ORION_ID", macro: "ORION", entity: orion });
      expect(
        resolve_display_macro_segments("Seen with @JULIEN", null, entities)
          .map((segment) => segment.text)
          .join(""),
      ).toBe("Seen with @CHAR_JULIEN");
    });
  });

  describe("FALLBACK_LABELS & mask_entity_names", () => {
    it("exports frozen FALLBACK_LABELS", () => {
      expect(Object.isFrozen(FALLBACK_LABELS)).toBe(true);
      expect(FALLBACK_LABELS.char).toBe("the companion");
      expect(FALLBACK_LABELS.user).toBe("the traveler");
      expect(FALLBACK_LABELS.fractal).toBe("the realm");
    });

    it("masks full names, partial tokens, handles, and @HANDLEs with longest-match precedence", () => {
      const cast = {
        ai: { id: "char_elara", handle: "ELARA_VANCE", name: "Lady Elara Vance" },
        user: { id: "usr_kael", handle: "KAEL", name: "Kaelen" },
        fractal: { id: "frac_spire", handle: "SPIRE", name: "The Obsidian Spire" },
      };

      const input = "Lady Elara Vance met @KAEL in The Obsidian Spire. Elara nodded to kael; the lady stayed.";
      const out = mask_entity_names(input, cast);
      expect(out).toBe("the companion met the traveler in the realm. the companion nodded to the traveler; the lady stayed.");
    });

    it("respects word boundaries and handles empty input", () => {
      expect(mask_entity_names("", { AI: { name: "Kai" } })).toBe("");
      expect(mask_entity_names("Kailua met Kai.", { AI: { name: "Kai" } })).toBe("Kailua met the companion.");
    });

    it("does not re-mask its own fallback labels when a later entity is named like a label", () => {
      const cast = {
        ai: { id: "char_alex", handle: "ALEXANDERZED", name: "Alexanderzed" },
        user: { id: "usr_comp", handle: "COMPANION", name: "Companion" },
        fractal: { id: "frac_spire", handle: "SPIRE", name: "The Obsidian Spire" },
      };
      // "the companion" is the AI label; the USER named Companion must not re-match inside it.
      expect(mask_entity_names("@ALEXANDERZED entered.", cast)).toBe("the companion entered.");
      expect(mask_entity_names("Companion entered.", cast)).toBe("the traveler entered.");
    });
  });
});
