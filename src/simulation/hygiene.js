/**
 * src/simulation/hygiene.js
 * ============================================================================
 * 🧼 UPSTREAM DYNAMIC ANTI-SLOP & STYLOMETRY (Rank 1, pure simulation)
 * ============================================================================
 *
 * Zero-ML, read-only stylometry over recent AI turns (narrator prose outside
 * double-quoted dialogue) to emit an ephemeral 1-line freshness cue when
 * repetition, opener streaks, stock syntax, or length ballooning occur.
 *
 * Layer & Purity:
 * - Rank 1 pure simulation: stateless, no Svelte runes, no IndexedDB, no DOM.
 * - Imports nothing outside Rank 1.
 * ============================================================================
 */

const STOPWORDS = new Set([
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
  "besides",
  "between",
  "beyond",
  "both",
  "could",
  "does",
  "doing",
  "done",
  "down",
  "during",
  "each",
  "either",
  "else",
  "enough",
  "even",
  "ever",
  "every",
  "everything",
  "from",
  "further",
  "good",
  "great",
  "have",
  "having",
  "here",
  "hers",
  "herself",
  "himself",
  "into",
  "itself",
  "just",
  "keep",
  "kept",
  "know",
  "known",
  "like",
  "likely",
  "little",
  "made",
  "make",
  "many",
  "maybe",
  "might",
  "more",
  "most",
  "much",
  "must",
  "myself",
  "near",
  "neither",
  "never",
  "next",
  "none",
  "nothing",
  "often",
  "once",
  "only",
  "other",
  "others",
  "ours",
  "ourselves",
  "over",
  "own",
  "perhaps",
  "quite",
  "rather",
  "really",
  "same",
  "several",
  "shall",
  "should",
  "since",
  "some",
  "somehow",
  "someone",
  "something",
  "sometimes",
  "somewhat",
  "somewhere",
  "still",
  "such",
  "than",
  "that",
  "their",
  "theirs",
  "them",
  "themselves",
  "then",
  "there",
  "therefore",
  "these",
  "they",
  "this",
  "those",
  "though",
  "through",
  "throughout",
  "thus",
  "together",
  "toward",
  "towards",
  "under",
  "until",
  "upon",
  "very",
  "want",
  "well",
  "were",
  "what",
  "whatever",
  "when",
  "whenever",
  "where",
  "whereas",
  "wherever",
  "whether",
  "which",
  "while",
  "whom",
  "whose",
  "will",
  "with",
  "within",
  "without",
  "would",
  "your",
  "yours",
  "yourself",
  "yourselves",
]);

const STOCK_PATTERNS = [
  {
    key: "not_X_but_Y",
    label: "'not X, but Y' framing",
    regex: /\b(?:wasn['’]?t|isn['’]?t|not)\s+(?:just\s+)?[^.!?\n,;]{2,45}[,;]\s*(?:it|he|she|they|this|that)?\s*(?:was|is|but)\b/gi,
  },
  { key: "didnt_just", label: "'didn't just' constructions", regex: /\b(?:didn['’]?t|did not|wasn['’]?t)\s+just\s+/gi },
  { key: "less_more_like", label: "'less like X and more like Y' comparisons", regex: /\bless\s+like\s+[^.!?\n]{2,40}\band\s+more\s+like\b/gi },
  { key: "spaced_emdash", label: "spaced em-dashes", regex: /\s[—–]\s/g },
  {
    key: "dangling_participle",
    label: "dangling participle tails",
    regex: /,\s*(?:highlighting|underscoring|cementing|signaling|reflecting|reminding|making)\s+[^.!?]{4,}[.!?]/gi,
  },
];

function strip_dialogue_quotes(text) {
  return String(text || "").replace(/"[^"]*"|“[^”]*”/g, " ");
}

function extract_content_words(text) {
  const matches = String(text || "")
    .toLowerCase()
    .match(/[a-z]{4,}/g);
  return matches || [];
}

function count_words(text) {
  const matches = String(text || "")
    .trim()
    .match(/\S+/g);
  return matches ? matches.length : 0;
}

function build_dynamic_whitelist(entities = {}, newest_user_text = "") {
  const whitelist = new Set(STOPWORDS);

  for (const entity of [entities?.AI, entities?.USER, entities?.FRACTAL]) {
    if (!entity) continue;
    if (typeof entity.name === "string") {
      for (const part of entity.name.toLowerCase().split(/[^a-z]+/)) {
        if (part.length >= 3) whitelist.add(part);
      }
    }
    for (const raw_handle of [entity.handle, entity.id]) {
      if (typeof raw_handle === "string") {
        for (const part of raw_handle.toLowerCase().split(/[^a-z]+/)) {
          if (part.length >= 3) whitelist.add(part);
        }
      }
    }
  }

  const fractal = entities?.FRACTAL;
  if (fractal) {
    const setting_fields = [fractal.eternal_physical, fractal.present_physical, fractal.eternal_non_physical];
    for (const field of setting_fields) {
      if (typeof field !== "string" || !field) continue;
      const cleaned = field
        .replace(/\[[^\]:]+:/g, " ")
        .replace(/\|\s*(?:show|hide|private|superseded|w:\d+|weight:\d+)/gi, " ")
        .replace(/[[\]|]/g, " ");
      for (const word of extract_content_words(cleaned)) {
        whitelist.add(word);
      }
    }
  }

  if (newest_user_text) {
    for (const word of extract_content_words(newest_user_text)) {
      whitelist.add(word);
    }
  }

  return whitelist;
}

function detect_opener_streak(narrator_turns) {
  const recent = narrator_turns.slice(-2);
  let max_streak = 0;
  let max_word = "";

  for (const text of recent) {
    const sentences = text.split(/[.!?]+(?:\s+|$)/);
    let current_word = "";
    let current_streak = 0;

    for (const sentence of sentences) {
      const trimmed = sentence.replace(/^[\s*('‘]+/, "");
      const match = /^([a-zA-Z]+)/.exec(trimmed);
      if (!match) continue;
      const word = match[1].toLowerCase();
      if (word === current_word) {
        current_streak++;
      } else {
        current_word = word;
        current_streak = 1;
      }
      if (current_streak > max_streak) {
        max_streak = current_streak;
        max_word = word;
      }
    }
  }

  return { max_streak, opener_word: max_word };
}

/**
 * Analyzes recent AI turns for narrator slop patterns and returns an ephemeral
 * 1-line freshness cue (`""` when clean) plus structured telemetry.
 *
 * @param {{ history?: Array<any>, entities?: object, window_size?: number }} [params={}]
 * @returns {{ cue: string, telemetry: object }}
 */
export function analyze_session_hygiene({ history = [], entities = {}, window_size = 5 } = {}) {
  const rows = Array.isArray(history) ? history : [];
  const ai_turns = rows.filter((h) => h?.role === "ai" && typeof h.text === "string" && h.text.trim()).slice(-window_size);
  const user_turns = rows.filter((h) => h?.role === "user" && typeof h.text === "string" && h.text.trim());
  const newest_user_text = user_turns.length > 0 ? user_turns[user_turns.length - 1].text : "";

  const narrator_turns = ai_turns.map((t) => strip_dialogue_quotes(t.text));
  const whitelist = build_dynamic_whitelist(entities, newest_user_text);

  // 1. Per-turn opener streak (active from Turn 1; 1st-person "i" gets >= 4 threshold)
  const { max_streak, opener_word } = detect_opener_streak(narrator_turns);
  const is_first_person = String(entities?.AI?.pov || "").toLowerCase() === "first";
  const opener_threshold = is_first_person && opener_word === "i" ? 4 : 3;
  const opener_tripped = max_streak >= opener_threshold;

  // 2 & 3. Cross-turn word & bigram repetition (strictly gated to >= 3 AI turns)
  const repeated_words = [];
  const repeated_bigrams = [];

  if (narrator_turns.length >= 3) {
    const word_turn_counts = new Map();
    const bigram_turn_counts = new Map();

    for (const text of narrator_turns) {
      const turn_words = new Set();
      const turn_bigrams = new Set();

      const segments = text.split(/[.!?\n,;]+/);
      for (const seg of segments) {
        const words = extract_content_words(seg).filter((w) => !whitelist.has(w));
        for (let i = 0; i < words.length; i++) {
          turn_words.add(words[i]);
          if (i + 1 < words.length) {
            turn_bigrams.add(`${words[i]} ${words[i + 1]}`);
          }
        }
      }

      for (const w of turn_words) word_turn_counts.set(w, (word_turn_counts.get(w) || 0) + 1);
      for (const bg of turn_bigrams) bigram_turn_counts.set(bg, (bigram_turn_counts.get(bg) || 0) + 1);
    }

    for (const [word, count] of word_turn_counts.entries()) {
      if (count >= 3) repeated_words.push({ word, count });
    }
    repeated_words.sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
    repeated_words.splice(5);

    for (const [bigram, count] of bigram_turn_counts.entries()) {
      if (count >= 2) repeated_bigrams.push({ bigram, count });
    }
    repeated_bigrams.sort((a, b) => b.count - a.count || a.bigram.localeCompare(b.bigram));
    repeated_bigrams.splice(3);
  }

  // 4. Read-only stock-syntax counters (last 3 AI turns, outside quotes)
  const stock_window = narrator_turns.slice(-3).join("\n");
  const stock_counts = {};
  const tripped_stock = [];
  for (const pat of STOCK_PATTERNS) {
    const matches = stock_window.match(pat.regex);
    const count = matches ? matches.length : 0;
    stock_counts[pat.key] = count;
    if (count >= 2) tripped_stock.push(pat.label);
  }

  // 5. Adaptive length-balloon guard
  const recent_user = user_turns.slice(-3);
  const avg_user_words = recent_user.length > 0 ? recent_user.reduce((s, t) => s + count_words(t.text), 0) / recent_user.length : 0;
  const avg_ai_words = ai_turns.length > 0 ? ai_turns.reduce((s, t) => s + count_words(t.text), 0) / ai_turns.length : 0;

  let length_balloon_tripped = false;
  if (ai_turns.length > 0) {
    if (avg_user_words >= 25) {
      length_balloon_tripped = avg_ai_words / avg_user_words > 2.5 && avg_ai_words > 180;
    } else {
      length_balloon_tripped = avg_ai_words > 300;
    }
  }

  const issues = [];
  if (opener_tripped) issues.push(`starting consecutive sentences with "${opener_word}"`);
  if (repeated_words.length > 0) issues.push(`overused words (${repeated_words.map((r) => `"${r.word}"`).join(", ")})`);
  if (repeated_bigrams.length > 0) issues.push(`repeated phrases (${repeated_bigrams.map((r) => `"${r.bigram}"`).join(", ")})`);
  if (tripped_stock.length > 0) issues.push(...tripped_stock);
  if (length_balloon_tripped) issues.push("overlong narration");

  const cue = issues.length > 0 ? `Freshness check: Avoid ${issues.join(", ")}. Vary phrasing and rhythm.` : "";

  return {
    cue,
    telemetry: {
      ai_turn_count: ai_turns.length,
      opener_streak: max_streak,
      repeated_words,
      repeated_bigrams,
      stock_counts,
      avg_user_words,
      avg_ai_words,
      length_balloon_tripped,
    },
  };
}
