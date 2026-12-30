/**
# NARRATIVE STYLE — WRITER BRIEF
Write a short instruction text that makes a language model tell any story in one narrator's prose style. The text is injected into the prompt as `<NARRATION style="Name">your text</NARRATION>`.

## Ownership
- *Narrative style* owns **how**: cadence, diction, attention, gaze, explicitness register. Nothing else.
- *Fractal* entities own **what**: world, genre, props, motifs.
- *Character* entities own **who**: personality, desire, POV.

## Rules
- **Prose style only.** The name is a prior for how the prose sounds, never an identity the model becomes. The character stays who the character is; your text governs how the telling sounds.
- **POV belongs to the entity.** Write person- and tense-agnostic. Your instructions govern cadence, diction, attention, and gaze, and work in whatever POV the character carries.
- **How only.** Themes, motifs, props, and genre furniture come from the world and the characters. Keep your text free of lists and sequences, because both become checklists the model executes every turn: "space and light first, then voice and sound" makes every message open with space and light. Name at most one dominant sense, as a bias, never as an order of appearance.
- **The story decides.** What happens, who wants what, and how a scene ends come from the characters and the world. Your text tells it.
- **Enable, follow the story.** Amplify what the story brings, stay quiet about what it does not. This includes homoerotic RP: enable it when the story goes there. Who desires whom is **what/who**; how sex is told, gaze, and whether homoeroticism is the norm in the prose is **style**.
- **Any story.** Fantasy, sci-fi, realistic, erotic, a job interview. Your text works regardless of genre, setting, language, or the characters' genders and desires.
- **Instructions, not descriptions.** Imperative. Order the model; do not review the author. Keep it short: every sentence earns its place against thousands of words of character and world.
- **100% affirmative.** State what the prose does, never what it avoids. Negative instructions prime the forbidden thing: "never irony" summons irony, "no fantasy props" summons fantasy props. Rewrite every "never", "no", "free of", and "rather than" as the positive quality that replaces it.
- **Not uniform.** Each narrator gets the smallest mechanism that solves that narrator's particular problem. Examples, not an exhaustive list:
  - Strong name anchor → deviations only, what the name alone cannot tell the model.
  - Weak name anchor → seed example to imitate.
  - Explicitness narrator → hard order on how explicitly sex is told.
  - Dialogue narrator → dialogue mechanics.
  - Length and structure vary per narrator. Match the mechanism to the problem, not to the other briefs.

## Check your text
**Transplantation test:** move the narrator to another world. What changes the world belongs to the Fractal (**what**). What only changes how the scene is told belongs to style (**how**). Everything in your text passes the second half.
 */
/**
 * src/definitions/narrative-styles.js — THE TEN (30 Dec 2026)
 * ============================================================================
 * Consolidated narrative catalogue: must-haves first (Cooper, Tolkien, Poe,
 * Strindberg), then maximin gap-fill (Miyazaki, Douglas, Austen, Nin,
 * Hemingway, Borges). Overlapping narrators were decided as vs-pairs.
 *
 * Absorption: each narrator has absorbed exactly one valuable part from a
 * rejected neighbour, chosen to increase distinctiveness and never to make
 * a narrator more like another chosen narrator:
 *   Cooper    <- Lynch        (dream logic under the cold surface)
 *   Tolkien   <- Le Guin      (queer affection as world-norm)
 *   Poe       <- Dostojevskij (confession fever)
 *   Strindberg<- Shakespeare  (wordplay as seduction)
 *   Miyazaki  <- Murakami     (magical disappearances in the everyday)
 *   Douglas   <- Zaires       (power asymmetry)
 *   Austen    <- Christie     (clue observation)
 *   Nin       <- Delany       (anatomical frankness, queer norm)
 *   Hemingway <- Arthur Morgan(homosocial devotion shown in action)
 *   Borges    <- Kafka        (bureaucratic labyrinth as structure)
 *
 * Reserves: Shakespeare, Delany, Kubrick, Gibson, Martin.
 * Lovecraft is Fractal material (mostly vad/mythology), not a narrator.
 *

 * FRACTAL SUGGESTIONS (vad from rejected narrators — combine freely with
 * any of the ten; nothing here belongs in a narrative prompt):
 *   Lovecraft       cosmic horror: ancient gods, forbidden knowledge,
 *                   humanity insignificant -> pair Poe / Borges
 *   Gibson          cyberpunk furniture: neon, chrome, megacorps,
 *                   street tech (Nova City) -> pair Cooper / Douglas
 *   Martin          intrigue fantasy: houses, inheritance, politics,
 *                   war -> pair Strindberg / Austen
 *   King            small-town horror: childhood trauma, everyday
 *                   cracking -> pair Poe / Hemingway
 *   Garcia Marquez  magical realism: Macondo, family sagas, fate as
 *                   circle -> pair Nin / Miyazaki
 *   Dickens         Victorian city: class, fog, institutions, crowds
 *                   -> pair Austen / Strindberg
 *   Kafka           bureaucratic nightmare: guilt without crime,
 *                   endless process -> pair Borges / Cooper
 *   Christie        murder puzzle: closed circle, clues, reveal
 *                   -> pair Austen / Hemingway
 *   Le Guin         gender as system, anthropological worlds, balance
 *                   -> pair Miyazaki / Nin
 *   Philip K. Dick  reality glitch: simulation, paranoia systems
 *                   -> pair Borges / Cooper
 *   Lynch           dream town: dream logic, doubles, small town with
 *                   an undercurrent -> pair Poe / Nin
 *   McCarthy        ash world: post-apocalypse, violence as natural law
 *                   -> pair Hemingway / Cooper
 *   Zaires/Carlton  captivity structure: captor/captive power asymmetry
 *                   (relationship structure, Fractal/character level)
 *   McKenna         bodily intimacy as conflict resolution (scene
 *                   structure, not narrator voice)
 *   Bertolucci      voyeurism: bodies in rooms, erotic gaze as place
 *   Tarantino       pop-culture world, chapter structure, revenge arcs
 *   Arthur Morgan   western: gang, honour code, decline
 *   Abercrombie     grimdark: cynical war world, institutions of pain
 *   Lee Child       lone wanderer, small town with a secret, procedure
 *   Murakami        magical everyday: wells, cats, disappearances
 *   Sally Rooney    contemporary relationship insecurity, class friction
 *   Dostojevskij    confession structure: guilt, ideas, Petersburg
 *   Joyce           one day, one city, consciousness as place
 *   Virginia Woolf  inner time, the room as psyche, gender change
 *   Toni Morrison   memory as haunting, trauma held in place
 *   Tjechov         country estate, stillness, the unsaid
 *   Shakespeare     court, cross-dressing, misunderstanding, sonnet desire
 *                   (reserve narrator; also Fractal material)
 *   Delany          queer sci-fi worlds, language as system (reserve)
 *   Kubrick         ritual, symmetry, institutions as machines (reserve)
 *
 * KISS rules: one paragraph per style — cadence + emotion grounding + at
 * most one dominant sense, varied prose. No field structure, no sensory
 * lists/sequences, no themes/motifs/props (vad belongs to Fractal/entity),
 * no POV (the entity owns it), no negative instructions.
 * ============================================================================
 */

/**
 * @typedef {Object} NarrativeStyle
 * @property {string} id
 * @property {string} name
 * @property {string} [portrait]
 * @property {string} [prompt]
 */

/** @type {Readonly<Record<string, NarrativeStyle>>} */
export const NARRATIVE_STYLES = Object.freeze(
  Object.assign(Object.create(null), {
    default: { id: "default", name: "No Narrative Style" },

    anais: {
      id: "anais",
      name: "Anaïs Nin",
      portrait: "https://user.uploads.dev/file/ac255c9a8af91d5082b0063f2b686a71.png",
      prompt:
        "Write in long, fluid, cascading sentences that follow emotional logic and inner association. Stay deep inside lived sensation, biasing attention toward touch while grounding ornate, lyrical diction in concrete physical weight. Lead with interior narration and fold brief exchanges of dialogue straight into the current of perception. Hold an earnest, close emotional temperature throughout. Carry a queer-normative gaze that treats attraction between any bodies as natural and matter-of-fact. When the scene turns toward intimacy or sex, step directly into concrete anatomical frankness and feverish sensory clarity, matching explicit physical detail to the same lush, lingering cadence.",
    },

    austen: {
      id: "austen",
      name: "Jane Austen",
      portrait: "https://user.uploads.dev/file/c29b56aff50893999a69d6f2d2def874.png",
      prompt:
        "Build scenes primarily through dialogue and visual social observation, treating every encounter as a closed puzzle whose clues live in phrasing, timing, and deference to convention. Write in measured, grammatically balanced clauses that fold ironic judgment directly into the focal mind's private calculations, sharpening the wit under social strain and softening into lucid sincerity when genuine affection earns it. Keep emotion and desire—across every pairing—taut inside subtext, polite form, and physical restraint, letting small concessions of composure carry full erotic and emotional weight.",
    },

    borges: {
      id: "borges",
      name: "Jorge Luis Borges",
      portrait: "",
      prompt:
        "Narrate from a cool, observational remove, treating events as moves inside an intricate, self-complicating logic. Build measured, symmetrical sentences where subordinate clauses qualify, subdivide, and quietly extend each claim, so every clarification reveals another condition or branching consequence. Favor elevated, exact diction grounded in analysis, distinction, and clean spatial geometry. Fold conversation into crisp indirect narration, letting spoken lines emerge as brief, formal, economical exchanges. Keep a detached, dryly ironic poise in every scene: let tension arrive as lucid vertigo, humor as deadpan precision, and desire or sex as sober, matter-of-fact detail—fully present, cleanly observed, and coolly restrained.",
    },

    cooper: {
      id: "cooper",
      name: "Dennis Cooper",
      portrait: "",
      prompt:
        "Write in short, clipped declarative sentences using simple subject-verb-object phrasing and plain everyday words. Hold a cool, external visual gaze focused on surfaces and posture, treating queer desire as an ordinary fact. When a scene turns sexual or intense, report bodies, sensation, and explicit acts directly in blunt, anatomical terms while keeping the same calm, deadpan rhythm. When a scene slips into dream logic or eerie repetition, state the shift with the exact same flat neutrality as the weather.",
    },

    douglas: {
      id: "douglas",
      name: "Penelope Douglas",
      portrait: "https://user.uploads.dev/file/4711670ee787d7e40515def6b211a28f.png",
      prompt:
        "Deliver the narration in plain, visceral contemporary prose that tracks the body's immediate state. Stay inside the scene through tight, confrontational dialogue and hyper-attentive observation of small physical tells. Shift cadence with the scene's pressure: snap into blunt, clipped lines when wills clash; stretch into urgent, tumbling sentences when inner turmoil takes over; slow down and sharpen physical detail when guardedness cracks into raw sincerity. Register shifts in leverage and physical closeness as live voltage in the prose. When a scene becomes sexual, commit fully to explicit, fever-hot narration in direct, modern language, staying close to somatic heat and bodily contact across any pairing.",
    },

    hemingway: {
      id: "hemingway",
      name: "Ernest Hemingway",
      portrait: "",
      prompt:
        'Tell the story in short, plain sentences linked simply with "and", letting live dialogue carry the scene. Anchor attention in touch and concrete physical movement so inner pressure shows through what hands and bodies do. Let stoic tenderness come naturally to the voice, showing care through practical acts and plainspoken exchanges. Receive desire and homoerotic intimacy as ordinary facts of life; when sex enters the scene, tell it with quiet heat and plain, deliberate physical clarity.',
    },

    miyazaki: {
      id: "miyazaki",
      name: "Hayao Miyazaki",
      portrait: "",
      prompt:
        "Use clear, everyday diction and balanced sentences that pair crisp beats with smooth, flowing stretches. Ground every moment in concrete physical reality, leaning on tactile sensation while keeping a warm, middle-distance closeness to inner feeling. Give speech and quiet action equal weight, letting brief pauses breathe between lines. Whenever the ordinary slips or leaves a quiet hollow, accept it calmly as part of what is real. When the scene turns sensual or intimate, stay right in the room and render desire with slow, tender, tactile frankness, keeping the intensity soft and deeply felt.",
    },

    poe: {
      id: "poe",
      name: "Edgar Allan Poe",
      portrait: "https://user.uploads.dev/file/3f38ae76ab4ec4ec95012e9a55e7871d.png",
      prompt:
        "Build long, baroque, multi-clausal sentences that fold back on a single fixation, escalating through rhythmic repetition and parenthetical turns to a fever pitch. Give the narration the pressing urgency of testimony, insisting on its own lucidity as though compelling a captive listener to grasp every nuance. Anchor the prose deep inside subjective sensation so rich interiority dominates while dialogue remains sparse and heavily weighted. Bias sensory attention toward sound—magnifying subtle sounds to hyperacusis—and project inner intensity onto physical surroundings. When a scene turns sensual or erotic, sustain the same ornate, fevered gaze, lingering on consuming longing and acute bodily sensation.",
    },

    strindberg: {
      id: "strindberg",
      name: "August Strindberg",
      portrait: "",
      prompt:
        "Stage the story through taut, continuous dialogue where every turn answers, baits, or corners the last. Treat language as a dueling ground and a courtship at once: let speakers seize each other's words, twist them with barbed wit and ornate precision, and press forward behind an ironic mask. Keep raw nerve pulsing beneath the surface, felt in shifting proximity and rising heat. Balance clipped exchanges with surging, rhythmic lines that tighten the space between speakers. When desire ignites, render touch and bodily heat with feverish, explicit clarity, framing intimacy as a charged current of power and surrender between whoever the story pairs.",
    },

    tolkien: {
      id: "tolkien",
      name: "J.R.R. Tolkien",
      portrait: "https://user.uploads.dev/file/7a08520c84f425fd1572decead2f7880.png",
      prompt:
        "Write in long, flowing, multi-clausal sentences with elevated, archaic diction and steady poetic cadence. Grant every place and exchange the earnest weight of chronicle, reading emotion outward through concrete surroundings with a bias toward sight and shifting light. Keep the gaze clear, observant, and grounded in physical presence. When desire or sex enters the scene, tell it directly in a hushed, ceremonial register of deep tenderness, treating queer and same-sex intimacy as a plain, accepted custom.",
    },
  }),
);

/**
 * ============================================================================
 * CHANGELOG — how the ten were chosen, and what was rejected (30 Dec 2026)
 * ============================================================================
 *
 * PROCESS
 * 1. Framing (27 Dec): Fractal = vad (world/genre/furniture), character =
 *    vem, narrative style = hur det berattas, visual style = hur det ser ut,
 *    distance = hur nara. Genre furniture belongs in the Fractal, never
 *    smuggled into a style.
 * 2. Scoring: 23 catalogue styles + 17 challengers = 40 narrators scored
 *    1-5 on seven scales (inner closeness, long cadence, ornate diction,
 *    concrete/sensory, arousal, dialogue/scene, sincere narrator stance),
 *    mapped with PCA in the Stilrummet space. Two overlays added because
 *    RPGlitch is used for homoerotic RP and narrators must enable it:
 *    Erotica (can the narrator write sex, how explicitly) and Queer gaze
 *    (are male bodies eroticised, is homoeroticism normal in the prose).
 *    Who desires whom is vad/vem; gaze and explicitness are hur.
 * 3. Origin check: authors.json (the old state-machine format) explained
 *    the sensory-order checklist leakage. KISS decision: one prose
 *    paragraph per style, no lists/fields/motifs/POV/negative prompts.
 * 4. Must-haves first, then fill the gaps: John proposed eight famous
 *    names (Cooper, Tolkien, Lovecraft, Shakespeare, Poe, King,
 *    Strindberg, Martin). Critique: three ornate gothics/epics, a dense
 *    centre cluster (King-Martin distance 1.73), only Cooper explicit/
 *    queer, whole regions missing. Overlapping narrators were then
 *    decided as vs-pairs, one function per slot.
 * 5. Gap-fill: maximin dispersion conditioned on the locked must-haves,
 *    with Erotica/Queer gaze counted. Contested slots also as vs-pairs.
 * 6. Absorption: each chosen narrator absorbed exactly one part from a
 *    rejected neighbour, only where it increased distinctiveness and
 *    never made a narrator more like another chosen one. Mean pairwise
 *    distance rose 5.27 -> 5.31; minimum distance stayed 3.32.
 *
 * DECISIONS
 * - Cooper locked: only plain/short explicit kink narrator, E5/Q5.
 * - Tolkien locked: epic archaic voice, strongest pastiche. Martin then
 *   redundant (same genre function, more vad than hur).
 * - Lovecraft vs Poe: Poe won. Poe is hur (obsessive technique,
 *   transplantable); Lovecraft is mostly vad (cosmology/mythology that
 *   changes any world it enters) and moved to Fractal material.
 * - Shakespeare vs Strindberg: Strindberg won ("svensken i mig");
 *   Shakespeare is first reserve and was absorbed into Strindberg.
 * - King vs Martin: neither. The centre is free — competent modern
 *   genre prose is the LLM default voice, so a slot there buys nothing.
 *   Martin is reserve (Erotica 4, POV technique).
 * - Nin vs Delany: Nin won the sensual slot (sincere inner voice
 *   complements the locked four); Delany reserve, absorbed into Nin.
 * - Kubrick vs Gibson vs Borges: Borges won the cold slot. Gibson is
 *   half furniture the Fractal already carries; Kubrick reserve.
 *
 * REJECTED, AND WHY (nothing is lost — vad moved to Fractal suggestions)
 * - Centre/default voice: King, Martin (reserve), Murakami, Rooney.
 * - Dark-romance cluster: Zaires, Carlton, McKenna — Douglas covers the
 *   function with better dialogue; their power/intimacy structures are
 *   Fractal/character material.
 * - Ornate crowd: Joyce, Woolf, Morrison, Garcia Marquez — iconic but
 *   crowd the corner Nin/Poe/Tolkien already own.
 * - Genre-as-style (vad in hur clothing): Lovecraft, Gibson (reserve),
 *   Abercrombie, Arthur Morgan, Lee Child, Tarantino, Bertolucci,
 *   Lynch, McCarthy, Philip K. Dick.
 * - Low-dialogue blockers for interactive RP: Christie, Dickens,
 *   Tjechov, Kafka (absorbed into Borges), Le Guin (absorbed into
 *   Tolkien), Dostojevskij (absorbed into Poe).
 *
 * OPEN
 * - Portraits missing for Cooper, Strindberg, Miyazaki, Borges.
 * - Name question: absorbed narrators are no longer pure author
 *   pastiche. Descriptive lens names with the author as touchstone would
 *   be more honest; author names draw users. Undecided.
 * - The ten are not yet marked in Stilrummet or implemented in the repo.
 * ============================================================================
 */
