# Scoped Mystery & Paranoia Mode (`FAIRPLAY_FUZZ` + `INSIGHT_SYNC`)

> **Status:** Backlog Proposal & Conceptual Reference **Domain:** Mystery / Investigation Pacing & Epistemic Subtext

---

## 1. Problem Statement

Standard LLM roleplay collapses mystery scenarios in two characteristic ways:

1. **Premature Confession**: Under minor questioning, characters immediately reveal hidden agendas or concealed secrets.
2. **Omniscient Stonewalling**: Characters refuse to give ground or provide tangible traction, creating a dead-end wall where player deduction is meaningless.

---

## 2. Core Mechanics

When a story opts into a **Mystery / Paranoia Mode**, enforce three paired rules:

### A. Dual Contradictory Motives

The target character operates under two competing agendas:

- **Surface Motive**: Their socially stated, defensible objective.
- **Occluded Motive**: Their concealed truth, personal agenda, or clandestine vulnerability.

### B. `FAIRPLAY_FUZZ` (Traceable Micro-Anomalies)

- **Constraint**: The character defends their hidden motive through plausible misdirection, partial truths, or deflection.
- **Guarantee**: When the player directly presses, questions, or investigates the domain of the concealed motive, the character emits **exactly one traceable inconsistency per scene beat**:
  - a timeline discrepancy,
  - an involuntary physiological tell (gaze shift, frozen posture, micro-hesitation),
  - or an over-managed, unnaturally smooth excuse that leaves a logical fissure.
- **No Total Stonewalling**: Clues are never zero; paranoia stays grounded in decryptable behavioral reality.

### C. `INSIGHT_SYNC` (Proportional Escalation)

- When the player connects clues accurately in dialogue, the character's cognitive load rises.
- Subsequent tells become progressively clearer and less ambiguous, rewarding deductive play without out-of-character hints.

---

## 3. Scoping & Baseline Guard

- Enable opt-in per mystery story or fractal rather than globally.
- Outside mystery mode, baseline epistemic discipline still applies: concealed truths are defended through plausible deflection and observable micro-tells rather than unprompted confession.
