# Synthesis Report: RPGlitch Style Architecture Rework

## 1. Executive Summary

At its core, the report argues that RPGlitch’s visual and narrative style systems have outgrown a flat preset menu and need to be rebuilt around **strict separation of concerns** and **realistic generative AI constraints**. Right now, both catalogs are bloated with near-duplicates that smuggle setting-specific tropes into style definitions, actively sabotaging cross-genre play and creating user choice paralysis.

The proposed solution replaces crowded, leaky registries with smaller, maximally distinct sets of pure rendering "lenses" that carry zero setting baggage. Rather than fighting the limitations of free, stateless image models and mid-tier text models, the architecture leans into their actual strengths—masking visual drift through stylized craft, anchoring prose voice through structural physics rather than author-name caricatures, and connecting worlds, text, and imagery cleanly without over-engineering. (Note: while system diagnostics come directly from RPGlitch’s workspace, the report treats external AI performance benchmarks as directional guidance rather than lab-tested measurements of the underlying platform.)

## 2. Diagnosis: What Is Broken Today

The current architecture suffers from overlapping design debt that degrades both usability and output quality:

- **Choice Friction Without Range:** Both the visual and narrative catalogs cluster around minor variations of the same aesthetics and author voices, overwhelming players with complex, overlapping labels that fail to deliver genuinely distinct experiences.
- **Genre and Setting Leakage:** Presets routinely smuggle in specific era furniture, props, and visual gimmicks, alongside overly aggressive exclusion rules that fight against the story's actual world whenever a player tries a cross-genre remix.
- **Gameplay and Pipeline Friction:** Heavy interior-monologue styles starve players of concrete physical hooks to react to, certain stylistic formatting quirks collide with core engine rules, and small runtime bugs undermine style consistency.
- **Siloed Modalities:** Narrative style feeds the text engine while visual style feeds the image pipeline, leaving the two halves completely blind to one another.

## 3. Core Architectural Philosophy

To support wild cross-genre mashups cleanly, the report proposes applying the same **maximal dispersion** mindset previously used to overhaul RPGlitch's color palette: instead of averaging overlapping options into a muddy middle, prune the roster so every surviving option occupies its own unmistakable creative corner.

This rests on keeping two layers strictly decoupled:

- **Genre / World (Fractal):** Defines what exists and happens—rules, threats, props, and dramatic conflicts—which belongs strictly inside the fractal itself.
- **Style (The Lens):** Defines purely _how_ the world is rendered in prose mechanics and visual craft, stripped completely of era nouns, setting props, and gimmicks.

Fractals, characters, and styles remain completely independent mix-and-match picks. Backwards compatibility is not required—existing catalog entries and IDs can be replaced cleanly.

Beyond aesthetics, the report frames style as an **emotional distance dial**. High-abstraction, artifact-like lenses provide psychological insulation that makes dark or transgressive themes safer to explore, whereas raw, transparent lenses strip away protective distance for heightened intimacy.

## 4. Visual Strategy: Working With Stateless Image Models

The image backend cannot lock character faces across turns and naturally defaults toward generic hyperrealism unless guided by explicit positive craft language. Perception research cited in the report shows that trying to maintain realistic facial continuity under these conditions backfires—inconsistent realism triggers uncanny-valley rejection on human faces, whereas inanimate objects suffer no such penalty and stylized art tolerates far more geometric drift.

The report recommends pivoting visual generation around the following principles:

- **Pure Craft Lenses:** Consolidate presets into distinct, era-agnostic visual mediums that describe physical technique and lighting rather than historical settings or rigid visual gimmicks.
- **Beyond Literal Portraits:** Shift away from turn-by-turn character close-ups toward environmental portraits, silhouettes, charged objects, and atmospheric cutaways that complement or intentionally contrast the text rather than literally illustrating every paragraph.
- **Atmospheric Tethering:** Separate iconic cover framing from flexible scene-by-scene rendering, using blurred cover references and targeted color cues to keep a story's mood visually cohesive without hijacking new scene compositions.

## 5. Narrative Strategy: Working With Mid-Tier Language Models

Mid-tier instruction-tuned models naturally flatten creative writing toward a polite median, repeat common cliché tropes, turn bare author names into shallow caricatures, choke on rigid checklists or banned-word lists (which accidentally prime the forbidden words), and steadily drift back toward generic prose over long sessions.

To produce unmistakable, durable voices without harming interactivity, the report proposes redesigning narrative styles around these mechanics:

- **Prose Physics Over Tropes:** Differentiate voices along orthogonal structural axes—sentence cadence, narrative closeness, primary sensory focus, and emotional temperature—rather than genre clichés or heavy internal-monologue quotas.
- **Touchstones Outside, Samples Inside:** Keep recognizable cultural shorthands in the user interface so players immediately grasp the vibe, while feeding the model clean craft instructions paired with a short, setting-agnostic writing sample demonstrating the voice on a neutral moment.
- **Protected Player Agency:** Enforce clean dialogue readability and require every beat to leave a tangible physical or social handle the player can act on.
- **Drift Defense:** Keep static rules cached near the top of the prompt and inject lightweight style reminders at the tail end so the model holds its voice across extended play.

## 6. Cross-Modal Bridges and Player Discovery

Rather than leaving prose and visuals isolated—or tightly coupling them in ways that break—the report outlines lightweight bridges and interactive rituals to make style feel like an active toy rather than a static settings menu:

- **Safe Visual-to-Text Bridges:** Allow the opening narration to reference the generated cover art once (strictly avoiding automated multi-turn image-text loops, which collapse into generic stock-photo cliches), pass subtle lighting and texture cues from the visual lens into the prose prompt, and sync camera framing to narrative closeness.
- **Intentional Friction:** Encourage players to experiment with clashing pairings (such as grim prose paired with tactile or whimsical art) alongside restrained visual accents in the interface that preserve text legibility.
- **Low-Friction Selection:** Preview every lens against the exact same neutral micro-scene so differences are instantly obvious without jargon, and offer small-set exploratory draws to avoid decision fatigue. Keep the shuffle button purely random.
- **Dynamic Evolution:** Leave room for optional mid-story style shifts—anchored by an unchanging thematic element so distortion feels intentional—and allow the active prose lens to bias what kinds of details the story's long-term memory prioritizes.

## 7. Implementation Approach

The report avoids an all-or-nothing rewrite and lays out a staged progression paired with modular scope tiers:

- **Stage 1 (Cleanup and Consolidation):** Patch immediate runtime and formatting bugs, strip setting leakage and hostile exclusions from `src/definitions/narrative-styles.js` and `src/definitions/visual-styles.js`, and consolidate into the leaner, dispersed lens palettes with no backwards-compatibility shims.
- **Stage 2 (Expressive Layering):** Selectively test and adopt deeper features—such as cover tethering, cross-modal lighting cues, blind taste-test previews, vision-based opening narration, or dynamic mid-story shifts—by choosing an ambition level that spans from a lean baseline cleanup up to a fully reactive living system.
