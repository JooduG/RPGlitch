/**
 * @file src/ui/Storyboard.svelte.js
 * Reactive controller singleton and layout geometry helpers for the Storyboard stage.
 */
import { stories } from "@data";
import { NARRATIVE_STYLES, VISUAL_STYLES } from "@definitions";
import { chrono_engine } from "@engine";
import { fly_card_in, fly_card_out, freeze_card_transitions, motion } from "@media";
import { app, execution } from "@state";
import { compute_initials, get_signature_color, pick_random } from "@utils";
import { tick } from "svelte";

export function deck_geometry(viewport, slot_rect, { pickup_scale = 0.62, deck_clearance = 1.25 } = {}) {
  const width = slot_rect.width * pickup_scale;
  const height = slot_rect.height * pickup_scale;
  return { left: Math.max(0, viewport.width / 2 - width / 2), top: Math.max(0, viewport.height - height * deck_clearance), width, height };
}

export function claimed_entity_lock(selected, claimed_ids) {
  const claimed = new Set(Array.from(claimed_ids, String));
  return selected.filter(Boolean).find((e) => e.id != null && claimed.has(String(e.id))) || null;
}

function dress_deal_card(clone, entity) {
  if (!entity) return;
  const color = get_signature_color(entity, "var(--color-gunmetal)");
  clone.style.setProperty("--color-signature", color);
  clone.querySelectorAll("[style]").forEach((el) => {
    if (el.style.getPropertyValue("--color-signature")) el.style.setProperty("--color-signature", color);
  });

  if (entity.profile_picture) {
    clone.querySelectorAll("img").forEach((img) => {
      img.src = entity.profile_picture;
      img.removeAttribute("srcset");
    });
  }

  const heading = clone.querySelector("h2[data-card-text], h5[data-card-text]");
  if (heading) heading.textContent = entity.name || "Untitled";
  const desc = clone.querySelector("p[data-card-text]");
  if (desc) desc.textContent = entity.summary || "No summary provided.";

  const initials = compute_initials(entity.name);
  clone.querySelectorAll("[class*='text-[clamp(0.6rem']").forEach((el) => {
    el.textContent = initials;
  });
}

function pick_unclaimed(list, exclude_id = null) {
  const items = Array.isArray(list) ? list : [];
  const filtered = items.filter((e) => e && e.id !== exclude_id && !app.claimed_entity_ids.has(String(e.id)));
  if (filtered.length) return pick_random(filtered);
  // Falling back to the full list re-picks the excluded entity, producing an
  // AI === USER duplicate cast when only one character exists. No candidate
  // is the honest result (begin() already requires all three slots filled).
  const fallback = exclude_id != null ? items.filter((e) => e && e.id !== exclude_id) : items;
  return pick_random(fallback) || null;
}

export class StoryboardController {
  #is_shuffling = $state(false);
  #begin_error = $state("");
  /** @type {ReturnType<typeof setTimeout> | null} */
  #error_timer = null;

  get is_shuffling() {
    return this.#is_shuffling;
  }

  get begin_error() {
    return this.#begin_error;
  }

  clear_error() {
    if (this.#error_timer) {
      clearTimeout(this.#error_timer);
      this.#error_timer = null;
    }
    this.#begin_error = "";
  }

  #set_error(message) {
    this.clear_error();
    this.#begin_error = message;
    this.#error_timer = setTimeout(() => {
      this.#error_timer = null;
      this.#begin_error = "";
    }, 5000);
  }

  async shuffle() {
    if (execution.loading || this.#is_shuffling) return;
    this.clear_error();
    if (!app.characters.length) await app.load_entities();
    if (!app.characters.length) return;

    const pick_ai = pick_unclaimed(app.characters);
    const pick_user = pick_unclaimed(app.characters, pick_ai?.id ?? null);
    const base_fractal = pick_unclaimed(app.fractal_list);
    const pick_fractal = base_fractal || null;
    const pick_visual_style = pick_random(Object.keys(VISUAL_STYLES).filter((key) => key !== "default")) ?? null;
    const pick_narrative_style = pick_random(Object.keys(NARRATIVE_STYLES).filter((key) => key !== "default")) ?? null;

    const picks = { ai: pick_ai, user: pick_user, fractal: pick_fractal };
    const commit_slot = (type, entity) => {
      if (type === "ai") app.selected_ai = entity;
      else if (type === "user") app.selected_user = entity;
      else app.selected_fractal = entity;
    };

    let styles_committed = false;
    const commit_styles = () => {
      if (styles_committed) return;
      styles_committed = true;
      app.selected_visual_style = pick_visual_style;
      app.selected_narrative_style = pick_narrative_style;
    };

    const slots = ["ai", "user", "fractal"].map((type) => {
      const wrap = document.querySelector(`[data-slot-type="${type}"]`);
      const root = wrap?.querySelector("[data-card-root]") || wrap || null;
      return { type, wrap, root, rect: root ? root.getBoundingClientRect() : null };
    });

    if (motion.is_reduced || app.view !== "storyboard" || slots.some((s) => !s.root || !s.rect)) {
      for (const type of ["ai", "user", "fractal"]) commit_slot(type, picks[type]);
      commit_styles();
      app.card_hand.regenerate_count++;
      return;
    }

    this.#is_shuffling = true;
    const occupied = { ai: app.selected_ai, user: app.selected_user, fractal: app.selected_fractal };
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    let title_done = false;
    let remaining = slots.length;
    const committed = new Set();
    let finished = false;

    const finish_shuffle = () => {
      if (finished) return;
      finished = true;
      clearTimeout(safety_timer);
      for (const s of slots) {
        if (!committed.has(s.type)) {
          committed.add(s.type);
          commit_slot(s.type, picks[s.type]);
        }
        if (s.root) {
          s.root.style.opacity = "";
          s.root.style.transition = "";
        }
      }
      commit_styles();
      if (!title_done) {
        title_done = true;
        app.card_hand.regenerate_count++;
      }
      this.#is_shuffling = false;
    };
    const safety_timer = setTimeout(finish_shuffle, 1000);

    slots.forEach((s, i) => {
      const r = /** @type {{ left: number, top: number, width: number, height: number }} */ (s.rect);
      const deck = deck_geometry(viewport, r);

      if (occupied[s.type] && s.root) {
        s.root.style.transition = "none";
        s.root.style.opacity = "0";
        fly_card_out(s.root, deck, { duration_ms: 210 });
      }

      setTimeout(() => {
        if (!s.root || !s.rect) {
          if (--remaining <= 0) finish_shuffle();
          return;
        }
        fly_card_in(s.root, deck, s.rect, {
          tag: "data-deal-in",
          on_clone: (clone) => dress_deal_card(clone, picks[s.type]),
          on_land: async () => {
            if (!committed.has(s.type)) {
              committed.add(s.type);
              commit_slot(s.type, picks[s.type]);
            }
            await tick();
            if (s.root) {
              s.root.style.opacity = "";
              freeze_card_transitions(s.root);
            }
            commit_styles();
            if (!title_done) {
              title_done = true;
              app.card_hand.regenerate_count++;
            }
            if (--remaining <= 0) finish_shuffle();
          },
        });
      }, i * 90);
    });
  }

  pick_up_slot(type) {
    this.clear_error();
    const wrap = document.querySelector(`[data-slot-type="${type}"]`);
    const root = wrap?.querySelector("[data-card-root]") || null;
    const occupied =
      type === "ai" ? app.selected_ai
      : type === "user" ? app.selected_user
      : app.selected_fractal;
    if (occupied && root && !motion.is_reduced && app.view === "storyboard") {
      const rect = root.getBoundingClientRect();
      root.style.transition = "none";
      root.style.opacity = "0";
      fly_card_out(root, deck_geometry({ width: window.innerWidth, height: window.innerHeight }, rect), { duration_ms: 210 });
      setTimeout(() => {
        if (root.isConnected) {
          root.style.opacity = "";
          root.style.transition = "";
        }
      }, 240);
    }
    if (type === "ai") app.selected_ai = null;
    else if (type === "user") app.selected_user = null;
    else app.selected_fractal = null;
    app.card_hand.type = type;
    app.card_hand.open = true;
  }

  async begin() {
    if (execution.loading || this.#is_shuffling) return;
    if (!app.selected_ai || !app.selected_user || !app.selected_fractal) return;
    this.clear_error();

    const claimed = await stories.active_entity_ids();
    const locked = claimed_entity_lock([app.selected_ai, app.selected_user, app.selected_fractal], claimed);
    if (locked) {
      const message = `"${locked.name || "Entity"}" is claimed by an active story. End or delete that story first.`;
      console.error(message);
      this.#set_error(message);
      await app.load_entities();
      app.clean_claimed_selections(true);
      return;
    }

    const story_id = await chrono_engine.begin_selected_story();
    // The draft is consumed by the begin: active entities belong to the active
    // story, so the board returns to an empty state instead of looking ready to
    // re-begin the same draft.
    if (story_id != null) {
      app.selected_ai = null;
      app.selected_user = null;
      app.selected_fractal = null;
      app.selected_visual_style = null;
      app.selected_narrative_style = null;
      app.custom_story_title = "";
    }
    await app.load_entities();
  }
}

export const storyboard = new StoryboardController();
