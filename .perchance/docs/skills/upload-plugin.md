---
name: upload-plugin
description: Full reference for the upload-plugin — immutable string/Blob uploads, editable text files (and reading server-written `_` files, text or binary), temporary-file limits, deletion, errors, and the fileInfo moderation API. Use when a generator needs to save or share user data via a URL, update a stable public text file, or moderate user-uploaded files.
---

# upload-plugin (`uploadPlugin`) — programmatic file hosting

```
uploadPlugin = {import:upload-plugin}
```

```js
let { url, size, error, deletionUrl } = await root.uploadPlugin(stringOrBlob);
```

Uploads text or a Blob to Perchance's file storage (like perchance.org/upload, via code) and returns a permanent URL. No login required; quota is per-user (IP). It never throws — check `error`, which is `null` on success or `"over_daily_allowance" | "file_too_big" | "invalid_filetype"`. `size` is in bytes. Anonymous generator-runtime limits are roughly ~25MB/file, ~150MB/day — unless you use `expires`. The AI helper's separate `upload_file` tool has an elevated 100MiB/file allowance.

## Editable text files

Editable files keep one stable public URL while their text is replaced. Names are chosen entirely by your code: the plugin does not make them random. Anyone who knows or guesses a name can read its file, so use a long random name when discoverability matters.

Names must be 1–200 characters containing only lowercase letters, numbers, and `-`.

```js
let created = await root.uploadPlugin.editable.set("profile-4mtq8jpn2v6xkycqzr5lhw", JSON.stringify(profile));
if (created.error) throw new Error(created.error);
localStorage.profileEditKey = created.editKey; // returned only when the name is first created

let updated = await root.uploadPlugin.editable.set("profile-4mtq8jpn2v6xkycqzr5lhw", JSON.stringify(nextProfile), { editKey: localStorage.profileEditKey });
```

`set` accepts strings only, with a 5 MiB maximum. It requires a saved generator (and works while editing a saved generator); an unsaved generator returns `editable_requires_saved_generator`. It resolves rather than throws for service errors; check `error`. A new name returns a generated 256-bit `editKey`. Existing names require that key. Store it securely because it cannot be recovered. Writes to one name are limited to one committed change per ten seconds; queued writes are coalesced and displaced calls resolve with `superseded === true` and `error === null`. Rewriting identical text is a free no-op. The raw URL can serve content up to ~10 s old after a write; to read your own write immediately, add a unique query string such as `?v=${Date.now()}`, which skips the cache.

Names starting with `_` (e.g. `_front`) are written only by the generator's server-plugin code (`jobs.editableSet`, see "Server plugin tickets" below); `set` refuses them with `invalid_editable_name`, and pages read them with `get`. A page that was sent a server write's `version` reads `editable.get(name, {v: version})`: that write or a later one, or a retryable `version_unavailable` error (try again in a moment, or read without `v`; with `v`, a missing file also gives `version_unavailable`, while a read without `v` returns `null`). A `_` file that the server wrote as bytes is served as `application/octet-stream`; read it with `editable.get(name, {binary: true})`, which resolves to an `ArrayBuffer` (or `null`), and combine `binary` with `v` as needed. The server may give a `_` file a longer cache lifetime (`maxAge`), so a read without `v` can be that much older than 10 s. In the unsaved editor, `get` of a `_` name returns the tab's copy once the emulated server has written it (see the `server-plugin` skill).

Read from the current generator's namespace:

```js
let text = await root.uploadPlugin.editable.get("profile-4mtq8jpn2v6xkycqzr5lhw");
```

`get` resolves to the text, resolves to `null` for HTTP 404, and throws for network errors or other non-success HTTP responses. The corresponding raw URL is `https://editable.uploads.dev/file/<generatorName>/<name>` and is publicly fetchable from any generator. Server-plugin code reads any generator's editable file with `jobs.fetch({url, offset, length})` (the URL without a query string; add `fresh: true` to read the file as stored, not the CDN's copy); its result includes the file's `seq`.

Editable writes share the normal anonymous upload quota.

## Temporary files — much higher limits

If the file is only needed temporarily, pass an `expires` epoch-ms timestamp. The sooner it expires, the bigger the boost to max file size AND daily quota: ≤24h → **400x**, up to 1 year → 20x.

```js
let { url } = await root.uploadPlugin(data, { expires: Date.now() + 1000 * 60 * 60 * 24 });
```

Deletion after `expires` is not immediate — the file is guaranteed to last AT LEAST that long.

Tip: compressing data before upload (e.g. CompressionStream / a pako import) fits ~10x more within a limit; decompress on download.

## Manual deletion

Files can be deleted within 3 days of upload by fetching the returned `deletionUrl`:

```js
let { success } = await fetch(deletionUrl).then((r) => r.json());
```

## NSFW / moderation check

Before displaying a user-uploaded file publicly, you can check its auto-assigned tags:

```js
let info = await fetch(`https://upload.perchance.org/api/fileInfo?url=${encodeURIComponent(url)}`).then((r) => r.json());
if (info && info.tags.includes("nsfw")) {
  /* hide/flag it */
}
```

`tags` may also include `"unrated"`: the file couldn't be fully checked (or isn't a kind that gets rated). If being cautious, treat an unrated image/video/SVG like a possibly-NSFW one (e.g. confirm-gate it). Also accepts `?id=` with the file ID (`url.split("/").at(-1)`). This covers files on the general upload host (user.uploads.dev); for text-to-image-plugin-hosted images (aigc.uploads.dev) there's an equivalent imageTags API — see the text-to-image-plugin skill.

## Real-world example

The `secret` generator (perchance.org/secret) is an anonymous encrypted-inbox app combining this plugin (image/file attachments with NSFW checks and confirm-gating) with secret-plugin (encryption) and comments-plugin (message transport). Fetch its source with the `fetch_generator` tool to study it.

## Server plugin tickets (`createTicket`)

`await root.uploadPlugin.createTicket({bytes})` returns a single-use ticket string that lets this generator's server-plugin script upload ONE file of at most `bytes` bytes (at most 16 MiB) with `jobs.upload(...)`, charged to the minting visitor's upload allowance (reserved while the ticket is outstanding). For a temporary file pass the same `expires` that `jobs.upload` will get, `createTicket({bytes, expires})`, so the upload counts much less against the allowance. The job must start within 120 s, and a network runs 4 ticketed uploads at a time, so mint tickets as slots free rather than in bulk; a moderation rejection uses the ticket up. Files uploaded by server code get no deletion key.

`await root.uploadPlugin.editable.createTicket({bytes})` returns a ticket for ONE `jobs.editableSet` write (of at most `bytes`, up to 5 MiB) to one of this generator's `_` files, under the same 120 s rule. A ticket is optional: a write without one is paid for by the generator's own write allowance. `editable.createTicket` needs a saved generator; in the unsaved editor it returns a local ticket that pays for a write to the tab's copy. read `skills/server-plugin.md` (via `.perchance/docs/skills/server-plugin.md`, `read_docs`, or `https://ai-agent.perchance.org/docs/skills/server-plugin.md`) ("Jobs") for the server side.
