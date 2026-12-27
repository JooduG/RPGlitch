# Designing Natural Web Interactions & AI Roleplay UX: Cognitive Ergonomics, Input Conventions, Motion Architecture, and Audit Standards

Clicking and interacting with a web application feels natural when the interface absorbs mechanical precision work and conforms to the user's pre-existing mental model, leaving limited working memory focused on the task rather than on decoding the UI. That experience depends on four synchronized conditions: unmistakable visual **signifiers** that eliminate guesswork before the pointer moves; predictable **input semantics** that respect the browser's hypertext architecture rather than fighting it; immediate, proportionate **feedback** within human perceptual thresholds (under 100 ms for direct tactile acknowledgment, 400 ms for unbroken conversational flow); and full **cross-device and accessibility parity** so pointer optimizations never strand touch, keyboard, or assistive-technology users.

This document merges two reference texts into one. **Part I** is the universal foundation: cognitive ergonomics (ISO 9241-110:2020, Jakob's Law, cognitive load, Norman's gulfs, Fitts/Accot-Zhai), the structural fault lines between desktop-OS and web expectations, element-level input contracts, action hierarchy and hover geometry, feedback/safety architecture (gesture matched to blast radius, optimistic UI, toast accessibility), and cross-device/accessibility parity. **Part II** is the AI roleplay (AI RP) layer built on top of it: the three-zone architecture (Stage / Boundary Zone / Control Room), reading ergonomics for long sessions, latency masking and streaming mechanics, non-destructive iteration (inline editing, swipes, branching, IC/OOC mode safety), expressive motion and spring physics under a frequency budget, tactile/haptic/audio restraint, mobile keyboard and gesture hygiene, and screen-reader-friendly streaming. **Part III** is the shared synthesis: twelve audit heuristics, the element-to-expectation matrix, the zone decision matrix, a concrete motion/tactile specification for AI RP components, and the unified anti-pattern checklist. References from both source documents are merged and deduplicated at the end.

Two evidence caveats govern everything that follows. First, there are no controlled long-term academic studies measuring UX effects specifically inside AI RP applications; RP-specific practice is synthesized from empirical HCI research, established design systems (IBM Carbon, Material 3 Expressive, Apple HIG, GitHub Primer, GOV.UK), WCAG 2.2/WAI-ARIA standards, and documented experience from production clients and narrative games. Second, several modern platform APIs (cross-document View Transitions, `transition-behavior: allow-discrete`, spring easing via `linear()`, web haptics on iOS) are still maturing and must always be built as progressive enhancement over fully working baselines.

> Source documents merged 2026-12-26: `scratch/web-interaction.md` (Part I and Part III §§A–C, verbatim) and `scratch/AI Roleplay UX och Motion.md` (Part II and Part III matrices/specification, rewritten in English and condensed; Swedish original retired).

## Part I — Universal Web Interaction Foundations

Clicking and interacting with a web application feels natural, intuitive, and effortless when the interface absorbs mechanical precision work and conforms to the user's pre-existing mental model, allowing limited human working memory to stay focused on the task rather than decoding the UI. Delivering that experience depends on four synchronized conditions: unmistakable visual **signifiers** that eliminate guesswork before the pointer moves; predictable **input semantics** that respect the browser's hypertext architecture rather than fighting it; immediate, proportionate **feedback** delivered within human perceptual thresholds (under 100 ms for direct tactile acknowledgment and 400 ms for unbroken conversational flow); and full **cross-device and accessibility parity** so pointer optimizations never strand touch, keyboard, or assistive-technology users.

Web application design is uniquely demanding because modern web apps occupy a hybrid boundary between desktop software and hypertext documents. Users expect application-grade responsiveness, direct manipulation, and keyboard efficiency, yet they still rely on browser-native primitives such as single-click activation, the Back button, middle-click multi-tabbing, default text selection, and native right-click menus. Large-scale commercial usability benchmarks by the Baymard Institute across major e-commerce sites illustrate how frequently production interfaces break these implicit contracts: **76%** fail to pair unified hit-areas with synchronized hover states on list items, **60%** omit hover delays on dropdown menus, and **59%** violate browser Back button expectations.

Several widely repeated UX maxims also require empirical recalibration. Hick's Law does not mathematically justify splitting scannable option sets into deep nested menus; routine confirmation dialogs fail under neurological habituation and should yield to immediate Undo wherever actions are reversible; auto-dismissing toast notifications containing "Undo" controls violate WCAG 2.2 Level A timing rules; and an October–November 2026 W3C CSS Working Group resolution (w3c/csswg-drafts#14251) updated modern web cursor conventions for `appearance: base` form controls so `cursor: pointer` signals "click this" across interactive controls rather than remaining restricted to hyperlinks. This guide synthesizes the cognitive ergonomics, empirical evidence, element-level input contracts, design heuristics, and anti-pattern audit criteria needed to build and evaluate effortless web interactions.

## 1. Foundational HCI and Cognitive Ergonomics Principles

Effortless interaction rests on biological constraints in human perception, working memory, and motor control, formalized in the international ergonomic standard **ISO 9241-110:2020** (_Ergonomics of human-system interaction — Interaction principles_). ISO 9241-110:2020 specifies seven technology-independent principles for interactive systems: _suitability for the user's tasks_, _self-descriptiveness_, _conformity with user expectations_, _learnability_, _controllability_ (which absorbed individualization in the 2020 revision), _use error robustness_, and _user engagement_. Each foundational HCI principle below operationalizes those ergonomic requirements at the click and gesture level.

### Mental Models, Jakob's Law, and Cognitive Load

A **mental model** is the simplified internal picture a user carries to predict how a system will behave before clicking. Because users assemble these predictions inductively across every site they visit, **Jakob's Law of Internet User Experience** states that users spend most of their time on websites other than yours and therefore prefer your interface to work the same way as the sites they already know. Departing from an entrenched mental model—such as silently pre-selecting shipping insurance in a shopping cart, or labeling a parametric database filter "Search" when users expect a single keyword box leading to a ranked results page—forces users out of automatic recognition into error-prone guesswork. When a mental-model mismatch surfaces in testing, Nielsen Norman Group (NN/g) notes that teams have only two paths: reshape the system to match users' existing mental models (the preferred fix, often informed by card sorting), or invest in explicit labels and instructional scaffolding to guide users toward a more accurate model.

Conforming to convention is directly dictated by **Cognitive Load Theory** (John Sweller, 1988), which divides mental effort into three pools drawing on a tightly constrained working memory. While George Miller (1956) classically estimated immediate memory span at 7 ± 2 chunks, later cognitive research by Nelson Cowan (2000, 2001) revised working memory capacity closer to **4 chunks** for variable, unchunked material. _Intrinsic load_ stems from the inherent complexity of the user's domain task and cannot be removed, only paced through staging and smart defaults. _Extraneous load_ is unnecessary mental work inflicted by poor design—cryptic icons, inconsistent buttons, visual clutter—and should be eliminated aggressively. _Germane load_ is productive cognitive work that builds lasting mental schemas, supported by clear visual hierarchy and coherent feedback.

Practitioners frequently over-apply the **Hick-Hyman Law** (Hick, 1952; Hyman, 1953), which models choice reaction time as $RT = a + b \log_2(n + 1)$ (or $RT = a + bH$, where $H$ denotes stimulus uncertainty in bits). Combining Hick's Law with Miller's "7 ± 2" led many designers to cap menus at seven items and push remaining commands into nested tiers. However, a rigorous CHI 2020 theoretical critique by Liu, Gori, Rioul, Beaudouin-Lafon, and Guiard demonstrates that Hick's Law characterizes laboratory stimulus-response mapping rather than open-ended UI visual search, and that logarithmic concavity actually argues _against_ naive "less is better" fragmentation: splitting clear, categorized options across deep submenus forces repeated sequential decisions and degrades performance relative to broader, scannable layouts. Jakob Nielsen likewise identifies the seven-item menu rule as a misapplication of memory theory. Managing cognitive load means removing _irrelevant_ choices and grouping related controls visually—not hiding legitimate options behind extra clicks.

### Affordances, Signifiers, and Norman's Gulfs of Interaction

Don Norman's _The Design of Everyday Things_ models every interaction as a seven-stage action cycle spanning two friction zones: the **Gulf of Execution** ("How do I turn my goal into a system action?") and the **Gulf of Evaluation** ("What did the system just do, and did it match my goal?"). Norman introduced **signifiers** in the revised edition of _The Design of Everyday Things_ because designers routinely conflated capability with visibility. An _affordance_ is the underlying actionable relationship between a person and an object (a slider affords sliding; a button affords pressing). A _signifier_ is the perceptible cue—a border, elevation shadow, underline, grip handle, or cursor shift—that signals _where_ and _how_ to act. On flat glass displays, software affordances are almost entirely perceived; without explicit visual signifiers, capabilities remain invisible.

Norman's cycle runs as a loop between the user's mental model and intent and the web application's state, with design obligations on each side:

```mermaid
flowchart TD
    subgraph EXEC["Execution side — designer obligations"]
        direction LR
        E1["Perceived affordances"]
        E2["Clear signifiers"]
        E3["Natural mapping"]
        E4["Smart constraints"]
    end

    MM["User mental model & intent"]
    APP["Web application state"]

    subgraph EVAL["Evaluation side — feedback obligations"]
        direction LR
        V1["Immediate state feedback"]
        V2["Cursor & microinteractions"]
        V3["Visible system status"]
        V4["Reversible undo"]
    end

    EXEC -.- MM
    MM -->|"Gulf of Execution<br/>How do I do this?"| APP
    APP -->|"Gulf of Evaluation<br/>What just happened?"| MM
    APP -.- EVAL
```

Stripping away signifiers in ultra-flat visual designs imposes an empirically measurable tax. In a desktop eye-tracking experiment by NN/g (Kate Moran, 2017; n = 71 participants tested across paired strong- and weak-signifier versions of nine websites isolating signifier strength alone), pages using weak flat cues—such as ghost buttons or links styled like static body text—caused participants to spend **22% more time** per page and make **25% more gaze fixations** searching for interactive elements. On one paired layout, only 50% of participants (12 of 24) followed the expected gaze path on weak-signifier links compared to traditional underlined links, a statistically significant drop (_p_ < 0.005). Weak signifiers condition users into "click uncertainty"—scrubbing the cursor across screens to test what is clickable, eroding both task speed and confidence.

### Direct Manipulation, Fitts's Law, and the Accot-Zhai Steering Law

Coined by Ben Shneiderman in 1982–1983, **Direct Manipulation** makes software feel physically responsive rather than mediated by abstract commands. Shneiderman defined three core attributes: continuous visual representation of the objects and actions of interest; physical actions (pointing, clicking, dragging, tapping) or labeled button presses replacing complex syntax; and rapid, incremental, reversible operations whose effect appears immediately on the object. Shneiderman's companion _Eight Golden Rules of Interface Design_ (1985) translate this into durable UI architecture: striving for consistency, enabling shortcuts for frequent users, offering informative feedback, designing dialogs to yield closure, preventing errors, permitting easy reversal, supporting an internal locus of control, and reducing short-term memory load.

Two biomechanical laws govern the physical effort of direct manipulation. First, **Fitts's Law** models discrete target acquisition via the Shannon formulation, showing that movement time scales logarithmically with distance $D$ and inversely with target width $W$:

$$MT = a + b \log_2\left(\frac{D}{W} + 1\right)$$

where $a$ and $b$ are empirical device- and task-dependent constants. Target **size** and inter-target **spacing** solve distinct problems: increasing $W$ gives the intended control a more forgiving landing zone, whereas adding spacing prevents a slight overshoot from triggering an adjacent neighbor. Placing primary actions directly along the user's task trajectory—such as aligning a form's Submit button directly beneath the last input rather than isolating it in a distant top-right header—shortens $D$ without inflating every control on screen.

Second, the **Accot-Zhai Steering Law** (Johnny Accot & Shumin Zhai, CHI 1997) extends Fitts's Law from discrete pointing to continuous trajectory-constrained tasks such as cascading submenus, sliders, scrollbars, and drag corridors. Movement time through a straight tunnel of length $A$ and width $W$ scales _linearly_, rather than logarithmically, with the corridor's aspect ratio:

$$MT = a + b \left(\frac{A}{W}\right)$$

Halving a menu item's vertical height or a slider track's thickness roughly doubles the time and fine motor control required to steer through it without crossing the walls. Worse, human wrists naturally sweep in shallow arcs and cut corners diagonally rather than tracing strict 90-degree tunnels—explaining why naive cascading hover menus collapse mid-flight whenever a user moves diagonally toward a submenu.

### Principle of Least Astonishment and the Doherty Threshold

The **Principle of Least Astonishment (POLA)**—rooted in Jerome Saltzer and Michael Schroeder's (1975) principle of _Psychological Acceptability_ (which Saltzer later termed the _Principle of Least Surprise_) and popularized in systems design by Eric S. Raymond and the FreeBSD Handbook—holds that an interface element should behave in the manner least likely to surprise an experienced user. Because humans can devote full focal attention to only one thing at a time, gratuitous interaction novelty consumes working memory and triggers slips. When a link mutates server data instead of navigating, or pressing Escape silently discards a filled form, POLA breaks down.

Predictability alone is insufficient if response latency violates temporal ergonomics. In November 1982, IBM researchers Walter J. Doherty and Arvind J. Thadhani published _The Economic Value of Rapid Response Time_, overturning Robert Miller's (1968) assumption that 2-second system delays served as harmless "think time". Building on Doherty and Kelisky's (1979) observation that system wait times cause users' short-term mental buffers to decay—forcing them to re-plan subsequent actions—their sub-second throughput findings became codified in UX practice as the **400-millisecond Doherty Threshold**: below roughly 400 ms, user and computer converse fluidly without either waiting on the other, driving sharp non-linear productivity gains. The underlying IBM field data explains why latency compounds so severely. Across Thadhani's curve, cutting system response time by 2.7 seconds (from 3.0 s to 0.3 s) saved **10.3 seconds of total user time per transaction**—lifting output by 106% because users kept their plans intact in working memory. At the National Institutes of Health, rising load that slowed average response from ≤0.5 s to 4.0 s expanded average task duration by **50%** (32 to 48 minutes). In IBM's Portsmouth software development study, reducing response time from 2.3 s to 0.84 s increased programmer output by **58%** (9.1 to 14.4 function points/month), reduced labor effort by **39%** (30.8 to 18.7 programmer-months), and cut QA trouble reports by **56.5%** (6.9 to 3.0 per 100 function points) because speed encouraged deeper iterative exploration. Sub-second latency also produced a **skill-leveling effect**: average experienced engineers on fast systems matched the throughput of experts on slower systems. Thadhani's throughput curve (100-transaction benchmark task) makes the shape concrete: throughput rose from 180 transactions per hour at 3.0 s response time through 208 at 2.0 s, 252 at 1.0 s, and 279 at 0.5 s to 371 at ~0.34 s — the +106% gain, worth 10.3 seconds saved per transaction and roughly 4.1 hours per user across an 8-task workday (247.2 minutes), because sub-second speed prevents short-term memory decay.

| Response time | Perceptual zone   | Required UI feedback                               |
| ------------- | ----------------- | -------------------------------------------------- |
| ≤100 ms       | Instantaneous     | Direct manipulation / pressed state                |
| 100–400 ms    | Doherty Flow Zone | Subtle transition / optimistic UI                  |
| 400 ms–1.0 s  | Flow Survives     | Skeleton / spinner while work completes            |
| 1.0–10.0 s    | Attention Decay   | Progress bar with status text                      |
| >10.0 s       | Task Abandonment  | Percent-done indicator plus cancel/abandon control |

```mermaid
xychart-beta
    title "Throughput vs. system response time (IBM, 1982)"
    x-axis "System response time (slower → faster)" ["3.0 s", "2.0 s", "1.0 s", "0.5 s", "0.34 s"]
    y-axis "Transactions / hour" 0 --> 400
    line [180, 208, 252, 279, 371]
```

Jakob Nielsen's three perceptual response-time limits (1993) map directly onto these thresholds to govern UI feedback. Inside **0.1 seconds (100 ms)**, changes feel instantaneously caused by the user's own hand—the threshold required for direct manipulation, pressed states, selection highlights, and local echoes. Inside **1.0 second**, users notice the machine is working between 0.2 s and 1.0 s yet keep their train of thought uninterrupted, making lightweight skeletons or inline spinners necessary once operations cross ~400 ms. Beyond **10.0 seconds**, task attention breaks and users switch mental contexts; operations in this range require determinate percent-done bars, a clear interrupt/cancel control, and context recaps upon return. Two caveats temper raw speed: interfaces that update _too_ abruptly without spatial continuity can induce **change blindness**, and in rare high-trust verification flows, a brief visible processing step can bolster perceived thoroughness. The invariant rule is that _acknowledgment_ must always arrive under 100 ms, even when backend resolution takes longer.

## 2. Universal Click and Input Expectations: Web vs. Desktop OS

Web users bring dual muscle memory forged by desktop operating systems (Windows, macOS) and the open hypertext web. Interaction friction surfaces wherever an app borrows a desktop metaphor without honoring browser conventions—or leaves a complex workspace stuck in brittle document-era behavior. The same neglect appears at button level: Baymard finds that 48% of e-commerce sites neglect key button-intent cues—clear labeling, descriptive microcopy, or strong visual design cues—leaving users to guess the primary action.

```mermaid
xychart-beta horizontal
    title "Audited sites failing core interaction standards (Baymard)"
    x-axis ["Split hit-areas / hover", "No hover delay", "Back breaks expectations", "Weak button cues", "Back skips overlays", "Back skips filters"]
    y-axis "% of audited sites" 0 --> 100
    bar [76, 60, 59, 48, 37, 27]
```

### Six Structural Fault Lines Between Web and Desktop OS Expectations

| Interaction Dimension | Desktop OS Convention | Web Application Expectation | Primary Friction Failure Mode |
| --- | --- | --- | --- |
| **Activation Click Count** | Single-click selects an item; **double-click** opens or launches it. | **Single-click** activates links, buttons, cards, and navigation immediately. | Desktop-habituated, tremor-affected, or slow-network users double-click web Submit/Pay buttons, causing duplicate writes or charges. |
| **History & Back Navigation** | App-internal Undo (Ctrl/Cmd+Z) or window close; no universal Back stack. | Browser **Back button** acts as the universal "emergency exit," undoing perceived view changes, full-screen overlays, and filter steps. | SPAs swap views in the DOM without updating the History API (`pushState`), causing Back to eject users out of the app (59% of benchmarked e-commerce sites fail overall; the two most common breaks are overlays/lightboxes that Back does not close (37% of sites) and filter/sort steps that Back does not undo (27%)). |
| **Parallel Exploration (Tabs)** | Multiple app windows orchestrated by the OS window manager. | **Middle-click**, Cmd/Ctrl+click, and URL hover previews open destinations in background tabs without losing current position. | Routing via `<button>` or `<div onClick>` breaks middle-click, copy-URL, and link previews; forcing `target="_blank"` breaks Back and overrides user agency. |
| **Right-Click Context Menu** | Owned exclusively by the active application. | Owned by the **browser** (Open in new tab, Copy, Search, Spellcheck, Extensions, Inspect) unless explicitly justified on dense canvas/workspace objects. | Blanket `contextmenu.preventDefault()` cripples browser tools, hides features from touch/keyboard users, and fails as "copy protection". |
| **Text Selectability** | Static UI labels and chrome are non-selectable by default. | Content text is **selectable by default** for copying, quoting, and reading guidance. | Setting `user-select: none` on `<body>` blocks users from copying order IDs, error messages, or names. |
| **Viewport Edge Acquisition** | Screen edges/corners act as **infinite-depth targets** under Fitts's Law (cursor stops at the bezel—macOS menu bar, Windows taskbar). | Browser toolbars and non-maximized windows break infinite-edge stops; fingers on phones slide off glass or hit hardware bezels. | Edge-pinned micro-targets trigger pointer overshoot in windowed desktop browsers and bezel collisions on touchscreens. |

Custom right-click context menus warrant an explicit web-vs.-desktop boundary. On general content pages, forms, and links, overriding the browser's context menu breaks deeply ingrained workflows (opening links in new tabs, spellcheck, password autofill, browser extensions). In high-density productivity apps—such as spreadsheets, file managers, issue trackers (e.g., Linear), or design canvases (e.g., Google Drive)—a custom context menu can meaningfully accelerate item-scoped actions, provided four guardrails hold: scope `contextmenu.preventDefault()` tightly to specific workspace items rather than the document body; pair right-click with an always-discoverable visible menu trigger (⋯) and keyboard Shift+F10 support (Chrome Modern Web Guidance's _"Right-click + Visible Menu Button"_ pattern); anchor the popover cleanly at cursor coordinates using viewport-collision flipping (`position-try`); and consider preserving a native escape hatch (such as allowing Shift+right-click or a second right-click to bypass custom interception).

### Instinctive Input Expectations Across Eight Core Web UI Primitives

**1. Buttons (`<button>`).** The foundational semantic contract—shared across NN/g, Material Design, Shopify Polaris, GOV.UK, IBM Carbon, and W3C—is _"Links go places; buttons do things"_. Users expect primary-clicking a button to execute an in-place state mutation (submit a form, open a dialog, toggle a panel, delete an item) rather than navigate to a new document. To satisfy **WCAG 2.5.2 Pointer Cancellation**, activation must fire on the up-event (click) instead of mousedown/touchstart, allowing users to press down, spot a mistake, slide the pointer off the button, and release safely to abort. Double-clicking a button must never create duplicate mutations: the GOV.UK Design System provides an opt-in `data-prevent-double-click` guard explicitly addressing desktop double-click habits, slow connections, and hand tremors, which teams should always pair with server-side **idempotency keys** so retried writes cannot trigger double orders or duplicate charges.

**2. Links (`<a href>`).** Users expect a single primary click on a link to navigate in the _current_ tab so the browser Back button stays intact. Middle-clicking or Cmd/Ctrl+clicking must open the URL in a new tab, hovering must display the browser's destination preview alongside a clear highlight (never shifting font weight on hover, which triggers horizontal layout reflow), and right-clicking must preserve native link options (_Open link in new tab_, _Copy link address_). Reserve `target="_blank"` strictly for contexts where leaving the current tab would destroy unsaved work (such as opening help documentation mid-form), and signify new-tab links explicitly. Links may occasionally act as _command links_ for minor, low-consequence secondary actions needing explanatory copy, but primary or consequential commands (_Add to cart_, _Buy stock_) must remain buttons.

**3. Cards.** Cards excel at visual-first browsing rather than field-by-field data comparison. Users instinctively click anywhere on an interactive card—image, heading, or description—expecting one unified hit area; Baymard testing observes repeated wasted clicks when product descriptions inside cards turn out to be static text. Yet wrapping the entire card inside an `<a>` tag creates severe accessibility failures: screen readers announce every text node inside the card as a single verbose link label, and HTML prohibits nesting secondary links or buttons inside an anchor. Following Heydon Pickering's _Inclusive Components_ pattern, structure card grids as `<ul>`/`<li>` lists with the semantic `<a href>` inside each card's heading (`<h2>`), then expand the hit area using one of two trade-off-aware methods. The pure-CSS **stretched-link technique** applies `position: relative` to the card and `position: absolute; inset: 0` to `h2 a::after`, preserving native right-click and middle-click across the full card while allowing secondary controls (such as an author link or bookmark button) to stack above the mask via `position: relative`, elevated z-index, and generous touch padding—at the cost of blocking text selection across the card body. Alternatively, a **JavaScript proxy** listens for mousedown/mouseup on the card and triggers `link.click()` only when press duration stays under ~200 ms (and `e.target !== link` to avoid double-firing), preserving normal drag-to-select text while retaining native link menus on the heading.

**4. List Items and Data Table Rows.** Users distinguish single-attribute vertical triage lists (inbox threads, issue feeds) from dense comparison tables. Clicking a row generally opens a detail view or side peek panel; hovering highlights the row and may surface up to three secondary icon actions plus a ⋯ overflow trigger inside pre-reserved space so hovering causes zero reflow. Bulk selection follows an established grammar: a far-left checkbox column (40–48 px wide), **Shift+click range selection**, Escape to clear selection, a contextual floating bulk-action bar displaying the exact count, and Gmail's explicit separation between selecting the visible page versus clicking _"Select all N matching"_. Double-clicking belongs narrowly to inline cell editing inside spreadsheet-style grids (avoid overloading single- and double-click on the same navigation item, which injects disambiguation lag). Row or column drag-reordering should bind to a dedicated grip handle (or column header with a ~4 px movement threshold so plain clicks still sort and completed drags never also trigger a sort).

**5. Images and Media.** NN/g guidelines note that users expect small content photos and product thumbnails to expand into a full-resolution **lightbox** on click (signified via `cursor: zoom-in`), navigable with arrow keys and dismissible with Escape or backdrop click. Blocking right-click on images to deter downloads is ineffective security-by-obscurity that disrupts normal habits like opening high-res images in new tabs. On video players, primary click toggles play/pause, double-click toggles fullscreen on desktop (on mobile web, `touch-action: manipulation` avoids conflicts with browser double-tap-to-zoom), hover reveals transport controls (mirrored by focus and tap on touch), and dragging scrubs the playhead. Whenever an image and adjacent headline point to the same destination, unify them into a single hit target.

**6. Toggle Switches vs. Checkboxes.** NN/g's toggle usability research establishes a crisp mental-model separation: a **toggle switch** mirrors a physical light or appliance switch—choosing between two mutually exclusive states with a clear default and taking **immediate effect** without clicking "Save" or "Submit". Placing toggles inside submit-gated forms violates POLA and creates uncertainty about whether changes applied; use checkboxes whenever a command button commits the form. Toggle labels must be concise, positive, and pass the "on/off test" (avoiding neutral questions such as _"Include non-maternity items?"_). Clicking the `<label>` must flip the switch, with `user-select: none` on the label preventing accidental text highlighting during rapid toggles.

**7. Form Inputs, Selects, and Sliders.** Clicking an input or its associated `<label for>` must focus the field immediately—a baseline still frequently missed, with a 2025 WCAG accessibility guide reporting a 48.2% prevalence of missing form input labels alongside 45.4% empty links and 29.6% empty buttons. Inside text inputs, users rely on native OS and browser behaviors: single-click places the caret, **double-click selects a word**, triple-click selects a line or paragraph, drag highlights a span, and right-click accesses spellcheck, paste, and password managers. For selection fields, Baymard e-commerce testing finds `<select>` dropdowns perform poorly below 5 options (radio buttons or segmented buttons are faster; 55% of tested users opened optional dropdowns merely to inspect their contents) and degrade badly on uncategorized lists past 10–20 options such as Country selectors (still used by 78% of benchmarked checkout flows, where typeahead comboboxes are markedly faster). Custom JavaScript dropdowns also routinely break keyboard workflows—a costly defect given Baymard's observation that **62% of desktop users** regularly tab through long forms and **24%** enter card expiration dates using the keyboard alone.

**8. Overlays, Modals, and Popovers.** Native HTML now separates two distinct overlay primitives that map directly to user expectations. **Modal dialogs** (`<dialog>`.`showModal()`) are reserved for mandatory decisions or short focused tasks (<5 fields): `showModal()` promotes the dialog to the browser top layer, creates `::backdrop`, marks the background document inert (blocking pointer clicks, keyboard tabbing, and screen-reader traversal outside the modal), binds Escape, and returns focus to the triggering element on close—paired with `body:has(dialog[open]:modal) { overflow: hidden; }` to prevent background scroll chaining. **Popovers** (`popover="auto" | "manual" | "hint"`) handle non-modal floating UI (menus, tooltips, pickers) where the underlying page stays interactive: `popover="auto"` enforces single-open stacking and native **light-dismiss** (closing on outside click or Escape), `popover="hint"` renders ephemeral hover/focus tips without closing open auto popovers, and `popover="manual"` requires explicit dismissal.

Backdrop click dismissal must be gated by data-loss risk. Light-dismiss on backdrop click (supported declaratively on native modals via `closedby="any"` or via bounding-rect checks) fits informational windows, previews, and lightboxes, but should be **disabled** on forms holding uncommitted user input and on destructive confirmations so a stray click never wipes out work or answers a prompt. When implementing custom backdrop dismissal in JavaScript, guard against the **mousedown-inside / mouseup-outside bug**: dragging to select text inside a modal input and releasing the mouse button slightly outside the modal fires a bubbling click on the backdrop and abruptly closes the dialog unless both `pointerdown` and `pointerup` are verified outside the panel. Similarly, NN/g research on **Cancel vs. Close (X)** warns that bare X icons leave users guessing whether edits will save or vanish—on dirty modals or mobile filter sheets, use explicit text buttons or ask whether to apply or discard changes ("when in doubt, save, then out").

## 3. Action Hierarchy, Discoverability, and Efficiency

Complex web apps must simultaneously satisfy novices (who rely on visual **recognition** and discoverability) and daily operators (who rely on **efficiency**, minimal click depth, and keyboard speed). Achieving both requires coordinating progressive disclosure, disciplined visual emphasis tiers, forgiving hover and overflow mechanics, and non-colliding accelerators.

### Progressive Disclosure and Staged Disclosure

Formalized over three decades ago and distilled for web applications by Jakob Nielsen (2006), **Progressive Disclosure** exposes only essential, high-frequency controls initially and defers specialized options to a secondary surface upon request, improving novice learnability and error rates without cluttering routine workflows. Its chronological counterpart, **Staged Disclosure** (multi-step wizards and checkouts), spreads equally vital inputs across linear steps to keep working-memory intrinsic load manageable at any single moment. Progressive disclosure hinges on two execution criteria: getting the **primary/secondary split** right (so routine actions never require digging while the initial view stays focused) and giving progression triggers **strong information scent** through visible placement and predictive labels rather than cryptic icons.

### Visible Primary Actions vs. Secondary, Tertiary, and Overflow Controls

Major design systems—including Material Design 3, Apple HIG, IBM Carbon, Microsoft Fluent, Shopify Polaris, GOV.UK, GitHub Primer, and _Refactoring UI_—converge on a four-tier emphasis grammar. Reserve **Primary** high-emphasis styling (solid accent fill) for **one main call to action per decision scope**; as Apple HIG notes, multiple competing primary buttons slow decision-making, and Microsoft Fluent adds that when two or more choices carry equal priority, none should be styled primary. Assign **Secondary** medium-emphasis styling (outlined or tonal) to valid alternatives or actions opposing the primary path (_Cancel_, _Back_, _Save as draft_), differentiating levels via color fill and weight rather than inconsistent button sizes inside the same group. Assign **Tertiary** low-emphasis styling (ghost or text buttons) to minor independent utilities (_Export_, _Skip for now_).

**Destructive actions** must never hold the primary default visual role—even inside a deletion dialog—because users running on fast System 1 autopilot often click the most prominent button without reading. Following NN/g's guidance on consequential proximity (Page Laubheimer, 2021), separate high-impact destructive controls spatially from benign neighbors and reinforce them with redundant visual signals (warning icon, danger semantic token, and explicit verb-noun label) so a minor motor slip cannot trigger irreversible harm. For horizontal button order, most modern web design systems (Apple HIG, Material 3, Carbon, Primer, Atlassian, Spectrum) position the primary action on the trailing right inside dialogs and left-aligned directly below form fields in single-column forms, whereas Windows historically places OK to the left of Cancel; for web apps, enforcing one documented convention consistently across every screen matters most.

When item-level secondary actions outgrow two or three inline controls, **contextual overflow menus** (⋯ meatball or ⋮ kebab icons) prevent visual noise—provided teams follow NN/g's contextual-menu guidelines. Never tuck frequent, mission-critical actions behind an overflow click; never hide just one or two commands that already have universally recognized icons (such as delete or flag) purely to chase minimalism; never repurpose ⋯/⋮ to expand truncated prose (use explicit _"Read more"_ labels); never confuse the hamburger icon (☰, reserved for global navigation) with item-level overflow triggers; and give overflow buttons sufficient size, contrast, and context-specific tooltips (such as Notion's _"Style, Export, and more…"_ hint).

### Hover-Reveal Controls, Steering Geometry, and Empirical Failure Rates

Hovering offers mouse users a cheap, zero-commitment preview channel, yet poorly tuned hover interactions and weak visual cues remain among the most widespread interaction defects in production web interfaces. Empirical audits by the Baymard Institute across benchmarked commercial sites alongside NN/g's controlled eye-tracking study highlight both how prevalent these breakdowns are and how heavily weak signifiers penalize user speed. Two mechanical traps explain why hover-dependent interfaces fail so routinely. First is the **"Minesweeper" flickering trap**: without dwell filtering, a cursor transiting across a navigation bar accidentally triggers mega-menus, or a diagonal sweep from a parent category toward a submenu brushes a sibling row and collapses the target list. Both NN/g's timing guidelines (Aurora Harley, 2015) and Baymard's navigation benchmarks specify a **300–500 ms stationary dwell delay** before revealing hover panels (then rendering within 100 ms), paired with a **500 ms exit grace period** once the cursor leaves the trigger or panel. For cascading submenus, **directional safe triangles**—pioneered in desktop OSes, popularized by Amazon's mega-dropdown and Ben Kamens's jQuery-menu-aim, and refined in Adobe's React Aria using 2-argument arctangent slope tracking, ±15° angle tolerance, and 16 ms throttling—resolve the Accot-Zhai Steering Law diagonal trap without making vertical parent-item switching feel sluggish.

Second is **invisibility outside fine pointers**: touchscreens, keyboard navigation, switch controllers, and screen readers have no hover gesture. Consequently, **hover should increase visual emphasis, never gate discoverability or essential actions**. For table row controls or card actions, render muted secondary icons or a ⋯ button persistently at softer visual contrast (raising to 100% on `:hover` and `:focus-visible`), or hide row icons exclusively inside `@media (hover: hover)` while keeping them visible by default on touch screens and exposed via `:focus-within` for keyboard users. Never bury essential content—pricing, availability, error causes, or form hints—inside hover-only tooltips.

### Keyboard Accelerators and Command Palettes

Bridging NN/g's Heuristic #6 (_Recognition Rather Than Recall_) and Heuristic #7 (_Flexibility and Efficiency of Use_) means layering **accelerators**—keyboard shortcuts, command palettes, touch swipe gestures, and bulk actions—strictly as alternate pathways for capabilities that already exist in visible menus. Novices who never touch a shortcut must still be able to complete every workflow without friction.

The **Cmd+K / Ctrl+K Command Palette** (widely adopted by tools such as Linear, Superhuman, Raycast, and GitHub) uniquely fuses recall efficiency with visual recognition. Opening the palette immediately surfaces recent and context-relevant items (recognition), accepts partial fuzzy text to filter hundreds of commands (assisted recall), and prints each command's direct shortcut beside its label to accelerate habit formation. Even so, a command palette _supplements_ rather than replaces visible navigation and must offer a focusable visual trigger button displaying its shortcut cue so mouse-first and screen-reader users can reach it. Additional accelerator teaching surfaces recommended by NN/g include right-aligned shortcut badges inside dropdown menus, shortcut keys shown in button tooltips, contextual just-in-time tips, and a ? cheat-sheet overlay.

Shortcut engineering requires strict collision hygiene across operating systems, browsers, international layouts, and assistive technologies. Never hijack standard browser or OS chords (Ctrl/Cmd + C, V, X, T, W, N, L, F, R, +/−, 1–9; Meta + single key; Alt + F1–F12; or modifiers paired with Tab, Enter, Space, or Escape), and avoid HTML's legacy `accesskey` attribute due to inconsistent browser prefixes. Guard international input carefully: European Windows layouts map AltGr to simultaneous `ctrlKey && altKey` (so checking `e.ctrlKey` without `!e.altKey` breaks `@`, `[`, `]`, `{`, `}`, and `\`), and CJK IME composition sets `event.isComposing === true` (or `keyCode === 229`), during which all custom shortcuts and Escape handlers must stand down. Finally, unmodified single-character shortcuts (j/k, /, d, s) collide severely with voice dictation software and screen-reader browse mode (where NVDA and JAWS use H for headings, K for links, L for lists, and T for tables). Under **WCAG 2.1.4 Character Key Shortcuts (Level A)**, every single-character shortcut must be turn-offable, remappable to include a non-printable modifier, or active _only_ when its specific component has keyboard focus.

## 4. Feedback, Safety, and Tactile Feel

Tactile polish is not decorative flourish; it is the perceptual feedback channel that closes Norman's Gulf of Evaluation and prevents costly user slips.

### Microinteractions and Functional Motion Architecture

Dan Saffer's model (_Microinteractions_, 2013) divides every focused UI response into four parts: the **Trigger** (user action or system condition), the **Rules** (constraints and state logic), the **Feedback** (visual, auditory, or haptic confirmation), and **Loops & Modes** (how behavior repeats or shifts over time). Omitting feedback provokes rage-clicking and duplicate submissions; gratuitous bouncing wears thin quickly and harms motion-sensitive users.

NN/g empirical guidelines place simple feedback transitions—such as checkbox ticks, toggle slides, and pressed or focus acknowledgment—at **~100–150 ms** so interactions feel causally linked to the user's click. Building on those perceptual benchmarks and conventions across Material Design, Apple HIG, and IBM Carbon, practitioner motion-token systems scale duration strictly by interaction frequency and spatial travel distance: controls invoked 100+ times daily (command palettes, rapid keyboard list navigation) take **0 ms** (instant snap); hover and press states sit at **50–150 ms**; small disclosures (dropdowns, tabs) take **150–200 ms**; medium overlays (modals, drawers, popovers) run **200–300 ms**; and full-view transitions cap at **300–400 ms**, treating anything above **500 ms** as sluggish. Exit transitions should run roughly 25% faster than their entrances; users judge reversibility by how promptly a dismissed surface clears.

```mermaid
flowchart LR
    A["<b>0 ms</b><br/>Cmd+K & shortcuts<br/><i>instant snap</i>"]
    B["<b>50–150 ms</b><br/>Hover, press,<br/>checkbox, toggle"]
    C["<b>150–200 ms</b><br/>Dropdowns, tabs,<br/>selects"]
    D["<b>200–300 ms</b><br/>Modals, drawers<br/><i>exit ~25% faster</i>"]
    E["<b>300–400 ms</b><br/>Full views &<br/>sheets"]
    F["<b>&gt;500 ms</b><br/>Feels sluggish<br/><i>avoid</i>"]

    A --> B --> C --> D --> E -.-> F

    classDef instant fill:#1b282b,stroke:#6edbd9,color:#e6edf3
    classDef sluggish fill:#2c1f24,stroke:#e8788a,color:#e6edf3,stroke-dasharray: 4 3
    class A instant
    class F sluggish
```

Motion feel depends as heavily on easing and performance as on duration. Pair ease-out for entrances with ease-in for exits, running exit transitions at roughly **75% of entrance duration** so dismissals feel crisp; reserve spring physics for direct physical gestures like dragging, sliders, and pull-to-refresh rather than linear robotic curves. Isolate motion (staging) so adjacent controls stay stationary, and never block user input while a stagger animation plays. Animate only GPU-composited properties (transform, opacity) to sustain 60 fps (16.7 ms/frame) without layout thrashing, and apply CSS `content-visibility: auto` paired with `contain-intrinsic-size` on heavy board columns or data grids to preserve low Interaction to Next Paint (INP) latency during drag-and-drop. Always honor `@media (`prefers-reduced-motion`: reduce)` (supporting WCAG 2.3.3, Level AAA, and essential for vestibular sensitivity) by swapping spatial travel for instant state swaps or brief opacity fades without erasing state feedback.

### Cursor Semantics and the 2026 W3C CSSWG Resolution

For over a decade, web engineers debated whether `<button>` elements should render `cursor: default` (arrow) or `cursor: pointer` (hand). Desktop OS guidelines (Microsoft, Apple HIG), the older W3C CSS UI 3 wording, Adam Silver's widely cited essay _"Buttons shouldn't have a hand cursor"_, and Tailwind CSS (Issue #8961/#8962) held that `cursor: pointer` belonged _exclusively_ to hyperlinks because links have weaker visual affordances than physical-looking buttons. In practice, however, flat UI aesthetics blurred visual boundaries between clickable buttons and static pills or badges, training web users to read the hand cursor as _"this control is clickable"_.

In **October–November 2026**, the W3C CSS Working Group resolved this debate for modern web-styled form controls opting into `appearance: base` (**CSSWG Issue #14251**), standardizing the principle that pointer means **"click this"**—while also resolving to apply `cursor: not-allowed` to `:disabled` form controls in browser user-agent stylesheets. Because legacy `appearance: auto` controls historically retained OS-native default cursors and early Web Platform Test tracking indicates phased browser rollout (with Chrome passing first), teams targeting cross-browser consistency still declare `cursor: pointer` explicitly on custom buttons until `appearance: base` adoption matures.

| CSS cursor Value | Semantic Signal to the User | Recommended Web Application Targets |
| :-- | :-- | :-- |
| pointer | **"Click this"** (triggers navigation or interactive control activation). | Links (`<a href>`), enabled `<button>` controls, `<select>`/`<option>`, checkboxes, radios, color pickers (`appearance: base`), clickable cards/rows. |
| default | Inert chrome or non-editable read-only surface. | Backgrounds, headings, static badges, readonly form controls, non-interactive icons. |
| text | Selectable or editable text caret (I-beam). | Text inputs, `<textarea>`, `contenteditable` editors, selectable prose (browser default). |
| grab / grabbing | Object can be grabbed (grab) or is actively being dragged (grabbing). | Range sliders (`appearance: base`), drag handles on sortable lists/Kanban cards, pannable maps/canvases. |
| col-resize / row-resize / nwse-resize | Boundary can be dragged along one or two axes to resize. | Split-pane dividers, resizable table column headers, resizable panels/windows. |
| zoom-in / zoom-out | Media can be magnified or restored. | Click-to-enlarge product photos, gallery thumbnails, zoomed lightbox images. |
| progress vs. wait | progress: background work active, UI **still interactive**; wait: blocking busy state, UI **unresponsive**. | Use progress for async saves/background loads; reserve wait strictly when input is genuinely blocked. |
| not-allowed | Requested action is currently unavailable. | Disabled form controls (`:disabled` per CSSWG #14251) and invalid drag-and-drop drop zones. |

### Immediate State Feedback, Disabled Controls, Optimistic UI, and Toast Accessibility

Every interactive control should visually differentiate **six core states**—Enabled, Hovered, Focused, Pressed/Active (within 100–150 ms), Loading/Progress, and Disabled—plus layered combinations (for example, hover shifting fill or elevation while keyboard focus adds an offset outline so both states read simultaneously). When a button transitions into a loading state, lock its width while replacing or pairing its label with a spinner and blocking repeat clicks so surrounding controls never jump.

Across the GOV.UK Design System, Smashing Magazine (Vitaly Friedman), and NN/g (2025), usability specialists caution strongly against **disabled submit buttons**. Native disabled buttons suffer from poor color contrast, never tell users _which_ missing field or prerequisite is blocking progress, and drop out of the keyboard tab sequence—making explanatory hover tooltips unreachable for keyboard, screen-reader, and touch users. Keeping primary form actions enabled and surfacing specific inline validation errors on click (shifting focus to the first invalid field) eliminates silent dead ends. When disabling is genuinely warranted (such as locking a destructive confirm button until a typed phrase matches, or preventing mid-flight resubmission), prefer `aria-disabled="true"` (intercepting clicks in JS) to retain keyboard focusability alongside persistent visible helper copy explaining why the control is inactive.

Even on fast broadband, client-server roundtrips average 100–300 ms and stretch to 1–2+ seconds over mobile networks. **Optimistic UI** masks this network latency by decoupling user intent from server confirmation: mutate local UI state immediately within a single frame (~16 ms), dispatch the shadow API request asynchronously, and reconcile on response—doing nothing on 200 OK, or cleanly **rolling back** to the saved prior state alongside a persistent, non-destructive error notice (never clearing user-typed text) on failure. Optimistic updates shine on high-probability, reversible interactions (likes, bookmarks, task reorders, chat messages), but must **never** be used for financial transfers, irreversible deletions, security/2FA operations, or outbound notifications where rolling back a falsely confirmed success shatters user trust.

Transient **toast notifications** have also undergone a major accessibility reassessment, culminating in GitHub's Primer design system advising against and discontinuing toasts in favor of inline and persistent patterns. Auto-dismissing toasts (often clearing in 3–5 seconds) routinely collide with core WCAG criteria: **2.2.1 Timing Adjustable (Level A)** whenever they hold unique information or actionable buttons like "Undo," **1.3.2 Meaningful Sequence** (DOM injection at the page root disconnects screen-reader announcements from mid-page actions), **2.1.1 Keyboard** (keyboard users cannot tab through dozens of elements before an Undo toast vanishes), and **4.1.3 Status Messages**. They also appear outside the magnified viewport for low-vision users and collide with OS notification corners (macOS top-right, Windows bottom-right). Modern web apps replace blanket toasts with four context-matched feedback patterns:

1. **Simple Direct Actions → Visible UI State Change (No Toast):** Creating an item renders it in the list; clicking Star fills the star solid; clicking Copy morphs the button label to _"Copied"_ alongside a polite live-region announcement.

2. **Complex Bulk Results → Persistent Contextual Banner:** Placed inline near the affected workspace region and kept visible until dismissed.

3. **Field or Critical Errors → Inline Validation or Modal Dialog:** Never hide actionable errors inside a timed toast.

4. **Retained Transient Confirmations → Strict Accessible Guardrails:** If toasts are used for non-critical confirmations, mount a single persistent live region (`role="status"` / `aria-live="polite"`; `role="alert"` strictly for urgent errors) in the initial HTML; never move keyboard focus into the toast; scale timeout to copy length (Material's 4–10 s window, pausing timers on hover, focus, and hidden tabs); keep errors and actionable Undo bars **persistent** until dismissed (or ensure the exact recovery path remains available in a Trash/Activity log); position bottom-center to clear OS notification zones; and cap stacks at three.

### Safety Architecture: Undo and Reversibility vs. Confirmation Dialogs

A core lesson of cognitive ergonomics—crystallized by Aza Raskin in _"Never Use a Warning When You Mean Undo"_ (2007)—is that human brains rapidly automate repeated dismissal gestures. Empirical usable-security and NeuroIS studies confirm that **habituation (warning fatigue)** is an involuntary neurological tuning-out mechanism rather than user carelessness. In field telemetry by Akhawe and Felt (2013), users clicked past roughly **50% of SSL warnings in 1.7 seconds or less**. In controlled pop-up fatigue experiments replicating and extending Bravo-Lillo et al. (2013), repeated dialog exposure drove a **more than three-fold decrease** in the share of participants who detected and acted on a changed warning option, with **45%** explicitly reporting desensitization. Longitudinal fMRI and eye-tracking research (Anderson, Vance, et al.) similarly documents sharp declines in visual sampling and neural salience under repeated warnings, whereas Bravo-Lillo et al. found that **typing** or **swiping** attractors resisted habituation far better than standard click buttons. Even non-standard friction loses power if overused—as Raskin warned, users begin focusing on solving the confirmation puzzle rather than evaluating the consequence—so leading systems (Apple HIG, NN/g, GitHub Primer, AWS Cloudscape) scale friction strictly to **reversibility and blast radius**:

```mermaid
flowchart LR
    T1["<b>Tier 1 · Routine & reversible</b><div style='margin-top:8px'><i>Examples:</i> archive, soft-delete, remove tag</div><div><i>Pattern:</i> execute immediately + persistent Undo</div><div><i>Guard:</i> zero upfront modal</div>"]
    T2["<b>Tier 2 · Single-resource irreversible</b><div style='margin-top:8px'><i>Examples:</i> permanent delete, refund, discard form</div><div><i>Pattern:</i> alertdialog naming exact object & count</div><div><i>Guard:</i> verb-noun buttons, focus on Cancel</div>"]
    T3["<b>Tier 3 · Wide blast radius</b><div style='margin-top:8px'><i>Examples:</i> delete repo/workspace, drop DB, close account</div><div><i>Pattern:</i> isolated Danger Zone, type-to-confirm, 2FA</div><div><i>Guard:</i> habituation-breaking input, never default</div>"]

    T1 -->|"Irreversible"| T2
    T2 -->|"Cascading impact"| T3

    classDef safe fill:#1e2630,stroke:#7eabdd,color:#e6edf3
    classDef warn fill:#2b271e,stroke:#e5c96e,color:#e6edf3
    classDef danger fill:#2c1f24,stroke:#e8788a,color:#e6edf3
    class T1 safe
    class T2 warn
    class T3 danger
```

Two practical safeguards separate rigorous destructive flows from superficial ones. First, inside Tier 2 confirmation dialogs (`role="alertdialog"`), ban boilerplate prompts like _"Are you sure?"_ `[Yes]` `[No]`. State the exact resource name, affected count, and permanence (_"Delete 'Q4 Campaign' and 12 linked assets? This cannot be undone."_), label controls with concrete opposing verb-noun pairs (_"Delete campaign"_ vs. _"Keep campaign"_), and place initial keyboard focus on the non-destructive option so an accidental Enter or Space tap cannot trigger data loss. Second, while **hold-to-confirm** buttons (requiring a 500 ms–2 s sustained press) are appealing alternatives to modals, timed holds exclude users with hand tremors or limited dexterity unless accompanied by an accessible single-click confirmation or keyboard equivalent. Wherever backend architecture supports **soft-deletion with a grace period**, executing immediately alongside a visible persistent Undo and a discoverable Trash view converts anxiety-inducing clicks into forgiving, reversible work.

## 5. Cross-Device and Accessibility Parity

Pointer-centric interactions frequently break down under thumbs, styluses, keyboards, and screen readers. True cross-device parity does not mean cloning desktop layouts onto phones; it means preserving every user's mental model and functional agency across every input modality.

### Touch Ergonomics, Anthropometry, and Capability Media Queries

Touch target geometry starts with human anatomy—and correcting a persistent UX misquotation. Numerous blogs cite an MIT Touch Lab study claiming human fingertips measure 8–10 mm across. In reality, the primary MIT Touch Lab biomechanical modeling paper (Dandekar, Raju, & Srinivasan, 2003) reported that **8–10 mm was the diameter of macaque monkey fingertips**, whereas **adult human fingertips typically span 16–20 mm in diameter** (roughly **45–57 CSS px** in UX conversions), with secondary ergonomic guides also citing finger-pad contact spans of 10–14 mm.

Real-world device handling further shapes touch placement. In Steven Hoober's observational field study (2013 UXmatters; 1,333 public observations, 780 actively touching the screen), **49%** held smartphones one-handed (67% right thumb, 33% left thumb), **36%** cradled the phone in one hand while tapping with the other (72% thumb, 28% finger), and **15%** held it two-handed (90% portrait, 10% landscape); Hoober's 2017 follow-up clarified that while 75% touch the screen with a single thumb, people shift grips continuously every few seconds. Crucially, Hoober later pushed back against rigid "bottom-only" interpretations of his thumb-zone map: tapping accuracy peaks in the **center** of the display (supporting ~7 mm targets, matching Baymard's 7 mm × 7 mm minimum hit-area finding) and degrades toward the edges (9 mm) and corners (12 mm). Expanding a control from the **WCAG 2.2 SC 2.5.8** floor (24 × 24 CSS px = 576 px²) to Material's 48 × 48 dp (2,304 px²) quadruples hit area without requiring oversized painted icons, because transparent padding or borders can supply the touch buffer around a compact 16–24 px visual glyph. Even where compact desktop buttons remain under 24 px, WCAG 2.5.8 requires a 24 px diameter circle centered on the target's bounding box not to intersect any adjacent target or another undersized target's spacing circle (exempting inline prose links, unmodified browser controls, and same-page equivalents). On mobile screens, full-width lower-middle or sticky bottom action bars serve both right- and left-handed thumbs symmetrically—so long as destructive actions stay out of resting-thumb zones and sticky bars never obscure focused inputs.

```mermaid
---
config:
  xyChart:
    height: 220
    titlePadding: 6
    showDataLabelOutsideBar: true
---
xychart-beta horizontal
    title "Minimum pointer & touch target sizes (CSS px)"
    x-axis ["WCAG 2.5.8 (AA)", "WCAG 2.5.5 / Apple HIG", "Material Design"]
    y-axis 0 --> 60
    bar [24, 44, 48]
```

```mermaid
---
config:
  xyChart:
    height: 220
    titlePadding: 6
    showDataLabelOutsideBar: true
---
xychart-beta horizontal
    title "Smartphone holding postures (%, Hoober n = 780)"
    x-axis ["One-handed", "Cradled", "Two-handed"]
    y-axis 0 --> 60
    bar [49, 36, 15]
```

To adapt across mice, touchscreens, styluses, and hybrid laptops that switch inputs mid-session, query **input capabilities rather than viewport width** via CSS Media Queries Level 413. Use `@media (pointer: coarse)` to expand padding and hit footprints to ≥44–48 px while `@media (pointer: fine)` enables higher desktop density; wrap cosmetic hover visuals inside `@media (hover: hover)` to eliminate **sticky hover states** after mobile taps, while remembering MDN's caveat that certain Android devices (some Samsung models) falsely report (hover: hover)—reinforcing that essential controls must never live exclusively behind hover. For mixed mouse-and-touch devices (e.g., detachable tablets), evaluate `(any-hover: hover)` and `(any-pointer: fine)` so attached mice retain hover enhancements. Pair capability queries with disciplined CSS touch-action: set `touch-action: manipulation` on interactive targets to drop legacy 300 ms double-tap delays without breaking pinch-zoom, apply `touch-action: pan-y` with native `scroll-snap-type` on horizontal carousels so vertical page scrolling stays responsive, and restrict `touch-action: none` strictly to dedicated drag handles.

### Pointer Safety and Non-Dragging Parity (WCAG 2.1 and 2.2)

WCAG 2.1 and 2.2 establish concrete input-modality safeguards that benefit both users with motor disabilities (trackballs, head pointers, tremors, speech-emulated mice) and everyday users navigating on bumpy transit:

| WCAG Criterion & Level | Interaction Mandate | Required Web Implementation |
| :-- | :-- | :-- |
| **1.4.13 Content on Hover or Focus** (AA) | Hover/focus-triggered tooltips, hovercards, and submenus must stay under user control. | Make revealed content **Dismissible** (Escape without moving pointer/focus), **Hoverable** (pointer can enter it via a hover bridge), and **Persistent** until dismissed or exited; avoid native title tooltips. |
| **2.5.1 Pointer Gestures** (A) | Multipoint or directional path gestures cannot be the sole control path. | Pair pinch-to-zoom with +/− buttons, swipe-to-delete with a visible delete button/menu, and edge-swipe back with a standard Back button. |
| **2.5.2 Pointer Cancellation** (A) | Single-pointer interactions must allow accidental presses to be aborted or reversed. | Execute on up-event (click) so dragging off cancels; if down-event execution is essential, ensure up-event reversal or immediate Undo. |
| **2.5.7 Dragging Movements** (AA, WCAG 2.2) | Every author-built drag operation must have a **single-pointer non-dragging alternative**; keyboard parity alone does **not** satisfy SC 2.5.7. | Supply tap/click up-down reorder buttons on sortable lists, _"Move to column"_ menus on Kanban cards, click-on-track and numeric fields on sliders, and directional pan buttons on maps. |
| **2.5.8 Target Size (Minimum)** (AA, WCAG 2.2) & **2.5.5** (AAA) | Prevent adjacent target mis-taps for coarse pointers and motor tremors. | Enforce ≥24 × 24 CSS px (or non-intersecting 24 px spacing circles) everywhere; target 44–48 px for primary touch controls using transparent padding buffers. |
| **2.5.6 Concurrent Input Mechanisms** (AAA) | Users must be able to switch input modalities seamlessly mid-session. | Never disable mouse or keyboard event handlers solely because touch capability is detected. |

When drag-and-drop _is_ implemented alongside those single-pointer and keyboard alternatives, bind pointer capture with `setPointerCapture(event.`pointerId`)` on `pointerdown`, track only the initiating `pointerId` so stray palm/thumb touches cannot hijack the drag, wait roughly 4 px before entering dragging visuals so plain clicks do not jitter, determine drop order from static layout midpoints rather than painted `elementFromPoint()` during sibling animations, and let Escape cancel cleanly and animate the item back to its original slot.

### Keyboard Navigation, Focus Architecture, and Semantic HTML

Keyboard and screen-reader parity begins with the **First Rule of ARIA**: _always prefer native HTML elements (`<button>`, `<a href>`, `<input>`, `<select>`, `<dialog>`, `<details>`/`<summary>`) over custom ARIA widgets_. Native controls ship with accessibility-tree semantics, high-contrast support, tab participation, and exact key-activation timing out of the box—whereas one industry audit cited in accessibility engineering guidance (MERJ) measured roughly a 55% failure rate on custom div-as-button widgets. Specifically, native `<button>` elements fire on Enter (`keydown`) and Space (`keyup`—letting users hold Space, reconsider, and move focus off before releasing to cancel), while native `<a href>` elements fire on Enter alone (Space scrolls the viewport).

Inside composite widgets holding multiple controls (menus, tablists, toolbars, radio groups, grids, trees), the **WAI-ARIA Authoring Practices Guide (APG)** mandates **one tab stop per widget**: Tab and Shift+Tab step between widgets in natural visual reading order (never assign positive `tabindex > 0`), while **arrow keys** (plus Home/End) navigate inside the widget. Manage internal focus via **roving tabindex** (preferred for menus, tabs, and toolbars—setting `tabindex="0"` solely on the active child and -1 on siblings so .focus() automatically scrolls the active item into view) or **`aria-activedescendant`** (used on comboboxes and virtualized grids where DOM focus stays on the container). Arrow navigation should automatically move selection _only_ when updates are instantaneous and already present in the DOM; whenever selection triggers a network call or reload, require manual activation with Enter or Space. Any control supporting a custom right-click menu must also be focusable and open that menu on **Shift+F10** (and the hardware Context Menu key).

Finally, treat focus visibility and focus restoration as non-negotiable architecture. Delete every blanket `:focus { outline: none; }` rule and style keyboard focus with **`:focus-visible`** so pointer clicks stay visually quiet while keyboard users get unmistakable orientation. Aim for the **WCAG 2.4.13 Focus Appearance (AAA)** benchmark—at least a **2 CSS px perimeter** achieving **≥3:1 contrast change** (a two-layer inner/outer ring remains legible over any light, dark, or photographic surface)—and add `scroll-margin` so sticky headers, cookie banners, and bottom bars never hide the focused element (**WCAG 2.4.11 Focus Not Obscured, Level AA**). Enforce **focus persistence** on every DOM mutation: closing a modal or popover restores focus to its trigger, and deleting a focused list row moves focus to the next/previous sibling or parent list heading rather than dropping focus back to `<body>`.

## Part II — The AI Roleplay Layer: Zones, Streaming, Iteration, and Game Feel

Part I describes the universal contract every web app owes its users. AI roleplay (AI RP) apps live under that contract plus a second, genre-specific one: the interface must simultaneously carry long-form fictional immersion _and_ give the player fine-grained control over a probabilistic language model, its context window, its memory, and branching continuations. Neither conventional web apps, generative-assistant chats, nor narrative games face that structural conflict alone. The resolution used throughout this part is a strict three-zone architecture with a clear rulebook per zone.

### 1. Three zones, three rulebooks

**The Stage (IC)** is the centered story column: running prose, character portraits, scene mood. **Narrative-game UX** rules here — Inkle's two pillars for text UX (_focus_: eliminate visual noise so the player forgets the interface; _pacing_: rhythmic delivery of text, choices, and scene shifts), visual economy (restraint lets typography and portraits carry atmosphere), and Ren'Py-style transition grammar. **The Control Room (OOC)** is the collapsible side panel or dedicated views for lorebooks, character sheets, memory, and model parameters. **Web-application UX** rules here: determinism, state persistence, URL history, focus order, Jakob's Law, POLA, ISO 9241-110, and productive (fast, tight, out-of-the-way) motion. **The Boundary Zone** — the docked composer with its IC/OOC mode switch, Send/Stop button, suggestion chips, and per-message iteration controls — runs **generative-AI UX**: Microsoft's 18 Human-AI Interaction guidelines (set realistic expectations; make correction frictionless; explain why the system answered; keep memory legible and editable; expose global controls) and the pattern catalogs of _The Shape of AI_ (Wayfinders, Prompt Actions, Tuners, Governors, Trust Builders).

When rulebooks collide, priority is fixed: **(1) accessibility and user control beat aesthetics** (never uninterruptible motion, unreadable contrast, or lost work); **(2) cognitive ergonomics and reading calm** govern anything read for more than a few seconds; **(3) deterministic web convention** governs all OOC tools and data manipulation; **(4) expressive game feel** is reserved for rare narrative shifts and tactile key moments in the Stage. Two canonical conflicts: atmosphere vs. readability (ergonomics/WCAG always hold a veto — e.g. background imagery behind text must be dimmed with a contrast plate), and drama vs. working speed (in the Control Room the user is in editing mode; the smallest bounce animation reads as delay).

```mermaid
flowchart LR
    STAGE["<b>The Stage · IC</b><div style='margin-top:6px'><i>Paradigm:</i> Narrative-game UX</div><div><i>Motion:</i> Expressive, rare shifts</div><div><i>Rule:</i> Readability beats mood</div>"]
    BOUNDARY["<b>Boundary Zone · Mediator</b><div style='margin-top:6px'><i>Paradigm:</i> Generative-AI UX</div><div><i>Motion:</i> Tactile + spring swipes</div><div><i>Rule:</i> Abort &amp; IC/OOC stay visible</div>"]
    CONTROL["<b>Control Room · OOC</b><div style='margin-top:6px'><i>Paradigm:</i> Web-application UX</div><div><i>Motion:</i> Productive (0–240 ms)</div><div><i>Rule:</i> Speed &amp; safety beat drama</div>"]

    STAGE <-->|"Story &amp; pacing"| BOUNDARY
    BOUNDARY <-->|"Context &amp; memory"| CONTROL

    classDef stage fill:#2b2030,stroke:#db85c0,color:#e6edf3
    classDef boundary fill:#1b282b,stroke:#6edbd9,color:#e6edf3
    classDef control fill:#1e2630,stroke:#7eabdd,color:#e6edf3
    class STAGE stage
    class BOUNDARY boundary
    class CONTROL control
```

The three failure attractors mark the design space: pure chat platforms (zero entry barrier, little control over context/memory/turning points), power-user cockpits such as SillyTavern (total control, but configuration constantly displaces the story), and visual novels (superb typographic rhythm and transitions, but deterministic scripts with no generative co-authoring tools like regeneration or inline AI-prose editing).

### 2. Reading ergonomics for long sessions

AI RP sessions run 30 minutes to hours, with stories of hundreds to over a thousand messages. Standard chat UIs produce 100–180-character lines on laptop/external screens, forcing long, error-prone **return sweeps**. Converging evidence from classic typography (Ruder, Bringhurst), Baymard testing, and WCAG 2.2 SC 1.4.8 (AAA ceiling: 80 characters) puts the comfort zone at **50–75 characters per line on desktop** (centered ~60–66) and **30–50 on portrait phones**. The nuance: practiced readers sometimes skim 100-character lines as fast as narrow columns, but for deep fiction reading — and especially for dyslexic readers, where 45–65 characters reduces line-loss — a bounded reading column is decisive. This is the insight behind _Disco Elysium_ replacing its wide bottom pane with a narrow vertical dialogue column.

Implementation notes that matter:

- Set line width on the **prose elements**, not the whole chat container (`max-width: clamp(45ch, 90vw, 65ch)`), so wider scenes/maps/tables are not crushed. Because `1ch` is the width of "0" — usually wider than an average lowercase letter in proportional fonts — a 65ch column often holds 75–80 real characters; calibrate by counting characters in the chosen font (often down to 58–60ch).
- Scale leading with width: **1.5–1.6** at 55–65 characters, **1.6–1.7** wider. WCAG 1.4.12 (AA) requires the layout to survive 1.5× line height, 2.0× paragraph spacing, 0.12em letter and 0.16em word spacing without loss.
- Never set body or input text below **16px/1rem**; 17–19px is often more comfortable for long-form fiction on desktop, and 16px on `<input>`/`<textarea>` prevents iOS Safari's forced focus zoom.
- Polarity: controlled experiments (Piepenbrock et al.) found dark-on-light gives higher acuity and proofreading accuracy, especially at small sizes, because brighter luminance constricts the pupil. In dark mode the pupil widens, and with the 30–50% of adults who have some astigmatism this produces **halation** — light letters on pure black appear to glow and smear. Direct fatigue studies often find no significant dark/light difference, so the recommendation rests on optics rather than clinical trials. Practical synthesis: avoid pure `#000`/`#FFF` (21:1); use a softened dark-gray base (`#121212`–`#1E1E1E`) with off-white text (`#D4D4D4`–`#E0E0E0`, ≈10:1); offer at least three considered reading themes (softened dark, warm light "paper/sepia", high-contrast); never use font weights under 400 for UI/reading text (thin strokes collapse on dark grounds — stick to 400/500 body and 600/700 UI weights); render dialogue, narration, and inner thought with real italics and typographic quotes instead of raw asterisks; and verify every character-name/tint color deterministically against WCAG luminance (≥4.5:1 for normal text) — human color perception deceives (green's relative luminance 0.7152 vs. blue's 0.0722 means a green button needs far darker HSL lightness than a blue one for equal contrast on white).

### 3. Latency masking, streaming, and auto-scroll

A language model cannot finish a scene within the 400ms Doherty threshold, so the thresholds apply to _acknowledgment and delivery rhythm_, not completion time. A well-built AI RP client masks latency in five sequential steps:

1. **Immediate acknowledgment (<100ms) via optimistic UI.** The player's message enters the story flow locally within one frame (~16ms) with direct button response and a cleared composer while the network call runs in the background. On failure, roll back gently with a clear error and one-click retry — **never delete text the user typed**.
2. **Honest processing state before the first token (100–1000ms).** While the model reads context or searches vector memory/lorebooks, show a discreet diegetic indicator (e.g. "Lyra is thinking…", a calm breathing pulse at the character name). With reasoning models, the hidden thought block is automatically separated from the prose and collapsed into a single expandable status line, so reasoning text never pollutes the fiction.
3. **Streaming that turns waiting into reading.** Token-by-token delivery converts latency into reading time. Where cloud APIs deliver bursty chunks, client/server buffering via `requestAnimationFrame` ("smoothStream") evens the rhythm to a pleasant reading pace — without artificially delaying fast models beyond the user's own reading speed.
4. **A real, immediate Stop button.** For the whole generation, Send transforms in place (no layout shift) into a clearly reachable **Stop** button that aborts _both_ the client's display stream and the server-side API call (AbortController), so the player neither pays for unused tokens nor is blocked from immediately editing/regenerating the partial text.
5. **Stick-to-bottom auto-scroll with instant detach.** The rule is unconditional: while the user is at the bottom (within a tight tolerance) the view follows the stream; the instant the user scrolls up — wheel, trackpad, or finger — auto-scroll **detaches completely** and re-engages only when the user scrolls back down manually or presses a floating "Jump to bottom" button. Scroll warfare (every token yanking the scrollbar down) is one of the most irritating defects in streaming AI UIs.

```mermaid
sequenceDiagram
    actor Player
    box rgba(126, 171, 221, 0.05) Client UI
        participant Composer as Boundary Composer
        participant Stage as Stage (role=log)
    end
    participant API as LLM Stream

    Player->>Composer: Click Send
    Composer->>Stage: Optimistic echo (<16 ms)
    Composer->>Composer: Swap Send → Stop in place
    Composer->>API: Dispatch request + context
    Stage-->>Player: Breathing pulse (100–1000 ms)

    rect rgba(126, 171, 221, 0.07)
        loop Token chunks
            API-->>Stage: SSE chunk → rAF smoothStream
            alt User at bottom
                rect rgba(110, 219, 217, 0.08)
                    Stage-->>Player: Stick-to-bottom scroll
                end
            else User scrolls up
                rect rgba(229, 201, 110, 0.08)
                    Stage-->>Player: Detach scroll + Jump button
                end
            end
        end
    end

    alt Player clicks Stop
        rect rgba(232, 120, 138, 0.10)
            Player->>Composer: Click Stop
            Composer->>API: AbortController.abort()
            Composer-->>Player: Keep partial text editable
        end
    else Stream completes
        rect rgba(110, 219, 217, 0.08)
            API-->>Stage: Done → clean semantic HTML
            Composer->>Composer: Restore Send button
        end
    end
```

### 4. Non-destructive iteration: editing, swipes, branching, IC/OOC, suggestions

NN/g observed two costly compensation behaviors when chat UIs lack direct editing: _accordion editing_ (re-sending prompts repeatedly to fix a detail) and _apple picking_ (copying text out to an external editor). In AI RP the need is stronger still: every uncorrected AI reply becomes part of the next context and long-term memory, so a single character break or repeated cliché is quickly learned as behavior. The modern loop rests on five patterns:

- **Direct inline editing** of both user and AI messages in place, complemented by Continue (let the character develop the reply further) and mark-to-rewrite (inpainting/inline actions).
- **Swipes and variant histories** replace destructive rewriting with a browsable response sequence (< 2/4 >). On touch, horizontal swipe is supported but always paired with visible ‹ › buttons. Swiping on _earlier_ messages needs care: changing a variant several turns back must preserve following messages on their original branch and open/create the corresponding side branch, never silently crush continuity.
- **Branching with a visual timeline.** Pure inline switchers move the memory burden onto the user, who after three or four parallel tracks no longer recalls which branch led where. Robust implementations (inspired by Loom-style tools and branching scene trees) combine a clean linear thread with discreet branch markers in normal view, plus a **visual tree view** on demand: each branch carries a short automatic or editable label, shows exactly where it split, and allows jumping or reusing selected messages as context.
- **IC/OOC mode-error elimination.** Per Raskin, any state outside the user's locus of attention is a mode-error source — e.g. sending a stage direction ("make her more suspicious") as spoken dialogue in the Stage. Two linked safeguards: a structured mode switch _inside the composer at the focus point_ (cf. AI Dungeon's Do/Say/Story/Guide) that instantly changes frame color, icon, placeholder ("Whisper a direction to the game master…") and button label ("Send direction"); and a **spring-loaded one-shot mode** (auto-return) — since OOC notes are usually brief corrections mid-scene, the composer bounces back to IC automatically after an OOC whisper is sent (via shortcut or prefix like `((` or `/ooc`), unless the player explicitly locks a longer OOC mode.
- **Context-aware suggestion chips** (Wayfinders/Nudges) cure blank-field paralysis; studies on conversational UIs show preselected options lower the writing threshold and aid discovery, provided free text always stays equal. Starter suggestions withdraw once the scene is running; in-session suggestions (Kindroid's "Suggest message", SillyTavern's Pathweaver proposing turns from the last 1–20 messages) are summoned on demand or kept collapsible so they never steal reading surface.

### 5. Progressive disclosure done right: escaping the "SillyTavern trap"

Advanced AI RP carries irreducible intrinsic load (Sweller): character sheets, personas, keyword-triggered lorebooks, layered memory (short-term context, summaries, cascading memory, vector search, Author's Note), group roleplay, and sampler parameters. The trap is not depth but **extraneous load**: cryptic unlabeled top icons, expanders nested inside expanders, opaque settings whose effect on the next reply stays invisible. With working memory at ~4 variable chunks (Cowan's revision of Miller), novices overload before the story starts. The corrective is not burial either: Liu et al. (CHI 2020) showed Hick's Law is routinely misapplied to visual search — in well-ordered menus, flat recognition beats deep hierarchies hidden under vague tabs like "Advanced". Nielsen's progressive disclosure done right splits primary from secondary with strong information scent. The calibrated three-level distribution:

| Level | Purpose & frequency | Visible controls | Anti-overload principle |
| --- | --- | --- | --- |
| **Level 1: The Stage (default view)** | Play, read, react (~90% of time) | Story flow, character identity/portraits, IC/OOC composer, one discreet context pill ("2 lore cards active · 68% context") | Zero technical controls in the line of sight; Tesler's law absorbed by smart genre-specific defaults. |
| **Level 2: Director Panel (1 click / collapsible side panel)** | Steer the running scene, memory, cast (a few times/session) | Editable Scene Summary / Key Memories, Response Directive / Author's Note, Character Sheet & Persona, quick lorebook search, style presets (Flairs), group participants | Dockable side panel on desktop (read chat and update memory simultaneously); dismissible bottom sheet on mobile. Concrete field examples prevent misuse (condition vs. instruction in directives). |
| **Level 3: Advanced Control Room (dedicated view with search)** | Tune the model, debug context, migrate data (rare / power users) | Color-coded **Context Viewer** (exact token split across lore cards, memory, history) plus a visible memory-boundary line in chat, model choice, Temperature/Dynamism in plain language, regex scripts, portable import/export (PNG cards / CharX) | Always with real-time search over setting names and descriptions, plus transparent context inspection that builds productive understanding (germane load). |

### 6. Reversibility matched to blast radius

Players constantly perform editing actions that delete or replace text — discard a reply, delete a mistyped post, rewind a scene, clear a branch. Globbing every action in an "Are you sure?" dialog defeats itself through habituation (Part I §4 has the evidence). Match friction to **blast radius** (GitHub Primer, Apple HIG, NN/g):

- **Small, reversible actions** (delete one message, remove a lore card, archive a branch): no dialog. Soft-delete immediately with a clear **Undo** — but never as an auto-dismissing 3–5s toast holding the only Undo (WCAG 2.2.1 Level A, plus reading/keyboard/focus order 1.3.2/2.1.1/2.4.3). Use an **inline restore row** where the message lay ("Message deleted — Undo", persistent until next turn or manual dismiss), or a persistent Undo banner paired with a Trash/Version History.
- **Medium actions** ("Rewind to here" across turns): the strongest design eliminates destructiveness — automatically save the trimmed continuation as a side branch ("Rewound 12 messages — saved as side branch"). If the architecture truly deletes, require a specific `role="alertdialog"` naming the exact count, verb-based buttons ("Keep all" / "Rewind 12 messages", never Yes/No/OK), and initial focus never on the destructive button.
- **Catastrophic, irreversible actions** (delete a whole campaign, character library, account): isolated **Danger Zone** far from everyday buttons; GOV.UK two-step model (neutral first step, red warning only at final confirmation); break habituation with non-standard confirmation such as **type-to-confirm** (typing the campaign/character name) — _type_ and _swipe_ attractors proved most habituation-resistant in Bravo-Lillo et al.'s studies.

### 7. Productive vs. expressive motion, springs vs. tweens, and the frequency budget

Motion is a functional sign system communicating causality, spatial continuity, and emotional temperature. IBM Carbon's split — echoed by Material 3 Expressive's Standard vs. Expressive schemes and Effects vs. Spatial springs — maps onto the zones. **Control Room = Productive Motion** (Carbon tokens: fast-01 70ms for buttons/switches, fast-02 110ms for quick fades, moderate-01 150ms for small expansions, moderate-02 240ms for side panels/notifications; productive curves `cubic-bezier(0.2, 0, 0.38, 0.9)` on-screen, `(0, 0, 0.38, 0.9)` entrance, `(0.2, 0, 1, 0.9)` exit; critically damped Effects springs ζ = 1.0 for color/opacity). **Stage = Expressive Motion, sparingly** (Carbon slow-01 400ms / slow-02 700ms for scene changes, chapter starts, dice outcomes, dramatic portrait entrances; Spatial springs may overshoot lightly, ζ = 0.60–0.80). The costliest AI RP mistake is expressive spillover into everyday tools: a settings panel that bounces in or a 450ms quick menu amuses on day one and exhausts by week two.

**Spring physics vs. easing curves** is decided by grabability. Apple's rule (WWDC 2018, _Designing Fluid Interfaces_): **use springs for anything the user can grab, drag, swipe, or interrupt mid-motion.** A fixed CSS transition cannot inherit finger velocity on release, and grabbing a panel mid-close produces a jarring snap. A physical spring is defined by stiffness k, damping ratio ζ, and mass m (normally 1); it redirects seamlessly from its current presentation value with velocity handoff, and fast-swipe landing points are computed by Apple's exponential **motion projection** rather than snapping to the nearest edge. Springs need not bounce: critically damped (ζ = 1.0, bounce: 0) keeps full interruptibility with zero overshoot; underdamped overshoot (ζ ≈ 0.6–0.8) belongs only to spatial gestures with their own momentum — never to color/opacity, where overshoot creates distracting light shifts.

For deterministic, non-gesture microstates (hover, color shifts, small popovers, modals), tailored `cubic-bezier()` curves are simpler and lighter. Four rules keep them tight: **never ease-in** user-initiated entrances (a sluggish start makes a 250ms panel feel slower than ease-out; use strong ease-out like `cubic-bezier(0.22, 1, 0.36, 1)` for entrances, ease-in-out for on-screen moves, and exits ~25% faster than entrances); **never start from `scale(0)`** — start at `scale(0.92–0.96)` with `opacity: 0` and `transform-origin` anchored to the trigger (centered modals are the only exception); and govern everything by a **frequency-based animation budget**: actions taken **100+ times/day** (shortcuts, Cmd+K palette, focus changes) get **0ms** (Raycast-style instantaneity reads as highest quality); **tens/day** (hover, presses, swipe steps) get at most 70–160ms; **sporadic surfaces** (modals, panels, toasts) 200–300ms (up to 350–400ms for large drawers); only **rare narrative shifts** may spend the 400–700ms delight budget.

```mermaid
flowchart LR
    START["<b>UI Motion Event</b>"]
    GRAB{"Grab, drag, or<br/>interruptible?"}

    SPRING["<b>Physics Spring</b><div style='margin-top:6px'>Velocity handoff +</div><div>motion projection</div>"]
    SPATIAL["<b>Spatial Gesture</b><div style='margin-top:6px'>Swipe cards, dice</div><div>ζ = 0.60–0.80</div>"]
    CRIT["<b>Critically Damped</b><div style='margin-top:6px'>Sheets, state shifts</div><div>ζ = 1.0 (no bounce)</div>"]

    CURVE["<b>CSS cubic-bezier()</b><div style='margin-top:6px'>Ease-out in, exit</div><div>~25% faster, no scale(0)</div>"]
    PROD["<b>Control Room · Productive</b><div style='margin-top:6px'>100+/day → 0 ms</div><div>Tools → 70–240 ms</div>"]
    EXPR["<b>Stage · Expressive</b><div style='margin-top:6px'>Scene &amp; mood shifts</div><div>400–700 ms (rare)</div>"]

    START --> GRAB
    GRAB -->|"Yes"| SPRING
    GRAB -->|"No"| CURVE
    SPRING --> SPATIAL
    SPRING --> CRIT
    CURVE --> PROD
    CURVE --> EXPR

    classDef spring fill:#1b282b,stroke:#6edbd9,color:#e6edf3
    classDef prod fill:#1e2630,stroke:#7eabdd,color:#e6edf3
    classDef expr fill:#2b2030,stroke:#db85c0,color:#e6edf3
    class SPRING,SPATIAL,CRIT spring
    class CURVE,PROD prod
    class EXPR expr
```

### 8. Tactile feel: press response, haptics, and audio cues

Game Feel (Swink) is the kinesthetic sense of manipulating virtual objects inside a tight response loop; coordinated micro-feedback ("juice", Jonasson & Purho) makes identical mechanics feel alive. In AI RP that juice must be tightly leashed: specify every microinteraction with Saffer's four-part model (Trigger, Rules, Feedback, Loops & Modes), staged strictly to the active component so surrounding prose stays still.

- **Press response & pseudo-haptics:** the visual press reaction enters **on pointerdown / :active within 100–150ms**, never on release — a slight scale-down (`transform: scale(0.97)`, 100–150ms ease-out) plus a subtle state layer (e.g. Material 3's 10% press tonal overlay) creates physical **visual haptics** even without a vibration motor. The _command itself_ always executes on **pointerup/click** (WCAG 2.5.2), so a mis-press can be aborted by sliding off before release.
- **Web haptics are fragmented:** Android Chrome supports `navigator.vibrate()` only when the document is visible and the device is not silenced; iOS Safari supports neither in browser nor installed PWA — though since iOS 18, WebKit fires a light Taptic pulse on the non-standard `<input type="checkbox" switch>` element, enabling the documented workaround of programmatically clicking its `<label>` during a user gesture. Restraint matters more than technique: Character.AI shipped its typing-haptics beta with an immediate on/off toggle, and audio/haptics guides uniformly warn that overuse dilutes and strains. Restrict haptics — always with its own off-switch — to **discrete breakpoints**: message sent, swipe-card commit threshold crossed, dice roll in RPG mode, deletion finally confirmed.
- **Audio cues:** silence is the default, like negative space in graphic design. Never play uncontrolled sound: explicit mute/volume controls always (WCAG 1.4.2), and never couple the sound setting to `prefers-reduced-motion` (independent sensory needs). When the user opts in — ideally with separate sliders for UI sounds, Mood/Music, and Voice/TTS (Ren'Py convention) — pre-decode buffers in an AudioContext, unlock on first user gesture, and always `resume()` when an iOS tab returns from background. Fundamental tones belong in **400Hz–4kHz** (phone speakers barely reproduce below 200–300Hz; above 5kHz turns shrill); tactile buttons get short **atonal foley transients** (50–120ms, soft attack, short decay), larger shifts simple **tonal contours** (rising for arrival, falling for closure, resolving to root/fifth). Repeated sounds draw from **round-robin pools** or ±1–3% pitch/timbre variation so they never feel mechanical, and no sound ever carries information without a visual counterpart.

### 9. Readable streaming without flicker or layout shift

Naively re-parsing the whole reply as Markdown on every SSE packet causes rising CPU per paragraph, **syntax flicker** (an unfinished `*she whispers` blinking before the line jumps to italics), and broken text selection when the player marks a paragraph mid-stream. Production-grade streaming (Streamdown, markdown_kit, block-memoized renderers) solves it in four steps: **(1) Block splitting + memoization** — split incoming text into finished Markdown blocks with a fast lexer and memoize each completed block so only the last, actively growing paragraph re-renders; during token bursts, queue updates via `startTransition` so the UI never freezes and Stop stays instantly clickable. **(2) Stream-safe syntax sanitation** — hold back or auto-complete unfinished inline markers (`*`, `**`, links, code fences) in the tail of the active paragraph until they close or the stream ends, eliminating raw-character blinking and involuntary line jumps. **(3) Gentle word-by-word fading without vertical motion** — fade new words with pure CSS opacity, **150ms ease-out**; for very fast models sending whole phrases per packet, a whisper of **blurIn** (`opacity: 0; filter: blur(2px)` → sharp over 200–250ms) smooths batch arrivals better than opacity alone (background-independent `mask-image` fades also work for preview/rolling-text edges). Avoid vertical sliding (`translateY`/slideUp) on running prose — constantly rising lines disturb the eye during long reads. **(4) Zero residual DOM overhead** — when the stream ends, dismantle all temporary word-`<span>` nodes so the finished message is clean, lightweight, selectable semantic HTML; always sanitize model-generated HTML (e.g. rehype-sanitize): user-influenced AI output is a trust boundary against DOM injection.

```mermaid
flowchart LR
    SSE["<b>SSE Token<br/>Stream</b>"]
    LEX["<b>Block Lexer &amp;<br/>Memoization</b><div style='margin-top:6px'>Freeze finished blocks;</div><div>re-parse active tail only</div>"]
    SAN["<b>Tail Syntax<br/>Sanitizer</b><div style='margin-top:6px'>Buffer unclosed *, **,</div><div>links &amp; code fences</div>"]

    VIS["<b>Stage DOM · Visual</b><div style='margin-top:6px'>role=log, aria-busy=true</div><div>150 ms opacity fade</div><div>Strip spans on finish</div>"]
    A11Y["<b>Hidden Live Region</b><div style='margin-top:6px'>role=status, aria-live=polite</div><div>Silent during stream</div><div>1 notice on completion</div>"]

    SSE --> LEX --> SAN
    SAN -->|"Per frame"| VIS
    SAN -.->|"On stream end"| A11Y

    classDef pipe fill:#1e2630,stroke:#7eabdd,color:#e6edf3
    classDef a11y fill:#262033,stroke:#b78ee6,color:#e6edf3
    class LEX,SAN,VIS pipe
    class A11Y a11y
```

### 10. Scene, portrait, card, panel, and thread transitions

- **Scene/mood shifts** follow Ren'Py's proven grammar: location change or new chapter gets a soft **cross-dissolve (450–500ms ease-out)** on the background layer, or a **fade via dark tone (350ms out, brief pause, 400ms in)**; mood shifts (dusk, tension, warmth) use a translucent tint layer animating opacity over 500–700ms plus soft CSS variables — never animated `backdrop-filter: blur()`.
- **Portrait expression changes** (neutral → smiling, via classifier or LLM tag) cross-dissolve over **200–300ms** (opacity, critically damped Effects spring or ease-out), per Ren'Py's `config.say_attribute_transition`. In group chat, Prome's **Focus Mode** pattern lifts the active speaker to full sharpness while quiet characters dim softly, so the player sees who holds the floor without reading every nameplate.
- **Swipe cards for answer variants** need 1:1 pointer tracking (Pointer Events + `setPointerCapture`) with subtle elastic resistance at the generation boundary; past a commit threshold (**~35% of card/screen width**) or sufficient flick velocity, the variant completes with velocity handed to the spring (ζ ≈ 0.80, k ≈ 380); otherwise it swings gently home.
- **Side panels/drawers** slide in on desktop over 240–280ms with the iOS/Vaul curve `cubic-bezier(0.32, 0.72, 0, 1)`, closing ~25% faster (180–200ms). Mobile bottom sheets are driven by interruptible spring physics protected by a **~100ms scroll-to-drag delay** so list momentum inside a lorebook cannot accidentally close the panel.
- **Overlays** use the right native primitive: `<dialog>.showModal()` when the background must go inert and focus must trap (confirmations, short forms); `popover="auto"` when the user should light-dismiss without locking the story. **Conversation-tree view** pans/zooms with GPU-accelerated `translate3d() scale()`, and switching between tree view and active branch benefits from the View Transitions API.

### 11. GPU budget and modern web platform primitives

For a sustained **60–120fps** (16.7ms / 8.3ms per frame) even while streaming on mid-range phones, all motion stays inside a strict technical budget: animate only **GPU-composited properties** (transform, opacity, and where needed clip-path) — never width, height, top, left, margin, or padding, which force global layout recalculation (layout thrashing, high INP). The `grid-template-rows: 0fr → 1fr` trick is a clean exception for collapsible Control Room panels, while **animated `backdrop-filter: blur()` should always be avoided** (continuous background blur over scrolling surfaces causes severe frame drops on mobile GPUs). In long campaigns with hundreds of messages, isolate off-screen blocks with virtualization or `content-visibility: auto` + `contain-intrinsic-size` so the browser does not re-layout the entire history per token.

**View Transitions API** (status late 2026) can morph a character card into the Stage or switch between linear chat and conversation tree on the compositor thread without heavy JS. Same-document transitions (`document.startViewTransition()`) are supported across all three engines (Chromium 111+, Safari 18+, Firefox 144+); cross-document (`@view-transition { navigation: auto; }`) works in Chromium 126+ and Safari 18.2+ but remains incomplete in Firefox — treat the API as progressive enhancement, feature-detect `document.startViewTransition`, and note two AI RP traps: the API **does not automatically respect `prefers-reduced-motion`** (disable/shorten it explicitly in CSS), and every active `view-transition-name` must be unique document-wide or the transition is cancelled. Likewise `@starting-style` and `transition-behavior: allow-discrete` can progressively enhance `<dialog>`/popover entry and exit from `display: none` (with limited legacy-engine support), while the CSS `linear()` easing function (Baseline Dec 2023) suffices for simple non-interruptible spring approximations but never replaces a real JS spring engine for drag/swipe gestures.

### 12. Mobile parity: touch targets, virtual keyboard, gestures, Back

Much AI RP happens on phones — exactly where desktop-first clients fail with cramped buttons, buried settings, and colliding browser gestures. Fitts's Law loses its free infinite-depth edges on glass (the finger slides off; accuracy degrades at edges and corners). Anthropometry (MIT Touch Lab): adult finger pads measure **10–14mm**, fingertips **16–20mm** (~45–57 CSS px) — note Part I's correction of the common 8–10mm misquote (macaque data). Hoober's field observations (780 active touchers of 1,333 observed, 2013; grips shift constantly, mirrored for a third of one-handed users) show accuracy peaks at screen **center** (~7mm targets suffice there; 9mm at edges, 12mm at corners). Floors: **WCAG 2.2 SC 2.5.8 ≥24×24 CSS px** with non-intersecting spacing circles (AA); **Apple HIG / WCAG 2.5.5 ≥44px**; **Material 48dp (~9mm)**. Adapt sizes with **capability queries** (`@media (pointer: coarse)`), not width breakpoints; give every message button, swipe arrow, and menu trigger ≥44 CSS px (48px for primary controls) with ≥8px gaps — a visually slight 16–20px icon extends its hit area with transparent padding. Anchor the composer symmetrically at the bottom, keep destructive controls (Delete, Rewind) out of resting-thumb zones, and add `env(safe-area-inset-*)` margins at screen corners.

**The virtual keyboard** is the most common mobile AI-web crash: it covers the composer or shoves the story off-screen. `100dvh` alone does not fix it — under default `interactive-widget=resizes-visual`, iOS Safari shrinks only the _visual_ viewport while layout viewport/`100dvh` stay put, and iOS does not consistently support `interactive-widget=resizes-content`. The reliable recipe combines `interactive-widget=resizes-content` in the viewport meta (progressive enhancement on Android/Chromium) with a `requestAnimationFrame`-throttled `window.visualViewport` listener (resize + scroll) computing real keyboard overlap (`layoutHeight − visualViewport.height − visualViewport.offsetTop`) and lifting the composer + growing chat bottom padding in the same frame. Never block iOS input zoom with `maximum-scale=1` / `user-scalable=no` (violates WCAG 1.4.4, blocks Android zoom); instead guarantee `font-size: 16px` on every `<textarea>`, `<input>`, `<select>`.

```mermaid
flowchart LR
    KB["<b>Keyboard Opens</b><div style='margin-top:6px'><i>Android:</i> resizes-content</div><div><i>iOS Safari:</i> visualViewport shrinks</div><div><i>Trap:</i> 100dvh stays fixed</div>"]
    CALC["<b>rAF Viewport Listener</b><div style='margin-top:6px'><i>Events:</i> resize + scroll</div><div><i>Inset:</i> layoutH − vvH − offsetTop</div><div><i>Guard:</i> 16 px inputs (no zoom)</div>"]
    UI["<b>Same-Frame Layout Sync</b><div style='margin-top:6px'><i>Composer:</i> lift by inset</div><div><i>Stage:</i> grow bottom padding</div><div><i>Scroll:</i> re-pin only if at bottom</div>"]

    KB --> CALC --> UI

    classDef warn fill:#2b271e,stroke:#e5c96e,color:#e6edf3
    classDef pipe fill:#1e2630,stroke:#7eabdd,color:#e6edf3
    classDef safe fill:#1b282b,stroke:#6edbd9,color:#e6edf3
    class KB warn
    class CALC pipe
    class UI safe
```

Gesture hygiene: `overscroll-behavior-y: contain` on the chat container so scrolling up through history never triggers pull-to-refresh mid-scene; `touch-action: manipulation` on buttons (kills double-tap zoom delay), `touch-action: pan-y` on swipeable answer cards — never `touch-action: none` or page-wide horizontal swipe listeners that break vertical scroll, iOS edge-back-swipe, or Android Predictive Back. Per Baymard's Back-button research, users perceive overlays covering >70% of the screen (fullscreen lorebook/editor on mobile) as a new page and instinctively press Back to close them: sync large panels with `history.pushState()` so Back closes the panel instead of ejecting the player. And per WCAG 2.5.7/2.5.1, every swipe/drag gesture (variant switch, panel pull, lore-card sort, parameter slider) needs a full single-click alternative: ‹ › arrows, visible panel buttons, up/down reorder buttons, clickable slider track with numeric field.

### 13. The end of hover-only: keyboard parity and pointer semantics in AI RP

Hiding message actions (Edit, Copy, Branch, Delete) until the mouse hovers fails touch and keyboard outright, and is fragile even behind media queries (some Android devices falsely report `hover: hover`). Replace invisible hover controls with **progressive emphasis**: a discreet permanent toolbar on the **latest** message (where most swipes/edits happen) and a low-key but always-visible ⋯ button on older messages whose contrast rises on `:hover` and `:focus-within`. Decorative hover effects are always wrapped in `@media (hover: hover) and (pointer: fine)`; anything revealed on hover (token/lore tooltips) must also open on `:focus-visible` and satisfy WCAG 1.4.13 (hoverable, Escape-dismissible, persistent). Control Room cascading menus use a safe triangle (Amazon/React Aria) or 300–500ms hover delay — a direct consequence of the Accot-Zhai Steering Law.

Four parity rules for keyboard/input/pointer in long-form roleplay:

1. **Configurable Enter handling + IME protection.** Enter always inserts a newline on mobile/touch (no modifiers exist). On desktop offer an explicit choice: _Chat mode_ (Enter sends, Shift+Enter newline) vs. _Author mode_ (Enter newline, Ctrl/Cmd+Enter sends), always labeled platform-correctly (Ctrl+Enter on Windows/Linux, ⌘+Enter on macOS — never ambiguous ^+Enter). Guard every send path with `!event.isComposing` so IME composition never ships half-typed characters.
2. **Shortcuts respect WCAG 2.1.4 and European layouts.** Single-letter shortcuts (R regenerate, E edit, ←/→ swipe) must be turn-offable, remappable, or scoped to the focused component so they never collide with voice control or screen-reader browse modes (H/K/L/T in NVDA/JAWS). Never use Ctrl+Alt combos without `!e.altKey` awareness — AltGr on Swedish/European Windows reports `ctrlKey && altKey` and would otherwise break `@`, `[`, `]`, `{`, `}`. A Cmd/Ctrl+K palette complements power use but is never the only path to a function.
3. **First Rule of ARIA, applied to cards.** Real `<button>` for actions (focus, Enter on keydown, cancellable Space on keyup), `<a href>` for views/links (preserving middle/Cmd/Ctrl-click). Never nest interactive controls inside clickable character cards; separate them in the DOM and position with CSS, protecting text selection with a <200ms click-proxy threshold. Toolbars/menus use **roving tabindex** (one `tabindex="0"` child, arrows move focus); custom context menus openable via Shift+F10 while preserving the browser menu (e.g. Shift+right-click) plus a visible ⋯ button.
4. **Focus rings, cursor semantics, text selection.** Always-visible `:focus-visible` outline ≥2px with 2px offset and ≥3:1 contrast, never obscured by fixed composers (WCAG 2.4.7/2.4.11/2.4.13). After the W3C CSSWG Nov 2026 resolution (`appearance: base`, issue #14251): buttons/selects/checkboxes/radios get `cursor: pointer`, sliders `grab`, disabled controls `not-allowed`. Avoid mystery-disabled buttons (GOV.UK): keep the button active with validation, or `aria-disabled="true"` with explanatory helper text so keyboard focus is never lost. Scope `user-select: none` **only** to buttons, tabs, and drag handles — never story prose, which players mark to copy, translate, or read along.

### 14. Screen-reader-friendly streaming, reading controls, reduced motion

Streaming AI responses are accessibility's most fragile point. Putting `aria-live="polite"` directly on the token-receiving node produces either endless re-announcement chaos (`aria-atomic="true"`) or stammered fragments (`"false"`). The robust architecture separates display from announcement: structure history with `role="log"`, update the active message **silently** with `aria-busy="true"` during streaming (`false` at completion), and let a separate, visually hidden `<div role="status" aria-live="polite">` — present and empty in the DOM at page load — emit exactly one completion announcement: the full text for short replies, or a concise signal ("Reply from Lyra complete — 3 paragraphs") for long ones. Never steal keyboard focus from the composer on start/finish; offer a direct shortcut instead ("Go to latest reply").

Inspired by Ren'Py's accessibility menu and _Disco Elysium: The Final Cut_, the Control Room should host a consolidated **Reading Controls** panel: (1) font choice — neutral sans, classic reading serif, accessibility-optimized faces (Atkinson Hyperlegible, OpenDyslexic); (2) tested size/layout presets in rem (Disco Elysium-style distance profiles rather than broken free sliders); (3) selectable column width and line height; (4) optional TTS/read-aloud with separate audio channels.

Finally, **`prefers-reduced-motion: reduce`** (WCAG 2.3.3) is a strict contract — complemented by `prefers-reduced-transparency: reduce` (solid glass surfaces over imagery) and `prefers-contrast: more` (clearer borders). Reduced motion does not mean killing all feedback: swap spatial travel (sliding panels, bounce springs, parallax, screen shake, blurIn, View Transitions) for calm, short opacity crossfades (80–150ms) or instant state changes, and never flash anything more than three times per second (WCAG 2.3.1). Always complement the OS query with an in-app setting ("Motion: Follow system / Normal / Reduced") so every player can damp game-feel effects explicitly.

## Part III — Synthesis for Practice and Auditing

### A. Twelve Practical Interaction Design Heuristics for Web Applications

Synthesizing Jakob Nielsen's 10 Heuristics, Don Norman's Principles, Ben Shneiderman's Eight Golden Rules, ISO 9241-110:2020, and WCAG 2.2, these twelve heuristics serve as an operational audit checklist for web applications:

1. **Unmistakable Signifiers (Eliminate Click Uncertainty):** Every clickable element must visibly signal interactivity at rest—via shape, contrast, borders, shadows, or underlines—without cursor scrubbing; static headings and badges must never resemble buttons. _Audit test:_ Can a first-time user circle every interactive target on a static screenshot without hovering?

2. **Semantic Honesty ("Links Go Places, Buttons Do Things"):** Use `<a href>` for URL navigation, downloads, and deep-linkable views; use `<button>` for in-place state mutations. _Audit test:_ Does every navigational target support middle-click, Cmd/Ctrl+click, URL hover preview, and Enter-only activation, while every action button activates on both Enter and Space?

3. **Browser-Native Agency Preservation:** Sync perceived view changes, full-screen overlays, and filter steps with the History API (`pushState`) so the browser Back button works predictably; preserve default text selection on content and native right-click menus outside dense workspace objects. _Audit test:_ Does pressing Back after applying two filters or opening a lightbox undo one step rather than ejecting the user from the view?

4. **Sub-100 ms Acknowledgment & 400 ms Flow Pacing:** Acknowledge every press, tap, or submit within 100 ms (pressed state, optimistic local echo, or width-locked inline spinner); display skeletons or progress indicators past 400 ms, and determinate percent-done bars plus cancellation past 10 seconds. _Audit test:_ Under throttled 3G/4× CPU conditions, does any click leave >100 ms of silent "dead air"?

5. **Single Primary Emphasis & Consequential Separation:** Present at most one high-emphasis primary CTA per decision scope; separate destructive controls spatially and visually from benign neighbors, and never give destructive actions default emphasis or initial keyboard focus. _Audit test:_ Could a distracted user on System 1 autopilot hit Delete while aiming for Save or Close?

6. **Reversibility First, Blast-Radius Friction Second:** Execute routine reversible actions immediately with persistent, accessible **Undo** (no upfront modal); reserve specific verb-noun confirmation dialogs for single-item irreversible actions, and isolated Danger Zones plus type-to-confirm for wide-blast-radius destruction. _Audit test:_ Count every confirmation modal triggered during routine workflows—each reversible one is a habituation hazard.

7. **Forgiving Spatial and Temporal Geometry:** Size primary touch targets to 44–48 px (never below the 24 × 24 px / spacing-circle floor), unify hit-areas across grouped card elements, apply 300–500 ms hover delays or safe-triangle aiming to cascading menus, and execute clicks on up-event for pointer cancellation. _Audit test:_ Can users sweep diagonally into submenus or slide off a mis-pressed button without error?

8. **Hover as Enhancement, Never Requirement:** Gate decorative hover visuals inside `@media (hover: hover)`, pair hover disclosures with `:focus-visible`/`:focus-within`, and keep every essential action visible or accessible via an explicit menu button on touch devices. _Audit test:_ Complete core workflows on a real phone/tablet and via keyboard alone—does any control or metadata disappear?

9. **Recognition-First Progressive Disclosure with Expert Accelerators:** Surface core tasks upfront, reveal secondary controls via high-scent progressive disclosure, and layer discoverable accelerators (Cmd+K palette, inline menu hints, bulk selection) that never collide with OS, browser, IME, or screen-reader keys. _Audit test:_ Can a novice succeed purely through recognition while a veteran works hands-on-keyboard—and can single-key shortcuts be turned off?

10. **Honest, Persistent, Non-Destructive Feedback:** Prefer direct visible state changes and persistent contextual banners over self-closing toasts; never auto-dismiss errors or sole Undo controls; avoid mystery disabled submit buttons in favor of inline validation or explained aria-disabled states. _Audit test:_ If a user looks away for 5 seconds or tabs slowly through the page, is any error or Undo action permanently lost?

11. **Single-Pointer and Keyboard Parity for Direct Manipulation:** Every drag-and-drop, swipe, pinch, or timed hold interaction must supply a single-pointer click/tap equivalent (WCAG 2.5.1, 2.5.7) plus full keyboard operation with live-region status announcements. _Audit test:_ Can every list reorder, Kanban move, map pan, and slider adjustment be completed via single taps alone _and_ via keyboard alone?

12. **Deterministic Focus and Reduced-Motion Respect:** Maintain visible high-contrast `:focus-visible` rings (≥2 px, ≥3:1 contrast) unobstructed by sticky chrome, enforce single-tab-stop roving tabindex inside composite widgets, restore focus cleanly after modals or deletions, and honor `prefers-reduced-motion` across every transition. _Audit test:_ Unplug the mouse and enable Reduce Motion—is keyboard focus always visible, logical, and never trapped or dropped to `<body>`?

### B. Element-to-Expectation Reference Matrix

| Web UI Element | Primary Click / Tap | Right-Click / Context Menu | Double-Click | Hover (pointer: fine) | Drag | Keyboard & Touch Parity |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| **Button** (`<button>`) | Executes in-place action on **up-event**; active press state ≤100 ms; width-locked loading state if async. | Native browser menu (do not hijack). | Debounced/ignored + server idempotency key to block duplicate writes. | `cursor: pointer` (CSSWG #14251) + fill/shadow shift; not-allowed if disabled. | None; pressing down and dragging off before release **aborts** click (SC 2.5.2). | **Keyboard:** Enter (`keydown`) & Space (`keyup`, cancellable). **Touch:** ≥44–48 px target, `touch-action: manipulation`, no sticky hover. |
| **Link** (`<a href>`) | Navigates in **same tab**; Cmd/Ctrl+click or middle-click opens new tab. | Native browser link menu (_Open in new tab_, _Copy link address_). | No distinct action (first click navigates). | `cursor: pointer` + underline/high-contrast highlight (no bold shift) + browser URL preview. | Native browser URL drag to tab bar/bookmarks (preserve). | **Keyboard:** Enter only (Space scrolls page). **Touch:** Generous padding on nav/standalone links (inline prose links exempt from 24 px floor). |
| **Card** (`<li>` + `<h2>``<a>`) | Unified hit-area opens item detail (CSS stretched ::after or <200 ms JS proxy); nested controls act independently. | Native link context menu on title/nested links; workspace apps may pair custom menu with visible ⋯96. | None (avoid distinct double-click behavior on web cards). | Synchronized card elevation/border (`cursor: pointer`); mirrors on `:focus-within` (separate CSS rule). | Text selection preserved (JS proxy) OR Kanban drag via handle (grab/grabbing, Esc cancel). | **Keyboard:** Single primary tab stop on heading link + tab stops for nested controls; never nest interactive DOM nodes. **Touch:** Generous card gap; Kanban _"Move to"_ menu. |
| **List Item / Table Row** | Opens detail/peek panel or selects row; checkbox selects (Shift+click selects range; Esc clears). | Workspace apps (Linear, Drive, Grids): custom cursor-anchored item menu + visible ⋯ trigger. | Spreadsheet/grid cells: enter inline edit; avoid on standard navigation lists. | Row highlight; optional ≤3 secondary icons + ⋯ in pre-reserved space (zero reflow). | Dedicated grip handle (grab/grabbing, ~4 px threshold, `user-select: none` on handle only); header drag never triggers sort. | **Keyboard:** Tab / roving arrows in grids; Shift+F10 opens row context menu; Alt+Arrow or menu reorder. **Touch:** Always show ⋯ & checkboxes; up/down reorder buttons (SC 2.5.7). |
| **Image / Media** | Thumbnails enlarge in lightbox; video toggles play/pause. | Native browser media menu (_Save image_, _Open in new tab_)—never block. | Lightbox: zoom toggle; video: fullscreen toggle (desktop). | `cursor: zoom-in` on expandable images; video reveals transport controls. | Pan zoomed photo (grab/grabbing); scrub video timeline; reorder in gallery builder. | **Keyboard:** Space play/pause, arrows scrub/step gallery, Esc closes lightbox. **Touch:** Tap toggles controls/lightbox; visible zoom & seek controls (SC 2.5.1, 2.5.7). |
| **Toggle Switch** (`role="switch"`) | Flips binary state with **immediate effect** (no Save button); ~100 ms slide transition. | Native browser menu. | Two rapid clicks toggle cleanly without selecting label text (`user-select: none` on `<label>`). | `cursor: pointer` + subtle track/thumb emphasis. | Optional short thumb drag in native-style switches, with click/tap primary. | **Keyboard:** Space (and Enter on ARIA switch button); exposes `aria-checked`. **Touch:** Full row or ≥44 px touch wrapper tappable. |
| **Form Input / Select / Slider** | Focuses field / places caret (clicking `<label for>` focuses input); opens select; tap on slider track jumps value. | **Strictly native** browser menu (Cut/Copy/Paste, Spellcheck, Password Autofill). | Text inputs: **selects word** (triple-click selects line/paragraph). | `cursor: text` (text), pointer (select/checkbox/radio), grab (slider), default (readonly), not-allowed (disabled). | Text fields: highlight range; sliders: continuous value drag (grabbing). | **Keyboard:** Natural Tab order; type-to-jump in selects; arrows adjust sliders/radios. **Touch:** ≥16 px font (no iOS zoom), `inputmode`, `autocomplete`, numeric field beside slider (SC 2.5.7). |
| **Overlay / Modal / Popover** | Modal (`showModal()`): blocks background (inert); backdrop click closes informational modals only (not forms/destructive confirms). Popover (auto): light-dismisses on outside click. | Native browser menu inside overlay content. | None on backdrop; preserve native word-selection inside modal text (guard against mouseup-outside backdrop close). | Background inert on modals; hovercards obey SC 1.4.13 (hoverable, persistent, Esc-dismissible). | Optional viewport-clamped drag via dedicated title-bar handle only (with keyboard arrow + dock menu fallback). | **Keyboard:** Modal traps Tab, closes on Esc, restores focus to trigger; initial focus on safe control. **Touch/Mobile:** Browser Back closes full-screen overlays (History API). |

### Zone decision matrix for AI RP development

When aesthetics, AI control, and web ergonomics conflict, priority follows a fixed veto cascade, and the matrix below maps how it resolves in each interface zone:

```mermaid
flowchart LR
    P1["<b>1 · Parity &amp; Access</b><div style='margin-top:6px'><i>Absolute veto</i></div><div>WCAG 2.2, abort control,</div><div>no hover/swipe-only paths</div>"]
    P2["<b>2 · Reading Calm</b><div style='margin-top:6px'><i>Long-session prose</i></div><div>50–75 ch, contrast plates,</div><div>no motion under text</div>"]
    P3["<b>3 · Web Determinism</b><div style='margin-top:6px'><i>All OOC tools</i></div><div>POLA, History Back,</div><div>productive motion only</div>"]
    P4["<b>4 · Game Feel</b><div style='margin-top:6px'><i>Stage highlights only</i></div><div>Rare scene dissolves,</div><div>tactile key moments</div>"]

    P1 -->|"beats"| P2 -->|"beats"| P3 -->|"beats"| P4

    classDef veto fill:#3b2630,stroke:#e8788a,color:#e6edf3
    classDef calm fill:#253345,stroke:#7eabdd,color:#e6edf3
    classDef web fill:#22383c,stroke:#6edbd9,color:#e6edf3
    classDef feel fill:#38273e,stroke:#db85c0,color:#e6edf3
    class P1 veto
    class P2 calm
    class P3 web
    class P4 feel
```

| Interface zone | Primary paradigm | Secondary support | Governing rules & guidelines | Typical components | Conflict rule ("what wins?") |
| :-- | :-- | :-- | :-- | :-- | :-- |
| **The Stage (IC — story surface)** | Narrative-game UX | Web UX (reading ergonomics & WCAG) | Inkle _Focus & Pacing_, 50–75-character lines, Ren'Py transitions, _Expressive Motion_ only at scene/chapter shifts | Story flow, dialogue/thought typography, portraits/sprites, background mood, chapter dividers | **Readability and contrast (≥4.5:1) always beat atmosphere.** Dim background imagery behind text with a contrast plate; zero continuous motion under reading. |
| **The Boundary Zone (input & iteration)** | Generative-AI UX | Tactile game feel + accessibility | Doherty (<100ms echo), HAX correction guidelines, Raskin's locus of attention (visible IC/OOC), WCAG 2.5.2 & 2.5.7 | Composer, IC/OOC mode switch, Send/Stop, inline editing, swipe variants (< 2/4 >), suggestion chips | **Error prevention and abort control beat minimalism.** IC/OOC state and the Stop button are never buried in submenus; every swipe has a 44px click alternative. |
| **Control Room — Level 2 (Director Panel)** | Web-application UX | Generative-AI UX (Governors & Tuners) | Jakob's Law, POLA, _Productive Motion_ (150–280ms), progressive disclosure, recognition over recall | Side panel/bottom sheet for Scene Summary, Key Memories, Response Directive, Character Sheet/Persona, lorebook quick search, conversation tree | **Speed and context preservation beat drama.** The panel must not cover text on desktop and never loses unsaved composer text on open/close. |
| **Control Room — Level 3 (System & Danger Zone)** | Strict web UX & safety | Explainable AI (HAX) | ISO 9241-110, Primer blast-radius friction, Context Viewer, settings search, 0–150ms motion | Model/sampler settings, token budget, Context Inspector, import/export (PNG cards/CharX), account management, Danger Zone | **Safety and transparency beat aesthetics.** No optimistic UI on irreversible deletion; explicit type-to-confirm at high blast radius; deterministic error messages. |
| **Global platform & accessibility** | WCAG 2.2 AA/AAA + OS conventions | Platform parity (iOS/Android/desktop) | visualViewport, 16px inputs, `@media (pointer: coarse)`, `role="log"` + silent streaming, `prefers-reduced-motion` | Focus rings, screen-reader announcements, shortcut layer, sound/haptics toggles, reading controls, browser history | **Parity and access have absolute veto.** No feature may presuppose hover, swipe, sound, a mouse pointer, or full vision. |

### Concrete motion, transition, and tactile specification per AI RP component

Recommended values synthesized from IBM Carbon durations, cross-platform-converted Material 3 Expressive springs (mass = 1), Apple _Fluid Interfaces_ parameters, and the frequency budget. Entries where primary sources give qualitative patterns only (e.g. speaker-focus emphasis) are calibrated starting values to fine-tune in product testing.

| Component / event | Zone & frequency budget | Duration / spring parameters | Easing / physics curve | Tactile, haptic & audio feedback | `prefers-reduced-motion` fallback |
| :-- | :-- | :-- | :-- | :-- | :-- |
| **Button press (Send, tool icons, chips)** | All zones · 100+/day | Press 90–120ms / release 150ms | ease-out (`cubic-bezier(0, 0, 0.38, 0.9)`) | `scale(0.97)` on pointerdown, execute on pointerup; optional light haptic pulse on _Send_; silent by default (maybe a soft 50–80ms atonal transient at opt-in) | Keep color/contrast shift on `:active` (0ms), drop scale |
| **Keyboard shortcut & Cmd+K palette** | Control Room · 100+/day | **0ms** (no animation) | None | Direct focus marking (`:focus-visible`); no haptics or sound | Identical (0ms) |
| **Optimistic echo (new user message)** | Boundary → Stage · tens/day | 150–180ms | ease-out (`cubic-bezier(0.22, 1, 0.36, 1)`) | Instant insertion (<16ms); `opacity: 0 → 1` + subtle translateY(6px → 0); 1 light haptic pulse at opt-in | Pure `opacity: 0 → 1` (100ms), no translateY |
| **Thinking/generation indicator (before first token)** | Stage · tens/day | Calm breathing cycle (~1.5s) | ease-in-out | Subtle opacity pulse on name/dots; silent display + hidden `aria-live="polite"`; Send swaps to Stop in place | Static "Writing…" text + still icon, zero pulse |
| **AI text streaming (word by word)** | Stage · continuous | 150ms (fadeIn) or 200–250ms (blurIn on fast bursts) | ease-out | `opacity: 0 → 1` only (plus max `blur(2px → 0)` for fast batch models); **never** translateY or per-token haptics; clear spans at end | Immediate text rendering or pure 100ms opacity fade, no blur |
| **IC ↔ OOC mode switch in composer** | Boundary · tens/day | 150ms (_Effects Fast_) | Critically damped (ζ = 1.0, k = 3800) or `cubic-bezier(0.2, 0, 0.38, 0.9)` | Synchronous frame-color, icon, placeholder, and button-label swap in the composer; light click pulse at opt-in | Instant swap (0ms) of frame, icon, label |
| **Tooltip & small popover (token info, ⋯ menu)** | Control Room · tens/day | In 150–180ms / out 110–130ms (first tooltip: 300ms delay, next 0ms) | `cubic-bezier(0, 0, 0.38, 0.9)` | Start from `scale(0.95)` + `opacity: 0` with `transform-origin` at trigger; Escape-dismissible | Quick opacity fade (80ms), no scale |
| **Answer-variant swipe (card & < 2/4 >)** | Boundary · tens/day | Gesture spring: ζ = 0.80, k = 380 (c = 31.2, ≈0.322s response) | Physics spring with _velocity handoff_ (click: 200ms ease-out) | 1:1 pointer tracking; commit at ~35% width or flick; light haptic snap past threshold; soft foley transient at opt-in | Direct crossfade (120ms opacity), no horizontal slide |
| **Side panel / bottom sheet (lorebook, memory)** | Control Room · occasional | Desktop: 260ms in / 200ms out · Mobile drag: spring ζ = 0.85, k = 247 (≈0.40s) | Desktop: `cubic-bezier(0.32, 0.72, 0, 1)` · Mobile: interruptible spring | Fully interruptible mid-motion; ~100ms scroll-to-drag protection; no animated backdrop-filter; dim background via opacity | Pure opacity fade (120ms) on panel and backdrop |
| **Modal / confirmation dialog (`<dialog>`)** | Control Room · rare | In 220–260ms / out 170–190ms | `cubic-bezier(0, 0, 0.38, 0.9)` (in) / `(0.2, 0, 1, 0.9)` (out) | Centered `scale(0.96 → 1.0)` + opacity; `::backdrop` fades in over 200ms; initial focus always on the safe action | Direct display with 100ms backdrop fade, no scale |
| **Character portrait: expression change & focus mode** | Stage · occasional | Expression 220–300ms · focus shift 250ms | Critically damped _Effects_ (ζ = 1.0, k = 1600) or ease-out | Cross-dissolve between expressions; in group chat the speaker is subtly lifted while listeners dim | Short 120ms opacity swap, no scale |
| **Scene change, chapter start & mood shift** | Stage · rare (_delight_) | Background/mood 450–700ms · chapter fade 350ms out + 400ms in | Expressive `cubic-bezier(0.4, 0.14, 0.3, 1)` | Ren'Py-like dissolve on background + mood tinting; optional muted tonal transition (150–300ms, 400Hz–4kHz) | Soft 200ms crossfade or direct swap |
| **Conversation tree / branch switch (View Transitions)** | Control Room ↔ Stage · rare | 280–350ms | `cubic-bezier(0.4, 0.14, 0.3, 1)` | `document.startViewTransition()` morphs the chosen branch node into the story card/heading; falls back cleanly to direct swap | Skip `startViewTransition` (or duration: 0.01ms) |
| **Dice roll / rule outcome (RPG mode)** | Stage · sporadic highlight | 350–500ms (_Spatial Fast_) | Spring ζ = 0.60, k = 800 (light spatial overshoot) | Brief visual _anticipation_ + clear landing; 1–2 short haptic pulses; round-robin dice foley (±1–3% variation) | Show result directly with clear contrast/icon marking |

### AI RP-specific anti-patterns (addenda to the universal audit table)

The universal anti-pattern table in Part I §C applies in full. These genre-specific failure modes occur on top of it; audit on a real phone, a screen reader, and keyboard-only:

**Reading ergonomics & context transparency**

- **Unbounded line length (120+ characters).** Full-window AI prose creates return-sweep errors and fast eye fatigue. → Bound body text to a calibrated 50–75 characters (~58–65ch) with `line-height: 1.55–1.65`.
- **Pure-black background with pure-white text.** Worsens halation under astigmatism and glares in dark rooms. → `#121212`–`#1E1E1E` with `#D4D4D4`–`#E0E0E0`, plus an optional warm light reading theme.
- **SillyTavern syndrome in the default view.** Raw parameters, token numbers, and unlabeled icons crowding the main screen. → Three-level progressive disclosure with searchable settings and a color-coded Context Viewer.
- **Silent context truncation.** The model "forgets" key details with no sign of what rolled out of the context window. → Mark the context boundary in history and disclose which lore cards/memories were sent.

**AI flow, modes & data safety**

- **Scroll warfare during streaming.** Auto-scroll yanks the player to the bottom while they read upward. → Detach instantly on upward scroll; show a floating "Jump to bottom" button.
- **Fake-dead Stop button.** Stop freezes only the client text while the backend keeps burning tokens, or is unreachable by keyboard. → Wire Stop to server abort (AbortController) with full keyboard focus.
- **Hidden IC/OOC mode errors.** A discreet header icon lets the player send OOC direction as Stage dialogue. → Color/icon/label-code the composer itself; auto-return to IC after one-shot whispers.
- **Habituation dialogs and vanishing Undo toasts.** Interrupting every single-message deletion with "Are you sure?", or hiding the only Undo inside a 3–5s toast. → Soft delete with persistent inline Undo or Trash for small actions; reserve type-to-confirm for irreversible, wide-blast-radius deletion.
- **Raw Markdown flicker and lost text selection.** Re-parsing the whole message per token so unfinished syntax blinks and marks vanish. → Block memoization plus stream-safe syntax sanitation (Part II §9).

**Motion, game feel & performance**

- **Expressive bounce on everyday tools and Cmd+K.** Over-animated panels, bouncing settings buttons, 400ms delays on high-frequency shortcuts. → Frequency budget (0ms at 100+/day; 70–160ms at tens/day) and critical damping in the Control Room.
- **`ease-in` entrances and `scale(0)` popups.** Sluggish response and unnatural materialization. → Ease-out entrances starting from `scale(0.92–0.96)` anchored at the trigger.
- **Animated `backdrop-filter: blur()` and layout properties.** Frame-rate collapse on mobile GPUs and janky scrolling. → Animate only transform, opacity, and clip-path; fade blurred layers by opacity alone.
- **Compulsive typing haptics or autoplay UI sound.** Sensory fatigue and environmental disturbance. → Silence by default, separate sound/haptics toggles, round-robin/pitch variation on repeated sounds.

**Mobile, touch & accessibility**

- **Hover-only controls and sticky hover states.** Actions visible only on hover vanish on phones and for keyboard users. → Key actions visible dimmed by default; always pair `:hover` with `:focus-visible`/`:focus-within`; wrap decorative hover in `@media (hover: hover) and (pointer: fine)`.
- **Broken mobile composer and `maximum-scale=1`.** Relying on `100dvh` alone in iOS Safari, or blocking pinch-zoom to fight input zoom. → `interactive-widget=resizes-content` + `window.visualViewport` compensation; `font-size: 16px` on all inputs.
- **Gesture traps without click alternatives or edge protection.** Variant swipes without visible buttons; page-wide horizontal listeners colliding with iOS edge-back and pull-to-refresh. → ‹ › buttons ≥44px, protected screen edges, `touch-action: pan-y`, `overscroll-behavior-y: contain`, `history.pushState()` for fullscreen panels.
- **`aria-live` on the streaming text node.** Destroys the screen-reader experience with half-word stammering or endless re-reads. → Silent streaming under `aria-busy`, one completion announcement via a pre-registered polite live region, never stealing composer focus.
- **`user-select: none` on body or unhandled `prefers-reduced-motion`.** Blocks prose selection and subjects motion-sensitive users to discomfort in View Transitions and spring bounce. → Scope `user-select: none` to buttons and drag handles; always map reduced-motion (including View Transitions) to short opacity crossfades or instant swaps.

### C. Common Interaction Anti-Patterns to Flag in Web App Audits

| Anti-Pattern | Failure Mechanism & User Harm | Audit Fix |
| :-- | :-- | :-- |
| **`<div>` Soup & JS-Routed Links** | Attaching onClick to `<div>`/`<span>` or routing navigation via `<button>` breaks keyboard tabbing, Enter/Space semantics, screen-reader roles (~55% failure rate in MERJ audit data), middle-click new-tabbing, and URL previews. | Enforce the First Rule of ARIA: use semantic `<a href>` for navigation and `<button type="button">` for actions. |
| **Weak Flat / Ghost Signifiers** | Styling links like body text or giving static headings pill fills triggers click uncertainty—slowing task time by 22% and increasing eye fixations by 25%6. | Preserve distinct link colors/underlines, button borders/elevation, and never style inert labels like buttons. |
| **Unbuffered "Minesweeper" Hover Menus** | Zero-delay hover dropdowns (60% of benchmarked e-commerce sites) trigger on casual cursor transit and collapse during diagonal movement into submenus. | Add a 300–500 ms enter delay, 500 ms exit grace, or directional safe-triangle aiming (±15° tolerance)—or default public menus to click-to-open. |
| **Hover-Only Controls & Essential Tooltips** | Hiding row Edit/Delete icons, pricing details, or icon explanations strictly behind `:hover` erases them for touch, keyboard, and screen-reader users. | Render muted controls or ⋯ menus persistently on touch; pair `:hover` with `:focus-visible`/`:focus-within`; inline essential labels. |
| **Unscoped Sticky Hover on Touch** | Writing `:hover` styles outside `@media (hover: hover)` leaves tapped mobile controls visually stuck in their hover state until the user taps elsewhere. | Gate cosmetic hover rules inside `@media (hover: hover)` and define distinct `:active` press feedback. |
| **SPA Back-Button Betrayal** | Swapping full-screen overlays, filter sets, or accordion steps in the DOM without updating browser history (59% of benchmarked sites fail) ejects users out of the app when they press Back. | Sync perceived view transitions, filters, and full-screen modals with `history.`pushState`()` and restore state on `popstate`. |
| **Global Right-Click Hijacking & `user-select: none`** | Disabling contextmenu or applying `user-select: none` on `<body>` breaks copying, spellcheck, password autofill, extensions, and "Open in new tab" while providing zero real copy protection. | Restrict custom context menus to dense workspace objects (paired with visible ⋯ + Shift+F10 parity) and scope `user-select: none` strictly to buttons, tabs, labels, and drag handles. |
| **Auto-Dismissing Actionable Toasts** | Placing "Undo" buttons or error copy inside 3–5 s disappearing toasts violates WCAG 2.2.1 (Level A), 1.3.2, and 2.1.1—stranding keyboard, screen-reader, and magnifier users. | Let visible UI state confirm simple actions; use persistent contextual banners or non-timed actionable bars backed by a Trash/Activity log. |
| **Cry-Wolf Confirmation Modals** | Guarding routine, reversible actions with _"Are you sure?"_ `[Yes]` `[No]` prompts induces habituation (>3× drop in attention), training users to click straight through dangerous warnings. | Replace routine confirmations with immediate execution + Undo; reserve specific verb-noun dialogs and type-to-confirm strictly for irreversible, high-impact actions. |
| **Benign-Adjacent Destructive Controls** | Placing Delete or Discard directly next to Save or Close at equal visual weight causes System 1 motor slips and accidental data loss. | Separate destructive actions spatially (overflow menus or Danger Zones), use secondary/danger styling, and never default-focus Delete. |
| **Mystery Disabled Submit Buttons** | Disabling a form's Save/Continue button without naming which field failed creates low-contrast dead ends that keyboard and screen-reader users cannot inspect. | Keep submit enabled and show inline field errors on click, or use `aria-disabled="true"` paired with visible helper copy. |
| **Down-Event Activation (mousedown/touchstart)** | Firing clicks on pointer-down prevents dragging off a mis-targeted control to abort, violating WCAG 2.5.2 and increasing accidental activations. | Trigger actions on click / up-event; use `pointerdown` exclusively for visual pressed-state feedback. |
| **Drag-Only or Timed-Hold-Only Interactions** | Requiring continuous drag-and-drop (sortable lists, Kanban boards, sliders) or sustained hold-to-confirm without alternatives locks out tremor, trackball, eye-gaze, and keyboard users (WCAG 2.5.7). | Provide single-pointer click/tap alternatives (up/down buttons, _"Move to"_ menus, click-on-track/numeric inputs) alongside keyboard arrow operation. |
| **Mousedown-Inside / Mouseup-Outside Modal Dismissal** | Listening naively for backdrop click closes a dialog whenever a user drag-selects text inside an input and releases the mouse past the dialog border. | Disable backdrop dismissal on forms and confirmations; on informational modals, require both `pointerdown` and `pointerup` outside the dialog panel. |
| **Submit-Gated Toggles & Broken Custom Dropdowns** | Using instant-effect toggle switches inside forms requiring Save violates switch mental models; custom `<select>` widgets routinely break Tab order and keyboard type-ahead. | Use checkboxes for submit-gated forms and toggles solely for immediate settings; prefer native `<select>` (for 5–10 options) or APG-compliant comboboxes for long lists. |

## References

<details>
  <summary>Show all 419 references</summary>

1. [The Effort to Reach: Designing for Fitts's Law | Ryan VerWey](https://www.ryanverwey.dev/blog/the-effort-to-reach-fitts-law-ui)
2. [Cognitive Load Is a Budget, Not an Enemy: Design for the Brain's 4](https://www.uxtigers.com/post/cognitive-load)
3. [Cognitive Load in UX: Design Screens That Feel Easy - Meet Mistry](https://heymeet.in/ux-laws/cognitive-load)
4. [Norman's Principles: Affordances, Signifiers, and Feedback](https://www.ux-guidelines.com/normans-principles.html)
5. [1. Introduction to Human-Computer Interaction](https://hci-trapp.h-da.io/hci-material/theory/intro/)
6. [Flat UI Elements Attract Less Attention and Cause Uncertainty - NN/G](https://www.nngroup.com/articles/flat-ui-less-attention-cause-uncertainty/)
7. [4 Design Patterns That Violate “Back” Button UX Expectations](https://baymard.com/research-articles/back-button-expectations)
8. [A Web Developer's Guide to Buttons vs Links - The A11Y Collective](https://www.a11y-collective.com/blog/button-vs-link/)
9. [I built an accessibility study app — Here's the first thing I got wrong](https://medium.com/design-bootcamp/accessible-by-design-part-1-i-built-an-accessibility-study-app-heres-the-first-thing-i-got-f71f426cd6d5)
10. [Doherty Threshold: Response Time Under 400 Milliseconds](https://www.ux-guidelines.com/doherty-threshold.html)
11. [Response Time Limits: Article by Jakob Nielsen - NN/G](https://www.nngroup.com/articles/response-times-3-important-limits/)
12. [The Economic Value of Rapid Response Time](https://jlelliotton.blogspot.com/p/the-economic-value-of-rapid-response.html)
13. [Hover States on Touch Devices: A Practical UX Guide](https://www.72technologies.com/blog/hover-states-touch-devices-design-patterns)
14. [What's New in WCAG 2.2 | Web Accessibility Initiative (WAI) - W3C](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/)
15. <https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html>
16. [Implement natural interactions | Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/user-experience/natural-interactions)
17. [Command Links - NN/G](https://www.nngroup.com/articles/command-links/)
18. [Why should text be non-selectable? - UX Stack Exchange](https://ux.stackexchange.com/questions/78975/why-should-text-be-non-selectable)
19. [Use Synchronized Hover Effects & Unified Hit-Areas (76% Don't)](https://baymard.com/research-articles/list-items-hover-and-hit-area)
20. [Homepage & Navigation UX Best Practices 2026 – Baymard](https://baymard.com/research-articles/ecommerce-navigation-best-practice)
21. [(PDF) How Relevant is Hick's Law for HCI? - ResearchGate](https://www.researchgate.net/publication/341695920_How_Relevant_is_Hick's_Law_for_HCI)
22. [How Relevant is Hick's Law for HCI?](https://perso.telecom-paristech.fr/rioul/publis/202001liugoririoulbeaudouinlafonguiard.pdf)
23. [Never Use a Warning When you Mean Undo - A List Apart](https://alistapart.com/article/neveruseawarning/)
24. [Using NeuroIS to Explain Habituation to Security Warnings](https://scholarsarchive.byu.edu/cgi/viewcontent.cgi?article=10198&context=facpub)
25. [(PDF) Harder to ignore? Revisiting pop-up fatigue and approaches](https://www.researchgate.net/publication/308529414_Harder_to_ignore_Revisiting_pop-up_fatigue_and_approaches_to_prevent_it)
26. [Accessible Notifications & Toasts: A Complete Guide](https://accessibility.build/guides/accessible-notifications)
27. [GitHub Just Killed Toast Messages (Here's the Accessibility Data](https://javascript.plainenglish.io/github-just-killed-toast-messages-heres-the-accessibility-data-that-forced-their-hand-97235e948227)
28. [Cursors for base appearance - Web Standards](https://web-standards.dev/news/2026/11/cursors-for-base-appearance/)
29. [[css-forms-1] Cursors for base appearance · Issue #14251 - GitHub](https://github.com/w3c/csswg-drafts/issues/14251)
30. [ISO 9241 - Wikipedia](https://en.wikipedia.org/wiki/ISO_9241)
31. [Ergonomics Interaction Principles Standard | PDF | Usability - Scribd](https://www.scribd.com/document/964846524/ISO-9241-110-2020-Ergonomics-of-Human-system-Interaction-Part-110-Interaction-Principles)
32. [Usability Questionnaire for Robotic Systems Based on the ISO 9241](https://www.researchgate.net/publication/387780163_Usability_questionnaire_for_robotic_systems_based_on_the_ISO_9241-110)
33. [Mental Models and User Experience Design - NN/G](https://www.nngroup.com/articles/mental-models/)
34. [Jakob's Law of Internet User Experience (2 min. video) (Video) - NN/G](https://www.nngroup.com/videos/jakobs-law-internet-ux/)
35. [Mental Models For Search Are Getting Firmer - NN/G](https://www.nngroup.com/articles/mental-models-for-search/)
36. [Cognitive Load Theory Applied to Web Design: Why Your Users](https://medium.com/@atticusli/cognitive-load-theory-applied-to-web-design-why-your-users-cant-think-and-click-c24d3c514e60)
37. [Cognitive Load in UX: How to Design Simpler Experiences](https://www.equinetacademy.com/blog/cognitive-load-in-ux-how-to-design-simpler-experiences/)
38. [Interface Design Based on Cognitive Load Theory - ResearchGate](https://www.researchgate.net/publication/399036000_Interface_Design_Based_on_Cognitive_Load_Theory)
39. [Bachelor Thesis Kevin Qiu](https://mediapool.hm.edu/mediapool/media/fk05/fk05_lokal_1/fk05__trk/trk_bachelorarbeiten_1/Bachelor_Thesis_Kevin_Qiu_Anon..pdf)
40. [Hammurabi — engineering laws, each with its counter-force, a field](https://github.com/kanywst/hacker-heuristics)
41. [Proctor & Schneider (2018) Review of Hick's Law in QJEP - Studocu](https://www.studocu.vn/vn/document/dai-hoc-kinh-te-quoc-dan/law-psycho/proctor-schneider-2018-qjep/172924165)
42. [UX Laws Explained Simply: Fitts, Hick, Jakob, Miller](https://www.insideuxdesign.com/en/blog/ux-laws-explained-with-examples-fitts-hick-jakob-and-miller)
43. [Models of interaction | Designpedia Wiki - Fandom](https://designpedia.fandom.com/wiki/Models_of_interaction)
44. [Top 10 Application-Design Mistakes - NN/G](https://www.nngroup.com/articles/top-10-application-design-mistakes/)
45. [NN Group on Flat Interface Design | by Avi Mair - Medium](https://medium.com/@avimair/nn-group-on-flat-interface-design-fa000ea05068)
46. [Beyond Blue Links: Making Clickable Elements Recognizable - NN/G](https://www.nngroup.com/articles/clickable-elements/)
47. [Visual Design Articles, Videos, Reports, and Training Courses - NN/G](https://www.nngroup.com/topic/visual-design/?page=8)
48. [Direct manipulation interface - Wikipedia](https://en.wikipedia.org/wiki/Direct_manipulation_interface)
49. [Direct Manipulation: A Step Beyond Programming Languages (1983](https://news.ycombinator.com/item?id=11365359)
50. [HCI_Unit1_Unit2_Study_Notes (1).pdf | Human–Computer Interaction](https://www.scribd.com/document/1106296252/HCI-Unit1-Unit2-Study-Notes-1-pdf)
51. [NATIONAL OPEN UNIVERSITY OF NIGERIA - NOUN](https://nou.edu.ng/coursewarecontent/CIT811.pdf)
52. [Designing The User Interface Chapter Summary | Ben Shneiderman](https://www.bookey.app/book/designing-the-user-interface)
53. [Usability, Accessibility, Sustainability Notes - MIT Fab Lab](https://fab.cba.mit.edu/classes/865.24/topics/usability_acc_sus/book/usability.html)
54. [Ben Shneiderman - Wikipedia](https://en.wikipedia.org/wiki/Ben_Shneiderman)
55. [Modeling and Improving Selection in Cascading Pull-Down Menus](http://www.isys.uni-klu.ac.at/PDF/2005-Ahl-CHI05.pdf)
56. [Button Design in UI: Hierarchy, Size, Labels and States](https://inspireca.design/blog/how-to-design-better-buttons-in-ui-design)
57. [Steering law - Wikipedia](https://en.wikipedia.org/wiki/Steering_law)
58. [Johnny Accot & Shumin Zhai (1997) - Textbook of Usability](https://www.textbookofusability.com/references/accot1997.html)
59. [Steering Law: Moving Through Tunnels, Menus, and Sliders](https://www.ux-guidelines.com/steering-law.html)
60. [Better controls and interaction with Accot-Zhai Steering Law](https://uxdesign.cc/better-controls-and-interaction-with-accot-zhai-steering-law-eb729de7e8cb)
61. [Is there a name for this drop-down anti-pattern? - UX Stack Exchange](https://ux.stackexchange.com/questions/110932/is-there-a-name-for-this-drop-down-anti-pattern)
62. [User interface - Wikipedia](https://en.wikipedia.org/wiki/User_interface)
63. [Design Principles and Patterns for Computer Systems that are](https://simson.net/thesis/thesis.pdf)
64. [The Art of Unix Usability - catb. Org](http://www.catb.org/esr/writings/taouu/taouu.html)
65. [Dictionary - Vivian Voss](https://vivianvoss.net/dictionary)
66. [Doherty Threshold | Laws of UX](https://lawsofux.com/doherty-threshold/)
67. [Website Response Times - NN/G](https://www.nngroup.com/articles/website-response-times/)
68. [5 UX laws every designer should know, Fitts to Doherty](https://digitalzoomstudio.net/2026/11/5-ux-laws-every-designer-should-know-from-fittss-law-to-the-doherty-threshold/)
69. [Laws Of Ux (Grade A) - Claude Skill - Skills Directory](https://www.skillsdirectory.com/skills/alpham8-laws-of-ux)
70. [response time Articles, Videos, Reports, and Training Courses - NN/G](https://www.nngroup.com/topic/response-time/)
71. [Articles and Videos by Jakob Nielsen - NN/G](https://www.nngroup.com/articles/author/jakob-nielsen/?page=8)
72. [Doherty Threshold - UX Design Terms](https://uiuxjobsboard.com/terms/ux-design/doherty-threshold)
73. [ollama-webui/CHANGELOG.md at main - GitHub](https://github.com/tooniez/ollama-webui/blob/main/CHANGELOG.md)
74. <https://design-system.service.gov.uk/components/button/>
75. [The Complete HTML Forms Guide - Flavio Copes](https://flaviocopes.com/html-forms/)
76. [Ecommerce Website Development Requirements Checklist | Refact](https://refact.co/insights/ecommerce/ecommerce-website-development-requirements)
77. [BACK button function - expectations vs. reality - Tech Blog - Appunite](https://tech.appunite.com/posts/back-button-function-expectations-vs-reality)
78. [5 Red Flags That Scream “Bad UX” (And How We Fix Them Before](https://devigne.io/blogs/5-red-flags-that-scream-bad-ux-and-how-we-fix-them-before-you-lose-another-customer)
79. [Your URL Is Your State - Ahmad Alfy](https://alfy.blog/2025/10/31/your-url-is-your-state.html)
80. [When going somewhere does a thing: on links and buttons](https://news.ycombinator.com/item?id=33169469)
81. [TIL that using target="_blank" can make SPA perform worse ... - Reddit](https://www.reddit.com/r/webdev/comments/6kf8d0/til_that_using_target_blank_can_make_spa_perform/)
82. [A lot of websites use javascript "buttons" instead of hyperlinks, which](https://www.reddit.com/r/webdev/comments/1av6a50/a_lot_of_websites_use_javascript_buttons_instead/)
83. [How does Google create a customized right-click menu? Do ... - Reddit](https://www.reddit.com/r/webdev/comments/18sa56y/how_does_google_create_a_customized_rightclick/)
84. [We have input:email...input:tel...when do we get a custom context](https://www.reddit.com/r/webdev/comments/1ntkg8g/we_have_inputemailinputtelwhen_do_we_get_a_custom/)
85. [Maybe because I am out of loop with web development, but this](https://news.ycombinator.com/item?id=27130360)
86. [Creating a React context menu - LogRocket Blog](https://blog.logrocket.com/creating-react-context-menu/)
87. [Selection in CSS - Ahmad Shadeed](https://ishadeed.com/article/selection-in-css/)
88. [When is it OK to Disable Text Selection? - CSS-Tricks](https://css-tricks.com/when-is-it-ok-to-disable-text-selection/)
89. [Add touch to your site | Articles - web.dev](https://web.dev/articles/add-touch-to-your-site)
90. [Mobile Native · UX Design Agent Skill | AI UX Playground](https://aiuxplayground.com/skills/mobile-native)
91. [Understanding Computer Cursors | PDF | Cursor (User Interface)](https://www.scribd.com/document/885363202/Cursor-User-Interface-Wikipedia)
92. [desktop-principles | AgentArea Skills](https://agentarea.ai/skills/athevon-genjutsu-skills-jutsu-desktop-principles/)
93. [Fitts's Law and Hick's Law were written for a mouse. Do they ... - Reddit](https://www.reddit.com/r/UI_Design/comments/1vipbcl/fittss_law_and_hicks_law_were_written_for_a_mouse/)
94. [Kiosk Screen Flow and Touch Target Design - Azimut SDK](https://azimutlabs.com/resources/kiosk-ux/screen-flow)
95. [How to add a custom right-click menu to a webpage? - Stack Overflow](https://stackoverflow.com/questions/4909167/how-to-add-a-custom-right-click-menu-to-a-webpage)
96. [Context Menu | Modern Web Guidance - Chrome for Developers](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-components/context-menu)
97. [Shadcn Context Menu React Components – Shadcnuikit.com](https://shadcnuikit.com/components/context-menu)
98. [Buttons vs. Links: What's the Difference and Why Does it Matter](https://www.nngroup.com/videos/buttons-vs-links/)
99. [What's New in WCAG 2.1 | Web Accessibility Initiative (WAI) - W3C](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-21/)
100. [WCAG 2.1: What does it actually mean? - Frontside](https://frontside.com/blog/2018-07-14-what-is-new-in-wcag-2-1/)
101. [Pressed-State Feedback | Design Vocabulary](https://designvocabulary.com/en/entries/pressed-state/)
102. [Develop - dynamic updates - IBM](https://www.ibm.com/able/toolkit/develop/dynamic-updates/)
103. [Busy States for Async Settings: What an Agent Dashboard Should](https://zylos.ai/research/2026-11-27-busy-states-async-settings-agent-dashboards/)
104. [Why External Links Should Open in New Tabs - UX Movement](https://uxmovement.com/navigation/why-external-links-should-open-in-new-tabs/)
105. [Links and the Hover State – Baymard Institute](https://baymard.com/research-articles/links-hover-state)
106. [Is opening a new tab always a bad idea? : r/userexperience - Reddit](https://www.reddit.com/r/userexperience/comments/yksuwt/is_opening_a_new_tab_always_a_bad_idea/)
107. [Flow Tables by jpoindexter — AI Skill for Any LLM | TypingMind](https://www.typingmind.com/skills/jpoindexter-flow-tables)
108. [12 Types of Web App UI Design Patterns for SaaS in 2026](https://www.designstudiouiux.com/blog/web-app-ui-design-patterns/)
109. <https://inclusive-components.design/cards/>
110. [Link Area Delegation (Explainer) - Open UI](https://open-ui.org/components/link-area-delegation.explainer/)
111. [Accessibility Guides - issues tagged as Trusted Tester](https://rocketvalidator.com/accessibility-validation/axe/4.13?page=2&tag=Trusted+Tester)
112. [Accessible faux-nested interactive controls - Piccalilli](https://piccalil.li/blog/accessible-faux-nested-interactive-controls/)
113. [Lumeo Changelog — Release Notes and Version History](https://lumeo.nativ.sh/docs/changelog/)
114. [Calc Guide 7.5 - The Document Foundation Wiki](https://wiki.documentfoundation.org/images/f/f4/CG75-CalcGuide.pdf)
115. [Build a Draggable Element | Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/drag)
116. [UI/UX design glossary: 967 terms explained](https://www.designshifu.com/glossary/ui-ux-design)
117. [Modula Image Gallery – Photo Grid & Video Gallery](https://tr.wordpress.org/plugins/modula-best-grid-gallery/)
118. [cursor - CSS - MDN Web Docs](https://developer.mozilla.org/pt-BR/docs/Web/CSS/Reference/Properties/cursor)
119. [Manual of Style - Gwern.net](https://gwern.net/style-guide)
120. [Timing Guidelines for Exposing Hidden Content - NN/G](https://www.nngroup.com/articles/timing-exposing-content/)
121. [Visibility of System Status (Usability Heuristic #1)](https://www.nngroup.com/articles/visibility-system-status/)
122. [motion-and-interaction-craft.md - GitHub](https://github.com/CrazyPeshal/Collestro-Skills/blob/main/skills/collestro-design/references/motion-and-interaction-craft.md)
123. [Toggle-Switch Guidelines - NN/G](https://www.nngroup.com/articles/toggle-switch-guidelines/)
124. [Checkboxes: Design Guidelines - NN/G](https://www.nngroup.com/articles/checkboxes-design-guidelines/)
125. [Beyond the UI: The Complete Angular Accessibility Toolkit - devmio](https://devm.io/angular/beyond-the-ui-the-complete-angular-accessibility-toolkit)
126. [Web Accessibility. WCAG 2.2 made easy](https://www.usableyaccesible.com/archivos/Accessibility_Web_WCAG2_2_easy_EN_2025_revilla_carreras.pdf)
127. [User experience guidelines for Universal Windows Platform (UWP](https://download.microsoft.com/download/2/4/A/24A81A29-77CF-4AA5-967E-64E42554F21B/UWP%20app%20design%20guidelines%20v1509.pdf)
128. [Drop-Down Usability - Drop-Down UX – Baymard Institute](https://baymard.com/research-articles/drop-down-usability)
129. [10 key UX & UI Design elements that will provide the best positive](https://uxdesign.cc/10-key-ux-ui-design-elements-that-will-provide-the-best-positive-user-experience-f94c6323046e)
130. [5 Common Usability Pitfalls of Custom Designed Drop-Downs (31](https://baymard.com/research-articles/custom-dropdowns-cause-issues)
131. [Introducing the popover API | Blog - Chrome for Developers](https://developer.chrome.com/blog/introducing-popover-api)
132. [Stop Rebuilding Modals: A Deep Dive into the Element](https://medium.com/@beiselanja/stop-rebuilding-modals-a-deep-dive-into-the-dialog-element-4580cdbb7b20)
133. [Dialog API vs Popover API: Which One Should You Actually Use?](https://www.syncfusion.com/blogs/post/dialog-api-vs-popover-api)
134. [Dialog widget (modal, popup, lightbox, overlay) - ADG](https://www.accessibility-developer-guide.com/examples/widgets/dialog/)
135. [HTML Dialog Element, Popover and inert: A Clear Guide (2026)](https://ampersandtutorials.com/html/html-dialog-popover-and-inert/)
136. [Popover and dialog - web.dev](https://web.dev/learn/css/popover-and-dialog)
137. [Dialog UI: anatomy, variants and examples - Kombai](https://kombai.com/glossary/dialog/)
138. [HTML | Modern Web Guidance - Chrome for Developers](https://developer.chrome.com/docs/modern-web-guidance/guides/html/html)
139. [Cancel vs Close: Design to Distinguish the Difference - NN/G](https://www.nngroup.com/articles/cancel-vs-close/)
140. [Progressive Disclosure - NN/G](https://www.nngroup.com/articles/progressive-disclosure/)
141. [Accelerators Maximize Efficiency in User Interfaces - NN/G](https://www.nngroup.com/articles/ui-accelerators/)
142. [Usability 101: Introduction to Usability - NN/G](https://www.nngroup.com/articles/usability-101-introduction-to-usability/)
143. [Progressive Disclosure (Video) - NN/G](https://www.nngroup.com/videos/progressive-disclosure/)
144. [Cognitive Load in UX Design - Sigma](https://www.thesigma.co/cognitive-load)
145. [Designing Effective Contextual Menus: 10 Guidelines - NN/G](https://www.nngroup.com/articles/contextual-menus-guidelines/)
146. [Refactoring UI Skill Architecture](https://drive.google.com/open?id=1ydOjRziv5EkPWbOyHUSPYVDqvPDv6ATGDWwbAd_P59o)
147. [Button Hierarchy: What Design Systems Recommend - Ömer Gülçiçek](https://omergulcicek.com/en/blog/button-hierarchy-design-systems)
148. [All buttons – Material Design 3](https://m3.material.io/components/all-buttons)
149. [Button Design Best Practices: Size, Color, Copy, and Placement](https://www.inspoai.io/blogs/button-design-best-practices)
150. [Dangerous UX: Consequential Options Close to Benign Options](https://www.nngroup.com/articles/proximity-consequential-options/)
151. [Admin Console Architect (Grade A) - Claude Skill | Skills Directory](https://www.skillsdirectory.com/skills/nikhil-vibing-admin-console-architect)
152. [How To Manage Dangerous Actions In User Interfaces](https://www.smashingmagazine.com/2024/09/how-manage-dangerous-actions-user-interfaces/)
153. [Design Button Hierarchy (Grade A) - Claude Skill - Skills Directory](https://www.skillsdirectory.com/skills/jeffreytse-design-button-hierarchy)
154. [Provide a Hover Delay of 300–500 MS for Hover-Based Drop-Down](https://baymard.com/research-articles/dropdown-menu-flickering-issue)
155. [Designing UI Without Hover: Patterns for Touch Users](https://www.72technologies.com/blog/hover-states-touch-users-design-patterns)
156. [jQuery-menu-aim vs codesandbox-client - LibHunt](https://www.libhunt.com/compare-jQuery-menu-aim-vs-codesandbox-client)
157. [Creating a pointer-friendly submenu experience | React Aria - Adobe](https://react-aria.adobe.com/blog/creating-a-pointer-friendly-submenu-experience)
158. [CSS Hover Effects Done Right: Focus, Touch, Tooltips](https://webdesignerwall.com/tutorials/maximize-the-use-of-hover)
159. [Heuristic 7_Letter](https://media.nngroup.com/media/articles/attachments/Heuristic_7_Letter_compressed.pdf)
160. [Heuristic Evaluation Workbook](https://media.nngroup.com/media/articles/attachments/Heuristic_Evaluations_Workbook.pdf)
161. [10 Usability Heuristics for User Interface Design - NN/G](https://www.nngroup.com/articles/ten-usability-heuristics/)
162. [Developing a Keyboard Interface | APG | WAI - W3C](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/)
163. [sorrycc/product-words: Expert words that make products ... - GitHub](https://github.com/sorrycc/product-words)
164. [Recognition Over Recall - AI Skill for Any LLM - TypingMind](https://www.typingmind.com/skills/deibler-recognition-over-recall)
165. [Power Law of Practice: How the Learning Curve Shapes UX](https://www.ux-guidelines.com/power-law-of-practice.html)
166. [Best Practices for Designing Intuitive Navigation in Web Applications](https://tms-outsource.com/blog/posts/best-practices-for-designing-intuitive-navigation-in-web-applications/)
167. [Ui Ux Cognition Heuristics And Navigation (Grade A) - Claude Skill](https://www.skillsdirectory.com/skills/the-vibey-project-ui-ux-cognition-heuristics-and-navigation)
168. [heuristics.md - educlopez/ui-craft - GitHub](https://github.com/educlopez/ui-craft/blob/main/skills/ui-craft/references/heuristics.md)
169. [Accessibility Features - Coval Documentation](https://docs.coval.ai/guides/accessibility)
170. [Skip Links, Command Palettes & Conflict-Free Shortcuts - JREAM](https://jream.com/learn/accessibility-and-inclusive-ui/keyboard-and-focus-architecture/skip-links-and-keyboard-shortcuts)
171. [Screen Reader Ropes Course - SeaMonster Studios](https://seamonsterstudios.com/accessibility/screen-reader-ropes-course/)
172. [Keyboard Accessibility Testing: 8 Practical Checks Anyone Can Do](https://ananyoo.com/keyboard-accessibility-testing/)
173. [Microinteractions in UX Design](https://uxplaybook.org/uxglossary/microinteractions)
174. [Microinteraction by Altaf A. Pinjari on Dribbble](https://dribbble.com/shots/5110732-Microinteraction)
175. [The 4 Components of a Microinteraction | by ZURB - Prototypr](https://blog.prototypr.io/the-4-components-of-a-microinteraction-836732173c7c)
176. [The Role of Micro-interactions in Modern UX | IxDF](https://ixdf.org/literature/article/micro-interactions-ux)
177. [Micro-Interactions: 15 Examples and How to Design Them - ExodeUI](https://www.exodeui.com/learn/micro-interactions/)
178. [Executing UX Animations: Duration and Motion Characteristics - NN/G](https://www.nngroup.com/articles/animation-duration/)
179. [Button States in UI Design: 6 States With CSS Examples](https://better-design.com/blog/button-states)
180. [Micro Interaction Design for Better Product UX | Ripplix](https://www.ripplix.com/blog/micro-interaction-design)
181. [What Is Functional Motion Design and How to Add It to Your Web App?](https://www.rocket.new/blog/what-is-functional-motion-design-how-to-add-it-to-web-app)
182. [Motion — UI Craft docs](https://skills.smoothui.dev/docs/motion)
183. [ai-web-design-codex/07-aesthetics-and-trends/micro-interactions](https://github.com/Eneryleen/ai-web-design-codex/blob/main/07-aesthetics-and-trends/micro-interactions-and-motion.md)
184. [Optimizing Interactions in Complex Layouts | Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/interactions-in-complex-layouts)
185. [Why don't HTML elements have a CSS cursor pointer by](https://ux.stackexchange.com/questions/105024/why-dont-button-html-elements-have-a-css-cursor-pointer-by-default)
186. [Buttons have cursor: pointer by default, but should not for ... - GitHub](https://github.com/tailwindlabs/tailwindcss/issues/8961)
187. [Give Clickable Elements a Pointer Cursor - CSS-Tricks](https://css-tricks.com/snippets/css/give-clickable-elements-a-pointer-cursor/)
188. [Buttons & Links - Accessibility Solutions](https://a11y-solutions.stevenwoodson.com/solutions/semantics/buttons-and-links/)
189. [cursor: pointer or cursor: default ? : r/webdev - Reddit](https://www.reddit.com/r/webdev/comments/1k6vn0b/cursor_pointer_or_cursor_default/)
190. [Should button cursors be a finger or an arrow? The CSS ... - note](https://note.com/2gnote/n/ne625501234d0?hl=en)
191. [css/css-forms - Meziantou.Framework](https://framework.meziantou.net/webplatform/wpt-coverage/css/css-css-forms.html)
192. [cursor CSS property - MDN Web Docs](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/cursor)
193. [cursor - CSS - MDN Web Docs](https://developer.mozilla.org/es/docs/Web/CSS/Reference/Properties/cursor)
194. [Rearrange Items with Drag and Drop | Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/drag-and-drop)
195. [Drag–and–Drop: How to Design for Ease of Use - NN/G](https://www.nngroup.com/articles/drag-drop/)
196. [Web Usability Articles, Videos, Reports, and Training Courses - NN/G](https://www.nngroup.com/topic/web-usability/)
197. [Button Design: Best Practices for Optimal UI Buttons - Baymard](https://baymard.com/blog/button-design)
198. [Buttons, Links, Selects & Switches as UX Primitives: A Systems](https://medium.com/design-bootcamp/buttons-links-selects-switches-as-ux-primitives-a-systems-approach-for-multi-archetype-fd2ec0d0e633)
199. [Accessibility Articles, Videos, Reports, and Training Courses - NN/G](https://www.nngroup.com/topic/accessibility/)
200. [Usability Pitfalls of Disabled Buttons, and How To Avoid Them](https://www.smashingmagazine.com/2021/08/frustrating-design-patterns-disabled-buttons/)
201. [Designing Interactive Buttons: The Ultimate Guide for Web Developers](https://hanaasadoqi.hashnode.dev/designing-interactive-buttons-the-ultimate-guide-for-web-developers)
202. [Custom Button Actions | Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/custom-button-actions)
203. [Ux Destructive Action Copy (Grade A) - Claude Skill | Skills Directory](https://www.skillsdirectory.com/skills/intense-visions-ux-destructive-action-copy)
204. [Optimistic Updates in Frontend Development: Instant Feedback](https://apptech.com.pk/blog/optimistic-updates-in-frontend)
205. [Eliminating Loading Indicators: The Architecture of Optimistic User](https://medium.com/@aumaidkh/eliminating-loading-indicators-the-architecture-of-optimistic-user-interfaces-bcbca58502a9)
206. [The “Optimistic UI” Illusion: Handling State When the User Goes Offline](https://themuhammadismail.com/blog/optimistic-ui-handling-offline-state)
207. [Optimistic UI Updates Explained Simply: How Apps Feel Instant](https://dev.to/abdullahmubin/optimistic-ui-updates-explained-simply-how-apps-feel-instant-even-before-the-server-responds-3n4p)
208. [red-hat-design-system/docs/patterns/alert/accessibility.md at main](https://github.com/RedHat-UX/red-hat-design-system/blob/main/docs/patterns/alert/accessibility.md?plain=1)
209. [Do you know when and where to use toast notifications? | SSW.Rules](https://www.ssw.com.au/rules/toast-notifications)
210. [Snackbar Accessibility Issues #16549 - WordPress/gutenberg - GitHub](https://github.com/WordPress/gutenberg/issues/16549)
211. [PWA Accessibility: SPA Focus, Standalone Mode, WCAG 2.2](https://progressivewebapps.com/design/accessibility/)
212. [Delete - Primer](https://primer.style/product/scenario-patterns/delete/)
213. [Replacing Toasts with Accessible User Feedback Patterns](https://dev.to/miasalazar/replacing-toasts-with-accessible-user-feedback-patterns-1p8l)
214. [Toast UI design, timing and the stacking rules that work - Setproduct](https://www.setproduct.com/blog/toast-ui-design)
215. [How are we making toasts accessible? : r/Frontend - Reddit](https://www.reddit.com/r/Frontend/comments/1v2g9ua/how_are_we_making_toasts_accessible/)
216. [Effects of Interaction Modes and Habituation on User Attention](https://www.diva-portal.org/smash/get/diva2:1394493/FULLTEXT01.pdf)
217. [Confirmation Dialogs Can Prevent User Errors — If Not Overused](https://www.nngroup.com/articles/confirmation-dialog/)
218. [Undo Instead of 'Are You Sure?': Designing Reversible Actions in](https://www.lochana.co/blog/undo-reversible-actions)
219. [include, an agent skill from ghaida/intent - Deska](https://deska.dev/skills/ghaida/intent/include)
220. [Destructive deletes: warn vs recovery : r/UXDesign - Reddit](https://www.reddit.com/r/UXDesign/comments/141m6av/destructive_deletes_warn_vs_recovery/)
221. [Adapt to the form factor | Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/user-experience/form-factor-adaptation)
222. [Material Design vs Apple Human Interface Guidelines](https://inspireca.design/blog/material-design-vs-apple-human-interface-guidelines)
223. [UI/UX – Button Design Basic Rules - My Brother Darryl](https://www.mybrotherdarryl.com/ui-ux-button-design-basic-rules/)
224. [Size matters! Accessibility and Touch Targets | by Zac Dickerson](https://medium.com/@zacdicko/size-matters-accessibility-and-touch-targets-56e942adc0cc)
225. [Finger-Friendly Design: Ideal Mobile Touch Target Sizes](https://uxmovement.com/mobile/finger-friendly-design-ideal-mobile-touch-target-sizes/)
226. [3-D Finite-Element Models of Human and Monkey Fingertips to](https://ebooks.asmedigitalcollection.asme.org/biomechanical/article-pdf/125/5/682/5767639/682_1.pdf)
227. [How Do Users Really Hold Mobile Devices? - UXmatters](https://www.uxmatters.com/mt/archives/2013/02/how-do-users-really-hold-mobile-devices.php)
228. [The thumb zone: where do buttons go on a phone?](https://ux.center/en/patterns/thumb-zone/)
229. [Thumb-Friendly Navigation & Word-Oriented Design for Mobile UX](https://www.monterail.com/blog/thumb-friendly-navigation-word-oriented-design)
230. [Modern Touch-Friendly Design | AddyOsmani.com](https://addyosmani.com/blog/touch-friendly-design/)
231. [Responsive Web Design Architecture](https://drive.google.com/open?id=1AByQOmkAG9jrBMSeSGkQQLCR1rxLAExvwOKpj6EK0h8)
232. [Fitts' Law: What Is It and How Is It Applied in UX Design? | Bootcamp](https://medium.com/design-bootcamp/what-is-fitts-law-and-how-to-apply-it-in-ux-design-63f386c968ad)
233. [Responsive and Adaptive Design for PWAs - Progressive Web Apps](https://progressivewebapps.com/design/responsive-and-adaptive/)
234. [How to remove/ignore :hover css style on touch devices](https://stackoverflow.com/questions/23885255/how-to-remove-ignore-hover-css-style-on-touch-devices)
235. [Responsive Web Design: Best Practices for Every Screen - Tenfic](https://tenfic.com/blog/responsive-web-design-best-practices/)
236. [ui-ux-ref/ux-guidelines.html at main - GitHub](https://github.com/devanshutak25/ui-ux-ref/blob/main/ux-guidelines.html)
237. [Pointer Events - W3C](https://www.w3.org/TR/pointerevents3/)
238. [Accessibility Coding Guidelines | Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/accessibility/accessibility)
239. [All WCAG 2.1 Techniques | WAI - W3C](https://www.w3.org/WAI/WCAG21/Techniques/)
240. [Maps and WCAG 2.1 / Minnesota IT Services](https://mn.gov/mnit/about-mnit/accessibility/training/wcag2.1/maps.jsp)
241. [WCAG 2.0 vs. 2.1: What You Should Know | 3Play Media](https://www.3playmedia.com/blog/know-wcag21/)
242. [iOS vs Android: Design Differences by HIG and M3 - ux.center](https://ux.center/en/guides/ios-vs-android-design/)
243. [Understanding Guideline 2.5: Input Modalities | WAI - W3C](https://www.w3.org/WAI/WCAG22/Understanding/input-modalities.html)
244. [UI & Styling: WCAG Accessibility (a11y) in Modern React - TheZift](https://www.thezift.com/hub/ui-styling-wcag-accessibility-a11y-in-modern-react)
245. [Complete List of WAI ARIA Roles and Their Uses - WPShout](https://wpshout.com/wai-aria-roles/)
246. [WCAG for AI agents: 18 checks and what the research says](https://www.cosmos.studio/blog/agent-accessibility-guidelines)
247. [Keyboard input - Module 10 - ESDC / IT Accessibility office](https://bati-itao.github.io/learning/esdc-self-paced-web-accessibility-course/module10/keyboard-input.html)
248. [Why do Enter and Space keys behave differently for buttons?](https://stackoverflow.com/questions/16090578/why-do-enter-and-space-keys-behave-differently-for-buttons)
249. [Accessible Button Example - HTML, ARIA & WCAG - a11yman](https://www.a11yman.com/components/button)
250. [Accessible Menu & Menu Button: ARIA Pattern + Code](https://accessibility.build/guides/accessible-menu)
251. [WAI-ARIA - an introduction to Accessible Rich Internet Applications](https://patrickhlauke.github.io/aria/presentation/)
252. [WAI-ARIA Authoring Practices 1.1 - W3C](https://www.w3.org/TR/2015/WD-wai-aria-practices-1.1-20151119/)
253. [Understanding Focus Indicators for Web Accessibility](https://www.a11y-collective.com/blog/focus-indicator/)
254. [Focus Rings Done Right: Accessible, On-Brand Keyboard UI](https://www.72technologies.com/blog/focus-rings-keyboard-ui-design)
255. [Accessible Focus States & :focus-visible (WCAG 2.2) | ExodeUI](https://www.exodeui.com/learn/accessible-focus-states/)
256. [IBM Cognos Analytics Version 12.0.x: Accessibility Guide](https://www.ibm.com/docs/en/SSEP7J_12.0.0/pdf/ca_accessibility.pdf)
257. [Toolbar Example | APG | WAI - W3C](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/examples/toolbar/)
258. [Accessibility — How to Navigate a Website with the Keyboard?](https://medium.com/design-bootcamp/accessibility-how-to-navigate-a-website-with-the-keyboard-51b2b657bd46)
259. [Mobile-First UX: Designing Small Business Sites for Phones | Kodbee](https://kodbee.com/blog/mobile-first-ux-designing-small-business-sites-for-phones)
260. [App-Like UX Patterns for PWAs: Touch, Viewport, Keyboard](https://progressivewebapps.com/design/app-like-ux/)
261. [Ux Design Principles (Grade A) - Claude Skill](https://www.skillsdirectory.com/skills/alpham8-ux-design-principles)
262. [Copy button | Modern Web Guidance - Chrome for Developers](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-components/copy-button)
263. [Ten types of website navigation menus, and when to use each](https://cloud9.agency/blogs/types-of-website-navigation-menus/)
264. [Act on Press | Hacker News](https://news.ycombinator.com/item?id=40458655)
265. [RoleCall vs AI Dungeon | Interactive Storytelling](https://rolecallstudios.com/compare/ai-dungeon)
266. [SillyTavern vs NovelAI (2026): Which Is Better for AI Roleplay](https://arcanumrpgs.com/blog/sillytavern-vs-novelai/)
267. <https://www.shapeof.ai/>
268. [IBM Carbon motion example: Productive versus expressive - Unfairly](https://www.unfairly.ai/steal/ibm-productive-expressive-motion/)
269. [A complete SillyTavern UI overhaul with a visual novel layout](https://github.com/seeker24601/SillyTavern-seeker)
270. [Mode (Computer Interface) | Encyclopedia MDPI](https://encyclopedia.pub/entry/34903)
271. [Dark mode: how it affects usability and design](https://then.agency/en/articoli/dark-mode)
272. [Readability: The Optimal Line Length - Baymard](https://baymard.com/research-articles/line-length-readability)
273. [SillyTavern vs Agnai vs RisuAI Compared - Sipplay](https://sipplay.ai/blog/sillytavern-vs-agnai-vs-risuai)
274. [How To Build a Performant AI Markdown Renderer - Tiger's Place](https://tigerabrodi.blog/how-to-build-a-performant-ai-markdown-renderer)
275. [[Bug]: Desktop Chat window auto-scrolls erratically and fights user](https://github.com/NousResearch/hermes-agent/issues/38272)
276. [Accordion Editing and Apple Picking: Early Generative-AI User](https://www.nngroup.com/articles/accordion-editing-apple-picking/)
277. [Conversation Graph: Making ChatGPT Branching Usable for](https://community.openai.com/t/conversation-graph-making-chatgpt-branching-usable-for-serious-research/1393936)
278. [apple-design by emilkowalski - The Skill Leaderboard](https://www.skillleaderboard.com/skill/emilkowalski/apple-design)
279. [Motion – Material Design 3](https://m3.material.io/styles/motion/overview/how-it-works)
280. [Handling the Mobile Virtual Keyboard with visualViewport](https://www.observerviewport.com/core-observer-fundamentals-browser-apis/visual-viewport-and-mobile-viewport-units/handling-the-mobile-virtual-keyboard-with-visualviewport/)
281. [Accessible AI Chat Interfaces & Conversational UI](https://accessibility.build/guides/accessible-ai-chat)
282. [Haptic feedback in PWA's on IOS - Reddit](https://www.reddit.com/r/PWA/comments/1o69ymd/haptic_feedback_in_pwas_on_ios/)
283. [View Transitions cross document is finally shippable in May 2026](https://www.reddit.com/r/webdev/comments/1t0xx0u/view_transitions_cross_document_is_finally/)
284. [transition-behavior CSS property - MDN Web Docs - Mozilla](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/transition-behavior)
285. [Best AI chatbot for roleplay 2026, compared by use case](https://xovotechnologies.com/insights/best-ai-chatbot-for-roleplay-2026)
286. [Features and improvements for Character.AI - Reddit](https://www.reddit.com/r/CharacterAI/comments/1fpazqp/mega_thread_what_features_and_improvements_would/)
287. [RisuAI vs SillyTavern: Roleplay Chat Apps Comparison (2026)](https://faun.dev/toolbox/risuai-vs-sillytavern/)
288. [Transitions — Ren'Py Documentation](https://www.renpy.org/doc/html/transitions.html)
289. [Disco Elysium: Working on UI Design - 80 Level](https://80.lv/articles/disco-elysium-working-on-ui-design)
290. [Designing Text UX for Effortless Reading - GDC Vault](https://www.gdcvault.com/play/1025104/Designing-Text-UX-for-Effortless)
291. [Citizen Sleeper 2 proves game development "is more accessible](https://www.creativebloq.com/3d/video-game-design/game-development-is-more-accessible-than-ever-how-citizen-sleeper-2-was-created-without-coding)
292. [Transition when changing expressions in a character : r/RenPy](https://www.reddit.com/r/RenPy/comments/imdfxe/efficient_coding_transition_when_changing/)
293. [Advanced Game Design - A Systems Approach PDF - Scribd](https://www.scribd.com/document/633442868/Advanced-Game-Design-A-Systems-Approach-pdf)
294. [Designing Game Feel.A Survey - arXiv](https://arxiv.org/html/2011.09201v1)
295. [Guidelines for Human-AI Interaction - Microsoft](https://www.microsoft.com/en-us/research/wp-content/uploads/2019/01/Guidelines-for-Human-AI-Interaction-camera-ready.pdf)
296. [Generative UI and Outcome-Oriented Design - NN/G](https://www.nngroup.com/articles/generative-ui/)
297. [Guidelines for human-AI interaction design - Microsoft Research](https://www.microsoft.com/en-us/research/blog/guidelines-for-human-ai-interaction-design/)
298. [Accessibility - VNDev Wiki](https://vndev.wiki/Accessibility)
299. [Game Feel: 20 Principles Explained with Animations and Godot Code](https://www.manuelsanchezdev.com/blog/game-feel-principles-animated-godot)
300. [1258 Emil Kowalski 6ad889c1 (Grade A) - Claude Skill](https://www.skillsdirectory.com/skills/tools-only-1258-emil-kowalski-6ad889c1)
301. [Find Animation Opportunities by emilkowalski — AI Skill for Any LLM](https://www.typingmind.com/skills/emilkowalski-find-animation-opportunities)
302. [Have you ever got anything better than sillyTavern? - Reddit](https://www.reddit.com/r/SillyTavernAI/comments/1lt8wbg/have_you_ever_got_anything_better_than_sillytavern/)
303. [Optimal Line Length for Reading AI Markdown Output - Prism MD](https://www.prismmd.app/blog/optimal-line-length-for-reading-ai-markdown)
304. [Optimal line length and line height: 6 steps to set both - Adamarant](https://adamarant.com/en/blog/optimal-line-length-and-line-height-6-steps-to-set-both)
305. [Optimal Line Length for Readability: The 50–75 Character ... - UXPin](https://www.uxpin.com/studio/blog/optimal-line-length-for-readability/)
306. [Dark mode, astigmatism and eye strain: the evidence - Cyrus Sarkosh](https://csarko.sh/research/check-your-eyes-before-your-theme)
307. [Controlling Line Length in CSS for Better Readability](https://blog.openreplay.com/controlling-line-length-css-readability/)
308. [The ideal line length for digital text - DEV Community](https://dev.to/robole/the-ideal-line-length-for-digital-text-2d5i)
309. [Do you prefer dialogue window being placed at bottom or at the right](https://www.reddit.com/r/rpg_gamers/comments/1pmbamp/do_you_prefer_dialogue_window_being_placed_at/)
310. [It's more than picking a pretty font | by Allie Paschal | UX Collective](https://uxdesign.cc/its-more-than-picking-a-pretty-font-10897b392940)
311. [iOS Input Zoom: Why 16px Fixes Your Mobile Form Fields](https://ugstechnology.com/ios-input-zoom-16px/)
312. [What Font Size Should Body Text Be? 16px Minimum - Greadme](https://www.greadme.com/blog/seo/best-font-sizes-for-readability-complete-guide)
313. [How Typography and Tone Evolve in the Dark | by Jeba Fariha](https://medium.com/@farihajeba77/writing-for-the-night-owl-how-typography-and-tone-evolve-in-the-dark-371577c7e62e)
314. [Designing for Comfort: How Light and Dark Modes Shape User](https://medium.com/design-bootcamp/designing-for-comfort-how-light-and-dark-modes-shape-user-experience-74d7760c7406)
315. [Dark Mode: What the Science Actually Says, and Why You'll Use It](https://blog.farlaketech.com/dark-mode-what-the-science-actually-says-and-why-youll-use-it-anyway/)
316. [Why Dark Mode Can Make Astigmatism Worse (Halation)](https://www.astigmatismofit.com/blog/dark-mode-vs-light-mode-astigmatism)
317. [Dark Mode and Astigmatism: Why Text Glows, and the Fix - Skopia](https://getskopia.com/blog/dark-mode-astigmatism)
318. [Okay so I got LLM running locally on my computer. So I don't have to](https://forum.weightgaming.com/t/okay-so-i-got-llm-running-locally-on-my-computer-so-i-dont-have-to-worry-about-character-ais-censorship-or-other-online-bots-limited-chats-per-day/39963)
319. [Disco Elysium is great! But it could be better if the typography was](https://www.reddit.com/r/DiscoElysium/comments/tbkir2/disco_elysium_is_great_but_it_could_be_better_if/)
320. [MEGUMIN SUITE V7 Your preset, your memory, your NPCs ... - Reddit](https://www.reddit.com/r/SillyTavernAI/comments/1tgow6t/megumin_suite_v7_your_preset_your_memory_your/)
321. [AI Chat UI Best Practices: Chatbot Design Patterns for 2026](https://thefrontkit.com/blogs/ai-chat-ui-best-practices)
322. [Smooth Text Streaming in AI SDK v5 | Upstash Blog](https://upstash.com/blog/smooth-streaming)
323. [Tutorial: Stream an AI response token-by-token - djust docs](https://docs.djust.org/guides/tutorial-streaming-ai/)
324. [Changelog - Gradio](https://gradio.app/changelog)
325. [Learning Curve? : r/KindroidAI - Reddit](https://www.reddit.com/r/KindroidAI/comments/1veil9q/learning_curve/)
326. [Looking for some help getting started : r/KindroidAI - Reddit](https://www.reddit.com/r/KindroidAI/comments/1xmx8mk/looking_for_some_help_getting_started/)
327. [User Settings | docs.ST.app - SillyTavern Documentation](https://docs.sillytavern.app/usage/user-settings/)
328. [Community Update - February 2025 : r/CharacterAI - Reddit](https://www.reddit.com/r/CharacterAI/comments/1izy6v8/community_update_february_2025/)
329. [Is there a way to preserve swipes without making a million branches?](https://www.reddit.com/r/SillyTavernAI/comments/1ahtylp/is_there_a_way_to_preserve_swipes_without_making/)
330. [[FEATURE_REQUEST] Swipes on every AI message, not just the](https://github.com/SillyTavern/SillyTavern/issues/1731)
331. [AI Chat Tools Don't Match How We Actually Think - Medium](https://medium.com/@nikivergis/ai-chat-tools-dont-match-how-we-actually-think-exploring-the-ux-of-branching-conversations-259107496afb)
332. [Chatting | docs.ST.app - SillyTavern Documentation](https://docs.sillytavern.app/usage/chatting/)
333. [Show HN: 1667, a terminal UI for writing fiction with language models](https://news.ycombinator.com/item?id=49330604)
334. [Mode (user interface) - Wikipedia](<https://en.wikipedia.org/wiki/Mode_(user_interface)>)
335. [[Release] Narrative Engine - I built a standalone AI Dungeon Master](https://www.reddit.com/r/SillyTavernAI/comments/1spqqb2/release_narrative_engine_i_built_a_standalone_ai/)
336. [The 5 Qualities of Site-Specific AI Chatbots](https://www.nngroup.com/articles/dimensions-of-ai-chatbots/)
337. [The User Experience of Chatbots - NN/G](https://www.nngroup.com/articles/chatbots/)
338. [Kindroid Review: Is this AI Girlfriend Worth \$11.66 a Month?](https://pippinclub.com/blog/kindroid/)
339. [GitHub - mattjaybe/SillyTavern-Pathweaver](https://github.com/mattjaybe/SillyTavern-Pathweaver)
340. [Advanced Settings - | NovelAI Documentation](https://docs.novelai.net/ja/text/editor-jp/advancedsettings/)
341. [NovelAI vs SillyTavern: Which Should You Use in 2026? | LoreWeaver](https://www.loreweaverai.com/compare/novelai-vs-sillytavern)
342. [Kindroid - AI companion app with memory, voice & selfies - Toolso AI](https://toolso.ai/tool/kindroid)
343. [SillyTavern Guides for Setup, Mobile, Backups and Fixes](https://sillytavernonline.com/guides/)
344. [Selected (page 6) - Ilya Birman](https://ilyabirman.net/meanwhile/selected/page-6/)
345. [RisuAI vs SillyTavern: Which Frontend Is Right for You?](https://charactercardconverter.com/guides/risuai-vs-sillytavern)
346. [Story Settings - | NovelAI Documentation](https://docs.novelai.net/en/text/editor/storysettings/)
347. [This is genuinely the worst ui change I have ever seen, worse then](https://www.reddit.com/r/JanitorAI_Official/comments/1urhy6g/this_is_genuinely_the_worst_ui_change_i_have_ever/)
348. [Motion | Carbon Design System](https://www.carbondesignsystem.com/building-blocks/foundations/motion)
349. [Adding Motion Physics with Jetpack Compose - Material Design](https://m3.material.io/blog/m3-expressive-motion-theming)
350. <https://dinoyraj.com/material-3-expressive-skill/docs/platforms>
351. [apple-design Skill for Claude Code & Codex: UI Motion | OpenDesign](https://open-design.ai/skills/apple-design/)
352. [Building Fluid Interfaces - Design Blog - Break Free Graphics](https://www.breakfreegraphics.com/design-blog/building-fluid-interfaces/)
353. [Motion – Material Design 3](https://m3.material.io/styles/motion/overview/specs)
354. [unknown_url](http://docs.google.com/unknown_url)
355. [JS and CSS spring generation - Motion.dev](https://motion.dev/docs/spring)
356. [emil-kowalski.md - kylezantos/design-motion-principles - GitHub](https://github.com/kylezantos/design-motion-principles/blob/main/skills/design-motion-principles/references/emil-kowalski.md)
357. [emil-design-eng Skill for Claude Code & Codex | OpenDesign](https://open-design.ai/skills/emil-design-eng/)
358. [emilkowal-animations, an agent skill from pproenca/dot-skills - Deska](https://deska.dev/skills/pproenca/dot-skills/emilkowal-animations)
359. [How I make brand videos in code - Hribhav Panchal](https://www.hribhav.co/experiments/brand-videos-in-code)
360. [CSS Transition Guide: Creating Smooth Web Animations - RJL Studio](https://www.rjl.studio/post/css-transition-animations-guide)
361. [Animate — AI Agent Skill by Emil Kowalski | AgenticSkills](https://agenticskills.io/skills/animate)
362. [Emil Kowalski: Find Animation Opportunities Agent Skill - Onei AI](https://onei.ai/skills/emil-kowalski-find-animation-opportunities)
363. [How to make a game feel better by only altering its surface. - Reddit](https://www.reddit.com/r/gamedev/comments/u75rh/juice_it_or_loose_it_how_to_make_a_game_feel/)
364. [An Empirically Grounded Framework for Juicy Design](https://dl.digra.org/index.php/dl/article/download/936/936/933)
365. [05 · Interaction, motion, and feedback - LearningUX](https://learningux.com/en/modules/05-interaction-motion/)
366. [Media & System APIs: Wake Lock, Clipboard, PiP & More](https://progressivewebapps.com/capabilities/media-and-system/)
367. [How to Make Your Website Vibrate with Web Haptics – Tutorial Emka](https://emka.web.id/en/2026/03/how-to-make-your-website-vibrate-with-web-haptics.html)
368. [haptic-web - Boilerplate Store](https://store.boilerplate.com/product/npm/haptic-web)
369. [Sound & Touch: Design Beyond the Screen](https://design.google/library/ux-sound-haptic-material-design)
370. [Motion - petal-elements](https://petal.anontokyo.vip/catalog/about/motion/)
371. [Ui Sound Designer (Grade A) - Claude Skill | Skills Directory](https://www.skillsdirectory.com/skills/nikhil-vibing-ui-sound-designer)
372. [React Hook for Sound Effects | PDF | Computer File | Mp3 - Scribd](https://www.scribd.com/document/683605741/Use-sound-a-React-Hook-That-Lets-You-Play-Sound-Effects)
373. [Accessibility Checklist - Craft Innovations](https://craftinnovations.global/wp-content/uploads/2025/11/accessibility-checklist-by-craft-innovations.pdf)
374. [Game Audio Director (Grade A) - Claude Skill](https://www.skillsdirectory.com/skills/alterlab-ieu-game-audio-director)
375. [Sound attributes - Material Design](https://m2.material.io/design/sound/sound-attributes.html)
376. [Button Sounds – collection of professionally-recorded button clicks](https://news.ycombinator.com/item?id=50638032)
377. [Why Streaming AI Chat Breaks Flutter Markdown - DEV Community](https://dev.to/k9i/why-streaming-ai-chat-breaks-flutter-markdown-and-how-we-built-markdownkit-3i10)
378. [Animation - Streamdown](https://streamdown.ai/docs/animation)
379. [Markdown Chatbot with Streamdown - AI SDK](https://ai-sdk.dev/cookbook/next/markdown-chatbot-with-memoization)
380. [Teaser | Modern Web Guidance - Chrome for Developers](https://developer.chrome.com/docs/modern-web-guidance/guides/visual-design/teaser)
381. [CSS Clipping Mask: Clip-Path vs Mask-Image Explained - XenonStack](https://www.xenonstack.com/blog/css-mask-clip-path-property)
382. [Public CSS API « Extending | WireKit Docs](https://docs.wirekit.app/extending/public-css-api)
383. [Progressive Blur (Grade A) - Claude Skill - Skills Directory](https://www.skillsdirectory.com/skills/harmitx7-progressive-blur)
384. [Introducing the Prome Visual Novel Extension - A add-on for ST's](https://www.reddit.com/r/SillyTavernAI/comments/1h9yhhs/introducing_the_prome_visual_novel_extension_a/)
385. [How I set up a full Visual Novel style in SillyTavern (Setup Guide](https://www.reddit.com/r/SillyTavernAI/comments/1v83n08/how_i_set_up_a_full_visual_novel_style_in/)
386. [Visual Novel (VN) Mode | docs.ST.app - SillyTavern Documentation](https://docs.sillytavern.app/usage/user-settings/visual-novel/)
387. [Tinder Swipe UI Kit in SwiftUI: The Card Deck Code - VP0](https://vp0.com/blogs/tinder-swipe-ui-kit-swiftui-code)
388. [not happy, but finally 60 fps in my Three.js app (iOS to follow next)](https://www.reddit.com/r/threejs/comments/1s3gzho/how_i_eliminated_frame_drops_on_android_not_happy/)
389. [View Transitions API Building Native Feeling Web Apps - Egnworks](https://www.egnworks.com/blog/view-transitions-api-building-native-feeling-web-apps/)
390. [Smooth transitions with the View Transition API | View Transitions](https://developer.chrome.com/docs/web-platform/view-transitions)
391. [View Transitions API: Live Examples for SPA and Multi-Page - We.Inc](https://we.inc/guides/view-transitions)
392. [Enter and exit transitions - youmightnotneed](https://youmightnotneed.dev/rules/discrete-transitions)
393. [starting-style CSS at-rule - MDN Web Docs](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@starting-style)
394. [linear() CSS function - MDN Web Docs - Mozilla](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/easing-function/linear)
395. [SillyTavern Alternatives: 8 Options Compared (2026) - RolePlaya](https://roleplaya.com/blog/sillytavern-alternative/)
396. [Mobile-Friendliness Audit - rmhstudios.com docs (0.1.0)](https://docs.rmhstudios.com/en/latest/mobile-friendliness-audit.html)
397. [dvh doesn't solve the mobile keyboard problem. I spent way too](https://www.reddit.com/r/reactjs/comments/1sfnata/dvh_doesnt_solve_the_mobile_keyboard_problem_i/)
398. [[FE-007] Mobile — chat input jumps behind keyboard on iOS Safari](https://github.com/worldbank/data-ai-chatbot/issues/96)
399. [I solved the frustrating iOS keyboard issue with bottom-fixed CTAs](https://www.reddit.com/r/reactjs/comments/1l7i5b1/i_solved_the_frustrating_ios_keyboard_issue_with/)
400. [Viewport Meta Tag: Responsive and Fixed-Width Pages](https://webdesignerwall.com/tutorials/viewport-meta-tag-for-non-responsive-design)
401. [viewport-zoom | AY CLAUDE](https://www.ayclaude.com/skills/thedaviddias%2FFront-End-Checklist%2Fskills%2Fviewport-zoom)
402. [Viewport Meta Tag Explained: Fix 'Not Specified' \+ Every Value](https://responsivetool.com/blog/viewport-meta-tag)
403. [Chat Ui Audit (Grade A) - Claude Skill - Skills Directory](https://www.skillsdirectory.com/skills/joshuashepherd-chat-ui-audit)
404. [Modern iOS Navigation Patterns | Hacker News](https://news.ycombinator.com/item?id=38600004)
405. [Impeccable frontend-design skill v4.0.4 — single-file ... - GitHub Gist](https://gist.github.com/cjwaavy/76d695af109382c2d91ceb4f04eed438)
406. [Bring Back Idiomatic Design (2023) - Hacker News](https://news.ycombinator.com/item?id=47738827)
407. [Enter to newline, Shift+Enter to submit message in chat - UX](https://meta.discourse.org/t/enter-to-newline-shift-enter-to-submit-message-in-chat/289280)
408. [I would immediately switch my money and time to any AI platform](https://www.reddit.com/r/ClaudeAI/comments/1vx7fb6/i_would_immediately_switch_my_money_and_time_to/)
409. [Request for "Enter Key Behavior" Setting in ChatGPT](https://community.openai.com/t/request-for-enter-key-behavior-setting-in-chatgpt/1107715)
410. [BUG: Custom "Send" keyboard combo still results in immediate send](https://community.openai.com/t/bug-custom-send-keyboard-combo-still-results-in-immediate-send-with-enter/1411081)
411. [Accessibility in AI interfaces: streaming responses and screen readers](https://www.fernandoux.com/en/wiki/ai/accessibility-in-ai-interfaces/)
412. [Accessible Design in Visual Novels, Ren'Py, and Beyond - Beaconing](https://quandtuniverse.itch.io/beaconing/devlog/1028254/accessible-design-in-visual-novels-renpy-and-beyond)
413. [Disco Elysium: The Final Cut - Taylor Wright](https://redlamp.org/work/disco-elysium/)
414. [UI Customization | docs.ST.app - SillyTavern Documentation](https://docs.sillytavern.app/usage/core-concepts/uicustomization/)
415. [Does your brand need a motion identity? - zunidesign](https://www.zunidesign.com/motion-in-brand-identity)
416. [How Citizen Sleeper was inspired by tabletop RPGs and gig work](https://www.gamedeveloper.com/business/how-citizen-sleeper-was-inspired-by-tabletop-rpgs-and-gig-work)
417. [Understanding Success Criterion 2.5.7: Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)
418. [Button](https://design-system.service.gov.uk/components/button/)
419. [Cards](https://inclusive-components.design/cards/)

</details>
