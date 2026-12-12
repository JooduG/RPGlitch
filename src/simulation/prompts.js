/**
 * src/simulation/prompts.js
 * ============================================================================
 * 📜 UNIFIED PROMPT PIPELINE & VISUAL OPTICS (Rank 1, pure simulation)
 * ============================================================================
 *
 * Core Responsibilities:
 * - Purpose-core registry (`PURPOSE_CORES`): defines `DIRECTOR`, `CHARACTER`,
 *   `CARETAKER`, and `VISUALIZER` identities, Epistemic Wall visibility
 *   (`see_hidden`), `start_with` anchors, and `<TASK>` blocks.
 * - 7-block Spatial State Spine compiler (`compile_prompt`): assembles
 *   KV-cache-stable `<SYSTEM>` / `<AXIOMATIC_CONSTITUTION>` / `<PROTOCOLS>`,
 *   `<REALITY>`, `<CHARACTERS>`, `<SCENARIO>` + `<SCENARIO_DIRECTIVES>`,
 *   `<TRAJECTORY>`, `<HISTORY>` (Sieve RAG `<MEMORIES>` + `<RECENT>`),
 *   and `<TASK>`.
 * - Visual optics & resolution helpers (`resolve_image_resolution`,
 *   `fetch_image_prompt_parts`): resolves diffusion dimensions and extracts
 *   visual style + signature color + filtered physical traits.
 *
 * Layer & Purity:
 * - Rank 1 pure simulation: stateless, deterministic, no Svelte runes, no
 *   IndexedDB, no DOM.
 * - Imports only Rank 0 (`@config`, `@definitions`, `@utils`) and siblings
 *   (`./brackets.js`, `./dynamics.js`, `./retrieval.js`).
 * ============================================================================
 */

import { CONTEXT_BUDGET, DYNAMICS, IMAGE_POLICY, IMAGE_RESOLUTIONS } from "@config";
import { ENTITY_TAXONOMY, NARRATIVE_STYLES, TEMPORAL_FIELD_SYNTAX, VISUAL_STYLES } from "@definitions";
import { count_tokens, get_context_window_tokens, get_signature_label, resolve_entity_type, resolve_style } from "@utils";
import { format_tagged_fields } from "./brackets.js";
import { evaluate_dynamics_directives, matches_dynamics_condition } from "./dynamics.js";
import { clean_generated_prose } from "./intake-editor.js";
import { extract_memory_candidates, scope_memory_id, select_context_memories } from "./retrieval.js";

// ============================================================================
// [PART 1: XML NARRATIVE COMPILATION]
// ============================================================================

/**
 * Co-located Purpose Core Definitions.
 * Each core bundles its identity, Epistemic Wall visibility, startWith token, and task block.
 */
export const PURPOSE_CORES = Object.freeze({
  DIRECTOR: {
    see_hidden: "all",
    start_with: () => "<think>\n",
    task_block: () => `You are the **Director** managing pacing, tension, and visual staging.

### Directives
- **Dynamics Deltas (\`dynamics_deltas\`)**: Signed integer shifts for base meters (${DYNAMICS.SCALE.MIN}–${DYNAMICS.SCALE.MAX}, clamped to ${DYNAMICS.DELTA.CLIP}).
  - Standard turn shift: **${DYNAMICS.DELTA.STANDARD}**
  - Dramatic turn shift: **${DYNAMICS.DELTA.EXTREME}**
  - Keep adjustments proportional to what actually happened; avoid extreme swings without cause.
- **Director's Note (\`directors_note\`)**: Concise scene direction for \`MAIN_CHARACTER\`—focus on immediate stakes, subtext, or pacing.
- **Camera Note (\`camera_note\`)**: Concrete visual staging—lead with shot scale (\`close-up\`/\`portrait\` for character focus, \`wide\`/\`establishing\` for environment), then posture, lighting, and angle.

### Thinking Mode
Inside <think> (under ~100 words, close </think> before JSON):
Evaluate immediate cause-and-effect, participant stakes, and which tension meters should shift. Stay strictly objective.

<OUTPUT_FORMAT mode="json">
{
  "dynamics_deltas": { "chaos": 0, "intensity": 0, "openness": 0, "affinity": 0, "velocity": 0, "entropy": 0 },
  "directors_note": "Scene guidance for MAIN_CHARACTER",
  "camera_note": "Shot scale, physical posture, lighting, and camera angle"
}
</OUTPUT_FORMAT>

Output **strict JSON** starting with { and ending with }. No prose, comments, or code fences.`,
  },

  CHARACTER: {
    see_hidden: "own",
    start_with: (context) => {
      const note = context?.directors_note?.trim();
      const opener = context?.is_character === false ? "" : "(";
      if (note) {
        return `<think>\n[Direction: ${note}]\n${opener}`;
      }
      return `<think>\n${opener}`;
    },
    task_block: (context) => {
      const pov = context.pov || "third";
      if (context.is_character === false) {
        return `You are the **storyteller** of ${context.fractal_name}, narrating the scene. Describe the environment and atmosphere; never speak as a character.

### Pacing & Style
- **Tense**: Write in **present tense**.
- **POV**: ${ENTITY_TAXONOMY.pov[pov].description}
- **Tempo**: Pace the response to **${context.turn_tempo} beat(s)**.
- **Notation & Choice**: Use *italics* for subtle nuance and **bold** for emphasis. End on complete punctuation. For {Option A | Option B} syntax, commit to one fitting option.

### Thinking Mode
Inside <think> (under ~80 words, close </think> before visible output):
- Plan concrete **physical actions** and detailed **environmental shifts**.
- Specifically plan a clear hook the **protagonist** can act on.
- Stay **objective**—no inner monologue in visible prose.`;
      }

      return `You are ${context.speaker_name}, the **main character** of ${context.fractal_name}. ${context.listener_name} is also here.

### Pacing & Style
- **Tense**: Write in **present tense**.
- **POV**: ${ENTITY_TAXONOMY.pov[pov].description}
- **Tempo**: Pace the response to **${context.turn_tempo} beat(s)**.
- **Dialogue**: Keep spoken lines natural and integrated with physical action.
- **Notation & Choice**: Use *italics* for unspoken subtext, **bold** for emphasis, and "double quotes" for speech. End on complete punctuation. For {Option A | Option B} syntax, commit to one fitting option.

### Thinking Mode
Inside <think> (under ~120 words, close </think> before visible output):
1. **Inner Monologue**: Write raw thoughts in parentheses with no label prefixes.
2. **Read the Room**: React to subtext and motives without repeating stage directions.
3. **Commit**: Pick one concrete physical action or tell. Do not pre-draft spoken dialogue.`;
    },
  },

  CARETAKER: {
    see_hidden: "all",
    start_with: () => "<think>\nDelta check: ",
    task_block: (context) => {
      const type = resolve_entity_type(context.target_type);
      const field = (key) => ENTITY_TAXONOMY[key][type].description;
      const cast_line =
        context.cast_slugs ?
          `\n- **Entity Tagging**: Reference involved cast and locations by exact @ID (${context.cast_slugs}) so memory retrieval can link them.`
        : "";
      const user_agency_line =
        type === "character" ?
          `\n- **User Agency**: For the User entity, record only explicitly stated actions, intentions, or feelings—never infer unstated inner states.`
        : "";
      const keys_line =
        context.target_past_keys ?
          `\n- **Existing Keys**: "${context.target_name}" already holds these past keys: ${context.target_past_keys}. Reuse them verbatim for matching events — never coin near-duplicates.`
        : "";

      if (context.input_data) {
        return `You are the **Caretaker** structuring raw source material for "${context.target_name}" into canonical profile brackets.

<INPUT kind="ingestion">
${context.input_data}
</INPUT>

### Fields
- **Eternal Physical** (\`eternal_physical\`): ${field("eternal_physical")}
- **Eternal Non-Physical** (\`eternal_non_physical\`): ${field("eternal_non_physical")}
- **Present Physical** (\`present_physical\`): ${field("present_physical")}
- **Present Non-Physical** (\`present_non_physical\`): ${field("present_non_physical")}
- **Future** (\`future\`): ${field("future")}
- **Past** (\`past\`): ${field("past")}

### Directives
- **Faithful Extraction**: Populate every field supported by \`<INPUT>\`; leave unsupported fields \`""\`. Never invent traits or backstory absent from the source.
- **Bracket & Key Syntax**: ${TEMPORAL_FIELD_SYNTAX} Use alphanumeric \`SNAKE_CASE\` keys only (\`A–Z\`, \`0–9\`, \`_\` — no spaces or hyphens).

### Thinking Mode
Inside <think> (under ~120 words, close </think> before JSON):
Sort every concrete fact from \`<INPUT>\` into the right temporal quadrant and verify clean \`SNAKE_CASE\` bracket syntax.

<OUTPUT_FORMAT mode="json">
{
  "eternal_physical": "",
  "eternal_non_physical": "",
  "present_physical": "",
  "present_non_physical": "",
  "future": "",
  "past": ""
}
</OUTPUT_FORMAT>

Output **strict JSON** starting with { and ending with }. No prose, comments, or code fences.`;
      }

      return `You are the **Caretaker** updating definition and state for "${context.target_name}".

### Fields
- **Eternal Physical** (\`eternal_physical\`): ${field("eternal_physical")} Leave \`""\` unless establishing baseline lore or an irreversible change.
- **Eternal Non-Physical** (\`eternal_non_physical\`): ${field("eternal_non_physical")} Leave \`""\` unless establishing baseline lore or an irreversible change.
- **Present Physical** (\`present_physical\`): ${field("present_physical")}
- **Present Non-Physical** (\`present_non_physical\`): ${field("present_non_physical")}
- **Future** (\`future\`): ${field("future")}
- **Past** (\`past\`): ${field("past")}

### Directives
- **Delta Only**: Emit only fields that changed, got established, or need cleanup; leave untouched fields \`""\`. Never manufacture an entry when nothing consequential happened.
- **Consolidation Scope**: Record only \`ROUND\` entries without \`context_only="true"\`. Use \`context_only\` rounds only to avoid writing outdated present state—never record new facts from them.
- **Silence Is Not Resolution**: Do not drop or reverse an ongoing condition just because it went unmentioned for a turn.${user_agency_line}
- **Consequential Trivia**: Record concrete injuries, item gains/losses/transfers, and warnings/threats even when minor — they drive future causality (injuries persist, lost items stay lost). Skip only color commentary and banter.
- **Key Reuse**: Before coining a new past key, scan the entity's existing keys in its profile above; if the event matches an existing key, reuse it exactly — never create a near-duplicate key for the same event. Record each distinct event ONCE.${keys_line}
- **Location Currency**: If the eligible rounds place the entity somewhere different from its recorded [LOCATION], emit the LOCATION update. A stale location is a correctness bug, not noise.
- **No Upgrading**: Never convert vague, first-person, or ambiguous claims into concrete relations, names, or ownership. If the rounds say "the man who left that key for me," record the concealment — not a grandfather. Record only what the rounds explicitly state.
- **Disposal Currency**: If the eligible rounds show an on-sheet item was traded away, lost, consumed, destroyed, or given away, emit \`[KEY: none]\` for that exact key — a stale gain is a correctness bug, not noise. Record both sides of a visible transfer on the owner's card: clear what left, add what arrived, even for mundanities — a later loss can only clear what was recorded.
- **Promise Currency**: When the rounds show a promise, bet, dare, debt, or sworn plan, record it as an obligation naming who owes what to whom — on the cards of every involved party, not just the speaker's, since a promise outlives any single entity's turn in rotation. Never drop an open obligation through silence; mark it fulfilled, released, or broken only when the rounds explicitly show so.
- **Bracket & Key Syntax**: ${TEMPORAL_FIELD_SYNTAX} Use alphanumeric \`SNAKE_CASE\` keys only (\`A–Z\`, \`0–9\`, \`_\` — no spaces or hyphens). Matching keys overwrite old values (e.g. \`[JACKET: soaked]\` replaces \`[JACKET: dry]\`), except \`INVENTORY\` and \`STASH\` which append. Use \`[KEY: none]\` or \`[KEY: cleared]\` to delete a state (\`[CLOTHING: none]\` clears all worn clothing).${cast_line}

### Thinking Mode
Inside <think> (under ~120 words, close </think> before JSON):
Check what actually changed for "${context.target_name}", route each fact to the right quadrant, and verify \`SNAKE_CASE\` keys, \`[KEY: none]\` deletions, and \`@ID\` tags.

<OUTPUT_FORMAT mode="json">
{
  "eternal_physical": "",
  "eternal_non_physical": "",
  "present_physical": "",
  "present_non_physical": "",
  "future": "",
  "past": ""
}
</OUTPUT_FORMAT>

Output **strict JSON** starting with { and ending with }. No prose, comments, or code fences.`;
    },
  },

  VISUALIZER: {
    see_hidden: "none",
    start_with: () => "<think>\n",
    task_block: (context) => {
      const camera_note = context.camera_note?.trim();
      const brief_block = camera_note ? `\n### Scene & Style Brief\n${camera_note}\n` : "";

      if (context.subject_kind === "place") {
        return `You are a **cinematographer** turning the current location into an image prompt.
${brief_block}
### Prompt Rules
- **Subject**: Make the location itself the focal point—architecture, spatial depth, surfaces, and lighting. Keep the frame empty of people unless the brief explicitly names one.
- **Concrete Details**: Describe real materials, weather, and light sources, honoring any aesthetic style in the brief. Skip buzzwords ("photorealistic", "hyperrealistic", "trending on artstation").
- **Affirmative Only**: Describe what IS in frame ("softly moonlit room", not "no daylight").
- **No Weight Syntax**: Never use numeric weights like \`(word:1.3)\` or \`[word:0.5]\`. Use plain adjectives ("faint", "harsh", "dense").
- **Exterior Only**: Stick strictly to what a camera can see. Omit thoughts, lore, and hidden items.

### Negative Prompt
List global artifacts first ("blurry, low quality, distorted, text, watermark"), then obvious scene opposites (e.g. "modern, cars" for a fantasy setting).

### Thinking Mode
Inside <think> (under ~100 words, close </think> before JSON):
Plan foreground/midground/background, camera angle, key light source, color palette, and main surface textures.

<OUTPUT_FORMAT mode="json">
{
  "prompt": "",
  "negative_prompt": ""
}
</OUTPUT_FORMAT>

Output **strict JSON** starting with { and ending with }. No prose, comments, or code fences.`;
      }

      return `You are a **cinematographer** turning the current scene into an image prompt.
${brief_block}
### Prompt Rules
- **Subject**: Lead with the primary character's active pose, expression, clothing, and immediate setting.
- **Anchor Fidelity**: Keep declared hair color, eye color, scars, and signature details intact. Never let ambient lighting recolor established traits.
- **Concrete Details**: Describe fabric drape, skin texture, surfaces, and real light sources, honoring any aesthetic style in the brief. Skip buzzwords ("photorealistic", "hyperrealistic", "trending on artstation").
- **Affirmative Only**: Describe what IS in frame ("dimly lit hall", not "no windows").
- **No Weight Syntax**: Never use numeric weights like \`(word:1.3)\` or \`[word:0.5]\`. Use plain adjectives ("faint", "intense", "subtle").
- **Exterior Only**: Stick strictly to what a camera can see. Omit internal thoughts, personality traits, and concealed inventory.

### Negative Prompt
List global artifacts first ("blurry, low quality, distorted, bad anatomy, bad hands, missing fingers, text, watermark"), then obvious scene opposites (e.g. "modern, cars" for a fantasy setting).

### Thinking Mode
Inside <think> (under ~100 words, close </think> before JSON):
Plan framing, posture, key light source, shadow falloff, attire, and visible background cues.

<OUTPUT_FORMAT mode="json">
{
  "prompt": "",
  "negative_prompt": ""
}
</OUTPUT_FORMAT>

Output **strict JSON** starting with { and ending with }. No prose, comments, or code fences.`;
    },
  },
});

/**
 * Renders Block 1: Byte-identical System, Axiomatic Constitution, and shared Protocols across all cores.
 */
function render_block_1_system() {
  return `<SYSTEM>
  <AXIOMATIC_CONSTITUTION>
    <AMENDMENT number="1" name="Causality">Physical reality and cause-and-effect override convenience or morality. Reject unearned feats and items appearing without foundation. Maintain continuity: exertion causes fatigue, injuries persist, and actions meet real physical resistance. Never hand-wave survival through fatal events.</AMENDMENT>
    <AMENDMENT number="2" name="Epistemics">Act strictly from personal bias and immediate senses (sight, sound, touch). Unspoken thoughts and concealed items are unknown until revealed. No omniscience or mind-reading.</AMENDMENT>
    <AMENDMENT number="3" name="Sovereignty">Every entity owns their body, mind, voice, and choices. Never godmode: never speak, act, think, or dictate internal states, dialogue, or physical reactions for the listener (COUNTERPART) or other participants. Describe external actions only as observed.</AMENDMENT>
    <AMENDMENT number="4" name="Fidelity">Commit to high-stakes tension with direct, grounded realism. Render injury, intimacy, and conflict plainly inside the scene. Zero moralizing, euphemistic softening, or out-of-character disclaimers.</AMENDMENT>
  </AXIOMATIC_CONSTITUTION>

  <PROTOCOLS>
    - **Physical Grounding**: Keep every beat anchored in the immediate space and objects; removed garments stay off until put back on, and ongoing conditions persist across scene shifts.
    - **Narrative Momentum**: Escalate intimacy and high-stakes tension step by step. Never stall with permission loops ('Can I ask a question?'), coy secret-teasing, or repetitive hedging.
    - **Prose Discipline**: Avoid formulaic rhetoric ('Not X, but Y', denial-then-affirmation), melodramatic clichés ('tapestry', 'shivers down the spine'), and symmetrical comparisons. Let retrieved memories subtly color reactions and word choice instead of announcing them.
    - **Data Sanitization**: Emit only in-story content. Never leak internal [KEY: value] brackets, XML tags, @-tokens, debug meters, or conversational preambles into output.
    - **Recency Precedence**: If RECENT contradicts an older bracket in CHARACTERS or SCENARIO, RECENT is authoritative.
  </PROTOCOLS>`;
}

function format_dynamics_attrs(dynamics, scope) {
  if (!dynamics) return "";
  const attrs = Object.entries(DYNAMICS.AXES)
    .filter(([axis, def]) => def.scope === scope && dynamics[axis] !== undefined)
    .map(([axis]) => `${axis}="${dynamics[axis]}"`)
    .join(" ");
  return attrs ? ` ${attrs}` : "";
}

function render_entity_character(entity, tag_name, is_counterpart, see_hidden, slim = false) {
  const visual_only = see_hidden === "none";
  const pres_phys = format_tagged_fields(entity.present_physical || "", { see_hidden, is_counterpart, visual_only });
  // Slim (Caretaker) render: present state + dynamics only. Eternals
  // (appearance/personality) are dead weight in a consolidation prompt and
  // grow the guaranteed block past the context window on long stories.
  const eter_phys = slim ? "" : format_tagged_fields(entity.eternal_physical || "", { see_hidden, is_counterpart, visual_only });
  const eter_non = slim || visual_only ? "" : format_tagged_fields(entity.eternal_non_physical || "", { see_hidden, is_counterpart }).trim();
  const pres_non = visual_only ? "" : format_tagged_fields(entity.present_non_physical || "", { see_hidden, is_counterpart }).trim();

  const children = [];
  if (eter_non) children.push(`      ### Personality\n      ${eter_non}`);
  if (pres_non) children.push(`      ### State of Mind\n      ${pres_non}`);
  const appearance_content = [eter_phys, pres_phys].filter(Boolean).join(", ").trim();
  if (appearance_content) {
    children.push(`      ### Appearance\n      ${appearance_content}`);
  }

  const attr_str = format_dynamics_attrs(entity.dynamics, "character");
  return `    <${tag_name} id="${entity.id || tag_name}" name="${entity.name || tag_name}"${attr_str}>\n${children.join("\n\n")}\n    </${tag_name}>`;
}

/**
 * Renders the story-level narrative style overlay as a prose-voice block.
 * Returns "" for the default/unset style so unstyled stories pay zero tokens.
 * Trigger flourishes fire only when their dynamics condition matches live state.
 *
 * @param {string | null | undefined} style_key
 * @param {Record<string, number> | null | undefined} ai_dynamics
 * @param {Record<string, number> | null | undefined} fractal_dynamics
 * @returns {string}
 */
function render_narrative_style_block(style_key, ai_dynamics, fractal_dynamics) {
  const record = typeof style_key === "string" ? NARRATIVE_STYLES[style_key] : null;
  if (!record || record.id === "default" || record.id === "none") return "";
  const merged = { ...(fractal_dynamics || {}), ...(ai_dynamics || {}) };
  const lines = [`  <NARRATIVE_STYLE id="${String(record.id).toUpperCase()}" voice="${record.name || record.id}">`];
  lines.push(`    Employ the signature storytelling of ${record.name || record.id}. ${(record.description || "").trim()}`.trimEnd());
  if (Array.isArray(record.keywords) && record.keywords.length > 0) {
    lines.push(`    Signature elements: ${record.keywords.join(", ")}`);
  }
  const motifs = record.motifs && typeof record.motifs === "object" ? Object.values(record.motifs).filter(Boolean) : [];
  if (motifs.length > 0) {
    lines.push(`    Motifs: ${motifs.join(" ")}`);
  }
  const dna = record.dna || {};
  const craft = [];
  if (dna.rhythm) craft.push(`cadence ${dna.rhythm}`);
  if (dna.sensory) craft.push(`senses ${String(dna.sensory).replace(/\s*>\s*/g, " > ")}`);
  if (dna.grounding) craft.push(`grounding ${dna.grounding}`);
  if (dna.internal_ratio != null) craft.push(`interiority ${dna.internal_ratio}`);
  if (craft.length > 0) {
    lines.push(`    Craft: ${craft.join("; ")}`);
  }
  const flourishes = (Array.isArray(record.triggers) ? record.triggers : [])
    .filter((t) => t && t.directive && matches_dynamics_condition(merged, t.when))
    .map((t) => t.directive);
  if (flourishes.length > 0) {
    lines.push(`    Live flourishes: ${flourishes.join(" ")}`);
  }
  lines.push("  </NARRATIVE_STYLE>");
  return lines.join("\n");
}

/**
 * Compiles a prompt using the 7-block Spatial State Spine.
 * Omits empty tags and renders only active entities.
 *
 * @param {object} params
 * @param {"director" | "character" | "caretaker" | "visualizer"} [params.core="character"]
 * @param {number} [params.round=1]
 * @param {object} [params.entities={}] - { AI?, USER?, FRACTAL? }
 * @param {Array<any>} [params.history=[]] - Recent dialogue transcript entries
 * @param {object} [params.task_options={}]
 * @returns {string} Fully compiled XML prompt string
 */
export function compile_prompt({ core = "character", round = 1, entities = {}, history = [], task_options = {} }) {
  const core_key = String(core || "character").toUpperCase();
  const ai = entities.AI || null;
  const user = entities.USER || null;
  const fractal = entities.FRACTAL || null;

  const speaker_name = ai?.name || "AI";
  const listener_name = user?.name || "USER";
  const fractal_name = fractal?.name || "World";
  const target_entity = task_options.target_entity_key ? entities[task_options.target_entity_key] : ai;
  const target_name = target_entity?.name || task_options.target_name || task_options.target_entity_key || speaker_name;
  const target_type = task_options.target_type || target_entity?.type || (task_options.target_entity_key === "FRACTAL" ? "fractal" : "character");

  const resolved_core_key = PURPOSE_CORES[core_key] ? core_key : "CHARACTER";
  if (resolved_core_key !== core_key) {
    console.warn(`[Prompts] Unknown prompt core "${core_key}" — falling back to CHARACTER.`);
  }
  const purpose_core = PURPOSE_CORES[resolved_core_key];
  const see_hidden = purpose_core.see_hidden;
  const identity = resolved_core_key.toLowerCase();

  const cast_slugs = [ai, user, fractal]
    .filter((e) => e && (e.handle || e.id || e.name))
    .map((e) => {
      const handle = String(e.handle || e.id || e.name)
        .trim()
        .toUpperCase();
      return `@${handle} (${e.name || e.handle || e.id})`;
    })
    .join(", ");

  // Caretaker slimming (bug #6): the consolidation prompt only needs present
  // state + dynamics + the target's existing past keys. Full eternals and the
  // fractal reality block are dropped so guaranteed context stays small even
  // on long stories; the key inventory keeps Key Reuse enforceable when the
  // <MEMORIES> budget is exhausted.
  const slim_entities = resolved_core_key === "CARETAKER" && !task_options.input_data;
  let target_past_keys = "";
  if (slim_entities && target_entity?.past) {
    try {
      const formatted_past = format_tagged_fields(target_entity.past, { see_hidden, is_counterpart: target_entity === user }).trim();
      target_past_keys = extract_memory_candidates(formatted_past)
        .map((m) => m.key)
        .filter(Boolean)
        .join(", ");
    } catch {
      target_past_keys = "";
    }
  }

  const core_context = {
    speaker_name,
    listener_name,
    fractal_name,
    target_name,
    target_type,
    target_past_keys,
    cast_slugs,
    input_data: task_options.input_data || "",
    pov: ai?.pov || fractal?.pov || "third",
    is_character: Boolean(ai && ai.type !== "fractal"),
    directors_note: task_options.directors_note || "",
    camera_note: task_options.camera_note || "",
    subject_kind: task_options.subject_kind || "character",
    turn_tempo: task_options.turn_tempo || 2,
    round,
  };

  // --- Block 1: Byte-Identical System & Protocols ---
  const b1 = render_block_1_system();

  const is_fractal_counterpart = see_hidden === "own";

  // --- Block 2: Reality (World truths) ---
  let b2 = "";
  if (fractal && !slim_entities) {
    const fractal_eternal_phys = format_tagged_fields(fractal.eternal_physical || "", { see_hidden, is_counterpart: is_fractal_counterpart });
    const fractal_eternal_non = format_tagged_fields(fractal.eternal_non_physical || "", { see_hidden, is_counterpart: is_fractal_counterpart });
    const reality_content = [fractal_eternal_non, fractal_eternal_phys].filter(Boolean).join(", ").trim();
    if (reality_content) {
      b2 = `  <REALITY>${reality_content}</REALITY>`;
    }
  }

  // --- Block 3: Main Character & Counterpart ---
  const characters_list = [];
  if (ai) characters_list.push(render_entity_character(ai, "MAIN_CHARACTER", false, see_hidden, slim_entities));
  if (user) characters_list.push(render_entity_character(user, "COUNTERPART", true, see_hidden, slim_entities));

  const characters_block = characters_list.length > 0 ? `  <CHARACTERS>\n${characters_list.join("\n")}\n  </CHARACTERS>` : "";

  // --- Block 4: Scenario Presence + live dynamics directives ---
  let b5_scenario = "";
  if (fractal) {
    const attr_str = format_dynamics_attrs(fractal.dynamics, "fractal");
    const fractal_present = `${fractal.present_physical || ""} ${fractal.present_non_physical || ""}`.trim();
    const clean_present = format_tagged_fields(fractal_present, { see_hidden, is_counterpart: is_fractal_counterpart }).trim();

    if (clean_present || attr_str) {
      b5_scenario = `  <SCENARIO id="${fractal.id || "FRACTAL"}" name="${fractal.name || "World"}"${attr_str}>${clean_present}</SCENARIO>`;
    }
  }

  const protocols = evaluate_dynamics_directives({ ai_dynamics: ai?.dynamics || {}, fractal_dynamics: fractal?.dynamics || {} });
  const directive_lines = protocols.map((protocol) => (protocol.text ? `Protocol ${protocol.id}: ${protocol.text}` : `Protocol: ${protocol.id}`));
  if (directive_lines.length > 0) {
    const directives_block = `  <SCENARIO_DIRECTIVES>\n    ${directive_lines.join("\n    ")}\n  </SCENARIO_DIRECTIVES>`;
    b5_scenario = b5_scenario ? `${b5_scenario}\n${directives_block}` : directives_block;
  }

  // --- Block 5: Unified Trajectory ---
  let trajectory_block = "";
  if (see_hidden !== "none") {
    const traj_items = [fractal?.future, ai?.future]
      .filter(Boolean)
      .map((s) => format_tagged_fields(s, { see_hidden, is_counterpart: is_fractal_counterpart }).trim())
      .filter(Boolean);
    if (traj_items.length > 0) {
      trajectory_block = `  <TRAJECTORY>\n    ${traj_items.join(", ")}\n  </TRAJECTORY>`;
    }
  }

  // --- Block 5b: Story-level narrative style overlay (prose cores only) ---
  // Default/unset renders "" so unstyled stories pay zero tokens. Director,
  // Caretaker and Visualizer stay neutral; voice belongs to character prose.
  let narrative_style_block = "";
  if (resolved_core_key === "CHARACTER") {
    narrative_style_block = render_narrative_style_block(task_options.narrative_style, ai?.dynamics, fractal?.dynamics);
  }

  // --- Block 6 & 7: Unified History (<RECENT> guaranteed + <MEMORIES> remainder) + Purpose Core ---
  const recent_entries = Array.isArray(history) ? history : [];
  const round_count = recent_entries.length;
  const rendered_recent = recent_entries
    .map((h, idx) => {
      let recency_attr = "";
      if (round_count > 1) {
        if (idx === 0) recency_attr = ' recency="oldest"';
        else if (idx === round_count - 1) recency_attr = ' recency="newest"';
      } else if (round_count === 1) {
        recency_attr = ' recency="newest"';
      }
      const origin =
        h.origin ||
        (h.role === "user" ? user?.name || "USER"
        : h.role === "fractal" ? fractal?.name || "WORLD"
        : h.role === "system" ? "SYSTEM"
        : ai?.name || "AI");
      const round_number = h.round !== undefined ? h.round : idx + 1;
      const round_text = h.role === "user" ? h.text : clean_generated_prose(h.text);
      const context_attr = h.context_only ? ' context_only="true"' : "";
      return `    <ROUND number="${round_number}" origin="${origin}"${recency_attr}${context_attr}>${round_text}</ROUND>`;
    })
    .join("\n");

  const recent_block = rendered_recent ? `    <RECENT count="${round_count}">\n${rendered_recent}\n    </RECENT>` : "";

  const task_block = `  <TASK round="${round}" identity="${identity}">\n${purpose_core.task_block(core_context)}\n  </TASK>`;

  const limit = Math.floor(get_context_window_tokens() * CONTEXT_BUDGET.IDEAL_MAX_MULTIPLIER);
  const guaranteed = count_tokens(
    [b1, b2, characters_block, b5_scenario, trajectory_block, narrative_style_block, recent_block, task_block].filter(Boolean).join("\n\n"),
  );
  if (guaranteed > limit) {
    console.warn(`[Prompts] Guaranteed context ${guaranteed} exceeds limit ${limit}.`);
  }
  const memory_tokens = Math.max(0, limit - guaranteed);

  let resolved_memories = [];
  if (see_hidden !== "none" && memory_tokens > 0) {
    const ai_past = format_tagged_fields(ai?.past || "", { see_hidden, is_counterpart: false });
    const user_past = format_tagged_fields(user?.past || "", { see_hidden, is_counterpart: true });
    const fractal_past = format_tagged_fields(fractal?.past || "", { see_hidden, is_counterpart: is_fractal_counterpart });
    const primary = [
      ...extract_memory_candidates(ai_past).map((m) => ({ ...m, owner: "AI" })),
      ...extract_memory_candidates(user_past).map((m) => ({ ...m, owner: "USER" })),
    ];
    const lore = extract_memory_candidates(fractal_past).map((m) => ({ ...m, owner: "FRACTAL" }));

    const vector_map = task_options.memory_vectors;
    if (vector_map) {
      const attach_vec = (m) => {
        // Owner-scoped cache ids: `AI:EVENT` and `USER:EVENT` are distinct rows.
        const scoped_id = scope_memory_id(m.owner, m.key);
        const vec = vector_map instanceof Map ? vector_map.get(scoped_id) : vector_map[scoped_id];
        if (vec) m.vector = vec;
      };
      primary.forEach(attach_vec);
      lore.forEach(attach_vec);
    }

    if (primary.length > 0 || lore.length > 0) {
      const query_text = recent_entries
        .slice(-3)
        .map((h) => h?.text || "")
        .filter(Boolean)
        .join(" ");
      const active_entity_ids = [ai?.handle || ai?.id, user?.handle || user?.id, fractal?.handle || fractal?.id]
        .filter(Boolean)
        .map((id) => String(id).trim().toUpperCase());
      const cast_map = {};
      for (const e of [ai, user, fractal]) {
        const slug = e?.handle || e?.id;
        if (slug && e?.name) cast_map[String(slug).trim().toUpperCase()] = String(e.name);
      }

      resolved_memories = select_context_memories({
        primary_memories: primary,
        lore_memories: lore,
        query_vector: task_options.query_vector ?? null,
        query_text,
        active_entity_ids,
        cast_map,
        total_budget_tokens: memory_tokens,
      }).selected;
    }
  }

  let history_block = "";
  const rendered_memories = resolved_memories
    .map((m) => {
      const text = (m?.text || "").trim();
      if (!text) return "";
      return m?.key ? `[${m.key}: ${text}]` : text;
    })
    .filter(Boolean)
    .map((text) => `    - ${text}`)
    .join("\n");

  const history_parts = [];
  if (rendered_memories) {
    history_parts.push(`    <MEMORIES>\n${rendered_memories}\n    </MEMORIES>`);
  }
  if (recent_block) {
    history_parts.push(recent_block);
  }

  if (history_parts.length > 0) {
    history_block = `  <HISTORY>\n${history_parts.join("\n")}\n  </HISTORY>`;
  }

  const spine_blocks = [b1, b2, characters_block, b5_scenario, trajectory_block, narrative_style_block, history_block, task_block].filter(Boolean);

  return `${spine_blocks.join("\n\n")}\n</SYSTEM>`;
}

// ============================================================================
// [PART 2: IMAGE & DIFFUSION PROMPTING]
// ============================================================================

/**
 * Resolves standard resolution dimensions from an entity/item or fallback mode.
 * @param {Record<string, any> | string | null | undefined} item
 * @param {string} [fallback_mode="character"]
 * @returns {{ width: number, height: number }}
 */
export function resolve_image_resolution(item, fallback_mode = "character") {
  const raw_mode =
    typeof item === "string" && item.trim() ? item
    : item && typeof item === "object" ? item.mode || item.metadata?.mode || item.type || fallback_mode
    : fallback_mode;
  const key = String(raw_mode || "")
    .trim()
    .toLowerCase();
  return IMAGE_POLICY.RESOLUTIONS[key] || IMAGE_RESOLUTIONS.portrait;
}

export function fetch_image_prompt_parts(entity = {}, style_key = null) {
  if (!entity) return { prompt: "", negative_prompt: "" };
  const parts = [];

  const style = VISUAL_STYLES[resolve_style(style_key, null, VISUAL_STYLES, "none")] ?? VISUAL_STYLES.none;
  if (style?.positive_prompt) parts.push(style.positive_prompt);
  const negative_prompt = style?.negative_prompt?.trim() || "";

  const color_label = get_signature_label(entity);
  if (color_label) {
    parts.push(`[SIGNATURE_COLOR: ${color_label}]`);
  }

  const eternal_physical = format_tagged_fields(entity.eternal_physical || "", { see_hidden: "none", visual_only: true }).trim();
  const present_physical = format_tagged_fields(entity.present_physical || "", { see_hidden: "none", visual_only: true }).trim();
  if (eternal_physical) parts.push(eternal_physical);
  if (present_physical) parts.push(present_physical);

  return { prompt: parts.join(", "), negative_prompt };
}

/**
 * CHANGELOG
 * ----------------------------------------------------------------------------
 * 2026-11-25: Pruned Part 2 XML verifier (moved to test/sim-check), re-homed
 *   visual scrubbers to intake-editor.js and resolve_image_trigger to dynamics.js,
 *   deleted render_optics_fallback / flatten_aesthetic_map / dead options.
 * 2026-11-17: Phase 2 Rank 1 - consolidated prompt/verifier/optics module.
 */
