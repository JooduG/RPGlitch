/**
 * ============================================================================
 * src/definitions/detox-rules.js
 * 🎙️ PROSE DETOX RULES & CLICHÉ VOCABULARY DICTIONARIES
 * ============================================================================
 *
 * Purpose:
 * Canonical registry of automated cliché detox rules and anti-AI vocabulary
 * substitution dictionaries for AI-generated dialogue and narrative prose.
 *
 * Architecture:
 * - Declarative Rule System: Maps regex triggers to unified replacement
 *   arrays, conjugation maps, or functional transformation callbacks.
 * - Static Consumption: Consumers import the frozen `DETOX_RULES` array
 *   directly from `@definitions` — no registration step, no import-order dependence.
 * - Specific-Before-Generic Ordering: Multi-word phrase rules precede
 *   single-word fallbacks within and across sections.
 *
 * Layer Hierarchy:
 * - Belongs to `src/definitions/` (declarative Rank 0 layer).
 * - Imports exclusively from platform/utility modules (`@utils`).
 *
 * Modification Rules:
 * - Maintain P4 Zero Backwards Compatibility: no legacy aliases or fallback keys.
 * ============================================================================
 */

import { match_case, sanitize } from "@utils";
import MarkdownIt from "markdown-it";
import { format_tagged_fields } from "./brackets.js";
import { clean_generated_prose, clean_image_prompts, parse_think_block } from "./llm-output.js";

// ============================================================================
// 1. Declarative Rule Builder Primitives
// ============================================================================

/**
 * Creates a standard prose detox rule.
 *
 * @param {RegExp} pattern - Regular expression to match cliché or trope terms.
 * @param {Record<string, string[]>|string[]|Function} replacement_pool - Replacement array, conjugation map, or callback.
 * @param {Object} [options] - Additional matching and formatting options.
 * @param {boolean} [options.keep_prefix] - Whether to preserve the matched prefix.
 * @param {boolean} [options.keep_suffix] - Whether to preserve the matched suffix.
 * @returns {{ pattern: RegExp, replace: Record<string, string[]>|string[]|Function, keep_prefix?: boolean, keep_suffix?: boolean }}
 */
function create_detox_rule(pattern, replacement_pool, options = {}) {
  return { pattern, replace: replacement_pool, ...options };
}

/**
 * Creates an anti-AI rule mapping exact lowercase word forms to plain replacements.
 *
 * @param {RegExp} pattern
 * @param {Record<string, string>} forms
 * @returns {{ pattern: RegExp, replace: (match: string) => string }}
 */
function map_word_forms(pattern, forms) {
  return { pattern, replace: (match) => match_case(match, forms[match.toLowerCase()]) };
}

// ============================================================================
// 2. Unified Prose Detox & Anti-AI Rules Registry
// ============================================================================

export const DETOX_RULES = Object.freeze([
  // --------------------------------------------------------------------------
  // Vocal & Dialogue Delivery
  // --------------------------------------------------------------------------
  create_detox_rule(/\bmurmur(ed|ing|s)?\b/gi, {
    ed: ["muttered", "whispered", "spoke quietly", "spoke low"],
    ing: ["muttering", "whispering", "speaking quietly", "speaking low"],
    s: ["mutters", "whispers", "speaks quietly", "speaks low"],
    "": ["quiet remark", "low aside", "soft comment", "low word"],
  }),

  create_detox_rule(/\bpurr(ed|ing|s)?\b/gi, {
    ed: ["drawled", "crooned", "coaxed", "teased"],
    ing: ["drawling", "crooning", "coaxing", "teasing"],
    s: ["drawls", "croons", "coaxes", "teases"],
    "": ["low teasing tone", "warm playful edge", "coy inflection", "smooth tone"],
  }),

  create_detox_rule(/\brough,?\s+(dismissive|dangerous)?\s*rasp\b/gi, ["rough, worn voice", "harsh edge", "low growl", "raw scrape"]),

  create_detox_rule(/\brasp(ed|ing|s)?\b/gi, {
    ed: ["croaked", "grated", "wheezed", "growled"],
    ing: ["croaking", "grating", "wheezing", "growling"],
    s: ["croaks", "grates", "wheezes", "growls"],
    "": ["rough, worn voice", "harsh edge", "low growl", "raw scrape"],
  }),

  create_detox_rule(/\bbreathless(ly)?\b/gi, {
    ly: ["with no air left", "in a rush, out of air", "between gasps", "short of breath"],
    "": ["out of air", "winded", "gasping", "short of breath"],
  }),

  create_detox_rule(/\bdropping an octave\b/gi, ["dropping lower", "going deeper", "sinking lower", "falling low"]),

  // --------------------------------------------------------------------------
  // Sound, Vibration & Motion
  // --------------------------------------------------------------------------
  create_detox_rule(/\b(low|industrial|electrical|steady|soft)\s+hum\b/gi, ["current", "undertone", "drone", "vibration"], { keep_prefix: true }),

  create_detox_rule(/\bhum(med|ming|s)?\b/gi, {
    med: ["droned", "throbbed", "vibrated", "reverberated"],
    ming: ["vibrating", "whirring", "droning", "throbbing"],
    s: ["resonates", "pulses", "drones", "vibrates"],
    "": ["steady drone", "low tone", "background note", "vibration"],
  }),

  create_detox_rule(/\bshiver(s|ed|ing)?\b/gi, {
    "": ["flinch", "shudder", "jolt", "tremor"],
    s: ["shudders", "stiffens", "flinches", "jolts"],
    ed: ["shuddered", "stiffened", "recoiled", "flinched"],
    ing: ["shuddering", "shaking", "flinching", "trembling"],
  }),

  create_detox_rule(/\bflutter(ed|ing|s)?\b(?!\s+(?:his|her|their|the|my|your|our|its|some|a|an|wings|curtains|flags|pages|eyelashes|lashes|paper)\s)/gi, {
    ed: ["jumped", "skipped", "stirred", "thudded"],
    ing: ["jumping", "stirring", "quivering", "thudding"],
    s: ["jumps", "skips", "stirs", "thuds"],
    "": ["quick beat", "light stir", "flurry", "pulse"],
  }),

  create_detox_rule(/\bflicker(ed|ing|s)?\b/gi, {
    ed: ["flashed", "blinked", "wavered", "stuttered"],
    ing: ["flashing", "blinking", "wavering", "stuttering"],
    s: ["flashes", "blinks", "wavers", "stutters"],
    "": ["flash", "blink", "waver", "glint"],
  }),

  // --------------------------------------------------------------------------
  // Sensory, Bodily & Environmental Clichés
  // --------------------------------------------------------------------------
  create_detox_rule(/\b(taste|tastes|tasted|tasting)\s+(of|like)\s+(a\s+)?(copper|metal|iron|pennies)\b/gi, [
    "raw, metallic edge",
    "sharp tang",
    "bitter bite in the mouth",
    "taste of hot wire",
  ]),

  create_detox_rule(/\b(spike|surge|jolt|rush|flash|shot|hit)\s+of\s+adrenaline\b/gi, [
    "surge of instinct",
    "pulse of urgency",
    "jolt of focus",
    "kick in the chest",
  ]),

  create_detox_rule(/\badrenaline\s+(spike|surge|jolt|rush|hit|spiking|surging)\b/gi, [
    "instinct surging",
    "urgency spiking",
    "blood surging",
    "chest pumping hard",
  ]),

  create_detox_rule(/\badrenaline\b/gi, ["instinct", "urgency", "focus", "gut heat"]),

  create_detox_rule(/\b(heart|pulse)\s+(hammering|hammers|pounding|pounds)\b/gi, ["pulse racing", "chest tight", "breath catching", "blood thumping"]),

  create_detox_rule(/\bstomach\s+(knots|twists|drops|tightens|turns|turned|twisted|dropped)\b/gi, [
    "guts tensing",
    "guts twisting",
    "chest pulling tight",
    "gut clenching tight",
  ]),

  create_detox_rule(/\btrembling\s+(fingers|hands)\b/gi, ["unsteady hands", "shaky grip", "fingers twitching", "strained grip"]),

  create_detox_rule(/\bair tastes of ozone\b/gi, [
    "air tastes sharp and metallic",
    "the air carries a raw electric edge",
    "the air smells faintly of hot wire",
    "the smell of burned wire fills the space",
  ]),

  create_detox_rule(/\bscent of ozone\b/gi, ["smell of hot wire", "scent of scorched metal", "sharp electrical smell", "burnt wire smell"]),

  create_detox_rule(/\bozone\b/gi, ["charged air", "hot wire", "scorched metal", "hot iron"]),

  create_detox_rule(/\bmetallic\s+tang\b/gi, ["sharp metal bite", "raw iron taste", "hard copper edge", "flat iron bite"]),

  create_detox_rule(/\bphantom\s+(itch|ache|pain)\b/gi, ["deep ache", "dull throbbing", "lingering tension", "old throb"]),

  create_detox_rule(/\b(?:(?:is|was|felt|hits|hit|strikes|landed|slams|slamming)?\s*(?:like\s+a\s+)?|(?:the\s+)?force\s+of\s+a\s+)?physical\s+blow\b/gi, [
    "landed with sudden force",
    "carried real weight",
    "hit like a heavy punch",
    "landed hard",
  ]),

  create_detox_rule(/\bshivering\s+shadows?\b/gi, ["dark shadows", "shifting shadows", "moving shadows", "twitching shadows"]),

  create_detox_rule(/\bsmudge\s+of\s+(charcoal|darkness)\b/gi, ["dark shape", "shadowy outline", "dim silhouette", "heavy stain of dark"]),

  create_detox_rule(/\bblindingly\s+white\s+grin\b/gi, ["bright grin", "wide smile", "big grin", "harsh, bright smile"]),

  create_detox_rule(/\bshimmering\b/gi, ["glinting", "shining", "sparkling", "catching the light"]),

  // --------------------------------------------------------------------------
  // Abstract Metaphors & Literary Tropes
  // --------------------------------------------------------------------------
  create_detox_rule(/\bstands\s+as\s+a\s+testament\s+to\b/gi, ["shows the scale of", "proves the reality of", "marks", "bears witness to"]),

  create_detox_rule(/\b(is|was|stands?|stood)\s+a\s+testament\s+to\b/gi, ["proof of", "evidence of", "a marker of", "hard proof of"], { keep_prefix: true }),

  create_detox_rule(/\ba\s+testament\s+to\b/gi, ["proof of", "evidence of", "a sign of", "hard proof of"]),

  create_detox_rule(/\btestament\b/gi, ["proof", "evidence", "marker", "reminder"]),

  create_detox_rule(/\btapestry\s+of\b/gi, ["mix of", "web of", "tangle of", "tangled heap of"]),

  create_detox_rule(/\btapestry\b/gi, ["web", "tangle", "patchwork", "tangled heap"]),

  create_detox_rule(/\bsymphony\s+of\b/gi, ["medley of", "clash of", "cascade of", "mess of noise"]),

  create_detox_rule(/\bcoiled\s+spring\b/gi, ["tense frame", "wound tight", "ready to move", "tense as a tripwire"]),

  create_detox_rule(/\ba\s+study\s+in\b/gi, ["a picture of", "an exercise in", "a portrait of", "a raw display of"]),

  create_detox_rule(/\bmarrow\s+of\s+(his|her|their|the)\s+teeth\b/gi, (match, pronoun, ...rest_parameters) => {
    const string_offset = rest_parameters[rest_parameters.length - 2];
    const candidate_replacements = ["roots of " + pronoun + " teeth", "hard bone of " + pronoun + " jaw", "core of " + pronoun + " bones"];
    return candidate_replacements[Math.abs(string_offset) % candidate_replacements.length];
  }),

  create_detox_rule(/\bshell of (his|her|their|your)\s+ear\b/gi, (match, pronoun) => pronoun + " ear"),

  create_detox_rule(/\bfever\s+dream\b/gi, ["strange blur", "hazy mess", "disorienting scene", "dizzying nightmare"]),

  // --------------------------------------------------------------------------
  // Purple Prose & Community Tropes
  // --------------------------------------------------------------------------
  create_detox_rule(/\bobsidian\b/gi, ["black glass", "glossy black", "deep black", "flat black"]),

  create_detox_rule(/\bthe\s+void\s+of\b/gi, ["the emptiness of", "the dark of", "the blank of", "the nothing of"]),

  create_detox_rule(/([^A-Za-z])void\s+of\b/gi, (match, leading_delimiter, ...rest_parameters) => {
    const string_offset = rest_parameters[rest_parameters.length - 2];
    const candidate_replacements = ["empty of", "bare of", "lacking"];
    return leading_delimiter + candidate_replacements[Math.abs(string_offset) % candidate_replacements.length];
  }),

  create_detox_rule(/\bthe\s+void\b/gi, ["the dark", "the emptiness", "the blackness", "nothingness"]),

  create_detox_rule(/\bold\s+parchment\b/gi, ["aged paper", "worn paper", "yellowed paper", "brittle old paper"]),

  create_detox_rule(/\bwhite\s+knuckles?\b/gi, ["clenched hands", "a tight grip", "pale knuckles", "a death grip"]),

  create_detox_rule(/\bknuckles?\s+(were|turned|turning|going|went)\s+white\b/gi, [
    "the grip tightened",
    "the hands clenched",
    "the grip went tight",
    "the hands locked up hard",
  ]),

  create_detox_rule(/\bspatial\s+disturbances?\b/gi, ["warp in the air", "rift in the air", "distortion in the air", "tear in the air"]),

  create_detox_rule(/\bjolts?\s+of\s+electricity\b/gi, ["pulses", "charges", "sparks", "shocks"]),

  create_detox_rule(/\bfroze\b/gi, ["went still", "stopped dead", "stiffened", "went rigid"]),

  create_detox_rule(/\bstood\s+frozen\b/gi, ["stood still", "stood motionless", "stood rigid", "went dead still"]),

  create_detox_rule(/\bfrozen\s+(?:in\s+place|mid-?\w+|to\s+the\s+spot|on\s+the\s+spot)\b/gi, ["motionless", "rigid", "stock-still", "locked stiff"]),

  create_detox_rule(/\bfrozen\s+with\b/gi, ["rigid with", "stiff with", "rooted by", "locked up with"]),

  create_detox_rule(/\braspy\b/gi, ["rough", "hoarse", "scraped", "scraped raw"]),

  create_detox_rule(/\bcrimson\b/gi, ["deep red", "dark red", "blood red"]),

  create_detox_rule(/\bamber\s+(light|glow|dawn|air|sun|shine|glaze|gaze|eyes|sky|hour|lightning)\b/gi, ["golden", "honeyed", "warm gold", "gilded"], {
    keep_suffix: true,
  }),

  create_detox_rule(/\bbruised\s+purple\b/gi, ["storm-dark", "heavy", "deep", "swollen dark"]),

  create_detox_rule(/\biridescent\b/gi, ["color-shifting", "glossy", "shifting", "shiny and shifting"]),

  create_detox_rule(/\bpalpable\b/gi, ["obvious", "heavy in the air", "impossible to miss", "thick enough to touch"]),

  create_detox_rule(/\btangible\b/gi, ["real", "solid", "concrete", "hard and real"]),

  create_detox_rule(/\bviolently\b/gi, ["hard", "sharply", "abruptly", "with sudden force"]),

  create_detox_rule(/\bpractically\b/gi, ["nearly", "almost", "just about"]),

  create_detox_rule(/\blean(ed|ing|s)?\s+in(?=[,.!?;)\]"]|["']?\s*$|\s+(?:and|to|for|until|so|enough|order)\b)/gi, {
    ed: ["moved closer", "drew closer", "shifted nearer", "crowded in"],
    ing: ["moving closer", "drawing closer", "shifting nearer", "crowding in"],
    s: ["moves closer", "draws closer", "shifts nearer", "crowds in"],
    "": ["move closer", "draw closer", "shift nearer", "crowd in"],
  }),

  create_detox_rule(
    /\b(he|she|they|i|we)\s+(didn'?t|hadn'?t)\s+(even\s+)?realiz\w*\s+(he|she|they|i|we)\s+(was|were)\s+holding\b/gi,
    (match, pronoun) => pronoun + "'d been holding",
  ),

  create_detox_rule(/\ba\s+sudden\s+and\s+sharp\s+feeling\b/gi, ["a sudden feeling", "a sharp pang", "a sudden rush", "a sharp stab"]),

  create_detox_rule(/\blike\s+(?:a\s+)?crumpled\s+map\b/gi, ["deeply lined", "creased with years", "folded with age", "scored by years"]),

  create_detox_rule(/\bonce\s+in\s+a\s+blue\s+moon\b/gi, ["rarely", "hardly ever", "every so often", "almost never"]),

  create_detox_rule(/\bmerging\s+their\s+molecules(?:\s+together)?\b/gi, [
    "drawing together",
    "coming together",
    "closing the space between them",
    "pressing together hard",
  ]),

  create_detox_rule(/\bshift(s|ed|ing)?\s+(his|her|their|my|your)?\s*weight\b/gi, {
    ed: ["adjusted posture", "stepped back slightly", "braced feet", "shifted stance"],
    ing: ["adjusting posture", "stepping back slightly", "bracing feet", "shifting stance"],
    s: ["adjusts posture", "steps back slightly", "braces feet", "shifts stance"],
    "": ["adjust posture", "step back slightly", "brace feet", "shift stance"],
  }),

  create_detox_rule(/\bpredatory\b/gi, ["sharp", "calculating", "focused", "dangerous"]),

  create_detox_rule(/\bpossessive(ly)?\b/gi, ["firmly", "tightly", "with clear intent", "hard"]),

  create_detox_rule(/\bnibbl(es|ed|ing)\b/gi, {
    es: ["bites lightly", "tugs gently", "grazes lightly"],
    ed: ["bit lightly", "tugged gently", "grazed lightly"],
    ing: ["biting lightly", "tugging gently", "grazing lightly"],
  }),

  create_detox_rule(/\bearlobe(s)?\b/gi, ["ear", "side of the jaw", "neck", "curve of the jaw"]),

  create_detox_rule(/\bcaress(es|ed|ing)?\b/gi, {
    ed: ["brushed", "stroked", "grazed", "skimmed"],
    ing: ["brushing", "stroking", "grazing", "skimming"],
    es: ["brushes", "strokes", "grazes", "skims"],
    "": ["brush", "stroke", "graze", "skim"],
  }),

  create_detox_rule(/\bnostril(s)?\s+(flared|filled)\b/gi, ["breath catching", "taking in a sharp breath", "breathing in deep", "sucking in air"]),

  create_detox_rule(/\bproper\s+madness\b/gi, ["pure chaos", "complete insanity", "reckless risk", "raw insanity"]),

  create_detox_rule(/\bsquelch(ing|ed)?\b/gi, {
    ed: ["squished", "sloshed", "churned underfoot", "splashed through muck"],
    ing: ["squishing", "sloshing", "churning underfoot", "splashing through muck"],
    "": ["squish", "slosh", "churn underfoot", "splash through muck"],
  }),

  create_detox_rule(/\btracing lazy circles\b/gi, ["drawing slow circles", "moving fingers in loops", "tracing idle shapes", "rubbing slow, aimless circles"]),

  create_detox_rule(/\b(?:thumbs?\s+)?rubb(?:ed|ing|s)?\s+(?:small\s+|gentle\s+|idle\s+|lazy\s+)?circles\s+(?:against|on|over|into)\b/gi, [
    "moving fingers lightly across",
    "pressing gently against",
    "massaging",
    "rubbing against",
  ]),

  create_detox_rule(/\btrac(?:ed|ing|es|e)\s+the\s+line\s+of\s+(?:his|her|their|the)\s+collarbone\b/gi, [
    "looking down toward the neck",
    "glancing toward the throat",
    "looking over them",
    "staring down at their neck",
  ]),

  create_detox_rule(/\b(?:like\s+a\s+)?trapped\s+bird\b/gi, ["wildly", "hard and fast", "without rhythm", "slamming hard"]),

  create_detox_rule(/\b(?:the\s+)?air\s+(?:was|is|grew|became|hung)\s+(?:thick|heavy)\s+with\b/gi, [
    "the room carried",
    "the space was filled with",
    "there was a lot of",
    "the air was packed with",
  ]),

  create_detox_rule(/\bthe\s+air\s+thicken(?:ed|ing|s)?\b/gi, ["the room grew quiet", "the tension rose", "things went still", "the tension spiked"]),

  create_detox_rule(/\ba\s+genuine\s+sound\b/gi, ["a real laugh", "sounded honest", "without pretense", "actually sounded real"]),

  create_detox_rule(/\bfor\s+the\s+first\s+time\s+in\s+(?:his|her|their|my)\s+life\b/gi, ["finally", "suddenly", "for once", "for once in a long time"]),

  create_detox_rule(
    /\b(a\s+)?pang\s+of\s+(guilt|fear|desire|longing|regret|jealousy|panic|hunger|sorrow)\b/gi,
    (match, article = "", emotion = "", ...rest_parameters) => {
      const offset = rest_parameters[rest_parameters.length - 2];
      const nouns = ["knot", "wave", "stab", "twinge"];
      const noun = nouns[Math.abs(offset) % nouns.length];
      return match_case(match, `${article}${noun} of ${emotion}`);
    },
  ),

  create_detox_rule(/\byou(?:'re| are)\s+playing\s+with\s+fire\b/gi, [
    "you're pushing your luck",
    "you're stepping over the line",
    "you're taking a dangerous risk",
    "you're asking for trouble",
  ]),

  create_detox_rule(/\byou(?:'re| are)\s+(?:gonna|going\s+to)\s+be\s+the\s+death\s+of\s+me\b/gi, [
    "you're exhausting",
    "you never make this easy",
    "you're going to get us killed",
    "you're wearing me down",
  ]),

  create_detox_rule(/\byou(?:'re| are)\s+feisty(?:,\s+you\s+know\s+that)?\b/gi, [
    "you don't back down easily",
    "you've got fight in you",
    "you don't give in",
    "you've got teeth",
  ]),

  create_detox_rule(/\b(?:the\s+)?realm\s+of\b/gi, ["the world of", "the field of", "the territory of", "the domain of"]),

  create_detox_rule(/\bplays?\s+a\s+vital\s+role\s+in\b/gi, ["matters a lot for", "is central to", "drives", "anchors"]),

  create_detox_rule(/\bseamless(?:ly)?\b/gi, ["smooth", "clean", "direct", "effortless"]),

  create_detox_rule(/\bholistic(?:ally)?\b/gi, ["complete", "full", "broad", "whole"]),

  create_detox_rule(/\bin\s+today's\s+fast-paced\s+world\b/gi, ["now", "these days", "today", "right now"]),

  create_detox_rule(/\bgame-changer\b/gi, ["breakthrough", "big shift", "turning point", "real shift"]),

  // --------------------------------------------------------------------------
  // Anti-AI Clarity & Vocabulary Markers
  // --------------------------------------------------------------------------
  map_word_forms(/\butiliz(e|ed|es|ing)\b/gi, { utilize: "use", utilized: "used", utilizes: "uses", utilizing: "using" }),
  { pattern: /\bin\s+order\s+to\b/gi, replace: (match) => match_case(match, "to") },
  { pattern: /\bdue\s+to\s+the\s+fact\s+that\b/gi, replace: (match) => match_case(match, "because") },
  { pattern: /\bserves\s+as\b/gi, replace: (match) => match_case(match, "is") },
  map_word_forms(/\bcommenc(e|ed|es|ing)\b/gi, { commence: "start", commenced: "started", commences: "starts", commencing: "starting" }),
  map_word_forms(/\bascertain(ed|s|ing)?\b/gi, { ascertain: "find out", ascertained: "found out", ascertains: "finds out", ascertaining: "finding out" }),
  map_word_forms(/\bendeavor(ed|s|ing)?\b/gi, { endeavor: "attempt", endeavored: "attempted", endeavors: "attempts", endeavoring: "attempting" }),
  {
    pattern: /\bdelv(e|ed|es|ing)(?:\s+into)?\b/gi,
    replace: (match) => {
      const lower = match.toLowerCase();
      if (lower.startsWith("delving")) return match_case(match, "digging into");
      if (lower.startsWith("delved")) return match_case(match, "dug into");
      if (lower.startsWith("delves")) return match_case(match, "digs into");
      return match_case(match, "dig into");
    },
  },
  { pattern: /\btapestries\b/gi, replace: (match) => match_case(match, "weaves") },
  { pattern: /\brealm(s)?\b/gi, replace: (match) => (match.toLowerCase() === "realm" ? match_case(match, "domain") : match_case(match, "domains")) },
  { pattern: /\bparadigm(s)?\b/gi, replace: (match) => (match.toLowerCase() === "paradigm" ? match_case(match, "model") : match_case(match, "models")) },
  map_word_forms(/\bembark(ed|s|ing)?\b/gi, { embark: "start", embarked: "started", embarks: "starts", embarking: "starting" }),
  { pattern: /\bbeacon(s)?\b/gi, replace: (match) => (match.toLowerCase() === "beacon" ? match_case(match, "signal") : match_case(match, "signals")) },
  { pattern: /\brobust\b/gi, replace: (match) => match_case(match, "solid") },
  { pattern: /\bcomprehensive\b/gi, replace: (match) => match_case(match, "thorough") },
  { pattern: /\ba\s+cutting-edge\b/gi, replace: (match) => match_case(match, "an advanced") },
  { pattern: /\bcutting-edge\b/gi, replace: (match) => match_case(match, "advanced") },
  map_word_forms(/\bleverag(e|ed|es|ing)\b/gi, { leverage: "use", leveraged: "used", leverages: "uses", leveraging: "using" }),
  { pattern: /\bpivotal\b/gi, replace: (match) => match_case(match, "key") },
  { pattern: /\bgame-changing\b/gi, replace: (match) => match_case(match, "turning point") },
  { pattern: /\bwatershed\s+moment\b/gi, replace: (match) => match_case(match, "turning point") },
  { pattern: /\bdeep\s+dive\b/gi, replace: (match) => match_case(match, "close look") },
  { pattern: /\bintricate\b/gi, replace: (match) => match_case(match, "complex") },
  { pattern: /\bcomplexities\b/gi, replace: (match) => match_case(match, "details") },
  { pattern: /\bintricacies\b/gi, replace: (match) => match_case(match, "details") },
  { pattern: /\bactionable\b/gi, replace: (match) => match_case(match, "practical") },
  { pattern: /\s*\bat\s+its\s+core\b(?=\s*[,;.!?]|\s*$)/gi, replace: () => "" },
  { pattern: /\bat\s+its\s+core\b\s*/gi, replace: () => "" },
]);

// ============================================================================
// Prose Rendering & Detox Pipeline
// ============================================================================

const markdown = new MarkdownIt({ html: false, breaks: true, linkify: true });

/**
 * Stateful parser wrapping text inside double quotes with `<span class="dialogue">`.
 * Decodes `&quot;` / `&apos;` safely on text nodes only (never on HTML tag attributes).
 * @param {string} html
 * @returns {string}
 */
function wrap_dialogue(html) {
  if (!html) return "";
  const parts = html.split(/(<[^>]+>)/);
  let in_quote = false;

  for (let i = 0; i < parts.length; i++) {
    if (parts[i].startsWith("<")) continue;

    const text = parts[i].replace(/&quot;/g, '"').replace(/&apos;/g, "'");
    let new_text = "";
    let last_index = 0;

    for (let j = 0; j < text.length; j++) {
      if (text[j] === '"') {
        new_text += text.substring(last_index, j);
        new_text += in_quote ? "&rdquo;</span>" : '<span class="dialogue">&ldquo;';
        in_quote = !in_quote;
        last_index = j + 1;
      }
    }
    parts[i] = new_text + text.substring(last_index);
  }

  return parts.join("") + (in_quote ? "</span>" : "");
}

/**
 * Lightweight think-block markdown renderer (skips image-prompt & dialogue passes).
 * @param {string | null | undefined} raw_think
 * @returns {string | null}
 */
export function render_think_html(raw_think) {
  if (!raw_think || !String(raw_think).trim()) return null;
  const detoxed = clean_generated_prose(String(raw_think));
  return sanitize(markdown.render(detoxed).trim());
}

/**
 * Master parser running image prompt stripping, think extraction, cliché detox,
 * markdown rendering, sanitization, and dialogue quote wrapping.
 * @param {string | null | undefined} raw_text
 * @returns {{ displayText: string, think: string | null, rawThink: string | null, detoxedText: string }}
 */
export function parse_message(raw_text) {
  let text = clean_image_prompts(raw_text || "");
  const { content, think } = parse_think_block(text);

  text = clean_generated_prose(content)
    .replace(/\[(?:covert|secret|private|hidden)\s*:[^\]]*\]/gi, "")
    .replace(/«(?:covert|secret|private|hidden)(?::[^»]*)?»/gi, "")
    .replace(/[ \t]{2,}/g, " ");
  text = format_tagged_fields(text, { see_hidden: "none" });

  const rendered = wrap_dialogue(sanitize(markdown.render(text).trim()));
  return { displayText: rendered, think: render_think_html(think), rawThink: think || null, detoxedText: text };
}
