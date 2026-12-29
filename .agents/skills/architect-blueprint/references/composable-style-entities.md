# Composable Style Cards

> **Status:** Backlog Proposal & Conceptual Reference **Domain:** Style Architecture, Persistence & Story Setup

---

## 1. Core Thesis

Narrative prose presets and visual diffusion optics are currently hardcoded static registries.

Promoting styles to first-class, user-editable **Style Cards** stored locally lets players create custom aesthetics, fine-tune positive craft directives, and hot-swap visual/narrative genres per story without mutating character definitions.

---

## 2. Conceptual Card Shape

Each style card represents one reusable aesthetic preset:

- **Identity**: unique identifier, category (`narrative` or `visual`), display name, and brief description.
- **Craft Payload**: affirmative prose cadence directives (narrative) or affirmative diffusion optics tokens (visual). No negative-prompt field.
- **Presentation**: optional UI accent color.
- **Lifecycle**: read-only marker for built-in baseline cards and last-modified timestamp for user-edited cards.

---

## 3. Dynamic Composition & Story Integration

```mermaid
flowchart TD
    subgraph Deck ["STORYBOARD DECK"]
        direction LR
        Narrative["NARRATIVE STYLE CARD<br><b>Noir Prose</b>"]
        Visual["VISUAL STYLE CARD<br><b>Analog 35mm</b>"]
    end

    Narrative --> Prose["Narrative Pass<br>(Prose Cadence)"]
    Visual --> Image["Image Synthesis<br>(Visual Optics)"]
```

1. **Active Story Binding**: Each story references its chosen narrative and visual style card identifiers.
2. **Fallback Safety**: If a custom style card is deleted or missing, resolve gracefully back to the built-in default preset.
3. **Export / Import Portability**: Custom style cards serialize cleanly inside story export bundles.
