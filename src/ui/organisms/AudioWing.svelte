<script>
  /**
   * @file src/ui/organisms/AudioWing.svelte
   * Idle placeholder wing for Profile voice controls (TTS paused).
   */
  import { Label } from "@atoms";
  import { WING_CONTAINER_CLASS } from "@molecules";

  let { profile_state: _profile_state = null } = $props();
</script>

<div role="region" aria-label="Voice settings" class={WING_CONTAINER_CLASS} style:--color-signature="var(--color-frozen)">
  <Label for="voice-select">Voice</Label>
  <p id="voice-select" class="type-body text-white/60">Voice synthesis is currently paused.</p>
</div>
