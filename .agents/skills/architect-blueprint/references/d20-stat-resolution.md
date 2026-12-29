# D20 Micro-Resolution & Stat Check Engine

> **Status:** Backlog Proposal & Conceptual Reference **Domain:** Mechanical Resolution, Action Stakes & Skill Checks

---

## 1. Core Thesis

Narrative tension improves when high-stakes player actions (lockpicking, persuasion, physical leaps) resolve through clear stochastic risk rather than purely deterministic prose.

This proposal introduces a lightweight **D20 Stat Check** mechanic that evaluates tagged actions against Difficulty Classes (DC) with explicit **success-with-a-cost** thresholds.

---

## 2. Mathematical Model & Syntax

### 2.1 Action Tag Syntax

- Format: `[STAT:DC] Action description`
- Examples:
  - `[AGI:12] Vault over the electrified security barrier`
  - `[CHA:15] Convince the investigator your credentials are authentic`

### 2.2 Resolution Formula

- **Base Roll**: `d20 + stat_modifier` vs `DC`
- **Natural 20**: Critical Success (flawless outcome, no cost)
- **Natural 1**: Critical Failure (severe complication, total failure)
- **Standard Success**: `total >= DC` (intended outcome achieved cleanly)
- **Success-with-a-Cost (Partial)**: `total >= DC - 3` (outcome achieved, with a tactical cost, injury, or noise complication)
- **Failure**: `total < DC - 3` (action fails, situation escalates)

### 2.3 Difficulty Class (DC) Ladder

| Difficulty Class | Target Range | Narrative Scenario                                         |
| :--------------- | :----------: | :--------------------------------------------------------- |
| **Easy**         |   **8–10**   | Routine baseline under mild pressure.                      |
| **Moderate**     |  **11–14**   | Competent execution requiring skill or focus.              |
| **Hard**         |  **15–18**   | High-risk scenario demanding specialized mastery.          |
| **Heroic**       |  **19–20**   | Statistically improbable feat operating near human limits. |

---

## 3. Execution Flow

1. **Deterministic Roll**: When a player action carries a stat check tag, evaluate the roll outside the LLM using deterministic, test-injectable logic.
2. **Narrative Handoff**: Pass only the qualitative outcome (`critical_success`, `success`, `partial`, `failure`, `critical_failure`) and whether a cost applies to the narrative pass so prose reflects stakes without exposing spreadsheet math.
