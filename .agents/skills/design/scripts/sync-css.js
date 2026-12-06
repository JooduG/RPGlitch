import fs from "fs";
import yaml from "js-yaml";
import path from "path";
import { fileURLToPath } from "url";
import { resolveTokenValue } from "./token-utils.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const PATHS = {
  root: path.resolve(__dirname, "../../../../"),
  src: path.resolve(__dirname, "../../../../src"),
  designMd: process.env.DESIGN_MD_PATH || path.resolve(__dirname, "../../../../DESIGN.md"),
  designCss: process.env.CSS_PATH || path.resolve(__dirname, "../../../../src/media/design.css"),
  jsBridge: process.env.JS_BRIDGE_PATH || path.resolve(__dirname, "../../../../src/utils/tokens.js"),
};

export const AUTHORITATIVE_CATEGORIES = ["colors", "typography", "rounded", "spacing", "components"];

/**
 * Shared header for every generated artifact. It must always state where the
 * file came from so nobody is tempted to edit a generated file by hand.
 * @param {string} rel_path - Workspace-relative path of the generated file.
 * @returns {string}
 */
function generatedHeader(rel_path) {
  return `/* ============================================================================
 * [GENERATED] ${rel_path}
 * DO NOT EDIT DIRECTLY - this file is generated from DESIGN.md by
 * .agents/skills/design/scripts/sync-css.js (npm run sync:css).
 * Hand edits are overwritten on the next sync. Edit DESIGN.md instead.
 * ============================================================================ */`;
}

/**
 * Reads and parses DESIGN.md, splitting YAML frontmatter from the markdown body.
 * Fails fast on missing delimiters, YAML syntax errors, or missing core token maps.
 * @returns {{data: Record<string, unknown>, body: string}}
 */
function parseMarkdownDoc() {
  const content = fs.readFileSync(PATHS.designMd, "utf8");
  const parts = content.split(/^---$/m);
  if (parts.length < 3) {
    throw new Error(`[ERROR] DESIGN.md (${PATHS.designMd}) is missing YAML frontmatter delimiters (---).`);
  }

  let parsed;
  try {
    parsed = yaml.load(parts[1]);
  } catch (error) {
    throw new Error(`[ERROR] Failed to parse DESIGN.md YAML frontmatter: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || !parsed.colors || typeof parsed.colors !== "object") {
    throw new Error("[ERROR] DESIGN.md frontmatter must define a non-empty 'colors' token map.");
  }

  return { data: parsed, body: parts.slice(2).join("---").trim() };
}

/**
 * Flattens the DESIGN.md YAML frontmatter into a flat per-category token map,
 * plus the `signatures` list (the canonical vibrant entity colors).
 * @param {Record<string, unknown>} data - The parsed YAML frontmatter object.
 * @returns {Record<string, Record<string, string> | string[]>} Keyed by authoritative category + signatures.
 */
function flattenFrontmatter(data) {
  const result = Object.fromEntries(AUTHORITATIVE_CATEGORIES.map((cat) => [cat, {}]));

  /**
   * Recursively walks the frontmatter tree, routing leaf values into their category bucket.
   * @param {Record<string, unknown>} obj
   * @param {string|null} active_category
   */
  function traverse(obj, active_category = null) {
    if (!obj || typeof obj !== "object") return;

    Object.entries(obj).forEach(([key, value]) => {
      // Top-level frontmatter metadata and the signatures list never become CSS tokens.
      if (obj === data && ["name", "version", "description", "signatures"].includes(key)) return;

      const category = obj === data && AUTHORITATIVE_CATEGORIES.includes(key) ? key : active_category;

      if (value && typeof value === "object" && !Array.isArray(value)) {
        if (Object.hasOwn(value, "fontFamily")) {
          const target_category = category || "components";
          if (result[target_category]) {
            result[target_category][key] = resolveTokenValue(value.fontFamily);
          }
        } else {
          traverse(value, category);
        }
      } else if (value !== undefined && value !== null) {
        const target_category = category || "components";
        if (result[target_category]) {
          result[target_category][key] = resolveTokenValue(value);
        } else {
          console.error(`[ERROR] Unknown category "${target_category}" for token "${key}"`);
        }
      }
    });
  }
  traverse(data);

  const raw_sigs = data.signatures;
  if (Array.isArray(raw_sigs)) {
    result.signatures = raw_sigs.filter((s) => typeof s === "string");
  } else if (raw_sigs && typeof raw_sigs === "object") {
    result.signatures = Object.keys(raw_sigs);
  } else {
    result.signatures = [];
  }
  return result;
}

/**
 * Serializes DESIGN.md into src/utils/tokens.js (TOKENS, PALETTE, SIGNATURE_COLORS).
 * Written in full - there is no hand-maintained section anymore.
 * @param {Record<string, Record<string, string> | string[]>} flat_data - Per-category token map.
 */
function buildJsBridge(flat_data) {
  const tokens = {};
  for (const category of AUTHORITATIVE_CATEGORIES) {
    for (const [name, value] of Object.entries(flat_data[category] || {}).sort()) {
      tokens[name] = value;
    }
  }

  const colors = flat_data.colors || {};
  const palette = {};
  const palette_css_variables = {};

  for (const [name, value] of Object.entries(colors).sort()) {
    if (name.startsWith("color-") && typeof value === "string" && /^(#|oklch\()/.test(value)) {
      const label = name
        .replace(/^color-/, "")
        .split("-")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
      palette[label] = value;
      palette_css_variables[value] = `var(--${name})`;
    }
  }

  const signature_names = (flat_data.signatures || [])
    .map((name) => {
      if (!(name in colors)) {
        throw new Error(`[ERROR] signatures lists unknown color token "${name}". Fix DESIGN.md.`);
      }
      if (!/^(#|oklch\()/.test(String(colors[name]))) {
        throw new Error(`[ERROR] signature "${name}" must reference a hex or oklch color token (got "${colors[name]}"). Fix DESIGN.md.`);
      }
      return name
        .replace(/^color-/, "")
        .split("-")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
    })
    .sort();

  const tokens_output = `${generatedHeader("src/utils/tokens.js")}

export const SIGNATURE_COLORS = ${JSON.stringify(signature_names, null, 2)};

export const PALETTE = Object.freeze(${JSON.stringify(palette, null, 2)});

export const PALETTE_CSS_VARIABLES = Object.freeze(${JSON.stringify(palette_css_variables, null, 2)});

export const TOKENS = Object.freeze(${JSON.stringify(tokens, null, 2)});
`;
  fs.writeFileSync(PATHS.jsBridge, tokens_output);
}

/**
 * Forward sync: reads DESIGN.md frontmatter and writes src/media/design.css + src/utils/tokens.js.
 */
export function syncToCss() {
  const { data, body } = parseMarkdownDoc();
  const flat_data = flattenFrontmatter(data);

  const css_properties = AUTHORITATIVE_CATEGORIES.map((category) => {
    const category_header = `  /* --- ${category.toUpperCase()} --- */`;
    const entries = Object.entries(flat_data[category]).sort();
    if (entries.length === 0) {
      return category_header;
    }
    const properties = entries.map(([name, value]) => `  --${name}: ${value};`).join("\n");

    return `${category_header}\n${properties}`;
  }).join("\n\n");

  const css_blocks = [...body.matchAll(/```css([\s\S]*?)```/g)].map((m) => m[1].trim()).join("\n\n");

  // Single destination: src/media/design.css (imported by src/main.js via @media).
  const css_header = `${generatedHeader("src/media/design.css")}\n\n@import "tailwindcss";\n@source "../";\n\n@theme {\n  --color-*: initial;\n  --font-*: initial;\n  --text-*: initial;\n  --font-weight-*: initial;\n  --tracking-*: initial;\n  --leading-*: initial;\n  --radius-*: initial;\n  --shadow-*: initial;\n  --inset-shadow-*: initial;\n  --drop-shadow-*: initial;\n  --text-shadow-*: initial;\n  --blur-*: initial;\n  --ease-*: initial;\n  --animate-*: initial;`;
  const css_output = `${css_header}\n${css_properties}\n}\n\n${css_blocks}${css_blocks ? "\n" : ""}`;
  fs.writeFileSync(PATHS.designCss, css_output);
  fs.rmSync(path.join(PATHS.root, ".eslintcache"), { force: true });

  buildJsBridge(flat_data);
}

if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith(".agents/skills/design/scripts/sync-css.js")) {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    console.log(`Usage: node .agents/skills/design/scripts/sync-css.js [--help]

Compiles DESIGN.md YAML frontmatter and fenced CSS blocks into:
  - src/media/design.css (override via CSS_PATH)
  - src/utils/tokens.js  (override via JS_BRIDGE_PATH)
  Source path override:    DESIGN_MD_PATH`);
    process.exit(0);
  }

  try {
    syncToCss();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
