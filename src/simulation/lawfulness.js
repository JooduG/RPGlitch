/**
 * src/simulation/lawfulness.js
 * ============================================================================
 * ⚖️ DEVMODE LAWFULNESS & PROMPT-ADHERENCE AUDITOR (Rank 1, pure simulation)
 * ============================================================================
 *
 * Strictly a DevMode observability tool: audits generated prose and <think>
 * for data leaks, POV drift, tense drift, godmoding, Epistemic Wall secret
 * leakage, <think> budget, and complete endings. Never injected into prompts.
 *
 * Layer & Purity:
 * - Rank 1 pure simulation: stateless, no Svelte runes, no IndexedDB, no DOM.
 * - Imports only `@definitions` and sibling `./brackets.js`.
 * ============================================================================
 */

import { TEMPORAL_KEYS } from "@definitions";
import { parse_tagged_fields } from "./brackets.js";

const SECRET_STOPWORDS = new Set([
  "about",
  "above",
  "after",
  "again",
  "against",
  "almost",
  "alone",
  "along",
  "already",
  "also",
  "although",
  "always",
  "among",
  "another",
  "around",
  "because",
  "before",
  "behind",
  "being",
  "below",
  "beside",
  "between",
  "beyond",
  "could",
  "doing",
  "during",
  "either",
  "enough",
  "every",
  "everything",
  "first",
  "found",
  "further",
  "great",
  "having",
  "herself",
  "himself",
  "itself",
  "known",
  "later",
  "little",
  "maybe",
  "might",
  "never",
  "nothing",
  "often",
  "other",
  "others",
  "ourselves",
  "perhaps",
  "quite",
  "rather",
  "really",
  "several",
  "shall",
  "should",
  "since",
  "someone",
  "something",
  "sometimes",
  "somewhere",
  "still",
  "their",
  "theirs",
  "themselves",
  "there",
  "therefore",
  "these",
  "thing",
  "things",
  "those",
  "though",
  "through",
  "throughout",
  "together",
  "toward",
  "towards",
  "under",
  "until",
  "where",
  "whereas",
  "whether",
  "which",
  "while",
  "whose",
  "within",
  "without",
  "would",
  "yours",
  "yourself",
  "touch",
  "light",
  "shadow",
  "voice",
  "smile",
  "laugh",
  "heart",
  "blood",
  "breath",
  "hands",
  "chest",
  "clinical",
  "close",
  "quiet",
  "power",
  "truth",
  "control",
  "afraid",
  "trust",
  "guard",
  "space",
  "place",
  "world",
  "people",
  "frame",
  "watch",
  "feels",
  "holds",
  "looks",
  "turns",
  "wants",
  "knows",
  "keeps",
  "leaves",
  "hidden",
  "secret",
  "checking",
  "looking",
  "waiting",
  "walking",
  "talking",
  "holding",
  "moving",
  "running",
  "standing",
  "sitting",
  "calling",
  "pulling",
  "pushing",
  "turning",
  "leaving",
  "keeping",
  "feeling",
  "thinking",
  "knowing",
  "wanting",
  "getting",
  "taking",
  "making",
  "coming",
  "going",
  "saying",
  "trying",
  "asking",
  "working",
  "playing",
  "wearing",
  "showing",
  "hearing",
  "seeing",
  "smiling",
  "laughing",
  "breathing",
  "staring",
  "watching",
  "leaning",
  "reaching",
  "stepping",
  "opening",
  "closing",
  "nodding",
  "shaking",
]);

const IRREGULAR_PRESENT_RE =
  /\b(?:is|are|has|does|says|goes|takes|makes|comes|sees|knows|feels|stands|sits|holds|keeps|leaves|runs|falls|shakes|speaks|catches|draws|breaks)\b/gi;
const IRREGULAR_PAST_RE = /\b(?:was|were|had|did|said|went|took|made|came|saw|knew|felt|stood|sat|held|kept|left|ran|fell|shook|spoke|caught|drew|broke)\b/gi;
const REGULAR_PRESENT_RE = /\b(?:he|she|it|they|i|we)\s+([a-z]{3,}s)\b/gi;
const REGULAR_PAST_RE = /\b(?:he|she|it|they|i|we)\s+([a-z]{3,}ed)\b/gi;
const NON_PRESENT_VERBS = new Set(["this", "his", "its", "was", "has", "does", "is"]);
const NON_PAST_WORDS = new Set(["red", "bed"]);

function strip_quotes(text) {
  return String(text || "").replace(/"[^"]*"|“[^”]*”/g, " ");
}

function escape_regex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function collect_secret_exclusions(entities = {}, history = []) {
  const excluded = new Set(SECRET_STOPWORDS);
  for (const entity of [entities?.AI, entities?.USER, entities?.FRACTAL]) {
    if (!entity) continue;
    for (const raw of [entity.name, entity.handle, entity.id]) {
      if (typeof raw !== "string") continue;
      for (const part of raw.toLowerCase().split(/[^a-z]+/)) {
        if (part.length >= 4) excluded.add(part);
      }
    }
  }
  for (const row of Array.isArray(history) ? history : []) {
    if (row?.role !== "user" || typeof row.text !== "string") continue;
    for (const tok of row.text.toLowerCase().match(/[a-z]{5,}/g) || []) {
      excluded.add(tok);
    }
  }
  return excluded;
}

/**
 * Audits a generated AI turn for prompt adherence and Epistemic Wall compliance.
 *
 * @param {{ prose?: string, think?: string, entities?: object, history?: Array<any> }} [params={}]
 */
function audit_secret_leakage(raw_prose, entities, history) {
  const exclusions = collect_secret_exclusions(entities, history);
  const secret_tokens = new Set();
  let tracked_secrets = 0;

  for (const source of [entities?.USER, entities?.FRACTAL]) {
    if (!source) continue;
    for (const key of TEMPORAL_KEYS) {
      const field = source[key];
      if (typeof field !== "string" || !field) continue;
      for (const entry of parse_tagged_fields(field)) {
        if (entry.visibility !== "hide") continue;
        tracked_secrets++;
        for (const tok of String(entry.value || "")
          .toLowerCase()
          .match(/[a-z]{6,}/g) || []) {
          if (!exclusions.has(tok)) secret_tokens.add(tok);
        }
      }
    }
  }

  const prose_lower = raw_prose.toLowerCase();
  const secret_leaks = [];
  for (const tok of secret_tokens) {
    if (new RegExp(`\\b${escape_regex(tok)}\\b`).test(prose_lower)) secret_leaks.push(tok);
  }
  return { secret_leaks, tracked_secrets };
}

function audit_godmoding(narration, user_name) {
  const raw_user_first = String(user_name || "")
    .trim()
    .split(/\s+/)[0]
    .replace(/[^a-zA-Z]/g, "");
  const subject_pat = raw_user_first.length >= 3 ? `(?:you|${escape_regex(raw_user_first)})` : "you";
  const godmode_re = new RegExp(
    `\\b${subject_pat}\\s+(?:feel|feels|felt|think|thinks|thought|realize|realizes|realized|decide|decides|decided|want|wants|wanted|wonder|wonders|hesitate|hesitates|flinch|flinches|smile|smiles|nod|nods|blush|blushes|shiver|shivers)\\b`,
    "gi",
  );
  const godmode = [];
  const seen = new Set();
  for (const m of narration.matchAll(godmode_re)) {
    const hit = m[0].toLowerCase();
    if (seen.has(hit)) continue;
    seen.add(hit);
    godmode.push(hit);
    if (godmode.length >= 4) break;
  }
  return godmode;
}

export function audit_turn_lawfulness({ prose = "", think = "", entities = {}, history = [] } = {}) {
  const raw_prose = String(prose || "");
  const narration = strip_quotes(raw_prose);

  const leaks = [];
  if (/\[[A-Z][A-Z0-9_ ]{1,24}:[^\]]+\]/.test(raw_prose)) leaks.push("bracket");
  if (/<\/?(?:think|system|round|character|scenario|memories|task|protocols)\b/i.test(raw_prose)) leaks.push("xml");
  if (/@[A-Z0-9_-]{2,}/i.test(raw_prose)) leaks.push("@handle");
  if (/^(?:here is|sure|certainly|as an ai)\b/i.test(raw_prose.trim())) leaks.push("meta");

  const expected_pov = String(entities?.AI?.pov || "third").toLowerCase();
  const first_person_hits = (narration.match(/\b(?:i|me|my|myself)\b/gi) || []).length;
  const pov_ok =
    narration.trim().length < 15 ? true
    : expected_pov === "first" ? first_person_hits > 0
    : first_person_hits === 0;
  const pov = { expected: expected_pov, ok: pov_ok, first_person_hits };

  let present = (narration.match(IRREGULAR_PRESENT_RE) || []).length;
  let past = (narration.match(IRREGULAR_PAST_RE) || []).length;
  for (const m of narration.matchAll(REGULAR_PRESENT_RE)) {
    if (!NON_PRESENT_VERBS.has(m[1].toLowerCase())) present++;
  }
  for (const m of narration.matchAll(REGULAR_PAST_RE)) {
    if (!NON_PAST_WORDS.has(m[1].toLowerCase())) past++;
  }
  const pct = present + past > 0 ? Math.round((present / (present + past)) * 100) : 100;
  const present_tense = { pct, present, past };

  const godmode = audit_godmoding(narration, entities?.USER?.name);
  const { secret_leaks, tracked_secrets } = audit_secret_leakage(raw_prose, entities, history);

  const trimmed_think = String(think || "").trim();
  const think_words = trimmed_think ? trimmed_think.split(/\s+/).length : 0;
  const think_over_budget = think_words > 140;
  const complete_ending = /[.!?…"”'’*)\]]$/.test(raw_prose.trim());

  const issues = [];
  if (leaks.length > 0) issues.push(`Data leak: ${leaks.join(", ")}`);
  if (!pov.ok) issues.push(`POV drift (expected ${pov.expected})`);
  if (present + past >= 4 && pct < 70) issues.push(`Past tense drift (${pct}% present)`);
  if (godmode.length > 0) issues.push(`Godmode: ${godmode.join(", ")}`);
  if (secret_leaks.length > 0) issues.push(`Secret leak: ${secret_leaks.join(", ")}`);
  if (think_over_budget) issues.push(`Think over budget (${think_words}w)`);
  if (!complete_ending) issues.push("Truncated ending");

  return {
    passed: issues.length === 0,
    issues,
    leaks,
    pov,
    present_tense,
    godmode,
    secret_leaks,
    tracked_secrets,
    think_words,
    think_over_budget,
    complete_ending,
  };
}
