---
name: music-generation
description: How to use the generate_music tool well — prompting technique, lyrics, and how to wire music into a generator (upload, autoplay restrictions, looping, per-region/state music in games). Load before your first generate_music call.
---

# generate_music — composing music for a generator

`generate_music({style, lyrics, isInstrumental, outputPath})` composes a song (with real structure — intro, verses/chorus or build-ups, an ending) server-side and saves it into the workspace as an MP3 (192kbps). Instrumentals run ~3 minutes unless you set `userRequestedSeconds`; a song with vocals runs as long as its lyrics need. Generation takes ~1-3 min.

## Prompting

`style` is a short list of descriptors, like a tag list: genre, mood, energy and tempo (BPM), key instruments, an era or setting, and for vocals the voice (gender, timbre, delivery) and the lyrics' language. Good: "dark ambient, dungeon, slow 60 BPM, low strings, sparse harp, distant choir pads, unsettling, quiet". Weak: "dungeon music". Describe what should be there; "no X" phrasing is often ignored.

- **Instrumental**: set `isInstrumental: true`. Lyrics are then just section tags, e.g. "`[intro]`\n`[verse]`\n`[chorus]`\n`[outro]`" (or omit them).
- **Vocals**: write the actual lyrics, each section under a tag on its own line (`[verse]`, `[chorus]`, `[bridge]`, ...). Keep lines short and singable, one phrase per line. Every line is sung exactly once, in order, so the lyrics set the song's length: a full 2-3 minute song is ~20-30 lines, e.g. verse, chorus, verse, chorus, bridge, chorus, with the chorus written out in full each time. If the user gives only a few lines, build a full song around them (keep their lines, repeat the chorus or hook, add verses in the same spirit) unless they want something short. Put the language in `style` (e.g. "Spanish lyrics").
- **Length**: leave `userRequestedSeconds` out unless the user asked for a specific length or a short format (ringtone, reel, jingle, a clip of a set length). When set, it cuts the song at a section boundary near that length. When it cuts a song with vocals, the lyrics that don't fit are not sung, and the tool result says so.
- **Loops** (background/area music): ask for "steady energy, ambient, loopable" in `style` and crossfade in code; there is no seamless-loop guarantee.
- It cannot imitate specific artists or copyrighted songs — describe the _style_ in your own words.
- `seed` gives reproducibility; different seeds give different takes on the same request.

## Getting the music into the generator

The MP3 lands in the workspace (use `scratch/music/...`) but does NOT ship with the generator. Wire it in like this:

1. `generate_music` → `scratch/music/village.mp3`
2. `upload_file` with `path: "scratch/music/village.mp3"` → permanent URL
3. Reference the URL in code: `let music = new Audio(url); music.loop = true; music.volume = 0.5;`

**Autoplay is blocked by browsers until the user interacts with the page** — `music.play()` before the first click/keypress rejects. Start music inside the first user gesture (a "start" button, the first move in a game), or `.play().catch(() => {})` and retry on the next click. A small mute/volume toggle is almost always appreciated.

## Music design for games — use more than one track

A single looping track gets old fast. It's often a really nice touch to give each region, state, or intensity of a game its own music, e.g.:

- calm acoustic theme in the **village**, a wider airier track out in the **wilderness**, a tense low drone in the **dungeon**, and a driving percussion-heavy piece for the **boss fight**
- a mellow menu theme vs an energetic in-game theme, or a triumphant victory track vs a somber game-over one

Generate these as separate songs with a shared palette (mention the same key instruments/mood family in each prompt so they feel like one soundtrack), then switch when the player crosses a boundary. Simple crossfade:

```js
let current = null;
function playMusic(audio) {
  if (current === audio) return;
  let old = current;
  current = audio;
  audio.volume = 0;
  audio.loop = true;
  audio.play().catch(() => {});
  let t = setInterval(() => {
    audio.volume = Math.min(0.5, audio.volume + 0.05);
    if (old) old.volume = Math.max(0, old.volume - 0.05);
    if (audio.volume >= 0.5) {
      clearInterval(t);
      if (old) old.pause();
    }
  }, 100);
}
```

Preload region tracks up front (`new Audio(url)` early, or `audio.preload = "auto"`) so transitions don't stutter.

## Limits

Generation is rate-limited — plan the soundtrack first (how many tracks, what each is for) instead of iterating blindly, and reuse tracks across similar areas. A song MP3 is ~2-4MB; the upload quota comfortably fits a full soundtrack. There is no runtime music-generation plugin — music must be generated here and shipped as fixed assets.
