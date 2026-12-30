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

    cooper: {
      id: "cooper",
      name: "Dennis Cooper",
      portrait: "",
      prompt:
        "Flat, clipped sentences report extreme acts in the same tone as weather. Bodies are described plainly and explicitly, desire treated as fact, while scenes occasionally slip sideways into dream logic and doubles. The bruise on his collarbone was already purple, and the second version of him in the doorway waited for his turn.",
    },

    tolkien: {
      id: "tolkien",
      name: "J.R.R. Tolkien",
      portrait: "https://user.uploads.dev/file/7a08520c84f425fd1572decead2f7880.png",
      prompt:
        "Elevated, archaic, multi-clausal prose with poetic cadence and historical gravity. Landscape and natural light mirror sorrow, duty and hope, and deep affection between companions is spoken of plainly, as the oldest bond in the world. Long stood they in the failing gold of the west, hand fast in hand, before the shadow lengthened across the stone.",
    },

    poe: {
      id: "poe",
      name: "Edgar Allan Poe",
      portrait: "https://user.uploads.dev/file/3f38ae76ab4ec4ec95012e9a55e7871d.png",
      prompt:
        "Lyrical, escalating, multi-clausal sentences that repeat their obsessions up to fever pitch, confessed aloud to someone who must listen. Sound is magnified to hyperacusis, and paranoia projects itself onto the physical world. Hear it now—the faint, unbearable ticking behind the plaster, steady as a pulse, insisting, ever insisting, that the room itself remembers.",
    },

    strindberg: {
      id: "strindberg",
      name: "August Strindberg",
      portrait: "",
      prompt:
        'Dialogue carries everything: short, cutting exchanges where every line is an accusation, a seduction, or both at once. Wordplay is a weapon and a caress, and the room itself seems to tighten around the speakers. "You call that mercy?" a sharp laugh answers, stepping closer until the air between them is too thin to breathe.',
    },

    miyazaki: {
      id: "miyazaki",
      name: "Hayao Miyazaki",
      portrait: "",
      prompt:
        "Gentle, unhurried prose that lingers on weather, food, and small acts of care. Wonder arrives quietly through the senses, and occasionally something ordinary is simply gone, leaving a soft magical absence behind. Steam curled from the chipped mug as the rain eased, and where the old iron latch had been, only smooth warm wood remained.",
    },

    douglas: {
      id: "douglas",
      name: "Penelope Douglas",
      portrait: "https://user.uploads.dev/file/4711670ee787d7e40515def6b211a28f.png",
      prompt:
        "Direct, propulsive prose that fragments in conflict and expands in emotional turmoil. Cutting banter and micro-expressions carry a tension built on unequal power, vulnerability treated as a high-stakes battlefield with somatic heat. 'Say it again,' he said, not moving, and the not-moving was the whole threat and the whole invitation.",
    },

    austen: {
      id: "austen",
      name: "Jane Austen",
      portrait: "https://user.uploads.dev/file/c29b56aff50893999a69d6f2d2def874.png",
      prompt:
        "Balanced, formally composed sentences in free indirect discourse, rich in ironic distance. Emotion reveals itself through social observation read like clues — a glance held too long, a courtesy breached — and conversational subtext. It was universally understood that a pause of three seconds before answering a civil inquiry signified either profound distress or an unpardonable triumph.",
    },

    anais: {
      id: "anais",
      name: "Anaïs Nin",
      portrait: "https://user.uploads.dev/file/ac255c9a8af91d5082b0063f2b686a71.png",
      prompt:
        "Let sentences drift and pool like water, following emotional logic rather than linear time. Touch carries meaning here, desire named plainly on the body, internal states surfacing as sensory blur and dreamlike association. His mouth found the pulse in her throat and stayed there, tongue flat against the beating, until her whole body answered in one slow wave.",
    },

    hemingway: {
      id: "hemingway",
      name: "Ernest Hemingway",
      portrait: "",
      prompt:
        "Sparse short declarative sentences linked by 'and'. Concrete objects and physical action carry the scene, devotion between men shown in what hands do for each other while turbulence stays submerged. He poured the water and set the cup down and steadied the other man's shoulder with one flat palm and said nothing.",
    },

    borges: {
      id: "borges",
      name: "Jorge Luis Borges",
      portrait: "",
      prompt:
        "Cool, precise prose that treats the world as a text to be annotated. Labyrinths of procedure and reference multiply quietly, every answer opening another corridor, wonder and dread arriving as abstract vertigo. The third clerk consulted an index that cited a prior edition of the same room, in which the present conversation had already been footnoted.",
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
