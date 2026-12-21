/**
 * @file src/engine/index.js
 * Public runtime barrel for `@engine` (Rank 4).
 */

export { chrono_engine, generate_closing, generate_user_draft, run_mock, toggle_ai_vs_ai, is_ai_vs_ai_active } from "./chrono.svelte.js";
export { import_entities, parse_entity_profile } from "./lifecycle.js";
export { capture_story_image, refine_image_prompt } from "./scenography.js";
