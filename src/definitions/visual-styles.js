/**
 * src/definitions/visual-styles.js
 * ============================================================================
 * 🎨 VISUAL STYLE SYSTEM - Aesthetic Engine Presets for Image Generation
 * ============================================================================
 *
 * Provides curated visual style presets optimized for FLUX.1 (Rectified Flow)
 * and T5-XXL text encoders.
 *
 * SCHEMA CONVENTIONS:
 * - Prompt syntax: comma-separated `[KEY: value]` semantic brackets;
 *   `{Option A|Option B}` for Perchance-style dynamic variants.
 * - Positive bracket keys are domain- and craft-specific so T5-XXL uses the
 *   key labels themselves as semantic primers.
 * - `default` defines `prompt: ""` for uniform downstream consumption.
 */

// 1. Type Definitions

/**
 * @typedef {Object} VisualStyle
 * @property {string} id - Unique identifier matching the registry key
 * @property {string} name - Display title shown in user interface dropdowns
 * @property {string} [portrait] - Preview thumbnail asset path
 * @property {string} prompt - Craft-specific `[KEY: value]` prompt tokens with `{A|B}` dynamic variants
 */

// 2. Visual Style Presets Catalog

/** @type {Readonly<Record<string, VisualStyle>>} */
export const VISUAL_STYLES = Object.freeze(
  Object.assign(Object.create(null), {
    default: { id: "default", name: "No Visual Style", prompt: "" },

    // Photographic & lens-captured

    photo: {
      id: "photo",
      name: "RAW Photography",
      portrait: "https://user.uploads.dev/file/f3cf9efe77281754064a6629e354d799.png",
      prompt:
        "[CAPTURE: crisp modern unposed candid digital photograph, authentic documentary snapshot], [STREET_OPTICS: {35mm|28mm} prime lens, eye-level framing, razor-sharp natural focus, true optical depth of field], [AMBIENT_LIGHT: clean neutral daylight, true-to-life white balance, ungraded natural exposure], [RAW_SURFACE: ultra-clean digital micro-texture, organic skin pores, fine material weave, clean digital sensor clarity]",
    },

    fashion: {
      id: "fashion",
      name: "Fashion Magazine",
      portrait: "https://user.uploads.dev/file/2112636b40fd390a0a7654395f608c59.png",
      prompt:
        "[EDITORIAL: high-key editorial fashion magazine photography, poised sculpted styling, art-directed editorial set], [PORTRAIT_LENS: {85mm|105mm} editorial telephoto lens, razor-sharp focal plane, creamy background falloff], [STUDIO_RIG: clinical high-key studio flash, sculpted beauty-dish key light, crisp glossy specular highlights, crystal-clear studio air], [LUXURY_GRADE: vivid editorial color depth, clean metallic specular accents], [PRINT_FINISH: glossy magazine print clarity, immaculate retouched finish]",
    },

    cinematic: {
      id: "cinematic",
      name: "Cinematic Film",
      portrait: "https://user.uploads.dev/file/67a672baf7752bf089eea071f15a9ca9.png",
      prompt:
        "[CINEMA_STILL: widescreen 35mm live-action feature film frame], [ANAMORPHIC: 35mm anamorphic prime lens, {dramatic wide perspective|shallow cinema depth of field}, subtle horizontal optical flare], [COLOR_GRADE: {warm tungsten key with cool shadow fill|high-drama theatrical grade}, deep crushed shadow voids, rich specular highlights], [ATMOSPHERE: volumetric light shafts, suspended atmospheric dust haze], [CELLULOID: fine organic 35mm motion-picture grain]",
    },

    noir: {
      id: "noir",
      name: "Film Noir",
      portrait: "https://user.uploads.dev/file/26f37e3915eaabab9248491fc3687f2e.png",
      prompt:
        "[FILM_STOCK: classic film noir pure black-and-white monochrome cinema frame, silver gelatin theatrical print], [CHIAROSCURO: harsh directional key light, ink-black shadow voids, luminous silver midtones, {razor-hard directional shadows|dramatic geometric light shafts}], [NOIR_FRAMING: 35mm cinema lens, {subtle dutch-angle tilt|low-angle dramatic framing}], [SILVER_GRAIN: medium organic film grain, {drifting atmospheric haze|wet specular surface gleam}]",
    },

    vintage: {
      id: "vintage",
      name: "Vintage Film",
      portrait: "https://user.uploads.dev/file/c7f758d7f2997cf541d721fb428e77cf.png",
      prompt:
        "[ANALOG_SNAPSHOT: full-bleed edge-to-edge 35mm color analog film photograph, nostalgic candid capture], [RANGEFINDER: mechanical 35mm camera, {50mm|35mm} prime lens, gentle optical corner vignette, natural lens flare], [EMULSION_SHIFT: faded warm color balance, muted {golden-amber|sun-bleached} tones, slightly lifted warm shadows], [HALATION: organic film grain, soft analog highlight halation, tactile emulsion warmth]",
    },

    analog_video: {
      id: "analog_video",
      name: "Analog Video",
      portrait: "https://user.uploads.dev/file/644012b0a426a455889d5a8881d69e72.png",
      prompt:
        "[SIGNAL_FEED: uncanny found-footage analog video still, magnetic-tape screen capture], [CAPTURE_RIG: {handheld lo-fi VHS camcorder optics, slight motion softness|wide fisheye analog lens, gentle barrel distortion}], [PHOSPHOR_CAST: washed-out low-light shadows, desaturated {sickly phosphor-green|cold pale-blue} tint, harsh contrast], [TAPE_DECAY: horizontal CRT scanlines, interlacing tear lines, chromatic color bleed, VHS tracking static bands, heavy sensor noise]",
    },

    // Animation & stylized motion

    anime: {
      id: "anime",
      name: "Anime & Manga",
      portrait: "https://user.uploads.dev/file/293e5b0c1e675dd32d6f0eb968a47e50.png",
      prompt:
        "[KEYFRAME: sharp high-contrast modern Japanese anime and manga 2D production keyframe, stylized expressive proportions], [ACTION_STAGING: {dynamic foreshortened perspective|dramatic low-angle keyframe composition}, strong focal silhouette], [CEL_COLOR: vibrant saturated palette, hard-edged flat cel shadows, bold specular rim highlights], [INK_CONTOUR: crisp variable-weight black ink line art, sharp shadow cut lines]",
    },

    ghibli: {
      id: "ghibli",
      name: "Studio Ghibli",
      portrait: "https://user.uploads.dev/file/4aaf95f0ba916c7498c960abb4ecd87e.png",
      prompt:
        "[MATTE_ANIME: soft airy hand-painted Studio Ghibli 2D anime film still], [SCENIC_LAYOUT: {wide establishing environmental composition|intimate character framing with soft painterly background depth}], [ATMOSPHERIC_LIGHT: muted natural earth tones, gentle {golden-hour sunbeams|soft overcast sky light}, quiet atmospheric warmth], [BRUSH_AND_CEL: loose hand-painted watercolor and poster-color backgrounds, thin understated brown and graphite outlines, soft cel washes]",
    },

    disney: {
      id: "disney",
      name: "Classic Disney",
      portrait: "https://user.uploads.dev/file/ab3d3721f029e356d540c524df0d876d.png",
      prompt:
        "[CEL_FEATURE: Classic Walt Disney hand-drawn 2D feature animation cel, bold theatrical storybook charm], [THEATRICAL_STAGE: expressive storytelling staging, sweeping fluid organic curves, readable theatrical silhouette], [THEATRICAL_LIGHT: rich jewel-toned theatrical lighting, luminous warm key light, matte painted background depth], [INK_AND_GOUACHE: clean hand-inked cel outlines, rich opaque gouache backdrops, subtle analog film-scan warmth]",
    },

    pixar: {
      id: "pixar",
      name: "Pixar Animation",
      portrait: "https://user.uploads.dev/file/27615c2c471da91f2052c4505a945053.png",
      prompt:
        "[FEATURE_CGI: Pixar 3D animated feature film still, warm sculptural character appeal], [VIRTUAL_OPTICS: 35mm virtual cinema camera, shallow depth of field, soft ambient occlusion depth], [GLOBAL_ILLUM: ray-traced global illumination, warm key light, soft rim glow, {gentle volumetric light shafts|harmonious warm color bounce}], [TACTILE_SHADERS: soft subsurface skin scattering, velvety micro-woven fabrics, finely groomed hair, physically based materials]",
    },

    // Game & graphic render

    isometric: {
      id: "isometric",
      name: "Isometric Projection",
      portrait: "https://user.uploads.dev/file/5e3cdfcde02ff1d1d9c2c5f0588dd4ae.png",
      prompt:
        "[ORTHO_PROJECTION: strict orthographic isometric projection, fixed 45-degree corner-facing parallel axes], [SPATIAL_GRID: clean grid-aligned spatial layout, crisp geometric clarity, edge-to-edge sharp focus, diagrammatic balance], [COLOR_BLOCKING: vibrant clean color blocking, soft directional lighting, uniform ambient shadow depth], [MATTE_FORM: crisp uniform edge definition, smooth form transitions, clean matte shading]",
    },

    pixel: {
      id: "pixel",
      name: "Pixel Art",
      portrait: "https://user.uploads.dev/file/87f3a245a478d2bdfeb284e5d8a83327.png",
      prompt:
        "[PIXEL_CRAFT: crisp pixel art scene with classic indexed color rendering], [PIXEL_GRID: clean grid-aligned composition, readable blocky silhouettes], [INDEXED_PALETTE: curated 32-color limited palette, vibrant hue contrast, classic dithered shading], [PIXEL_EDGE: crisp square pixels, sharp stair-stepped edges, hard binary pixel boundaries]",
    },

    // Miniature & physical craft photography

    clay: {
      id: "clay",
      name: "Claymation",
      portrait: "https://user.uploads.dev/file/1be495044d258e39e940aa68eaa04c5f.png",
      prompt:
        "[STOP_MOTION: tactile stop-motion plasticine claymation frame], [MINIATURE_LENS: 50mm macro lens, shallow depth of field, warm directional studio spotlighting], [CLAY_PIGMENT: saturated physical modeling-clay pigments, soft matte surface], [HAND_SCULPTED: subtle animator thumbprints and finger impressions, tiny mold seam lines, hand-sculpted plasticine textures]",
    },

    lego: {
      id: "lego",
      name: "LEGO®",
      portrait: "https://user.uploads.dev/file/120b2c46188fb711a93bc68b9bf1eadc.png",
      prompt:
        "[BRICK_DIORAMA: physical LEGO brick-built miniature set with blocky articulated minifigure characters, printed plastic faces and molded accessories], [TOY_MACRO: 60mm macro lens photography, eye-level toy perspective, shallow tilt-shift depth of field], [ABS_PALETTE: vibrant primary ABS plastic colors, glossy solid minifigure tones], [MOLD_DETAIL: injection-molded glossy sheen, circular interlocking studs with embossed micro-logos, faint factory mold seams]",
    },

    paper: {
      id: "paper",
      name: "Papercraft",
      portrait: "https://user.uploads.dev/file/db3cb7104f2da620eccc08dc5f535988.png",
      prompt:
        "[DIORAMA_CRAFT: tangible macro-photographed papercraft miniature built from layered hand-cut cardstock and construction paper], [RAKING_MACRO: 60mm macro tilt-shift photography, shallow depth of field, low raking sidelight carving crisp paper-edge shadows], [STOCK_HUES: flat saturated uncoated paper colors, warm studio spotlighting with soft pastel bounce between depth planes], [CUT_LAYERS: visible fibrous paper grain, crisp die-cut edges, stacked multi-plane drop shadows, gentle hand-pressed creases]",
    },

    // Comic, print & graphic design

    graphic_print: {
      id: "graphic_print",
      name: "Graphic Print",
      portrait: "https://user.uploads.dev/file/861133eb1b50d4e3c957c0e8402ea5f2.png",
      prompt:
        "[PRINT_CRAFT: bold graphic novel and {pop-art Ben-Day screenprint|spot-color risograph} poster artwork], [PANEL_STAGING: {dynamic action-panel framing|poster-scale focal close-up}, commanding graphic silhouettes], [SPOT_INK: flat high-contrast primary color blocks, overlapping translucent {CMYK|fluorescent neon} ink bleeds], [PRESS_TEXTURE: heavy black ink outlines, visible Ben-Day halftone screen dots, subtle ink registration offset on matte recycled paper grain]",
    },

    wood: {
      id: "wood",
      name: "Ukiyo-e Woodblock Print",
      portrait: "https://user.uploads.dev/file/c6978746b0f5ae93937c7890fced148c.png",
      prompt:
        "[UKIYOE_PRINT: carved relief ukiyo-e woodblock print in the manner of {Hokusai|Hiroshige}], [FLAT_SPACE: asymmetrical composition, flattened layered spatial planes, stylized horizon framing], [MINERAL_INK: flat mineral pigments, muted earth and indigo tones, crisp sumi-e black keyblock outlines], [WASHI_RELIEF: visible carved relief wood-grain impressions, fibrous hand-pressed washi paper texture, gentle bokashi tonal fades]",
    },

    stained: {
      id: "stained",
      name: "Stained Glass",
      portrait: "https://user.uploads.dev/file/b24924f2fd7d826540b4f2757dad7767.png",
      prompt:
        "[GLASS_MOSAIC: artisan stained glass mosaic artwork], [PANEL_GEOMETRY: structured leaded-glass framing, interlocking translucent panel geometry], [BACKLIT_JEWELS: luminous sun-backlit translucent ruby, cobalt, amber, and emerald glass panels], [LEAD_CAME: thick dark soldered lead came contours, antique glass air bubbles, ripply crackled surface refractions]",
    },

    // Traditional painting & drawing

    oil: {
      id: "oil",
      name: "Oil Painting",
      portrait: "https://user.uploads.dev/file/29d4709051646f4e5bffbbd0f34e2048.png",
      prompt:
        "[FINE_ART: classical fine art oil painting masterwork in the tradition of {Rembrandt|Caravaggio}], [PAINTERLY_STAGE: dramatic triangular composition, theatrical atmospheric staging], [GLAZE_LIGHT: rich layered translucent oil glazes, warm umber earth tones, deep chiaroscuro, luminous varnished depth], [IMPASTO_CANVAS: thick sculptural impasto brushwork, palette-knife ridges, woven linen canvas tooth, subtle aged varnish craquelure]",
    },

    water: {
      id: "water",
      name: "Watercolor",
      portrait: "https://user.uploads.dev/file/115456547820baafccc89970b7c5fb7a.png",
      prompt:
        "[WASH_MEDIUM: delicate hand-painted wet-on-wet watercolor illustration], [OPEN_FRAMING: fluid organic framing, breathing unpainted negative space, gentle feathered vignette], [PIGMENT_FLOW: soft translucent washes, bleeding wet-in-wet pigment edges, pastel undertones with granulating mineral sediment], [COLD_PRESS: textured cold-press cotton paper visible through washes, organic pooling water blooms, crisp dry-brush accents]",
    },

    monochrome_sketch: {
      id: "monochrome_sketch",
      name: "Monochrome Sketch",
      portrait: "https://user.uploads.dev/file/5658673d879658c2dd722fdf1791f688.png",
      prompt:
        "[SKETCH_MEDIA: expressive pure black-and-white traditional {fine-nib dip-pen ink drawing|smudged willow charcoal study|heavy gestural graphite pencil sketch}], [TONAL_RANGE: deep velvety blacks, rich mid-gray gradations, stark untouched white paper highlights, dramatic chiaroscuro], [LINE_CRAFT: bold expressive contours, {dense crosshatching and fine stippling|smudged tonal shading and crisp hatching strokes}], [COTTON_TOOTH: heavy-tooth cotton rag paper grain, raw hand-drawn surface texture]",
    },

    doodle: {
      id: "doodle",
      name: "Notebook Doodle",
      portrait: "https://user.uploads.dev/file/34dc78c445a2749a4cc1dff08db37033.png",
      prompt:
        "[MARGIN_DOODLE: raw unedited {ballpoint pen|graphite pencil} sketch, casual spontaneous sketchbook energy], [QUIRKY_LAYOUT: loose asymmetric doodle layout, playful exaggerated proportions], [SCRIBBLE_INK: {blue|black} ballpoint pen scribbles or loose graphite hatching, bright {yellow|pink} highlighter accents, natural tip bleed pooling], [PAPER_SHEET: textured matte sketch paper, soft page creases]",
    },

    // Retro-futurism & digital subculture

    pulp: {
      id: "pulp",
      name: "Retro Pulp Cover",
      portrait: "https://user.uploads.dev/file/a166f0706f17833ab3990b791d9937ab.png",
      prompt:
        "[PULP_COVER: loud high-chroma full-bleed opaque gouache pulp illustration in the spirit of Frank Frazetta], [HEROIC_ACTION: dynamic diagonal action composition, bold dramatic silhouette], [GOUACHE_LIGHT: vivid saturated primary accents, blazing warm highlights against punchy cool shadows, sharp theatrical rim light], [PAPERBACK_STOCK: visible opaque gouache brushwork, matte paperboard tooth, subtle newsprint color bleed]",
    },

    cyberpunk: {
      id: "cyberpunk",
      name: "Cyberpunk",
      portrait: "https://user.uploads.dev/file/643e256027b322312bea15c98e3f937e.png",
      prompt:
        "[NEON_CINEMA: gritty high-contrast cyberpunk live-action film still, neon-noir atmosphere], [ANAMORPHIC_LOW: wide-angle anamorphic lens, dramatic low-angle perspective, streaked cyan-and-magenta optical flares], [NEON_SPECTRUM: harsh electric glare, deep noir-black shadows, iridescent holographic light spill], [WET_SPECULAR: oil-slick wet reflective surfaces, specular light streaks, brushed metallic sheen, fine 35mm film grain]",
    },

    synthwave: {
      id: "synthwave",
      name: "Synthwave",
      portrait: "https://user.uploads.dev/file/f2150b87f7133e099c38bbe384a7eaa1.png",
      prompt:
        "[RETRO_WAVE: clean dreamy {synthwave|vaporwave} retro-futurist film still, luminous neon-twilight atmosphere], [HORIZON_STAGE: balanced widescreen cinema framing, {low vanishing-point perspective|deep atmospheric staging}, soft optical lens bloom], [NEON_TWILIGHT: vivid smooth glowing violet, magenta, and peach twilight gradients, warm horizon glow, dreamy haze], [CHROME_BLOOM: mirror-smooth chrome reflections, clean neon light accents, soft analog highlight halation, pristine surfaces]",
    },
  }),
);
