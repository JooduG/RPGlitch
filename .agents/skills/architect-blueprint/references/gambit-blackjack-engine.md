# Gambit Push-Your-Luck Macro Engine (Target 21)

> **Status:** Backlog Proposal & Conceptual Reference **Domain:** Mechanical Resolution, Scene State Machines & Extended Encounters

---

## 1. Core Thesis

While micro stat checks resolve point-in-time actions, sustained high-stakes encounters (infiltrations, duels, interrogations, escape sequences) benefit from an escalating pacing mechanism.

The **Gambit Push-Your-Luck Engine** is a multi-turn Blackjack-style state machine (target 21) that drives dynamic risk management across sustained encounters.

---

## 2. State Machine Lifecycle

```mermaid
flowchart TD
    Start["Start Encounter"] --> Deal["Deal 2 Initial Cards (1–11)"] --> Prompt["Prompt Player"]
    Prompt --> |DRAW CARD| Add["Add Card (1–11)"]
    Prompt --> |STAND or BUST| Final["Final Narrative Tier"]
    Add --> Recalc["Recalculate"] --> Final
```

---

## 3. Performance Thresholds & Narrative Tiers

| Score Range    |  Tier Level  | Accent Theme | Narrative Execution Tone                                          |
| :------------- | :----------: | :----------: | :---------------------------------------------------------------- |
| **21 Exactly** | **PERFECT**  |     Gold     | Flawless execution; absolute momentum, maximum reward.            |
| **18 – 20**    |  **GREAT**   |   Emerald    | High synergy, effortless momentum, strong tactical control.       |
| **14 – 17**    |  **DECENT**  |     Cyan     | Workable execution, stable rhythm, minor friction.                |
| **10 – 13**    | **MEDIOCRE** |    Amber     | Heavy friction, mismatched timing, messy outcome.                 |
| **Below 10**   |   **WEAK**   |  Orange-Red  | Critical vulnerability, near-total failure of cohesion.           |
| **Over 21**    |   **BUST**   |   Crimson    | Catastrophic collapse, immediate exposure, or mechanical failure. |

---

## 4. Conceptual UI & State

- **Active Encounter State**: Track `{ active, score, cards, target: 21, status: "in_progress" | "concluded" }` on the story session while an encounter is live.
- **Compact Composer HUD**: Display the current hand score with `[HIT]` and `[STAND]` quick action chips only while a gambit encounter is active.
