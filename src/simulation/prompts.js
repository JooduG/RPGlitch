/**
 * src/simulation/prompts.js
 * ============================================================================
 * 📜 UNIFIED PROMPT PIPELINE & VISUAL OPTICS (Rank 1, pure simulation)
 * ============================================================================
 *
 * Core Responsibilities:
 * - Purpose-core registry (`PURPOSE_CORES`): defines `CHARACTER`,
 *   `CARETAKER`, and `VISUALIZER` identities, Epistemic Wall visibility
 *   (`see_hidden`), `start_with` anchors, and `<TASK>` blocks.
 * - 7-block Spatial State Spine compiler (`compile_prompt`): assembles
 *   KV-cache-stable `<SYSTEM>` / `<AXIOMATIC_CONSTITUTION>` / `<PROTOCOLS>`,
 *   `<NARRATIVE_STYLE>` (CHARACTER only), `<REALITY>`, `<CHARACTERS>`,
 *   `<SCENARIO>`, `<TRAJECTORY>`, `<HISTORY>` (Sieve RAG `<MEMORIES>` + `<RECENT>`),
 *   and `<TASK>`.
 * - Visual optics & resolution helpers (`resolve_image_resolution`,
 *   `fetch_image_prompt`): resolves diffusion dimensions and extracts
 *   visual style + signature color + filtered physical traits.
 *
 * Layer & Purity:
 * - Rank 1 pure simulation: stateless, deterministic, no Svelte runes, no
 *   IndexedDB, no DOM.
 * - Imports only Rank 0 (`@config`, `@definitions`, `@utils`) and siblings
 *   (`./brackets.js`, `./retrieval.js`).
 * ============================================================================
 */

import { CONTEXT_BUDGET, IMAGE_POLICY } from "@config";
import { ENTITY_TAXONOMY, NARRATIVE_STYLES, TEMPORAL_FIELD_SYNTAX, VISUAL_STYLES } from "@definitions";
import {
  count_tokens,
  create_relational_context,
  get_context_window_tokens,
  get_signature_label,
  parse_macros,
  resolve_entity_type,
  resolve_style_entry,
} from "@utils";
import { format_tagged_fields } from "./brackets.js";
import { strip_cognition_blocks } from "./intake-editor.js";
import { extract_memory_candidates, scope_memory_id, select_context_memories } from "./retrieval.js";

// [PART 1: XML NARRATIVE COMPILATION]

/**
 * Co-located Purpose Core Definitions.
 * Each core bundles its identity, Epistemic Wall visibility, startWith token, and task block.
 */
export const PURPOSE_CORES = Object.freeze({
  CHARACTER: {
    see_hidden: "own",
    start_with: () => "<think>\n",
    task_block: (context) => {
      const pov = context.pov || "third";
      const cue_block = context.physics_cue ? `\n\n${context.physics_cue}` : "";
      return `You are ${context.speaker_name}, the **main character** of ${context.fractal_name}. ${context.listener_name} is also here.

Never write dialogue, thoughts, or actions for ${context.listener_name}. ${context.listener_name} speaks and acts for themselves.

### Pacing & Style
- **Tense**: Write in **present tense**.
- **POV**: ${ENTITY_TAXONOMY.pov[pov].description}
- **Dialogue**: Keep spoken lines natural and integrated with physical action.
- **Notation & Choice**: Use *italics* for unspoken subtext, **bold** for emphasis, and "double quotes" for speech. End on complete punctuation.

### Thinking Mode
Inside <think> (under ~120 words, close </think> before visible output):
1. **Inner Monologue**: Write raw thoughts in parentheses with no label prefixes.
2. **Read the Room**: React to subtext and motives without repeating stage directions.
3. **Commit**: Pick one concrete physical action or tell. Do not pre-draft spoken dialogue.${cue_block}`;
    },
  },

  CARETAKER: {
    see_hidden: "all",
    start_with: () => "<think>\nDelta check: ",
    task_block: (context) => {
      const type = resolve_entity_type(context.target_type);
      const field = (key) => ENTITY_TAXONOMY[key][type].description;
      const entity_handles_line =
        context.entity_handles ?
          `\n- **Entity Tagging**: Use \`@HANDLE\` tokens ONLY for exact handles in the active entities (${context.entity_handles}). Never invent new \`@HANDLE\` tokens for sub-locations, rooms, or objects—write those in plain text.`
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
- **Name** (\`name\`): Exact canonical name from \`<INPUT>\`, or \`""\` if unnamed.
- **Summary** (\`summary\`): Concise 1-sentence core concept, or \`""\`.
- **Eternal Physical** (\`eternal_physical\`): ${field("eternal_physical")}
- **Eternal Non-Physical** (\`eternal_non_physical\`): ${field("eternal_non_physical")}
- **Present Physical** (\`present_physical\`): ${field("present_physical")}
- **Present Non-Physical** (\`present_non_physical\`): ${field("present_non_physical")}
- **Future** (\`future\`): ${field("future")}
- **Past** (\`past\`): ${field("past")}

### Directives
- **Faithful Extraction**: Populate every field supported by \`<INPUT>\`; leave unsupported fields \`""\`. Never invent traits or backstory absent from the source.
- **No Placeholders**: Never echo field instructions or placeholder descriptions as values; leave unsupported fields \`""\`.
- **Bracket & Key Syntax**: ${TEMPORAL_FIELD_SYNTAX} Use alphanumeric \`UPPER_SNAKE_CASE\` keys only (\`A–Z\`, \`0–9\`, \`_\` — no spaces or hyphens).

### Thinking Mode
Inside <think> (under ~120 words, close </think> before JSON):
Sort every concrete fact from \`<INPUT>\` into the right temporal quadrant and verify clean \`UPPER_SNAKE_CASE\` bracket syntax.

<OUTPUT_FORMAT mode="json">
{
  "name": "",
  "summary": "",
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
- **Eternal Physical** (\`eternal_physical\`): ${field("eternal_physical")} Leave \`""\` unless an irreversible change occurred.
- **Eternal Non-Physical** (\`eternal_non_physical\`): ${field("eternal_non_physical")} Leave \`""\` unless an irreversible change occurred.
- **Present Physical** (\`present_physical\`): ${field("present_physical")}
- **Present Non-Physical** (\`present_non_physical\`): ${field("present_non_physical")}
- **Future** (\`future\`): ${field("future")}
- **Past** (\`past\`): ${field("past")}

### Directives
- **Delta & Scope**: Record only concrete changes from \`ROUND\` entries without \`context_only="true"\`; leave untouched fields \`""\`.${user_agency_line}
- **Continuity**: Ongoing conditions, injuries, locations, and promises persist until explicitly reversed. Emit \`[LOCATION: ...]\` when the scene moves, and \`[KEY: none]\` when an item or state is lost, spent, or removed (\`[CLOTHING: none]\` clears all worn clothing).
- **Explicit Facts Only**: Record only what the rounds explicitly show—never infer unstated names, motives, or relations.
- **Key Reuse**: Record each distinct event once in \`past\`. Reuse existing keys verbatim when updating a matching event. Existing past keys are immutable history: never overwrite one with a different fact — a new event always gets a new key, even a related one.${keys_line}
- **Real Values Only**: Never emit placeholder values ("previously established", "see above") — record the concrete fact or leave the field "". One fact carries one key: when an event matches an existing past key, reuse that exact key even if you would phrase it differently.
- **Syntax**: ${TEMPORAL_FIELD_SYNTAX} Use alphanumeric \`UPPER_SNAKE_CASE\` keys only (\`A–Z\`, \`0–9\`, \`_\`). Matching keys overwrite old values except \`INVENTORY\` and \`STASH\` (which append).${entity_handles_line}

### Thinking Mode
Inside <think> (under ~40 words, close </think> before JSON):
List only what changed for "${context.target_name}" and map each change to its quadrant and key.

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
      const image_prompt = context.image_prompt?.trim();
      const brief_block = image_prompt ? `\n### Scene & Style Brief\n${image_prompt}\n` : "";

      const is_fractal = context.target_type === "fractal";
      const subject_rule =
        is_fractal ?
          "Make the location itself the focal point—architecture, spatial depth, surfaces, and lighting. Keep the frame empty of people unless the brief explicitly names one."
        : "Always prioritize depicting the primary character themselves—face, expression, upper body, and attire from the Appearance block above—before any loose props or background details.\n- **Anchor Fidelity**: Keep declared hair color, eye color, scars, and signature details intact. Never let ambient lighting recolor established traits.";
      const affirmative_example = is_fractal ? '("softly moonlit room", not "no daylight")' : '("dimly lit hall", not "no windows")';
      const detail_prefix = is_fractal ? "real materials, weather, and light sources" : "fabric drape, skin texture, surfaces, and real light sources";
      const exterior_omit = is_fractal ? "thoughts, lore, and hidden items" : "internal thoughts, personality traits, and concealed inventory";
      const thinking_plan =
        is_fractal ?
          "Plan foreground/midground/background, camera angle, key light source, color palette, and main surface textures."
        : "Plan framing, posture, key light source, shadow falloff, attire, and visible background cues.";
      const opening =
        is_fractal ?
          "You are a **cinematographer** turning the current location into an image prompt."
        : "You are a **cinematographer** turning the current scene into an image prompt.";

      return `${opening}
${brief_block}
### Prompt Rules
- **Subject**: ${subject_rule}
- **Concrete Details**: Describe ${detail_prefix}, honoring any aesthetic style in the brief; keep any named style, studio, or artist from the brief verbatim. Skip buzzwords ("photorealistic", "hyperrealistic", "trending on artstation").
- **Affirmative Only**: Describe what IS in frame ${affirmative_example}.
- **No Weight Syntax**: Never use numeric weights like \`(word:1.3)\` or \`[word:0.5]\`. Use plain adjectives ("faint", "harsh", "dense").
- **Exterior Only**: Stick strictly to what a camera can see. Omit ${exterior_omit}.

### Thinking Mode
Inside <think> (under ~100 words, close </think> before JSON):
${thinking_plan}

<OUTPUT_FORMAT mode="json">
{
  "prompt": ""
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

/**
 * Slim Block 1 for the VISUALIZER core: the cinematographer does not need the
 * narrative constitution/protocols (permission loops, Recency Precedence
 * against a RECENT block that is not rendered for this core, etc.).
 */
function render_block_1_visualizer_system() {
  return `<SYSTEM>
  <ROLE>Visual prompt cinematographer. Emit only the requested JSON image prompt.</ROLE>`;
}

/**
 * Expands reserved perspective tokens (`@ME`, `@YOU`, `@SPEAKER`, `@LISTENER`,
 * etc.) after Epistemic Wall filtering. Concrete entity handles (`@ORION`)
 * pass through untouched.
 */
function expand_entity_text(text, owner, entities) {
  if (!text || !text.includes("@")) return text || "";
  const counterpart =
    owner && owner === entities.AI ? entities.USER
    : owner && owner === entities.USER ? entities.AI
    : null;
  const rel_ctx = create_relational_context({ owner, me: owner, speaker: owner, you: counterpart, listener: counterpart });
  return parse_macros(text, rel_ctx, entities);
}

/**
 * Formats an entity's two eternal quadrants under one visibility perspective.
 * The non-physical quadrant is trimmed unless trim_non_physical is false
 * (the fractal REALITY block historically renders it untrimmed).
 */
function format_eternal_quadrants(
  entity,
  { see_hidden, is_counterpart, visual_only = false, include_eternals = true, trim_non_physical = true, entities = {} },
) {
  const eternal_physical =
    include_eternals ?
      expand_entity_text(format_tagged_fields(entity.eternal_physical || "", { see_hidden, is_counterpart, visual_only }), entity, entities)
    : "";
  let eternal_non_physical = "";
  if (include_eternals && !visual_only) {
    const formatted = expand_entity_text(format_tagged_fields(entity.eternal_non_physical || "", { see_hidden, is_counterpart }), entity, entities);
    eternal_non_physical = trim_non_physical ? formatted.trim() : formatted;
  }
  return { eternal_physical, eternal_non_physical };
}

function render_entity_character(entity, tag_name, is_counterpart, see_hidden, slim = false, entities = {}) {
  const visual_only = see_hidden === "none";
  const pres_phys = expand_entity_text(format_tagged_fields(entity.present_physical || "", { see_hidden, is_counterpart, visual_only }), entity, entities);
  // Slim (Caretaker) render: present state only. Eternals
  // (appearance/personality) are dead weight in a consolidation prompt and
  // grow the guaranteed block past the context window on long stories.
  const { eternal_physical: eter_phys, eternal_non_physical: eter_non } = format_eternal_quadrants(entity, {
    see_hidden,
    is_counterpart,
    visual_only,
    include_eternals: !slim,
    entities,
  });
  const pres_non =
    visual_only ? "" : expand_entity_text(format_tagged_fields(entity.present_non_physical || "", { see_hidden, is_counterpart }), entity, entities).trim();

  const children = [];
  if (eter_non) children.push(`      ### Personality\n      ${eter_non}`);
  if (pres_non) children.push(`      ### State of Mind\n      ${pres_non}`);
  const appearance_content = [eter_phys, pres_phys].filter(Boolean).join(", ").trim();
  if (appearance_content) {
    children.push(`      ### Appearance\n      ${appearance_content}`);
  }

  return `    <${tag_name} handle="${entity.handle || tag_name}" name="${entity.name || tag_name}">\n${children.join("\n\n")}\n    </${tag_name}>`;
}

/**
 * Renders the story-level narrative style overlay as a single concise prose-voice paragraph.
 * Returns "" for the default/unset style so unstyled stories pay zero tokens.
 *
 * @param {string | null | undefined} style_key
 * @returns {string}
 */
function render_narrative_style_block(style_key) {
  const normalized = typeof style_key === "string" ? style_key.trim() : "";
  const record = normalized ? NARRATIVE_STYLES[normalized] : null;
  if (normalized && normalized !== "default" && (!record || !record.prompt?.trim())) {
    console.warn(`[Prompts] Narrative style "${normalized}" not found or has empty prompt — omitting <NARRATIVE_STYLE>.`);
    return "";
  }
  if (!record || record.id === "default" || !record.prompt?.trim()) {
    return "";
  }
  return `  <NARRATIVE_STYLE id="${String(record.id).toUpperCase()}" voice="${record.name || record.id}">\n    Governing voice: this style controls sentence rhythm, diction, and what the narrator notices, overriding default prose habits wherever they conflict with persona content (persona decides what happens; this voice decides how it is told).\n    ${record.prompt.trim()}\n  </NARRATIVE_STYLE>`;
}

/**
 * Ensures no two entities in the active trio share a handle in one prompt.
 * Returns shallow clones with disambiguated handles (e.g., `HANDLE_2`) only
 * when a collision occurs.
 */
function disambiguate_entity_handles(entities = {}) {
  const used = new Set();
  const next = { ...entities };
  for (const role of ["AI", "USER", "FRACTAL"]) {
    const entity = entities[role];
    if (!entity) continue;
    const base = String(entity.handle || entity.id || role)
      .trim()
      .toUpperCase();
    let candidate = base;
    let suffix = 2;
    while (used.has(candidate)) {
      candidate = `${base}_${suffix++}`;
    }
    used.add(candidate);
    if (candidate !== base || !entity.handle) {
      next[role] = { ...entity, handle: candidate };
    }
  }
  return next;
}

/**
 * Builds an uppercase `@HANDLE -> display name` lookup map from an entity list.
 * Disambiguates colliding handles deterministically (`HANDLE_2`, ...).
 * @param {Array<Record<string, any> | null | undefined>} entities
 * @returns {Record<string, string>}
 */
export function build_cast_map(entities = []) {
  const cast_map = {};
  for (const entity of entities) {
    const raw_handle = entity?.handle || entity?.id;
    if (!raw_handle || !entity?.name) continue;
    const base = String(raw_handle).trim().toUpperCase();
    let handle = base;
    let suffix = 2;
    while (Object.prototype.hasOwnProperty.call(cast_map, handle)) {
      handle = `${base}_${suffix++}`;
    }
    cast_map[handle] = String(entity.name);
  }
  return cast_map;
}

/**
 * Compiles a prompt using the 7-block Spatial State Spine.
 * Omits empty tags and renders only active entities.
 *
 * @param {object} params
 * @param {"character" | "caretaker" | "visualizer"} [params.core="character"]
 * @param {number} [params.round=1]
 * @param {object} [params.entities={}] - { AI?, USER?, FRACTAL? }
 * @param {Array<any>} [params.history=[]] - Recent dialogue transcript entries
 * @param {object} [params.task_options={}]
 * @returns {string} Fully compiled XML prompt string
 */
function build_recent_block(recent_entries, { ai, user, fractal }) {
  const round_count = recent_entries.length;
  const rendered_recent = recent_entries
    .map((h, index) => {
      let recency_attr = "";
      if (round_count > 1) {
        if (index === 0) recency_attr = ' recency="oldest"';
        else if (index === round_count - 1) recency_attr = ' recency="newest"';
      } else if (round_count === 1) {
        recency_attr = ' recency="newest"';
      }
      const origin =
        h.origin ||
        (h.role === "user" ? user?.name || "USER"
        : h.role === "fractal" ? fractal?.name || "WORLD"
        : h.role === "system" ? "SYSTEM"
        : ai?.name || "AI");
      const round_number = h.round !== undefined ? h.round : index + 1;
      const round_text = h.role === "user" ? h.text : strip_cognition_blocks(h.text);
      const context_attr = h.context_only ? ' context_only="true"' : "";
      return `    <ROUND number="${round_number}" origin="${origin}"${recency_attr}${context_attr}>${round_text}</ROUND>`;
    })
    .join("\n");

  return rendered_recent ? `    <RECENT count="${round_count}">\n${rendered_recent}\n    </RECENT>` : "";
}

function resolve_prompt_memories({ ai, user, fractal, entities, see_hidden, is_fractal_counterpart, recent_entries, task_options, memory_tokens }) {
  const ai_past = format_tagged_fields(ai?.past || "", { see_hidden, is_counterpart: false });
  const user_past = format_tagged_fields(user?.past || "", { see_hidden, is_counterpart: true });
  const fractal_past = format_tagged_fields(fractal?.past || "", { see_hidden, is_counterpart: is_fractal_counterpart });
  const primary = [
    ...extract_memory_candidates(ai_past).map((m) => ({ ...m, text: expand_entity_text(m.text, ai, entities), owner: "AI" })),
    ...extract_memory_candidates(user_past).map((m) => ({ ...m, text: expand_entity_text(m.text, user, entities), owner: "USER" })),
  ];
  const lore = extract_memory_candidates(fractal_past).map((m) => ({ ...m, text: expand_entity_text(m.text, fractal, entities), owner: "FRACTAL" }));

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

  if (primary.length === 0 && lore.length === 0) return [];

  const query_text = recent_entries
    .slice(-3)
    .map((h) => h?.text || "")
    .filter(Boolean)
    .join(" ");
  const active_entity_ids = [ai?.handle || ai?.id, user?.handle || user?.id, fractal?.handle || fractal?.id]
    .filter(Boolean)
    .map((id) => String(id).trim().toUpperCase());
  const cast_map = build_cast_map([ai, user, fractal]);

  return select_context_memories({
    primary_memories: primary,
    lore_memories: lore,
    query_vector: task_options.query_vector ?? null,
    query_text,
    active_entity_ids,
    cast_map,
    total_budget_tokens: memory_tokens,
  }).selected;
}

function build_history_block(resolved_memories, recent_block) {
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
  if (rendered_memories) history_parts.push(`    <MEMORIES>\n${rendered_memories}\n    </MEMORIES>`);
  if (recent_block) history_parts.push(recent_block);
  return history_parts.length > 0 ? `  <HISTORY>\n${history_parts.join("\n")}\n  </HISTORY>` : "";
}

function build_prompt_core_context({ entities, ai, user, fractal, see_hidden, slim_entities, task_options, round }) {
  const speaker_name = ai?.name || "AI";
  const listener_name = user?.name || "USER";
  const fractal_name = fractal?.name || "World";
  const target_entity = task_options.target_entity_key ? entities[task_options.target_entity_key] : ai;
  const target_name = target_entity?.name || task_options.target_name || task_options.target_entity_key || speaker_name;
  const target_type = task_options.target_type || target_entity?.type || (task_options.target_entity_key === "FRACTAL" ? "fractal" : "character");

  const entity_handles = [ai, user, fractal]
    .filter((e) => e && (e.handle || e.id || e.name))
    .map((e) => {
      const handle = String(e.handle || e.id || e.name)
        .trim()
        .toUpperCase();
      return `@${handle} (${e.name || e.handle || e.id})`;
    })
    .join(", ");

  // Caretaker slimming (bug #6): drop full eternals and the fractal reality
  // block to keep guaranteed context small on long stories; keep
  // target_past_keys so Key Reuse remains enforceable when <MEMORIES> fills.
  let target_past_keys = "";
  if (slim_entities && target_entity?.past) {
    const formatted_past = format_tagged_fields(target_entity.past, { see_hidden, is_counterpart: target_entity === user }).trim();
    target_past_keys = extract_memory_candidates(formatted_past)
      .map((m) => m.key)
      .filter(Boolean)
      .join(", ");
  }

  return {
    speaker_name,
    listener_name,
    fractal_name,
    target_name,
    target_type,
    target_past_keys,
    entity_handles,
    input_data: task_options.input_data || "",
    pov: task_options.pov || ai?.pov || "third",
    image_prompt: task_options.image_prompt || "",
    physics_cue: typeof task_options.physics_cue === "string" ? task_options.physics_cue.trim() : "",
    round,
  };
}

function build_world_blocks({ fractal, ai, user, entities, see_hidden, is_fractal_counterpart, visual_only, slim_entities }) {
  let b2 = "";
  if (fractal && !slim_entities) {
    const { eternal_physical: fractal_eternal_phys, eternal_non_physical: fractal_eternal_non } = format_eternal_quadrants(fractal, {
      see_hidden,
      is_counterpart: is_fractal_counterpart,
      visual_only,
      trim_non_physical: false,
      entities,
    });
    const reality_content = [fractal_eternal_non, fractal_eternal_phys].filter(Boolean).join(", ").trim();
    if (reality_content) b2 = `  <REALITY>${reality_content}</REALITY>`;
  }

  const characters_list = [];
  if (ai) characters_list.push(render_entity_character(ai, "MAIN_CHARACTER", false, see_hidden, slim_entities, entities));
  if (user) characters_list.push(render_entity_character(user, "COUNTERPART", true, see_hidden, slim_entities, entities));
  const characters_block = characters_list.length > 0 ? `  <CHARACTERS>\n${characters_list.join("\n")}\n  </CHARACTERS>` : "";

  let b5_scenario = "";
  if (fractal) {
    const fractal_present =
      visual_only ? `${fractal.present_physical || ""}`.trim() : `${fractal.present_physical || ""} ${fractal.present_non_physical || ""}`.trim();
    const clean_present = expand_entity_text(
      format_tagged_fields(fractal_present, { see_hidden, is_counterpart: is_fractal_counterpart, visual_only }),
      fractal,
      entities,
    ).trim();
    if (clean_present) b5_scenario = `  <SCENARIO handle="${fractal.handle || "FRACTAL"}" name="${fractal.name || "World"}">${clean_present}</SCENARIO>`;
  }

  let trajectory_block = "";
  if (see_hidden !== "none") {
    const traj_items = [
      fractal?.future ?
        expand_entity_text(format_tagged_fields(fractal.future, { see_hidden, is_counterpart: is_fractal_counterpart }), fractal, entities).trim()
      : "",
      ai?.future ? expand_entity_text(format_tagged_fields(ai.future, { see_hidden, is_counterpart: false }), ai, entities).trim() : "",
    ].filter(Boolean);
    if (traj_items.length > 0) trajectory_block = `  <TRAJECTORY>\n    ${traj_items.join(", ")}\n  </TRAJECTORY>`;
  }

  return { b2, characters_block, b5_scenario, trajectory_block };
}

export function compile_prompt({ core = "character", round = 1, entities = {}, history = [], task_options = {} }) {
  const core_key = String(core || "character").toUpperCase();
  const safe_entities = disambiguate_entity_handles(entities);
  const ai = safe_entities.AI || null;
  const user = safe_entities.USER || null;
  const fractal = safe_entities.FRACTAL || null;

  const resolved_core_key = PURPOSE_CORES[core_key] ? core_key : "CHARACTER";
  if (resolved_core_key !== core_key) {
    console.warn(`[Prompts] Unknown prompt core "${core_key}" — falling back to CHARACTER.`);
  }
  const purpose_core = PURPOSE_CORES[resolved_core_key];
  const see_hidden = purpose_core.see_hidden;
  const identity = resolved_core_key.toLowerCase();
  const slim_entities = resolved_core_key === "CARETAKER" && !task_options.input_data;

  const core_context = build_prompt_core_context({ entities: safe_entities, ai, user, fractal, see_hidden, slim_entities, task_options, round });

  const b1 = resolved_core_key === "VISUALIZER" ? render_block_1_visualizer_system() : render_block_1_system();
  const is_fractal_counterpart = see_hidden === "own";
  const visual_only = see_hidden === "none";
  const { b2, characters_block, b5_scenario, trajectory_block } = build_world_blocks({
    fractal,
    ai,
    user,
    entities: safe_entities,
    see_hidden,
    is_fractal_counterpart,
    visual_only,
    slim_entities,
  });

  // Narrative style overlay (CHARACTER only): default/unset renders "" for
  // zero tokens; Caretaker and Visualizer stay neutral.
  const narrative_style_block = resolved_core_key === "CHARACTER" ? render_narrative_style_block(task_options.narrative_style) : "";
  const recent_entries = Array.isArray(history) ? history : [];
  const recent_block = build_recent_block(recent_entries, { ai, user, fractal });
  // Critical-stall teeth: the tier-4 cue repeats at the RECENT tail (right after
  // the history it must override), in addition to its TASK Commit-step site.
  const raw_physics_cue = typeof task_options.physics_cue === "string" ? task_options.physics_cue.trim() : "";
  const critical_stall_tail = recent_block && raw_physics_cue.includes("(critical stall)") ? `\n    ${raw_physics_cue}` : "";
  const recent_block_with_tail = recent_block + critical_stall_tail;
  const task_block = `  <TASK round="${round}" identity="${identity}">\n${purpose_core.task_block(core_context)}\n  </TASK>`;

  const limit = Math.floor(get_context_window_tokens() * CONTEXT_BUDGET.IDEAL_MAX_MULTIPLIER);
  const guaranteed = count_tokens(
    [b1, narrative_style_block, b2, characters_block, b5_scenario, trajectory_block, recent_block_with_tail, task_block].filter(Boolean).join("\n\n"),
  );
  if (guaranteed > limit) console.warn(`[Prompts] Guaranteed context ${guaranteed} exceeds limit ${limit}.`);
  const memory_tokens = Math.max(0, limit - guaranteed);

  const resolved_memories =
    see_hidden !== "none" && !slim_entities && memory_tokens > 0 ?
      resolve_prompt_memories({ ai, user, fractal, entities: safe_entities, see_hidden, is_fractal_counterpart, recent_entries, task_options, memory_tokens })
    : [];

  const history_block = build_history_block(resolved_memories, recent_block_with_tail);
  const spine_blocks = [b1, narrative_style_block, b2, characters_block, b5_scenario, trajectory_block, history_block, task_block].filter(Boolean);
  return `${spine_blocks.join("\n\n")}\n</SYSTEM>`;
}

// [PART 2: IMAGE & DIFFUSION PROMPTING]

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
  return IMAGE_POLICY.RESOLUTIONS[key] || IMAGE_POLICY.RESOLUTIONS.portrait;
}

/**
 * Strips internal `[TAXONOMY_KEY: value]` wrappers from style prompt text,
 * leaving plain descriptive phrases for the visualizer/diffusion model.
 * Style entries are authored in bracket-key form shared with entity
 * profiles; those keys are internal taxonomy and must never leak into
 * image prompts.
 */
export function unwrap_taxonomy_keys(text) {
  if (typeof text !== "string" || !text) return "";
  return text.replace(/\[([A-Z][A-Z0-9_]*):\s*([^\]]+)\]/g, "$2").trim();
}

export function fetch_image_prompt(entity = {}, style_key = null) {
  if (!entity) return "";
  const parts = [];

  const style = resolve_style_entry(style_key, VISUAL_STYLES);
  if (style?.prompt) parts.push(unwrap_taxonomy_keys(style.prompt));

  const color_label = get_signature_label(entity);
  if (color_label) {
    parts.push(color_label.toLowerCase());
  }

  if (entity.type !== "fractal") {
    parts.push(`portrait of ${entity.name || "character"}, clear face, expression, head and shoulders`);
  }

  const eternal_physical = format_tagged_fields(entity.eternal_physical || "", { see_hidden: "none", visual_only: true }).trim();
  const present_physical = format_tagged_fields(entity.present_physical || "", { see_hidden: "none", visual_only: true }).trim();
  if (eternal_physical) parts.push(eternal_physical);
  if (present_physical) parts.push(present_physical);

  return parts.join(", ");
}

/**
 * CHANGELOG
 * ----------------------------------------------------------------------------
 * 2026-11-25: Pruned Part 2 XML verifier (moved to test/sim-check), re-homed
 *   visual scrubbers to intake-editor.js,
 *   deleted render_optics_fallback / flatten_aesthetic_map / dead options.
 * 2026-11-17: Phase 2 Rank 1 - consolidated prompt/verifier/optics module.
 */
