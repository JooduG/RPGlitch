/**
 * src/data/exporters.js
 * 📚 STORY MARKDOWN TRANSCRIPT & EXPORT ENGINE (pure, no runes)
 *
 * Core Responsibilities:
 * - Compiles a story session record and its chronological simulation-log entries into clean, portable markdown.
 * - Formats narrative beats:
 *   - Narrator / Fractal / Prologue / Epilogue -> Multi-line markdown blockquotes (`> text`).
 *   - User / Persona -> Bold attribution (`**Name:** text` or `**You:** text`).
 *   - AI Characters -> Bold character name (`**Character:** text`).
 *   - System Telemetry -> Italicized notes (`_text_`), omitted by default for pure story immersion.
 * - Strips `<think>` cognition blocks before export.
 * - Generates sanitized, timestamped download filenames (`story-{slug}-{YYYY-MM-DD}.md`).
 *
 * Consumed by:
 * - `src/ui/organisms/Console.svelte` (Dev console story export).
 * ============================================================================
 */

import { ROLES } from "@config";
import { filter_narrative_messages, normalize_history_beat } from "@simulation";
import { format_datetime, format_iso_date } from "@utils";
import { coerce_numeric_key, db } from "./db.js";
import { load_log } from "./story-library.js";

// [SECTION 1: JSDOC SCHEMAS]

/**
 * @typedef {Object} StoryExportOptions
 * @property {boolean} [include_system=false] - Whether to include system telemetry entries.
 */

/**
 * @typedef {Object} StoryRecord
 * @property {string} [title] - Title of the story fragment.
 * @property {string} [state] - Active state (active, concluded, collapsed).
 * @property {string} [conclusion_status] - Concluded status descriptor.
 * @property {number} [last_played] - Epoch timestamp of last turn.
 * @property {number} [updated_at] - Epoch timestamp of last update.
 * @property {boolean} [is_concluded] - Flag indicating conclusion.
 */

// [SECTION 2: BEAT FORMATTING ENGINE]

/**
 * Escapes a markdown image caption so `]`/newlines in prompt text cannot
 * break out of the `![caption](src)` enclosure.
 * @param {string} caption
 * @returns {string}
 */
function escape_image_caption(caption) {
  return String(caption)
    .replace(/\\/g, "\\\\")
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]")
    .replace(/\s*\n\s*/g, " ")
    .trim();
}

/**
 * Formats an image destination, angle-wrapping when the URL contains
 * characters that would terminate a bare markdown destination.
 * @param {string} src
 * @returns {string}
 */
function format_image_destination(src) {
  return /[\s()]/.test(src) ? `<${src}>` : src;
}

/**
 * Collapses embedded newlines so names/titles cannot inject structure
 * (headings, new beats) into the exported document.
 * @param {string} value
 * @returns {string}
 */
function flatten_inline_text(value) {
  return String(value)
    .replace(/\s*\n\s*/g, " ")
    .trim();
}

/**
 * Formats a raw simulation-log entry into a clean markdown beat. Returns null for empty entries.
 * @param {Record<string, any> | unknown} entry - Log entry to format.
 * @param {StoryExportOptions} [options={}]
 * @returns {string | null} Formatted markdown string, or null if filtered.
 */
function format_story_beat(entry, options = {}) {
  if (!entry || typeof entry !== "object") return null;

  const beat = normalize_history_beat(entry, { include_cognition: false, normalize_whitespace: false });
  if (!beat) return null;

  if (beat.role === "system" && !options.include_system) return null;

  const first_attachment = beat.attachments[0] || null;
  const image_src = typeof first_attachment?.src === "string" && first_attachment.src.trim() ? first_attachment.src.trim() : null;

  if (!beat.text && !image_src) return null;

  const is_narrator_or_fractal = beat.role === "fractal" || ROLES.fractal.includes(beat.raw_role.toLowerCase());

  if (image_src) {
    const prompt_caption =
      typeof first_attachment?.metadata?.prompt === "string" && first_attachment.metadata.prompt.trim() ?
        first_attachment.metadata.prompt.trim()
      : "Scene Illustration";
    const image_md = `![${escape_image_caption(prompt_caption)}](${format_image_destination(image_src)})`;
    if (!beat.text) return image_md;
    return `${image_md}\n\n${is_narrator_or_fractal ? `> ${beat.text.replace(/\n+/g, "\n> ")}` : beat.text}`;
  }

  if (is_narrator_or_fractal) {
    return `> ${beat.text.replace(/\n+/g, "\n> ")}`;
  }

  if (beat.role === "system") {
    return `_${beat.text.replace(/\n+/g, " ")}_`;
  }

  const raw_name = flatten_inline_text(String(/** @type {Record<string, any>} */ (entry).character_name || "")).replace(/\*/g, "\\*");
  const label = beat.role === "user" ? raw_name || "You" : raw_name || beat.origin || "Unknown";
  return `**${label}:** ${beat.text.replace(/\n+/g, " ")}`;
}

// [SECTION 3: DOCUMENT COMPILATION ENGINE]

/**
 * Compiles a story record and its simulation-log entries into a clean markdown document.
 * @param {StoryRecord} [story={}] - Story metadata record.
 * @param {Array<Record<string, any>>} [entries=[]] - Array of chronological log entries.
 * @param {StoryExportOptions} [options={}]
 * @returns {string} Fully compiled markdown transcript.
 */
function export_story_markdown(story = {}, entries = [], options = {}) {
  const title = flatten_inline_text(String(story.title || "Untitled Fragment")) || "Untitled Fragment";
  const is_collapsed = story.conclusion_status === "COLLAPSED" || story.state === "collapsed";
  const is_concluded = is_collapsed || story.state === "concluded" || !!story.is_concluded;
  const state_label =
    is_collapsed ? "Collapsed (Tragic Ending)"
    : is_concluded ? "Concluded"
    : "Active";

  const raw_log = Array.isArray(entries) ? entries : [];
  const log = options.include_system ? raw_log : filter_narrative_messages(raw_log, { keep_resolved_image_rows: true });
  const formatted_beats = [];

  for (const entry of log) {
    const beat = format_story_beat(entry, options);
    if (beat) {
      formatted_beats.push(beat);
    }
  }

  const timestamp = story.last_played ?? story.updated_at;
  const lines = [`# ${title}`, "", `> **State:** ${state_label} · **Last played:** ${format_datetime(timestamp)} · **Beats:** ${formatted_beats.length}`, ""];

  for (const beat of formatted_beats) {
    lines.push(beat);
    lines.push("");
  }

  return lines.join("\n").trim() + "\n";
}

// [SECTION 4: EXPORT FILENAME BUILDER]

/**
 * Builds a standardized download filename for story exports (`story-{slug}-{YYYY-MM-DD}.md`).
 * @param {StoryRecord} [story={}] - Target story record.
 * @param {Date} [date=new Date()] - Date stamp for filename.
 * @returns {string} Sanitized filename string.
 */
function build_story_export_filename(story = {}, date = new Date()) {
  const slug =
    String(story.title || "story")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48)
      .replace(/-+$/g, "") || "story";

  return `story-${slug}-${format_iso_date(date)}.md`;
}

/**
 * Loads a story and its full simulation log from IndexedDB and exports a Markdown document with filename.
 * @param {string | number} story_id
 * @param {StoryRecord | null} [fallback_story=null]
 * @param {StoryExportOptions} [options={}]
 * @returns {Promise<{ markdown: string, filename: string, story: StoryRecord }>}
 */
export async function export_story_record(story_id, fallback_story = null, options = {}) {
  const coerced_id = coerce_numeric_key(story_id);
  const row = await db.stories.get(coerced_id);
  const story = { ...row, ...fallback_story };
  const entries = await load_log(story_id);
  const markdown = export_story_markdown(story, entries, options);
  const filename = build_story_export_filename(story);
  return { markdown, filename, story };
}
