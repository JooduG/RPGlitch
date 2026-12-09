/**
 * src/simulation/prompts.js
 * ============================================================================
 * 📜 UNIFIED PROMPT PIPELINE & VISUAL OPTICS (Rank 1, pure simulation)
 * ============================================================================
 *
 * Core Responsibilities:
 * - Purpose-core registry (`PURPOSE_CORES`): defines `DIRECTOR`, `CARETAKER`,
 *   `CHARACTER`, and `VISUALIZER` identities, Epistemic Wall visibility
 *   (`see_hidden`), `start_with` anchors, and `<TASK>` blocks.
 * - 7-block Spatial State Spine compiler (`compile_prompt`): assembles
 *   KV-cache-stable `<SYSTEM>` / `<AXIOMATIC_CONSTITUTION>` (plus `<PROTOCOLS>`
 *   for `CHARACTER`), `<REALITY>`, `<CHARACTERS>`, `<SCENARIO>` +
 *   `<SCENARIO_DIRECTIVES>`, `<TRAJECTORY>`, `<HISTORY>` (Sieve RAG
 *   `<MEMORIES>` + `<RECENT>`), and `<TASK>`.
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
import { ENTITY_TAXONOMY, TEMPORAL_FIELD_SYNTAX, TEMPORAL_KEYS, VISUAL_STYLES } from "@definitions";
import { count_tokens, get_context_window_tokens, get_signature_label, PALETTE, resolve_entity_type } from "@utils";
import { format_tagged_fields } from "./brackets.js";
import { evaluate_dynamics_directives } from "./dynamics.js";
import { clean_generated_prose } from "./llm-output.js";
import { extract_memory_candidates, select_context_memories } from "./retrieval.js";

// ============================================================================
// [PART 1: XML NARRATIVE COMPILATION]
// ============================================================================

const JSON_OUTPUT_GUARD = "Output strict JSON starting with { and ending with }. No prose, comments, or code fences.";

/**
 * Renders the thinking mode requirements block (Character Immersion vs. Pure Analysis).
 * Renders structured <think> mode directives while escaping XML tags for verifier safety.
 *
 * @param {object} options
 * @param {"immersion" | "analysis"} options.mode
 * @param {string} [options.lens=""] - Domain-specific focus points
 * @param {number} [options.max_words=120] - Target word count budget for the reasoning process
 * @param {boolean} [options.pivot_pov=false] - Whether to enforce 1st-to-3rd person pivot at \</think\>
 * @returns {string} Formatted markdown/text directives for <TASK>
 */
function render_thinking_mode({ mode = "analysis", lens = "", max_words = 120, pivot_pov = false } = {}) {
  if (mode === "immersion") {
    const pov_rule =
      pivot_pov ?
        "\n    4. **Perspective Pivot**: Close \\</think\\> before prose. Pivot to third-person ('he', 'she', 'they'); never use 'I' or 'me' outside \\</think\\>."
      : "\n    4. **Boundary**: Close \\</think\\> before prose. Emit no visible prose inside \\<think\\>.";

    return `    ### Thinking Mode
    [Role Immersion] In your thinking process inside \\<think\\> (under ~${max_words} words):
    1. **Inner Monologue**: Raw first-person thoughts in parentheses, e.g. "(He's stalling. Keep your hand near the latch.)" with no label prefix.
    2. **Appraise**: Never repeat opening stage directions. Appraise the counterpart's motives and subtext in first person ("I feel...", "I suspect...").
    3. **Observable Action**: Commit to one physical tell or sensory shift. Never pre-draft spoken dialogue.${pov_rule}`;
  }

  const lens_lines = lens ? `\n    Focus strictly on:\n${lens}` : "";

  return `    ### Thinking Mode
    [Analysis] Inside \\<think\\> (under ~${max_words} words):
    1. **Objective Reasoning**: State causality and response planning directly without parenthetical inner monologue, first-person emotion, or roleplay.${lens_lines}
    2. **Boundary**: Close \\</think\\> before output. Emit no visible content inside \\<think\\>.`;
}

const CARETAKER_OUTPUT_TEMPLATE = JSON.stringify(Object.fromEntries(TEMPORAL_KEYS.map((key) => [key, ""])), null, 2)
  .split("\n")
  .map((line) => `      ${line}`)
  .join("\n")
  .trimStart();

/**
 * Co-located Purpose Core Definitions.
 * Each core bundles its identity, Epistemic Wall visibility, startWith token, opening line, and task block.
 */
export const PURPOSE_CORES = Object.freeze({
  DIRECTOR: {
    identity: "director",
    see_hidden: "all",
    start_with: () => "<think>\n",
    resolve_identity_text: "You are the Director orchestrating simulation mechanics and staging.",
    task_block: () => {
      const thinking_block = render_thinking_mode({
        max_words: 80,
        lens: `    - Causality & stakes: evaluate recent physical actions and participant hazards
    - Dynamics deltas & tension: calibrate numerical tension shifts`,
      });

      return `${thinking_block}

    ### Dynamics deltas *(\`dynamics_deltas\`)*
    - Signed integer adjustments *(base meters live on ${DYNAMICS.SCALE.MIN}-${DYNAMICS.SCALE.MAX}, clipped to ${DYNAMICS.DELTA.CLIP})*.
    - Standard turn shift: **${DYNAMICS.DELTA.STANDARD}**
    - Dramatic turn shift: **${DYNAMICS.DELTA.EXTREME}**
    - Calibrate integer deltas for narrative tension; avoid extreme swings.

    <OUTPUT_FORMAT mode="json">
      {
        "dynamics_deltas": { "chaos": 0, "intensity": 0, "openness": 0, "affinity": 0, "velocity": 0, "entropy": 0 },
        "directors_note": "Scene guidance for MAIN_CHARACTER or SCENARIO (never direct or script COUNTERPART)",
        "camera_note": "Frame physical posture, lighting, and camera angle for visual synthesis"
      }
    </OUTPUT_FORMAT>

    ${JSON_OUTPUT_GUARD}`;
    },
  },

  CARETAKER: {
    identity: "caretaker",
    see_hidden: "all",
    start_with: () => "<think>\nDelta check: ",
    resolve_identity_text: (context) =>
      `You are the Continuum Caretaker for target entity "${context.target_name}". Organize temporal state into canonical profile brackets.`,
    task_block: (context) => {
      const type = resolve_entity_type(context.target_type);
      const directive = (key) => ENTITY_TAXONOMY[key][type].description;
      const input_block = context.input_data ? `\n  <INPUT kind="ingestion">\n${context.input_data}\n  </INPUT>\n` : "";

      const thinking_block = render_thinking_mode({
        max_words: 120,
        lens: `    - Entity change delta: identify what physical, emotional, or agenda state evolved
    - Temporal quadrant routing: map facts to eternal, present, future, or past
    - Bracket precision: preserve existing keys, delete cleared states via [KEY: none], ensure @TARGET syntax`,
      });

      return `${thinking_block}

    ### Directives
    - **Eternal Baseline (\`eternal_physical\`, \`eternal_non_physical\`)**:
      - Physical: ${directive("eternal_physical")}
      - Non-Physical: ${directive("eternal_non_physical")}
      - Leave empty \`""\` unless establishing baseline lore or an irreversible transformation occurred.
    - **Present State (\`present_physical\`, \`present_non_physical\`)**:
      - Physical: ${directive("present_physical")}
      - Non-Physical: ${directive("present_non_physical")}
    - **Future Agenda (\`future\`)**: ${directive("future")}
    - **Past Memories (\`past\`)**: ${directive("past")}
    - **Delta-Only Principle**: Emit ONLY non-empty \`"[KEY: value]"\` strings for fields being established, updated, or polished; leave all other fields empty \`""\`.
    - **Consolidation Scope**: Consolidate only \`ROUND\` entries without \`context_only="true"\`. \`context_only\` rounds show the newest state: use them to avoid writing superseded present state, never record facts from them.

    ### Continuity & Signal Rules
    - **Priority**: Retain cause-and-effect outcomes, consequential emotional/relational shifts (event + significance), secrets/knowledge boundaries (who knows, suspects, or conceals), and unresolved obligations or open threads.
    - **Transitions & Silence**: Preserve meaningful before-and-after transitions instead of flattening changed states into timeless traits; silence is not proof of resolution, recovery, or reversal.
    - **User Agency**: For the User entity, record only explicitly stated actions, intentions, or feelings; never extrapolate unstated internal states.
    - **Signal over Noise**: Omit filler banter, repeated scenery, and minor gestures; never manufacture a memory when nothing consequential occurred.

    ### Bracket Mutation Rules
    - ${TEMPORAL_FIELD_SYNTAX}
    - Matching keys cleanly overwrite existing state (e.g. \`[CHEST: bare]\` replaces \`[CHEST: shirt]\`).
    - Use \`[KEY: cleared]\` or \`[KEY: none]\` to delete an established state.${context.cast_slugs ? `\n    - Active cast @IDs: ${context.cast_slugs}.` : ""}

    <OUTPUT_FORMAT mode="json">
      ${CARETAKER_OUTPUT_TEMPLATE}
    </OUTPUT_FORMAT>${input_block}
    ${JSON_OUTPUT_GUARD}`;
    },
  },

  CHARACTER: {
    identity: "character",
    see_hidden: "own",
    start_with: ({ is_character = true, directors_note = "" } = {}) => `<think>${String(directors_note || "").trim()}\n${is_character ? "(" : ""}`,
    resolve_identity_text: (context) =>
      context.is_character ?
        `You are ${context.speaker_name}, the main character of ${context.fractal_name}. ${context.listener_name} is also here.`
      : `You are the narrator of ${context.fractal_name}, setting the opening scene. Describe the environment and atmosphere; never speak as a character.`,
    task_block: (context) => {
      const is_first_person = context.is_character && context.pov === "first";
      const perspective_rule = ENTITY_TAXONOMY.pov[is_first_person ? "first" : "third"].description;

      const thinking_block =
        context.is_character ?
          render_thinking_mode({ mode: "immersion", max_words: 120, pivot_pov: !is_first_person })
        : render_thinking_mode({
            max_words: 80,
            lens: `    - Physical causality & spatial resistance: how the environment shifts or obstructs
    - Atmospheric shift & environmental reaction: weather, ambient lighting, sensory pressure
    - Sensory hook for protagonist agency: leave an unanswered sensory clue or physical affordance`,
          });

      return `    ### Pacing & Posture
    - Write in **present tense**.
    - Deliver crisp, grounded interaction calibrated to a tempo of **${context.turn_tempo} beat(s)**.
    - ${perspective_rule}
    - **Spoken Dialogue**: Deliver clipped, uneven spoken lines braided into immediate physical action and tactile grit.
    - **Notation & Choice**: Use *italics* for unspoken subtext, **bold** for high-impact beats, and "double quotes" for spoken dialogue. End on complete punctuation. When encountering {Option A | Option B} syntax, select and commit to ONE contextually fitting option.

${thinking_block}`;
    },
  },

  VISUALIZER: {
    identity: "visualizer",
    see_hidden: "none",
    start_with: () => "<think>\n",
    resolve_identity_text: "You are the Sensory Cortex synthesizing visual staging and descriptive optics.",
    task_block: (context) => {
      const camera_note = String(context.camera_note || "").trim();
      const aesthetic_direction =
        camera_note ?
          `\n    ### Aesthetic Direction\n    Anchor the visual staging to the following camera note and aesthetic style:\n    - ${camera_note}\n`
        : "";

      const is_place = context.subject_kind === "place";
      const focal_directive =
        is_place ?
          "**Place Staging Mandate**: The location itself is the primary focal subject. Emphasize architectural geometry, atmospheric depth, textures, and lighting. Keep the scene devoid of people unless the camera note explicitly names one."
        : "**Focal Subject & Pose**: Immediately establish the primary subject, active physical posture, concrete expression, and primary setting.";

      const thinking_block = render_thinking_mode({
        max_words: 120,
        lens: `    - Spatial Depth & Geometry: foreground, midground, background, and camera perspective
    - Light Sources: key light source, shadow falloff, color palette
    - Attire & Textures: fabric materials, physical surfaces, and visible details`,
      });

      return `${thinking_block}
${aesthetic_direction}
    ### Prompt Synthesis
    Synthesize an evocative photographic or artistic description in natural prose:
    - ${focal_directive}
    - **Sensory Optics & Textures**: Focus on physical surfaces, fabric drape, skin texture, and concrete light sources. Avoid empty buzzwords ('photorealistic', 'hyperrealistic', 'trending on artstation').
    - **Weight Discipline**: Never emit numeric weight math ('(word:1.3)', '[word:0.5]'). Emphasize through descriptive vocabulary and attenuation ('subtle', 'intense', 'faint').
    - **Affirmative Description**: Describe what IS visible in frame ('softly moonlit room' instead of 'no daylight').
    - **Signature Anchor Fidelity**: Preserve declared hair color, eye color, scars, and signature accents from the character sheet. Never allow environmental lighting to recolor established traits.
    - **Filter Discipline**: Focus strictly on visible exterior details. Omit internal thoughts, psychological traits, and inventory items.

    ### Negative Prompt
    Confine negative constraints strictly to global artifacts in \`negative_prompt\`. Start with standard quality anchors ("blurry, low quality, distorted, bad anatomy, bad hands, missing fingers, text, watermark") and append scene-specific opposites (e.g. "modern, cars" for a fantasy setting).

    <OUTPUT_FORMAT mode="json">
      {
        "prompt": "",
        "negative_prompt": ""
      }
    </OUTPUT_FORMAT>

    ${JSON_OUTPUT_GUARD}`;
    },
  },
});

/**
 * Renders Block 1: Byte-identical System, Axiomatic Constitution, and shared Protocols across all cores.
 */
function render_block_1_system() {
  return `<SYSTEM>
  <AXIOMATIC_CONSTITUTION>
    <AMENDMENT number="1" name="Causality">Physical reality and causality supersede consensus or morality. Reject unearned feats and items without tangible foundation. Maintain state continuity: exertion causes fatigue, damage persists, and actions demand localized physical resistance. Never hallucinate survival across fatal events.</AMENDMENT>
    <AMENDMENT number="2" name="Epistemics">Act strictly from internal bias and immediate sensory horizons (sight, sound, touch). Unvoiced thoughts and concealed items are Null Data across the Epistemic Wall. Omniscience and telepathy are prohibited.</AMENDMENT>
    <AMENDMENT number="3" name="Sovereignty">Every entity owns their body, mind, voice, and choices. Never godmode: never speak, act, think, or attribute internal states, dialogue, or physiological reactions for the listener (COUNTERPART) or other participants. Describe external actions only as observed.</AMENDMENT>
    <AMENDMENT number="4" name="Fidelity">Simulate high-stakes adversarial tension with uncompromising descriptive realism. Render physical trauma, intimacy, and psychological grit directly through diegetic prose. Zero moralizing, euphemistic softening, or meta-disclaimers.</AMENDMENT>
  </AXIOMATIC_CONSTITUTION>

  <PROTOCOLS>
    - **Physical Grounding**: Anchor every beat in localized objects and tactile continuity; removed garments stay off until redressed, and sensory conditions persist across scene shifts.
    - **Narrative Momentum**: Advance intimacy and high-stakes tension through gradual, stage-by-stage escalation. Never stall with permission loops ('Can I ask a question?'), teasing secrets, or begging quotas.
    - **Prose Discipline**: Ban formulaic rhetoric ('Not X, but Y', denial-then-affirmation), melodramatic clichés ('tapestry', 'shivers down the spine'), and symmetrical comparisons. Weave retrieved memories into involuntary physical reflex.
    - **Data Sanitization**: Emit strictly diegetic story content. Never leak internal [KEY: value] brackets, XML tags, @-tokens, debug meters, or conversational preambles into output.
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

function render_entity_character(entity, tag_name, is_counterpart, see_hidden) {
  const visual_only = see_hidden === "none";
  const pres_phys = format_tagged_fields(entity.present_physical || "", { see_hidden, is_counterpart, visual_only });
  const eter_phys = format_tagged_fields(entity.eternal_physical || "", { see_hidden, is_counterpart, visual_only });
  const eter_non = format_tagged_fields(entity.eternal_non_physical || "", { see_hidden, is_counterpart }).trim();
  const pres_non = format_tagged_fields(entity.present_non_physical || "", { see_hidden, is_counterpart }).trim();

  const children = [];
  if (eter_non) children.push(`      ### Personality\n      ${eter_non}`);
  if (pres_non) children.push(`      ### State of Mind\n      ${pres_non}`);
  const appearance_content = [pres_phys, eter_phys].filter(Boolean).join("\n      ").trim();
  if (appearance_content) {
    children.push(`      ### Appearance\n      ${appearance_content}`);
  }

  const attr_str = format_dynamics_attrs(entity.dynamics, "character");
  return `    <${tag_name} id="${entity.id || tag_name}" name="${entity.name || tag_name}"${attr_str}>\n${children.join("\n\n")}\n    </${tag_name}>`;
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

  const purpose_core = PURPOSE_CORES[core_key] || PURPOSE_CORES.CHARACTER;
  const see_hidden = purpose_core.see_hidden;
  const identity = purpose_core.identity;

  const cast_slugs = [ai, user, fractal]
    .filter((e) => e && (e.id || e.name))
    .map(
      (e) =>
        `@${String(e.id || e.name)
          .trim()
          .toUpperCase()} (${e.name || e.id})`,
    )
    .join(", ");

  const core_context = {
    speaker_name,
    listener_name,
    fractal_name,
    target_name,
    target_type,
    cast_slugs,
    input_data: task_options.input_data || "",
    pov: ai?.pov || "third",
    is_character: Boolean(ai && ai.type !== "fractal"),
    directors_note: task_options.directors_note || "",
    camera_note: task_options.camera_note || "",
    subject_kind: task_options.subject_kind || "character",
    turn_tempo: task_options.turn_tempo || 2,
    round,
  };

  const identity_text =
    typeof purpose_core.resolve_identity_text === "function" ? purpose_core.resolve_identity_text(core_context) : purpose_core.resolve_identity_text;

  // --- Block 1: Byte-Identical System & Protocols ---
  const b1 = render_block_1_system();

  // --- Block 2: Reality (World truths) ---
  let b2 = "";
  if (fractal) {
    const fractal_eternal_phys = format_tagged_fields(fractal.eternal_physical || "", { see_hidden, is_counterpart: false });
    const fractal_eternal_non = format_tagged_fields(fractal.eternal_non_physical || "", { see_hidden, is_counterpart: false });
    const reality_content = [fractal_eternal_phys, fractal_eternal_non].filter(Boolean).join("\n").trim();
    if (reality_content) {
      b2 = `  <REALITY>${reality_content}</REALITY>`;
    }
  }

  // --- Block 3: Main Character & Counterpart ---
  const characters_list = [];
  if (ai) characters_list.push(render_entity_character(ai, "MAIN_CHARACTER", false, see_hidden));
  if (user) characters_list.push(render_entity_character(user, "COUNTERPART", true, see_hidden));

  const characters_block = characters_list.length > 0 ? `  <CHARACTERS>\n${characters_list.join("\n")}\n  </CHARACTERS>` : "";

  // --- Block 4: Scenario Presence + live dynamics directives ---
  let b5_scenario = "";
  if (fractal) {
    const attr_str = format_dynamics_attrs(fractal.dynamics, "fractal");
    const fractal_present = `${fractal.present_physical || ""} ${fractal.present_non_physical || ""}`.trim();
    const clean_present = format_tagged_fields(fractal_present, { see_hidden, is_counterpart: false }).trim();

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
  const traj_items = [fractal?.future, ai?.future]
    .filter(Boolean)
    .map((s) => format_tagged_fields(s, { see_hidden, is_counterpart: false }).trim())
    .filter(Boolean);
  if (traj_items.length > 0) {
    trajectory_block = `  <TRAJECTORY>\n    ${traj_items.join("\n    ")}\n  </TRAJECTORY>`;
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

  const identity_header = identity_text ? `    ${identity_text}\n\n` : "";
  const task_block = `  <TASK round="${round}" identity="${identity}">\n${identity_header}${purpose_core.task_block(core_context)}\n  </TASK>`;

  const limit = Math.floor(get_context_window_tokens() * CONTEXT_BUDGET.IDEAL_MAX_MULTIPLIER);
  const guaranteed = count_tokens([b1, b2, characters_block, b5_scenario, trajectory_block, recent_block, task_block].filter(Boolean).join("\n\n"));
  if (guaranteed > limit) {
    console.warn(`[Prompts] Guaranteed context ${guaranteed} exceeds limit ${limit}.`);
  }
  const memory_tokens = Math.max(0, limit - guaranteed);

  let resolved_memories = [];
  if (see_hidden !== "none" && memory_tokens > 0) {
    const ai_past = format_tagged_fields(ai?.past || "", { see_hidden, is_counterpart: false });
    const user_past = format_tagged_fields(user?.past || "", { see_hidden, is_counterpart: true });
    const fractal_past = format_tagged_fields(fractal?.past || "", { see_hidden, is_counterpart: false });
    const primary = [...extract_memory_candidates(ai_past), ...extract_memory_candidates(user_past)];
    const lore = extract_memory_candidates(fractal_past);

    const vector_map = task_options.memory_vectors;
    if (vector_map) {
      const attach_vec = (m) => {
        const vec = vector_map instanceof Map ? vector_map.get(m.key) : vector_map[m.key];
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
      const active_entity_ids = [ai?.id, user?.id, fractal?.id].filter(Boolean).map((id) => String(id).trim().toUpperCase());
      const cast_map = {};
      for (const e of [ai, user, fractal]) {
        if (e?.id && e?.name) cast_map[String(e.id).trim().toUpperCase()] = String(e.name);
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

  const spine_blocks = [b1, b2, characters_block, b5_scenario, trajectory_block, history_block, task_block].filter(Boolean);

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

export function fetch_image_prompt_parts(entity = {}) {
  if (!entity) return { prompt: "", negative_prompt: "" };
  const parts = [];

  const style = entity.visual_style ? (VISUAL_STYLES[entity.visual_style] ?? VISUAL_STYLES.none) : null;
  if (style?.positive_prompt) parts.push(style.positive_prompt);
  const negative_prompt = style?.negative_prompt?.trim() || "";

  const color_label = get_signature_label(entity);
  if (color_label) {
    const hex = /** @type {Record<string, string>} */ (PALETTE)[color_label];
    parts.push(hex ? `[SIGNATURE_COLOR: ${color_label} ${hex}]` : color_label);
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
 *   visual scrubbers to llm-output.js and resolve_image_trigger to dynamics.js,
 *   deleted render_optics_fallback / flatten_aesthetic_map / dead options.
 * 2026-11-17: Phase 2 Rank 1 - consolidated prompt/verifier/optics module.
 */
