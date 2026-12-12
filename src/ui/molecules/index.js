export { default as BracketList } from "./BracketList.svelte";
export { default as CardSkeleton } from "./CardSkeleton.svelte";
export { default as Dialog } from "./Dialog.svelte";
export { default as Dropdown } from "./Dropdown.svelte";
export { default as MacroText } from "./MacroText.svelte";
export { default as Meter } from "./Meter.svelte";
export { default as Modal } from "./Modal.svelte";
export { default as SourceField } from "./SourceField.svelte";
export { default as StoryboardTitle } from "./StoryboardTitle.svelte";
export { default as StoryCard } from "./StoryCard.svelte";
export { default as TextField } from "./TextField.svelte";
export { default as UndoToast } from "./UndoToast.svelte";

/**
 * Shared profile-wing container class (VisualWing; AudioWing orphaned, see its header).
 * DevWing intentionally uses `gap-standard` instead — do not unify it here.
 */
export const WING_CONTAINER_CLASS =
  "flex w-full animate-[wing-item-slide-down_var(--motion-elastic)_forwards] flex-col gap-tight rounded-standard bg-frozen/30 p-standard backdrop-blur-mist";
