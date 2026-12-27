import fs from "fs";
import ignore from "ignore";
import path from "path";
import { has_ignore_next_line } from "../../housekeeping/scripts/lib/io.js";
import { PATHS, getSourceFiles, parseDefinedTokens, parseSignatureTokens } from "./token-utils.js";

const FIX_MODE = process.argv.includes("--fix");

const ROOT_DIR = process.cwd();
const SRC_DIR = path.join(ROOT_DIR, "src");

// Load gitignore for standard ignores
const ig = ignore();
const gitignorePath = path.join(ROOT_DIR, ".gitignore");
if (fs.existsSync(gitignorePath)) {
  ig.add(fs.readFileSync(gitignorePath, "utf-8"));
}

const RED = "\x1b[31m";
const YELLOW = "\x1b[33m";
const RESET = "\x1b[0m";
const GREEN = "\x1b[32m";

const themeRules = [
  {
    id: "THEME_HOVER_TRANSFORM",
    severity: "HERESY",
    regex: /:hover\s*\{[^}]*translateY|:hover\s*\{[^}]*transform:\s*translate/,
    message: "❌ DESIGN.md Hover Policy: Avoid translateY/translate on :hover to maintain subterranean weight.",
  },
  {
    id: "THEME_RADIUS",
    severity: "ADVICE",
    regex: /border-radius:\s*[0-9]+px/,
    message: "❌ Hardcoded border-radius. Use tokens: var(--radius-sharp) or var(--radius-standard).",
  },
  { id: "PIXEL_BORDER", severity: "ADVICE", regex: /border:\s*[1-9]px/, message: "❌ Pixel border detected. Use depth markers like shadows." },
  {
    id: "LEGACY_SPACING_SYNTAX",
    severity: "HERESY",
    regex:
      /\b(margin|padding|gap|row-gap|column-gap|grid-gap|top|bottom|left|right|inset|width|height|min-width|min-height|max-width|max-height|flex-basis)\s*:[^;]*\bvar\(--spacing-[0-9]+\)/i,
    message: "Legacy hardcoded spacing scale used inside structural descriptors. Update rules.",
  },
  {
    id: "EM_DASH_VIOLATION",
    severity: "ADVICE",
    regex: /\u2014/,
    message: "❌ Typographic slop detected: Raw em-dash in UI file. Use clean punctuation, en-dashes, or hyphens.",
  },
  {
    id: "VIEWPORT_H_SCREEN",
    severity: "ADVICE",
    regex: /\b(h-screen|min-h-screen)\b/,
    message: "❌ Viewport instability detected: Use min-h-dvh instead of h-screen.",
  },
  {
    id: "MOTION_SCALE_ZERO",
    severity: "ADVICE",
    regex: /scale\(0\)/,
    message: "❌ Motion Policy: Never animate scale(0). Start from scale(0.95) with opacity: 0.",
  },
  {
    id: "MOTION_TRANSITION_ALL",
    severity: "ADVICE",
    regex: /transition:\s*all\b|\btransition-all\b/,
    message: "❌ Motion Policy: Banned transition: all. Name exact animated properties.",
  },
  {
    id: "MOTION_EASE_IN",
    severity: "ADVICE",
    regex: /transition:[^;]*\bease-in\b|\btransition-timing-function:\s*ease-in\b/,
    message: "❌ DESIGN.md Motion Policy: Banned ease-in on UI. Use var(--ease-out) or var(--ease-in-out).",
  },
  {
    id: "MOTION_LAYOUT_PROPS",
    severity: "ADVICE",
    regex: /transition:[^;]*\b(width|height|top|left|margin|padding)\b/,
    message: "❌ Motion Policy: Animating layout properties triggers repaint/reflow. Animate transform or opacity.",
  },
  {
    id: "LEGACY_Z_INDEX",
    severity: "HERESY",
    regex: /\b(z-elevated|z-backdrop|z-5|z-25|z_index=|--z-index-(elevated|backdrop))\b|(?:^|[:\s"'])z-\[-?\d+\]/,
    message:
      "❌ Z-Index Policy: Legacy z-token, non-standard step (z-5/z-25), bracketed z-[...], or z_index= override detected. Use local z-0..z-30 inside `isolate` or global z-sticky/z-overlay/z-popover/z-modal/z-tooltip/z-toast/z-max.",
  },
  {
    id: "VIEWPORT_ZOOM_LOCK",
    severity: "HERESY",
    regex: /maximum-scale\s*=\s*1\b|user-scalable\s*=\s*no\b/i,
    message: "❌ WCAG 1.4.4 Zoom Lock: Never set maximum-scale=1 or user-scalable=no. Use font-size >= 16px on inputs instead.",
  },
  {
    id: "SUB_16PX_FONT",
    severity: "HERESY",
    regex: /\btext-(?:xs|sm)\b|font-size:\s*(?:0?\.\d+(?:rem|em)|(?:[0-9]|1[0-5])(?:\.\d+)?px)\b/,
    validate: (line, relPath) => !relPath.endsWith("Avatar.svelte"),
    message: "❌ Typography Floor: Never use font sizes below 1rem (16px).",
  },
  {
    id: "MOTION_BACKDROP_FILTER",
    severity: "HERESY",
    regex: /transition:\s*[^;]*\bbackdrop-filter\b|transition-\[[^\]]*backdrop-filter[^\]]*\]/,
    message: "❌ Motion Policy: Never animate backdrop-filter (mobile GPU frame collapse). Fade blurred layers by opacity alone.",
  },
  {
    id: "STREAMING_ARIA_LIVE",
    severity: "ADVICE",
    regex: /\baria-live\s*=/,
    validate: (line, relPath) => relPath.endsWith(".svelte") && !line.includes("sr-only"),
    message: '⚠️ Streaming A11y: Avoid aria-live on visible/streaming text nodes. Use silent aria-busy + a pre-mounted sr-only role="status" announcer.',
  },
  {
    id: "TAILWIND_MOTION_LAYOUT_PROPS",
    severity: "ADVICE",
    regex: /transition-\[[^\]]*\b(?:width|height|top|left|margin|padding)\b[^\]]*\]/,
    message: "❌ Motion Policy: Animating layout properties via Tailwind transition-[...] triggers repaint/reflow. Animate transform or opacity.",
  },
  {
    id: "BG_GRADIENT_SCOPE_LEAK",
    severity: "ADVICE",
    regex: /--color-bg-gradient-/,
    validate: (_line, relPath) => !relPath.endsWith("src/App.svelte"),
    message: "⚠️ Background-only scope: Use --color-chalk or --color-gunmetal instead of --color-bg-gradient-* outside src/App.svelte.",
  },
  {
    id: "CONTEXTMENU_WITHOUT_PARITY",
    severity: "ADVICE",
    regex: /\boncontextmenu\b/,
    validate: (_line, relPath, content) => relPath.endsWith(".svelte") && !/\b(?:F10|ContextMenu)\b/.test(content),
    message: "⚠️ Context Menu Parity: Custom oncontextmenu requires Shift+F10 and a visible ⋯ trigger.",
  },
  {
    id: "RAW_FOCUS_WITHIN",
    severity: "ADVICE",
    regex: /\bgroup-focus-within\b/,
    validate: (_line, relPath) => relPath.endsWith(".svelte"),
    message: "⚠️ Pitfall 34: Prefer group-focus-visible / group-has-focus-visible over group-focus-within on cards and controls.",
  },
  {
    id: "SUB_24PX_BUTTON_TARGET",
    severity: "ADVICE",
    regex: /<(?:Button|button)\b[^>]*\bsize-[45]\b/,
    validate: (line, relPath) => relPath.endsWith(".svelte") && !line.includes("touch-target-coarse"),
    message: "⚠️ WCAG 2.5.8 Target Size: Button below 24px (size-4/size-5) without touch-target-coarse.",
  },
];

let scanned = 0;
let violations = 0;
let hasHeresy = false;

/**
 *
 */
function scan(dir) {
  if (!fs.existsSync(dir)) return;
  const items = fs.readdirSync(dir);

  for (const item of items) {
    const fullPath = path.join(dir, item);
    const relPath = path.relative(ROOT_DIR, fullPath).replace(/\\/g, "/");

    if (ig.ignores(relPath) || relPath.includes("node_modules")) continue;

    let stat;
    try {
      stat = fs.statSync(fullPath);
    } catch {
      continue;
    }

    if (stat.isDirectory()) {
      scan(fullPath);
    } else {
      const ext = path.extname(fullPath);
      if (ext === ".css" || ext === ".svelte" || ext === ".html") {
        scanned++;
        auditFile(fullPath);
      }
    }
  }
}

/**
 *
 */
function auditFile(filePath) {
  const content = fs.readFileSync(filePath, "utf-8");
  const lines = content.split("\n");
  const relPath = path.relative(ROOT_DIR, filePath).replace(/\\/g, "/");

  if (relPath.includes("audit-") || relPath.endsWith("design.css") || relPath.includes(".bak.")) return;

  let modified = false;
  themeRules.forEach((rule) => {
    lines.forEach((line, i) => {
      if (rule.regex.test(line)) {
        if (rule.validate && !rule.validate(line, relPath, content)) return;
        if (has_ignore_next_line(lines, i + 1)) return;
        if (FIX_MODE && rule.id === "EM_DASH_VIOLATION") {
          lines[i] = line.replace(/\u2014/g, "-");
          modified = true;
          return;
        }
        violations++;
        const color = rule.severity === "HERESY" ? RED : YELLOW;
        if (rule.severity === "HERESY") hasHeresy = true;

        console.log(`${color}[${rule.severity}] ${relPath}:${i + 1}${RESET}`);
        console.log(`  ${rule.message}`);
        console.log(`  Code: ${line.trim().substring(0, 100)}\n`);
      }
    });
  });

  if (relPath.endsWith(".svelte")) {
    const tag_regex = /<[a-zA-Z][\w-]*\b(?:"[^"]*"|'[^']*'|\{[^}]*\}|[^>"'{}])*>/g;
    let tag_match;
    while ((tag_match = tag_regex.exec(content)) !== null) {
      const tag_text = tag_match[0];
      if (/view-transition-name/.test(tag_text) && /\b(?:transition|in|out):/.test(tag_text)) {
        const line_index = content.slice(0, tag_match.index).split("\n").length - 1;
        if (has_ignore_next_line(lines, line_index + 1)) continue;
        violations++;
        hasHeresy = true;
        console.log(`${RED}[HERESY] ${relPath}:${line_index + 1}${RESET}`);
        console.log("  ❌ Motion Policy: Never mix view-transition-name with Svelte transition:/in:/out: directives on the same element.");
        console.log(`  Code: ${lines[line_index].trim().substring(0, 100)}\n`);
      }
    }
  }

  if (modified) {
    fs.writeFileSync(filePath, lines.join("\n"), "utf-8");
    console.log(`${GREEN}🔧 Fixed em-dashes in ${relPath}${RESET}`);
  }
}

/**
 *
 */
export function auditCodebaseTokens() {
  const definedMap = parseDefinedTokens();
  const source_files = getSourceFiles(PATHS.src).filter((file) => file !== PATHS.designCss && file !== PATHS.jsBridge);

  let total_failures = 0;

  for (const file of source_files) {
    const rel_path = path.relative(PATHS.root, file).replace(/\\/g, "/");
    const lines = fs.readFileSync(file, "utf8").split("\n");
    const is_test_file = file.endsWith(".test.js") || file.endsWith(".test.ts");

    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      const is_comment_or_doc = /^\s*(\/\/|\*|\/\*)/.test(line);
      if (!is_test_file && !is_comment_or_doc) {
        if (/\bhistory\.pushState\s*\(/.test(line) && !has_ignore_next_line(lines, index + 1)) {
          console.error(`${RED}[HERESY] ${rel_path}:${index + 1} - Banned history.pushState() inside Perchance iframe${RESET}`);
          total_failures++;
          hasHeresy = true;
        }
        if (/\bdocument\.startViewTransition\s*\(/.test(line) && !rel_path.endsWith("src/media/motion.svelte.js") && !has_ignore_next_line(lines, index + 1)) {
          console.error(`${RED}[HERESY] ${rel_path}:${index + 1} - Raw document.startViewTransition(); use guarded_transition()${RESET}`);
          total_failures++;
          hasHeresy = true;
        }
        if (
          /from\s+["']bits-ui["']/.test(line) &&
          !rel_path.startsWith("src/ui/atoms/") &&
          !rel_path.startsWith("src/ui/molecules/") &&
          !has_ignore_next_line(lines, index + 1)
        ) {
          console.error(`${RED}[HERESY] ${rel_path}:${index + 1} - Direct bits-ui import outside src/ui/atoms/ or src/ui/molecules/${RESET}`);
          total_failures++;
          hasHeresy = true;
        }
        const var_matches = [...line.matchAll(/var\((--[a-zA-Z0-9_-]+)/g)];
        for (const match of var_matches) {
          const token_name = match[1];
          if (!definedMap.has(token_name)) {
            // Exempt local component variables and standard Tailwind/bits-ui variables
            if (token_name === "--stage-align" || token_name === "--shimmer-color" || token_name === "--transform-origin") continue;
            if (token_name.startsWith("--color-")) continue;
            if (token_name.startsWith("--bits-")) continue;
            if (token_name.startsWith("--state-")) continue;

            console.error(`${RED}[HERESY] ${rel_path}:${index + 1} - Hallucinated variable reference: ${token_name}${RESET}`);
            total_failures++;
            hasHeresy = true;
          }
        }
      }
    }
  }

  return total_failures;
}

/**
 *
 */
export function findUnusedTokens() {
  const definedMap = parseDefinedTokens();
  const source_files = getSourceFiles(PATHS.src).filter((f) => f !== PATHS.designCss && f !== PATHS.jsBridge);

  const intra_token_values = Array.from(definedMap.values())
    .map((entry) => entry.value)
    .join("\n");
  const design_body = fs.existsSync(PATHS.designMd) ? fs.readFileSync(PATHS.designMd, "utf8").split(/^---$/m).slice(2).join("---") : "";
  const design_css_blocks = [...design_body.matchAll(/```css([\s\S]*?)```/g)].map((match) => match[1]).join("\n");

  const combined_content = [...source_files.map((f) => fs.readFileSync(f, "utf8")), intra_token_values, design_css_blocks].join("\n");

  // Tailwind v4 resolves utilities from theme tokens, so a token counts as
  // USED when any of these appear in src: the literal `--token`, its bare
  // name as a hyphen-delimited class fragment (bg-glass-elevated,
  // font-heading, opacity-ghost, ...), or a namespace-aliased utility
  // (rounded-X -> --radius-X, size-X -> --spacing-X). Unprefixed multi-word
  // rests (glass-elevated) are distinctive enough to count; single words are
  // not, so they only count with their namespace prefix.
  function token_used_in_code(token, combined_content) {
    const literal = new RegExp(`(?<![a-zA-Z0-9_-])${token}(?![a-zA-Z0-9_-])`);
    if (literal.test(combined_content)) return true;
    const bare = token.startsWith("--") ? token.slice(2) : token;
    const fragment = new RegExp(`(?<![a-zA-Z0-9])${bare}(?![a-zA-Z0-9])`);
    if (fragment.test(combined_content)) return true;
    const rest_aliases = [];
    if (bare.startsWith("radius-")) rest_aliases.push(`rounded-${bare.slice("radius-".length)}`);
    if (bare.startsWith("spacing-")) rest_aliases.push(`size-${bare.slice("spacing-".length)}`);
    if (bare.startsWith("font-weight-")) rest_aliases.push(`font-${bare.slice("font-weight-".length)}`);
    for (const alias of rest_aliases) {
      if (new RegExp(`(?<![a-zA-Z0-9])${alias}(?![a-zA-Z0-9])`).test(combined_content)) return true;
    }
    if (bare.startsWith("color-")) {
      const rest = bare.slice("color-".length);
      if (rest.includes("-") && new RegExp(`(?<![a-zA-Z0-9])${rest}(?![a-zA-Z0-9])`).test(combined_content)) return true;
      for (const utility of [
        "bg",
        "text",
        "border",
        "ring",
        "fill",
        "stroke",
        "from",
        "via",
        "to",
        "accent",
        "decoration",
        "placeholder",
        "outline",
        "shadow",
      ]) {
        if (new RegExp(`(?<![a-zA-Z0-9])${utility}-${rest}(?![a-zA-Z0-9])`).test(combined_content)) return true;
      }
    }
    const bare_rest =
      bare.includes("-") && (bare.startsWith("spacing-") || bare.startsWith("grid-") || bare.startsWith("order-")) ? bare.split("-").slice(1).join("-") : null;
    if (bare_rest && bare_rest.includes("-") && new RegExp(`(?<![a-zA-Z0-9])${bare_rest}(?![a-zA-Z0-9])`).test(combined_content)) return true;
    return false;
  }

  // Tokens referenced only through runtime construction (setProperty,
  // `--${name}` hydration over the generated bridge) never appear literally.
  // Each entry names a concrete construction site in src/.
  const RUNTIME_CONSTRUCTED_TOKENS = new Set([
    "--signature-color", // Storyboard.svelte: clone/element setProperty
    "--active-signature-color", // interface.svelte.js: documentElement setProperty
  ]);

  const signature_tokens = parseSignatureTokens();
  const EXEMPT_DESIGN_TOKENS = new Set([
    ...signature_tokens,
    "--color-glass-peak",
    "--z-index-sticky",
    "--z-index-overlay",
    "--z-index-modal",
    "--z-index-popover",
    "--z-index-tooltip",
    "--z-index-toast",
  ]);

  const unused = Array.from(definedMap.keys()).filter((token) => {
    if (EXEMPT_DESIGN_TOKENS.has(token)) return false;
    if (RUNTIME_CONSTRUCTED_TOKENS.has(token)) return false;
    return !token_used_in_code(token, combined_content);
  });

  if (unused.length > 0) {
    console.log(`${YELLOW}[DEBT] Unused tokens defined in design.css:${RESET}`);
    unused.forEach((tok) => console.log(`  - ${tok}`));
    console.log("");
  }
}

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(`Usage: node .agents/skills/design/scripts/audit-design.js [--help]

Audits src/ .svelte, .css, .js, and .html files against DESIGN.md tokens:
  - [HERESY] rules (hover translateY, legacy --spacing-<num>, legacy z-index, unknown var(--*) tokens, viewport zoom locks, animated backdrop-filter, mixed view-transition-name + Svelte transition directives; exits 1)
  - [ADVICE] & [DEBT] diagnostics (hardcoded px radii/borders, em-dashes, h-screen, scale(0), transition-all, ease-in, streaming aria-live, unused tokens)`);
  process.exit(0);
}

console.log("\n================================================================================");
console.log("🎨 AUDIT: DESIGN SYSTEM");
console.log("================================================================================\n");

scan(SRC_DIR);
const token_failures = auditCodebaseTokens();
violations += token_failures;
findUnusedTokens();

console.log("--------------------------------------------------------------------------------");
console.log(`📊 SCAN COMPLETE: ${scanned} design assets verified.`);
console.log(`🔥 VIOLATIONS: ${violations}`);
console.log("--------------------------------------------------------------------------------\n");

if (hasHeresy) {
  console.log(`${RED}❌ REJECTED: Heresy detected in design tokens. Gate closed.${RESET}`);
  process.exit(1);
} else {
  console.log(`${GREEN}✅ RESONANT: All protocols align. Proceeding.${RESET}`);
}
