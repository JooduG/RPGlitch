# Climax Fate Branching & Choice Chip Payloads

> **Status:** Backlog Proposal & Conceptual Reference **Domain:** Narrative Direction, Climax Branching & Interactive UI

---

## 1. Core Thesis

At major scene climaxes, narrative pacing benefits from offering the player meaningful, divergent tactical choices rather than a single open prompt.

This proposal formalizes **Climax Fate Branching** using a lightweight `<choices>` payload rendered as interactive choice chips in the composer UI.

---

## 2. The Triad of Fate Paths

At narrative climax turns, structure 3 archetypal paths with distinct consequences:

```mermaid
flowchart TD
    Climax["SCENE CLIMAX"]
    High["<b>THE HIGH PATH</b><br>• Truth / Revelation<br>• Direct Initiative<br>• Reconnection / Clarity"]
    Middle["<b>THE MIDDLE PATH</b><br>• Covert Observation<br>• Tactical Retreat<br>• Leverage Trading"]
    Low["<b>THE LOW PATH</b><br>• Rupture / Catastrophe<br>• Severe Escalation<br>• Irrevocable Loss"]

    Climax --> High
    Climax --> Middle
    Climax --> Low
```

---

## 3. Choice Payload Format

When a climax or turning point occurs, emit an optional `<choices>` block alongside the turn:

```xml
<choices>
  <opt1>The Direct Assault | Step from the shadows and demand answers openly. | high</opt1>
  <opt2>The Subterfuge | Slip through the drainage conduit while the sentry looks away. | middle</opt2>
  <opt3>The Ambush | Prepare a heavy ambush behind the blast door. | low</opt3>
</choices>
```

### Format Rules

- **Structure**: `<opt1>`, `<opt2>`, `<opt3>` nodes.
- **Pipe-Delimited Fields**: `Title | Short Description | Path Tier (high|middle|low)`.
- **Character Budget**: Keep each option concise (<= 120 characters) so chips remain scannable on narrow screens.

---

## 4. Interaction Flow

1. Extract the optional `<choices>` block into structured choice items (`id`, `title`, `description`, `tier`).
2. Render interactive chips above the composer input.
3. Clicking a chip prefills the player's draft (preserving agency) rather than silently acting on the player's behalf.
4. Prefer opt-in climax triggers over emitting branches every turn to keep token cost low and avoid passive filler options.
