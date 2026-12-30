// src/simulation/brackets.js
import { LENGTH_THRESHOLDS, EMOTIONAL_WEIGHT } from "@config";
import { FIELD_KEYS } from "@definitions";
import { MENTION_TOKEN_RE, RESERVED_MACROS, match_entity_in_roster, parse_macros } from "@utils";

const AGGREGATE_KEYS = new Set(["INVENTORY", "STASH"]);

export const BRACKET_KEYS = {
  aggregate: AGGREGATE_KEYS,
  clear: new Set(["none", "bare", "naked", "off", "removed", "disrobed", "healed", "cleared", "normal"]),
  excluded: new Set([...AGGREGATE_KEYS, "SECRET", "PLAN", "STATUS"]),
  clothing: new Set([
    "SHIRT",
    "PANTS",
    "SUIT",
    "JACKET",
    "DRESS",
    "SKIRT",
    "COAT",
    "SHOES",
    "BOOTS",
    "GLOVES",
    "HAT",
    "ARMOR",
    "ROBE",
    "ROBES",
    "APPAREL",
    "UNDERWEAR",
    "OUTFIT",
    "CLOTHING",
    "CLOAK",
    "BOTTOMS",
    "TOPS",
    "ACCESSORIES",
    "HARNESS",
    "SCRUBS",
  ]),
};

// ── Parsing ───────────────────────────────────────────────────────────────────

function split_top_level_pipes(text) {
  const parts = [];
  let depth = 0;
  let start = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "{") depth++;
    else if (ch === "}" && depth > 0) depth--;
    else if (ch === "|" && depth === 0) {
      parts.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(text.slice(start).trim());
  return parts;
}

export function parse_tagged_fields(text) {
  if (!text || typeof text !== "string") return [];

  const entries = [];
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== "[") continue;

    let depth = 1;
    let end = -1;
    for (let j = i + 1; j < text.length; j++) {
      if (text[j] === "[") depth++;
      else if (text[j] === "]" && --depth === 0) {
        end = j;
        break;
      }
    }
    if (end === -1) continue;

    const inner = text.slice(i + 1, end).trim();
    const colon = inner.indexOf(":");
    if (colon === -1) {
      i = end;
      continue;
    }

    const original_key = inner.slice(0, colon).trim();
    const key = original_key.toUpperCase();
    if (!key) {
      i = end;
      continue;
    }

    const [value = "", ...raw_flags] = split_top_level_pipes(inner.slice(colon + 1).trim());
    let hidden = false;
    let explicit_show = false;
    let weight = EMOTIONAL_WEIGHT.DEFAULT_WEIGHT;

    for (const raw_flag of raw_flags) {
      const flag = raw_flag.toLowerCase();
      if (flag === "hide" || flag === "private") {
        hidden = true;
        explicit_show = false;
      } else if (flag === "show") {
        hidden = false;
        explicit_show = true;
      } else if (flag.startsWith("w:") || flag.startsWith("weight:")) {
        const parsed = parseInt(flag.slice(flag.indexOf(":") + 1), 10);
        if (!Number.isNaN(parsed)) weight = Math.max(1, Math.min(10, parsed));
      }
    }

    entries.push({ key, original_key, value, hidden, explicit_show, weight, start: i, end: end + 1 });
    i = end;
  }

  return entries;
}

export function normalize_relational_brackets(text) {
  if (typeof text !== "string" || !text.includes("@")) return text || "";
  return text.replace(/\[[^\]]*\]/g, (block) => block.replace(MENTION_TOKEN_RE, (_, target) => `@${target.toUpperCase()}`));
}

// ── Formatting & Epistemic Wall ───────────────────────────────────────────────

function format_entry(entry, { include_hide = false, include_weight = false } = {}) {
  const flags = [];
  if (include_hide && entry.hidden) flags.push("hide");
  else if (include_hide && entry.explicit_show) flags.push("show");
  if (include_weight && entry.weight !== EMOTIONAL_WEIGHT.DEFAULT_WEIGHT) flags.push(`w:${entry.weight}`);
  return flags.length ? `[${entry.key}: ${entry.value} | ${flags.join(" | ")}]` : `[${entry.key}: ${entry.value}]`;
}

function drop_span(text, start, end) {
  let before = text.slice(0, start);
  let after = text.slice(end);

  if (!before.trim()) return after.replace(/^[\s,]+/, "");
  if (!after.trim()) return before.replace(/[\s,]+$/, "");

  if (/,\s*$/.test(before) && /^\s*,/.test(after)) before = before.replace(/[ \t]*,[ \t]*$/, "");
  if (/[ \t]+$/.test(before) && after.startsWith("\n")) before = before.replace(/[ \t]+$/, "");

  if (/\n[ \t]*$/.test(before) && /^[ \t]*\n/.test(after)) after = after.replace(/^[ \t]*\n/, "");
  else if (/[ \t]$/.test(before) && /^[ \t]/.test(after)) after = after.replace(/^[ \t]+/, "");

  return before + after;
}

export function format_tagged_fields(text, options = {}) {
  const source = typeof text === "string" ? text : "";
  const { see_hidden = "own", is_counterpart = false, visual_only = false, reveal_hidden = false } = options;

  const entries = parse_tagged_fields(source);
  if (!entries.length) return source;

  let out = source;
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i];
    const is_dropped =
      (see_hidden === "none" && BRACKET_KEYS.aggregate.has(entry.key)) ||
      (visual_only && BRACKET_KEYS.excluded.has(entry.key)) ||
      (entry.hidden && !reveal_hidden && (see_hidden === "none" || (see_hidden === "own" && is_counterpart)));

    if (is_dropped) {
      out = drop_span(out, entry.start, entry.end);
    } else {
      const clean = format_entry(entry, { include_hide: entry.hidden && !reveal_hidden });
      out = out.slice(0, entry.start) + clean + out.slice(entry.end);
    }
  }

  return out;
}

// ── Delta Merging ─────────────────────────────────────────────────────────────

const norm = (s) =>
  String(s ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

function merge_items(existing_value, incoming_value) {
  const items =
    existing_value ?
      existing_value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const seen = new Set(items.map(norm));

  for (const item of incoming_value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)) {
    const key = norm(item);
    if (!seen.has(key)) {
      items.push(item);
      seen.add(key);
    }
  }
  return items.join(", ");
}

function append_prose(base, prose, cap) {
  const existing = base.trim();
  const incoming = prose.trim();
  if (!incoming) return existing;
  if (!existing) return incoming.slice(-cap);

  const seen = new Set(existing.split("\n").map(norm).filter(Boolean));
  const fresh = incoming
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !seen.has(norm(l)));
  if (!fresh.length) return existing;

  const combined = `${existing}\n${fresh.join("\n")}`;
  return combined.length > cap ? combined.slice(-cap) : combined;
}

export function apply_tagged_field_deltas(existing_text, delta_text, options = {}) {
  const cap = LENGTH_THRESHOLDS.FIELD_CAP;
  const multi_keys = new Set(options.multi_keys ?? BRACKET_KEYS.aggregate);
  const current = parse_tagged_fields(existing_text);
  const deltas = parse_tagged_fields(delta_text);

  let prose = String(delta_text ?? "");
  for (let i = deltas.length - 1; i >= 0; i--) {
    prose = prose.slice(0, deltas[i].start) + " " + prose.slice(deltas[i].end);
  }
  prose = prose.replace(/[\s,;[\]]+/g, " ").trim();
  if (!/\p{L}{3,}/u.test(prose)) prose = "";

  if (!deltas.length) {
    return prose ? append_prose(existing_text || "", prose, cap) : (existing_text || "").trim();
  }

  for (const delta of deltas) {
    if (BRACKET_KEYS.clear.has(delta.value.trim().toLowerCase())) {
      const purge_clothing = delta.key === "CLOTHING";
      for (let i = current.length - 1; i >= 0; i--) {
        if (current[i].key === delta.key || (purge_clothing && BRACKET_KEYS.clothing.has(current[i].key))) {
          current.splice(i, 1);
        }
      }
      continue;
    }

    const existing = current.find((e) => e.key === delta.key);

    if (multi_keys.has(delta.key) || delta.key.startsWith("@")) {
      if (existing) {
        existing.value = merge_items(existing.value, delta.value);
        existing.weight = Math.max(existing.weight, delta.weight);
      } else {
        const normalized_val = norm(delta.value);
        const is_exact_dup = current.some((e) => norm(e.value) === normalized_val && delta.weight <= e.weight && (!delta.hidden || e.hidden));
        if (!is_exact_dup) current.push({ ...delta });
      }
    } else if (existing) {
      existing.value = delta.value;
      existing.weight = Math.max(existing.weight, delta.weight);
      existing.hidden = delta.explicit_show ? false : delta.hidden || existing.hidden;
      existing.explicit_show = delta.explicit_show ? false : existing.explicit_show;
    } else {
      const normalized_val = norm(delta.value);
      const is_exact_dup = current.some((e) => norm(e.value) === normalized_val && delta.weight <= e.weight && (!delta.hidden || e.hidden));
      if (!is_exact_dup) current.push({ ...delta });
    }
  }

  const render = () => current.map((e) => format_entry(e, { include_hide: true, include_weight: true })).join(", ");

  while (current.length > 1 && render().length > cap) {
    let min_i = 0;
    for (let i = 1; i < current.length; i++) {
      if (current[i].weight < current[min_i].weight) min_i = i;
    }
    current.splice(min_i, 1);
  }

  let merged = render();
  if (prose) {
    const budget = cap - (merged ? merged.length + 1 : 0);
    if (budget > 0) merged = append_prose(merged, prose.slice(0, budget).trimEnd(), cap);
  }
  return merged;
}

// ── Relationships ─────────────────────────────────────────────────────────────

export function extract_entity_relationships(entity, entities = {}, perspective = "owner") {
  const relationships = new Map();
  if (!entity || typeof entity !== "object") return relationships;

  const can_see_hidden = perspective === "owner" || perspective === "omniscient";

  for (const field_key of FIELD_KEYS) {
    const text = entity[field_key];
    if (typeof text !== "string" || !text) continue;

    const quadrant = field_key.split("_")[0];

    for (const entry of parse_tagged_fields(text)) {
      if (!can_see_hidden && entry.hidden) continue;

      const seen = new Set();
      for (const match of entry.value.matchAll(MENTION_TOKEN_RE)) {
        const token = match[1].trim().toUpperCase();
        if (!token || RESERVED_MACROS.has(token)) continue;

        const target = match_entity_in_roster(token, entities, entity);
        if (!target) continue;

        const target_key = String(target.id || target.name).toUpperCase();
        if (seen.has(target_key)) continue;
        seen.add(target_key);

        if (!relationships.has(target_key)) {
          relationships.set(target_key, {
            target_id: target.id || target_key,
            target_name: target.name || target_key,
            eternal: [],
            present: [],
            past: [],
            future: [],
          });
        }

        const resolved = parse_macros(entry.value, entities, { owner: entity, target });
        relationships.get(target_key)[quadrant].push({ key: entry.original_key, value: resolved.replace(/^[→—=>:-]+\s*/, "").trim(), hidden: entry.hidden });
      }
    }
  }

  return relationships;
}
