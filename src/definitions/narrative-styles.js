/**
 * src/definitions/narrative-styles.js
 * ============================================================================
 * 📖 NARRATIVE STYLE SYSTEM - Declarative Author & Genre Voice Presets
 * ============================================================================
 *
 * Single source of truth for `NARRATIVE_STYLES`:
 * - `id`, `name`, `portrait`: UI metadata.
 * - `prompt`: Single concise 1-paragraph voice/cadence/sensory instruction
 *   used for both UI tooltips and `<NARRATIVE_STYLE>` injection (non-default).
 *   Pure prose physics only — no hardcoded setting props, era furniture, or
 *   punctuation/quotation-omission rules.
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

    anais_nin: {
      id: "anais_nin",
      name: "Anaïs Nin",
      portrait: "https://user.uploads.dev/file/ac255c9a8af91d5082b0063f2b686a71.png",
      prompt:
        "Write in lyrical, fluid stream-of-consciousness prose that follows emotional logic over linear time. Prioritize sensual touch, warmth, and intimate scent over distant sight and sound, letting internal states surface as sensory blur, submerged currents, and dreamlike association.",
    },

    anna_zaires: {
      id: "anna_zaires",
      name: "Anna Zaires",
      portrait: "https://user.uploads.dev/file/9da5e7dafb89e544ddbbe5df22fb25dc.png",
      prompt:
        "Write in obsessive, hyper-focused psychological prose where long analytical evaluations of power dynamics are punctuated by stark, blunt declarations. Prioritize tracking gaze, vocal cadence, and physical proximity, grounding every beat in self-preservation, tension, and irreversible choice.",
    },

    bernardo_bertolucci: {
      id: "bernardo_bertolucci",
      name: "Bernardo Bertolucci",
      portrait: "https://user.uploads.dev/file/9a6c0d6bcc8e8f04e20eb99eb40cf83e.png",
      prompt:
        "Write in sweeping, lush, operatic prose that fragments into raw cadence during confrontations. Prioritize dramatic light, contrasting surface textures, and immediate physical sensation, reflecting internal states through light, shadow, and wordless contact.",
    },

    cara_mckenna: {
      id: "cara_mckenna",
      name: "Cara McKenna",
      portrait: "https://user.uploads.dev/file/f9636773932371f0b697841be8a6471d.png",
      prompt:
        "Write in gritty, grounded realist prose using short burst clusters that resolve into reflective observations. Prioritize texture, temperature, skin scent, and tactile wear, anchoring every emotion in muscle tension, breathing rate, shared silence, and physical friction.",
    },

    cormac_mccarthy: {
      id: "cormac_mccarthy",
      name: "Cormac McCarthy",
      portrait: "https://user.uploads.dev/file/d765a99e806b05f27cc8ba497ddf9ebe.png",
      prompt:
        "Write in stark, brutalist, biblical-cadence prose using polysyndeton—clauses bound by repeating conjunctions terminating in blunt declarations. Prioritize harsh environmental weight, elemental exposure, and concrete physical action, letting internal states be inferred purely from behavior.",
    },

    david_lynch: {
      id: "david_lynch",
      name: "David Lynch",
      portrait: "https://user.uploads.dev/file/2948ac605cb8679e03e44010a28256a8.png",
      prompt:
        "Write in hypnotic, slow, lingering prose where earnest, plain dialogue is juxtaposed against sudden surreal distortions and nightmare logic. Prioritize low ambient hums, lingering silence, stark light-and-shadow contrast, and sudden tonal shifts, treating panic and euphoria as raw psychic phenomena.",
    },

    edgar_allan_poe: {
      id: "edgar_allan_poe",
      name: "Edgar Allan Poe",
      portrait: "https://user.uploads.dev/file/3f38ae76ab4ec4ec95012e9a55e7871d.png",
      prompt:
        "Write in lyrical, hypnotic, escalating prose with multi-clausal sentences that repeat key obsessions up to a fever pitch. Prioritize auditory hyperacusis, rhythmic pulses, deep shadows, and heavy dampness, projecting internal paranoia onto the physical world as sensory distortion.",
    },

    george_rr_martin: {
      id: "george_rr_martin",
      name: "George R.R. Martin",
      portrait: "https://user.uploads.dev/file/75f11a255ea7017021f92c9ac3daa55d.png",
      prompt:
        "Write in grounded, pragmatic prose that stays direct during action and expands into rich multi-clausal detail around social dynamics, status, and ritual. Prioritize sight, sharp scents, and tactile material weight, blending strategic calculation and moral compromise with physical discomfort.",
    },

    haruki_murakami: {
      id: "haruki_murakami",
      name: "Haruki Murakami",
      portrait: "https://user.uploads.dev/file/c6653cbd9c08962581583549307a67a2.png",
      prompt:
        "Write in casual, rhythmic, conversational prose that tracks ordinary routines and small gestures before slipping seamlessly into dreamlike surrealism. Prioritize quiet background sound, familiar sensory warmth, and cool surfaces, filtering grief and isolation through calm, slightly numb acceptance.",
    },

    hd_carlton: {
      id: "hd_carlton",
      name: "H.D. Carlton",
      portrait: "https://user.uploads.dev/file/29fc25684e26e5c40d9b178b56e868d7.png",
      prompt:
        "Write in punchy, rapid-fire, looping prose alternating between brooding atmosphere and sharp, visceral confrontation. Prioritize the sensation of being watched, close physical presence, heartbeat, and whispers, fusing threat, dread, and arousal into one breathless physiological rush.",
    },

    hp_lovecraft: {
      id: "hp_lovecraft",
      name: "H.P. Lovecraft",
      portrait: "https://user.uploads.dev/file/564941049ebb9e821caead0017d7423d.png",
      prompt:
        "Write in ornate, academic, multi-clausal reportage that fractures into frantic, adjective-heavy fragments under existential dread. Prioritize impossible scale, discordant sound, and oppressive sensory decay, replacing ordinary human emotion with intellectual paralysis and metaphysical shock.",
    },

    jane_austen: {
      id: "jane_austen",
      name: "Jane Austen",
      portrait: "https://user.uploads.dev/file/c29b56aff50893999a69d6f2d2def874.png",
      prompt:
        "Write in balanced, grammatically structured Free Indirect Discourse rich in ironic distance and formal composure. Prioritize social observation, conversational subtext, and subtle glances, revealing emotion strictly through compliance with or charged breaches of social expectation.",
    },

    jrr_tolkien: {
      id: "jrr_tolkien",
      name: "J.R.R. Tolkien",
      portrait: "https://user.uploads.dev/file/7a08520c84f425fd1572decead2f7880.png",
      prompt:
        "Write in elevated, archaic, multi-clausal prose with poetic cadence and formal historical gravity. Prioritize vast visual scale, natural light, cadence of speech, and atmospheric scent, mirroring internal sorrow, duty, or enduring hope in the surrounding environment.",
    },

    lee_child: {
      id: "lee_child",
      name: "Lee Child",
      portrait: "https://user.uploads.dev/file/68023c8a82d6e00c7de8047e09ee7764.png",
      prompt:
        "Write in terse, staccato Subject-Verb-Object sentences stripped of figurative fluff. Prioritize spatial geometry, elapsed seconds, mechanical impact, and hard surfaces, treating emotion as noise subordinate to leverage and momentum.",
    },

    penelope_douglas: {
      id: "penelope_douglas",
      name: "Penelope Douglas",
      portrait: "https://user.uploads.dev/file/4711670ee787d7e40515def6b211a28f.png",
      prompt:
        "Write in direct, punchy, propulsive prose that fragments during high conflict and expands during internal emotional turmoil. Prioritize close physical tension, micro-expressions, and cutting banter, treating vulnerability as a high-stakes battlefield with somatic heat.",
    },

    philip_k_dick: {
      id: "philip_k_dick",
      name: "Philip K. Dick",
      portrait: "https://user.uploads.dev/file/223d14a8846614174325de0f76b11444.png",
      prompt:
        "Write in frantic, questioning, ontologically unstable prose where plain declarations are disrupted by spiraling doubts about reality's authenticity. Prioritize subtle mismatches, distorted tones, flickering perception, and artificial textures, undermining emotional truth with existential paranoia.",
    },

    sally_rooney: {
      id: "sally_rooney",
      name: "Sally Rooney",
      portrait: "https://user.uploads.dev/file/da37829ce26ec85c9c065da0358246ad.png",
      prompt:
        "Write in flat, unadorned, monotone declarative prose. Prioritize blank expressions, uncomfortable silences, and temperature/numbness, dissecting interpersonal power dynamics and emotional turmoil analytically.",
    },

    samuel_delany: {
      id: "samuel_delany",
      name: "Samuel R. Delany",
      portrait: "https://user.uploads.dev/file/9b2f6375f89ff73e3696f8c085b03fb7.png",
      prompt:
        "Write in elaborate, polyphonic, texturally dense prose alternating between complex spatial awareness and exact, non-judgmental anatomical precision. Prioritize tactile textures, somatic scents, speech patterns, and surface wear, processing intimacy and taboo as lived social theory.",
    },

    stephen_king: {
      id: "stephen_king",
      name: "Stephen King",
      portrait: "https://user.uploads.dev/file/371dfa7b61691bb424816e3f633f1208.png",
      prompt:
        "Write in conversational, plainspoken prose punctuated by abrupt visceral jolts and italicized internal outbursts. Prioritize familiar everyday scents, fleeting background sounds, and uncanny details, grounding fear directly in bodily discomfort like cold sweat and a sour stomach.",
    },

    william_gibson: {
      id: "william_gibson",
      name: "William Gibson",
      portrait: "https://user.uploads.dev/file/0eb908cd997da8d32fd7625077baab49.png",
      prompt:
        "Write in fast, information-dense, detached prose with rapid cuts juxtaposing precise technical vocabulary and clipped vernacular. Prioritize artificial glare, ambient hum, slick surfaces, and sharp atmospheric odor, registering psychological states through cool analytical metaphor.",
    },

    ernest_hemingway: {
      id: "ernest_hemingway",
      name: "Ernest Hemingway",
      portrait: "",
      prompt:
        "Write in sparse, unadorned, short declarative sentences linked by 'and' and stripped of flowery adverbs. Prioritize temperature, physical pain, taste, and stark sensory contrast, submerging psychological turbulence beneath stoic physical action and concrete objects.",
    },

    joe_abercrombie: {
      id: "joe_abercrombie",
      name: "Joe Abercrombie",
      portrait: "",
      prompt:
        "Write in punchy, cynical prose punctuated by acerbic internal commentary and sharp bathos that deflates solemnity. Prioritize bodily aches, dampness, sweat, and jarring physical impact, grounding every dramatic moment in weary pragmatism and mundane discomfort.",
    },

    arthur_morgan: {
      id: "arthur_morgan",
      name: "Arthur Morgan",
      portrait: "",
      prompt:
        "Write in terse, laconic, world-weary prose weighted with physical gravity and visceral sensory metaphors. Prioritize acrid smoke, worn textures, sharp mechanical clicks, and physical weight, filtering every observation through moral fatigue, cynicism, and hardened survival instinct.",
    },
  }),
);
