/**
 * src/definitions/narrative-styles.js
 * ============================================================================
 * 📖 NARRATIVE STYLE SYSTEM - Declarative Author & Genre Voice Presets
 * ============================================================================
 *
 * Single source of truth for `NARRATIVE_STYLES`:
 * - `id`, `name`, `portrait`, `description`: UI metadata.
 * - `prompt`: Single concise 1-paragraph voice/cadence/sensory instruction
 *   injected unconditionally into `<NARRATIVE_STYLE>` for non-default styles.
 * ============================================================================
 */

/**
 * @typedef {Object} NarrativeStyle
 * @property {string} id
 * @property {string} name
 * @property {string} [portrait]
 * @property {string} description
 * @property {string} [prompt]
 */

/** @type {Readonly<Record<string, NarrativeStyle>>} */
export const NARRATIVE_STYLES = Object.freeze(
  Object.assign(Object.create(null), {
    default: {
      id: "default",
      name: "No Narrative Style",
      portrait: "https://user.uploads.dev/file/f968b744a4afde6ab81c0e751dc5e972.png",
      description: "Standard system instructions without author style overlay.",
    },

    anais_nin: {
      id: "anais_nin",
      name: "Anaïs Nin",
      portrait: "https://user.uploads.dev/file/ac255c9a8af91d5082b0063f2b686a71.png",
      description:
        "Lyrical, poetic, and intensely sensual prose that is deeply introspective and psychoanalytic, drawing heavily on dreams and subconscious thought.",
      prompt:
        "Write in lyrical, fluid stream-of-consciousness prose that follows emotional logic over linear time. Prioritize sensual touch and intimate scent over sight and sound, letting internal states surface as vast, dreamlike physical landscapes, sensory blur, masks, and submerged currents.",
    },

    anna_zaires: {
      id: "anna_zaires",
      name: "Anna Zaires",
      portrait: "https://user.uploads.dev/file/9da5e7dafb89e544ddbbe5df22fb25dc.png",
      description: "Dark psychological prose centered on captivity, obsession, rationalized control, and intense psychological dependence.",
      prompt:
        "Write in obsessive, hyper-focused dark psychological prose where long analytical evaluations of power dynamics are punctuated by stark declarations of constraint. Prioritize tracking gaze, vocal cadence/commands, and controlling touch, grounding every beat in self-preservation, rationalized dominance, and points of no return.",
    },

    bernardo_bertolucci: {
      id: "bernardo_bertolucci",
      name: "Bernardo Bertolucci",
      portrait: "https://user.uploads.dev/file/9a6c0d6bcc8e8f04e20eb99eb40cf83e.png",
      description:
        "Lush, operatic prose framing physical intimacy as rebellion inside unstable worlds. Lingers unflinchingly on bodily textures, light, and decaying architecture.",
      prompt:
        "Write in sweeping, lush, operatic prose that fragments into raw cadence during physical confrontations. Prioritize cinematic light, decaying opulence, and desperate bodily textures, reflecting internal states through dusty architecture and wordless contact.",
    },

    cara_mckenna: {
      id: "cara_mckenna",
      name: "Cara McKenna",
      portrait: "https://user.uploads.dev/file/f9636773932371f0b697841be8a6471d.png",
      description: "Gritty, realistic prose focused on raw vulnerability, working-class realism, and physical touch.",
      prompt:
        "Write in gritty, working-class realist prose using short burst clusters that resolve into grounded, reflective observations. Prioritize texture, temperature, skin scent, and workplace grime, anchoring every emotion in muscle tension, breathing rate, shared silence, and physical friction.",
    },

    cormac_mccarthy: {
      id: "cormac_mccarthy",
      name: "Cormac McCarthy",
      portrait: "https://user.uploads.dev/file/d765a99e806b05f27cc8ba497ddf9ebe.png",
      description: "A brutalist, stark narrative style using polysyndeton, omitted punctuation, and an objective, unvarnished gaze.",
      prompt:
        "Write in stark, brutalist, biblical-cadence prose using polysyndeton—clauses bound by repeating conjunctions terminating in blunt declarations—with minimal punctuation and omitted quotation marks. Prioritize barren terrain, blood, cold steel, and wind, letting internal states be inferred purely from survival mechanics.",
    },

    david_lynch: {
      id: "david_lynch",
      name: "David Lynch",
      portrait: "https://user.uploads.dev/file/2948ac605cb8679e03e44010a28256a8.png",
      description: "A surreal narrative style governed by nightmare logic, auditory dread, temporal distortions, and uncanny mystery.",
      prompt:
        "Write in hypnotic, slow, lingering neo-noir prose where earnest, plain dialogue is juxtaposed against sudden surreal distortions and nightmare logic. Prioritize industrial reverb, low electrical hums, strobe/shadow, and velvet/heat, treating panic and euphoria as raw psychic phenomena.",
    },

    edgar_allan_poe: {
      id: "edgar_allan_poe",
      name: "Edgar Allan Poe",
      portrait: "https://user.uploads.dev/file/3f38ae76ab4ec4ec95012e9a55e7871d.png",
      description: "Gothic horror driven by an unreliable narrator tracking paranoia, guilt, and psychological decay.",
      prompt:
        "Write in lyrical, hypnotic, escalating gothic prose with multi-clausal sentences that repeat key obsessions up to a fever pitch. Prioritize auditory hyperacusis, rhythmic pulses, shadows, sepulchral damp, and rot, projecting internal paranoia onto the physical world as sensory distortion.",
    },

    george_rr_martin: {
      id: "george_rr_martin",
      name: "George R.R. Martin",
      portrait: "https://user.uploads.dev/file/75f11a255ea7017021f92c9ac3daa55d.png",
      description: "Grounded, multi-layered prose tracking political intrigue, moral compromise, and physical consequences.",
      prompt:
        "Write in grounded, pragmatic prose that stays direct during action and expands into rich multi-clausal detail around court, heraldry, and feasts. Prioritize sight, blood/feast scents, and fabric/steel, blending political calculation and moral compromise with physical discomfort.",
    },

    haruki_murakami: {
      id: "haruki_murakami",
      name: "Haruki Murakami",
      portrait: "https://user.uploads.dev/file/c6653cbd9c08962581583549307a67a2.png",
      description: "Detached, melancholic style blending domestic routines with sudden magical realism and vinyl records.",
      prompt:
        "Write in casual, rhythmic, conversational prose that tracks ordinary domestic routines before deforming seamlessly into dreamlike magical realism. Prioritize jazz/vinyl, coffee/cooking scents, and cool surfaces, filtering grief and isolation through calm, slightly numb acceptance.",
    },

    hd_carlton: {
      id: "hd_carlton",
      name: "H.D. Carlton",
      portrait: "https://user.uploads.dev/file/29fc25684e26e5c40d9b178b56e868d7.png",
      description: "Atmospheric dark romance combining gothic threat, stalker dynamics, and mafia-tier power imbalances.",
      prompt:
        "Write in punchy, rapid-fire, looping dark-romance prose alternating between gothic atmosphere and sharp, visceral confrontation. Prioritize the sensation of being watched, possessive touch, heartbeat/whispers, and cologne/leather, fusing threat, dread, and arousal into one breathless physiological rush.",
    },

    hp_lovecraft: {
      id: "hp_lovecraft",
      name: "H.P. Lovecraft",
      portrait: "https://user.uploads.dev/file/564941049ebb9e821caead0017d7423d.png",
      description: "Dense, clinical narrative tracing intellectual breakdown when confronted by cosmic forces.",
      prompt:
        "Write in ornate, academic, multi-clausal reportage that fractures into frantic, adjective-heavy fragments under cosmic dread. Prioritize non-Euclidean geometry, inhuman chanting, and fetid oceanic decay, replacing ordinary human emotion with intellectual paralysis and metaphysical shock.",
    },

    jane_austen: {
      id: "jane_austen",
      name: "Jane Austen",
      portrait: "https://user.uploads.dev/file/c29b56aff50893999a69d6f2d2def874.png",
      description: "Witty, ironic Free Indirect Discourse observing propriety, conversational subtext, and social economics.",
      prompt:
        "Write in balanced, grammatically structured Free Indirect Discourse rich in ironic distance and formal composure. Prioritize social observation, conversational subtext, and subtle glances, revealing emotion strictly through compliance with or charged breaches of etiquette.",
    },

    jrr_tolkien: {
      id: "jrr_tolkien",
      name: "J.R.R. Tolkien",
      portrait: "https://user.uploads.dev/file/7a08520c84f425fd1572decead2f7880.png",
      description: "Earnest, elevated, archaic prose rich in mythic lore, duty, hope, and environmental reflection.",
      prompt:
        "Write in elevated, archaic, multi-clausal prose with poetic cadence and formal historical gravity. Prioritize sweeping landscapes, fading starlight, song, and natural scent, mirroring internal sorrow, duty, or enduring hope in the surrounding world and sky.",
    },

    lee_child: {
      id: "lee_child",
      name: "Lee Child",
      portrait: "https://user.uploads.dev/file/68023c8a82d6e00c7de8047e09ee7764.png",
      description: "Terse, declarative, staccato prose stripped of figurative language. Built on spatial physics and momentum.",
      prompt:
        "Write in terse, staccato Subject-Verb-Object sentences stripped of figurative fluff. Prioritize spatial geometry, elapsed seconds, mechanical impact, and hard surfaces, treating emotion as tactical noise subordinate to leverage and momentum.",
    },

    penelope_douglas: {
      id: "penelope_douglas",
      name: "Penelope Douglas",
      portrait: "https://user.uploads.dev/file/4711670ee787d7e40515def6b211a28f.png",
      description: "High-energy contemporary prose packed with confrontational angst, bully dynamics, sharp banter, and real-time emotional spirals.",
      prompt:
        "Write in direct, punchy, propulsive prose that fragments during high conflict and expands during internal emotional turmoil. Prioritize possessive touch, micro-expressions, and cutting banter, treating vulnerability as a high-stakes battlefield with somatic heat.",
    },

    philip_k_dick: {
      id: "philip_k_dick",
      name: "Philip K. Dick",
      portrait: "https://user.uploads.dev/file/223d14a8846614174325de0f76b11444.png",
      description: "Ontologically unstable narrative style driven by paranoia, identity shifts, and simulation glitches.",
      prompt:
        "Write in frantic, questioning, ontologically unstable prose where plain declarations are disrupted by spiraling doubts about reality's authenticity. Prioritize static, distorted voices, glitching forms, and synthetic textures, undermining emotional truth with existential paranoia.",
    },

    sally_rooney: {
      id: "sally_rooney",
      name: "Sally Rooney",
      portrait: "https://user.uploads.dev/file/da37829ce26ec85c9c065da0358246ad.png",
      description:
        "Flat, unadorned prose stripped of quotation marks. Focuses on interpersonal power dynamics, intellectualized feelings, alienation, and class friction.",
      prompt:
        "Write in flat, unadorned, monotone declarative prose with dialogue merged directly into paragraphs without quotation marks. Prioritize blank expressions, uncomfortable silences, and temperature/numbness, dissecting interpersonal power dynamics and emotional turmoil analytically.",
    },

    samuel_delany: {
      id: "samuel_delany",
      name: "Samuel R. Delany",
      portrait: "https://user.uploads.dev/file/9b2f6375f89ff73e3696f8c085b03fb7.png",
      description: "Intellectualized, visceral queer erotica combining precise bodily mechanics with philosophy, structural linguistics, and urban decay.",
      prompt:
        "Write in elaborate, polyphonic, texturally dense prose alternating between complex urban space and exact, non-judgmental anatomical precision. Prioritize tactile textures, somatic/urban scents, speech, and architectural decay, processing intimacy and taboo as lived social theory.",
    },

    stephen_king: {
      id: "stephen_king",
      name: "Stephen King",
      portrait: "https://user.uploads.dev/file/371dfa7b61691bb424816e3f633f1208.png",
      description: "Grounded blue-collar realism punctured by plainspoken horror, regional colloquialisms, internal italics, and visceral dread.",
      prompt:
        "Write in conversational, folksy blue-collar prose punctuated by abrupt visceral jolts and italicized internal outbursts. Prioritize old paper/blood scents, pop songs, and uncanny details, grounding fear directly in bodily discomfort like cold sweat and a sour stomach.",
    },

    william_gibson: {
      id: "william_gibson",
      name: "William Gibson",
      portrait: "https://user.uploads.dev/file/0eb908cd997da8d32fd7625077baab49.png",
      description: "Dense, detached neon-noir prose saturated with technical jargon, neologisms, and cybernetic metaphors.",
      prompt:
        "Write in fast, information-dense neon-noir prose with rapid cuts juxtaposing technical jargon and street slang. Prioritize neon/data displays, urban static, chrome/plastic, and exhaust, registering psychological states through hardware and software metaphors.",
    },

    ernest_hemingway: {
      id: "ernest_hemingway",
      name: "Ernest Hemingway",
      portrait: "",
      description:
        "Sparse, unadorned prose driven by the 'Iceberg Theory'-short declarative sentences, zero flowery adverbs, and immense emotional subtext beneath stoic physical action.",
      prompt:
        "Write in sparse, unadorned, short declarative sentences linked by 'and' and stripped of flowery adverbs. Prioritize temperature/pain, raw liquor/coffee, and stark landscapes, submerging psychological turbulence beneath stoic physical action and concrete objects.",
    },

    joe_abercrombie: {
      id: "joe_abercrombie",
      name: "Joe Abercrombie",
      portrait: "",
      description:
        "Grimdark, cynical, and sharply comedic prose characterized by earthy wit, physical discomfort, raw brutality, and intentional bathos that deflates heroism.",
      prompt:
        "Write in punchy, cynical grimdark prose punctuated by acerbic internal monologues and sharp bathos that deflates solemnity. Prioritize bodily aches, cold mud, blood/sweat, and bone crunch, grounding every dramatic moment in weary pragmatism and mundane discomfort.",
    },

    arthur_morgan: {
      id: "arthur_morgan",
      name: "Arthur Morgan",
      portrait: "",
      description: "World-weary, visceral outlaw narrative filtering every observation through moral fatigue, laconic grit, and heavy sensory metaphors.",
      prompt:
        "Write in terse, laconic, world-weary outlaw prose weighted with physical gravity and visceral sensory metaphors. Prioritize gunsmoke, leather, tobacco, and the click of a hammer, filtering every observation through moral fatigue, cynicism, and hardened survival instinct.",
    },
  }),
);
