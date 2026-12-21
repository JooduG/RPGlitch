---
name: server-plugin
description: Build and debug Perchance server plugins for realtime multiplayer games, shared worlds, authoritative simulation, presence, chat, drawing, voting, and collaboration. Use for the server script, createServerSocket, WebSocket/RPC behavior, pub/sub, admin authentication and security, durable byte state, connection network groups, server-side AI text/image generation, uploads, upload-file reads and server-written editable (`_`) text and binary files via jobs and tickets or the generator's write allowance (moderated posting, storing more than `state` holds, public files the server keeps updated), unsaved editor emulation, performance, limits, reconnects, timeouts, or quarantine.
---

# Perchance server plugin

## Set up

In `main.pjs`:

```pjs
createServerSocket = {import:server-plugin}
```

Put server code in the first matching element in `index.html`:

```html
<script type="text/x-server-plugin">
  self.onopen = ({conn}) => conn.subscribe("world");
  self.onmessage = ({conn, data}) => pubsub.publish("world", data);
  self.onclose = ({conn, code, reason, wasClean}) => {};
</script>
```

## Treat all server-script source as public

Everything inside `<script type="text/x-server-plugin">` is delivered as generator source and is visible to every client. The runtime executes the saved version authoritatively—clients cannot replace production logic—but visibility means the script is never a secret store. Never embed plaintext passwords, API tokens, private keys, upload deletion URLs, or any other credential in server code. Never move those secrets into `main.pjs`, ordinary client scripts, HTML, URL parameters, or browser storage either; those are also client-visible.

Remember also that your code MUST be robust against malicious clients. Here's an example of _insecure_ server code:

```js
self.rpc = {
  banUser({ conn }, data) {
    // admin path
    let info = JSON.parse(data);
    if (info.from === "admin") {
      // BAD!!! A tampered client can send *any* data to the server. Use `if(conn.isDev) {` instead: the platform sets it, and a client can't fake it (see "Admin powers" below).
      addBannedUser(info.username);
    } else {
      return '{"ok":false,"err":"unauthorized"}';
    }
  },
};
```

## Admin powers: `socket.proveDev()` and `conn.isDev`

The platform can tell server code that a connection belongs to someone who can edit this generator (a "dev"). Use that for admin and moderation features. Do NOT build a password or key check for the generator's admin, and never put a password or a password hash in the source.

1. In the page, call `await socket.proveDev()` when admin powers are wanted: on load, or when an "admin" button is clicked. It resolves `true` when this browser can edit the generator (its owner, logged in to perchance.org; someone who opened its collab link; a logged-out visitor whose browser holds its edit password) and the generator is open on its own page (`https://perchance.org/<name>`, viewing or editing). Otherwise it resolves `false`.
2. In every privileged server handler, check `conn.isDev`. It is `false` when a connection opens and `true` once that connection's `proveDev()` has resolved `true`: every message and RPC sent after that is handled with `conn.isDev === true`. The platform verifies it; no client can set it.
3. Show admin controls only after `proveDev()` returned `true`. Hiding controls in the page is not authorization: step 2 is.
4. Escape everything users wrote before showing it, and take extra care in admin views (`textContent`, never `innerHTML` with user text).

```js
// server code
self.rpc = {
  deletePost({ conn }, id) {
    if (!conn.isDev) throw new Error("unauthorized");
    // validate id, then delete
    return "ok";
  },
};
```

```js
// page
const socket = root.createServerSocket();
adminButton.onclick = async () => {
  if (!(await socket.proveDev())) {
    adminStatus.textContent = "Log in to perchance.org as this generator's owner, then click again.";
    return;
  }
  adminPanel.hidden = false; // its buttons call socket.rpc.deletePost(id)
};
```

What it means, exactly:

- Anyone who can edit the generator's code is fully trusted: they could change the server code or download its `state` anyway. `conn.isDev` says exactly that and nothing finer. There is no owner-versus-collaborator difference.
- It describes the browser session, not a piece of code: any script running in the generator's frame, imported generators and plugins included, can call `proveDev()` and use the socket as a dev. Import only code you trust, and never let user text run as script (step 4).
- It lasts until the connection closes. A dev who logs out keeps `isDev` on the connections already open. A new connection (reload, reconnect) starts `false`: call `proveDev()` again after every reconnect.
- Each `proveDev()` call asks afresh, so after the user logs in on this page, calling it again succeeds on the socket that is already open; no reload is needed. Once it has returned `true` for a socket, later calls on that socket return `true` at once. It can be called before the socket is open (it waits for it).
- `false` covers every "not a dev": an ordinary visitor, the owner while logged out, the owner viewing the generator anywhere other than its own perchance.org page (for example inside another generator's page), and a check that could not be made (offline). It rejects only if the socket is closed, or closes before the answer.
- Proving one socket proves no other: each socket of a page calls `proveDev()` itself.
- Read `conn.isDev` when you need it; do not copy it at `onopen`. (When a timeout rebuilds server globals and `onopen` runs again for a surviving connection, its `isDev` is unchanged.)
- A copy of the generator (a fork) is another generator with its own devs and its own empty `state`.

Ranks below dev (moderators who cannot edit the generator): keep them in `state`, which is not public (unlike the server code). A dev appoints them at runtime with a dev-only RPC that marks one of the application's own accounts as a moderator.

Connect from browser code:

```js
const socket = root.createServerSocket();
socket.binaryType = "arraybuffer";
socket.addEventListener("open", () => socket.send("hello"));
socket.addEventListener("message", (event) => console.log(event.data));
socket.addEventListener("close", (event) => reconnect(event));
```

Inside `type="module"`, use `root.createServerSocket()` because pjs imports are not module lexical globals.

## Browser API

In saved/public output, `root.createServerSocket()` returns a WebSocket-compatible socket object (a facade over a native `WebSocket`, same surface as the emulator socket). Normal WebSocket behavior applies: same-socket messages are FIFO; `send()` has no acknowledgement; there is no automatic reconnect, retry, replay, or pre-open queue.

### perchance.org-only restriction

Production server-plugin sockets only work when the whole page frame chain is on perchance.org (the plugin proves this with a hidden token iframe locked by `frame-ancestors`; users embedding a generator's iframe on an external website get their sockets closed with `4403` and a visible notice). Treat `4403` as permanent: do NOT reconnect-loop on it. This is a platform-level economic restriction, not a bug you can work around; never attempt to bypass it. Everything else (the generator on perchance.org, direct subdomain views, the editor, this agent's preview) is unaffected.

- `socket.opened`: resolves when open and rejects if the initial connection fails.
- `socket.closed`: resolves with the `CloseEvent`.
- `socket.rpc.<method>(data)`: request/reply extension described below.
- `socket.proveDev()`: resolves `true` if this browser can edit the generator, after which the server sees `conn.isDev === true` on this connection. See "Admin powers" above.

Wait for `open` or `await socket.opened` before sending. Calling RPC while not open throws `InvalidStateError`. Browser `socket.close(code, reason)` accepts `1000` or `3000`-`4999`; use a `4xxx` code for application failures.

Always handle unexpected closure in long-lived applications. Create a new socket with capped exponential backoff and jitter, ensure only one attempt/socket is current, then rejoin and obtain an authoritative snapshot or resume state. Treat `1012` as a server/code restart and `1006` as a network loss (or a server crash). Back off on `1013`, respecting any retry delay in its reason. Never reconnect-loop on `4429` (quarantine, see below): wait out its stated retry delay (the local emulator's lasts until the next code edit). Never blindly replay sends or RPCs after reconnect because the previous connection may have processed them.

### RPC

Use RPC only for one request that needs one reply:

```js
await socket.opened;
const reply = await socket.rpc.getSpawn("player-7");
```

Each RPC accepts exactly one string, `ArrayBuffer`, typed array, or `DataView`. It resolves to one string or `ArrayBuffer`; encode objects yourself. There is no built-in timeout or retry, and a pending call rejects when the socket closes.

Define methods server-side:

```js
self.rpc = {
  getSpawn({ conn }, data) {
    return `spawn:${conn.id}:${data}`;
  },
};
```

A method receives frozen `{conn}` plus the caller's data and returns a string/buffer. A thrown error rejects only that RPC. Method names must be 1-128 UTF-8 bytes; names beginning with `@`, plus `then` and `toJSON`, are reserved.

## Server API

Handlers are synchronous:

```js
self.onopen = ({ type, conn }) => {};
self.onmessage = ({ type, conn, data }) => {}; // data: string or ArrayBuffer
self.onclose = ({ type, conn, code, reason, wasClean }) => {};
```

Do not use `async`, return Promises, or expect background work. `setTimeout` and `setInterval` (for periodic work, see "Ticks" below), imports, network/filesystem access, workers, WebAssembly, `SharedArrayBuffer`, `Atomics`, `eval`, and `Function` are unavailable. The only outside work is the platform's `jobs.*` calls, whose results arrive later as events (see "Jobs").

Available globals include normal ECMAScript primitives, `JSON`, `Math`, `Date`, `Map`, `Set`, `Proxy`, `Reflect`, `ArrayBuffer`, `DataView`, typed arrays, and the platform globals `self`, `state`, `pubsub`, and `console`, plus `TextEncoder`/`TextDecoder` (UTF-8 only; `encodeInto` and `decode` work directly on `state` and its subarrays), `util` and `crypto`. All their functions are synchronous. `util.sha256(data)` and `util.hmacSha256(key, data)` return a new 32-byte `Uint8Array` (`data`/`key`: a string, hashed as UTF-8, or an `ArrayBuffer` or view, including `state.subarray(...)`). `crypto` has only the two standard random functions and no `crypto.subtle`: `crypto.getRandomValues(typedArray)` fills an integer typed array of at most 65,536 bytes and returns it; `crypto.randomUUID()` returns a random UUID string. `crypto.sha256` and `crypto.hmacSha256` also work (the same functions as `util`'s); write `util.sha256` and `util.hmacSha256` in new code. Other browser/Node/Deno APIs—including DOM globals, `fetch`, `WebSocket`, `URL`, `crypto.subtle`, `Intl`, `structuredClone`, `atob`, and `btoa`—are unavailable. Locale methods (`toLocaleString`, `localeCompare`, etc.) are locale-independent.

Each frozen `conn` has:

- `id`: ID for this physical connection.
- `net`: four generator-specific, privacy-preserving network groups, ordered broadest to most specific. See below.
- `isProxy`: `true` if the connection came from a known VPN, proxy, or datacenter/hosting IP range. See below.
- `isDev`: `true` once this connection's browser has proved, with `socket.proveDev()`, that it can edit the generator; `false` before that. See "Admin powers" above.
- `readyState`, `bufferedAmount`.
- `send(data)`, `close(code?, reason?)`.
- `subscribe(topic)`, `unsubscribe(topic)`, `isSubscribed(topic)`.

### Connection network groups: `conn.net`

`conn.net` is always a four-element array. Each element is an opaque, JavaScript-safe integer derived from a keyed hash of the generator name and a prefix of the client's IP address; the raw IP is not exposed. Values can be compared within one generator, but are deliberately different between generators.

| Index         | IPv4 group | IPv6 group | Approximate scope                      |
| ------------- | ---------- | ---------- | -------------------------------------- |
| `conn.net[0]` | `/8`       | `/16`      | Extremely broad                        |
| `conn.net[1]` | `/16`      | `/32`      | Broad provider/network allocation      |
| `conn.net[2]` | `/24`      | `/48`      | Narrower provider/customer allocation  |
| `conn.net[3]` | `/32`      | `/64`      | Often roughly a residential allocation |

These are fuzzy abuse signals, never identities or authorization credentials. NAT and carrier-grade NAT can group unrelated people; VPNs, proxies, mobile networks, dynamic addressing, and IPv6 changes can move one person between groups. Even a mobile user may receive a different `net[1]` after toggling flight mode. Design every use so both false positives and bypasses are acceptable.

For anonymous voting or reactions used only for rough statistical sorting, combine several bounded per-item checks. For example, ignore a vote on a particular item if that item already received a vote within 72 hours from the same `conn.net[3]`, within 6 hours from the same `conn.net[2]`, or within 30 minutes from the same `conn.net[1]`. Some valid votes will be ignored and determined attackers can still evade this; that tradeoff is appropriate only where approximate, abuse-resistant ranking is more important than exact counting. Consider hiding or delaying vote totals to reduce manipulation, optionally showing only the voter an optimistic live increment.

For chat and social games, it can be appropriate to let a user block both another user/account and the blocked connection's `net[3]`, matched server-side, so creating another account or connection on the same approximate residential allocation does not immediately bypass the block. A block-strength control can widen matching from account/connection only to `net[3]`, then `net[2]`, and in unusually abuse-prone cases `net[1]`; broader levels are stronger but increasingly likely to block unrelated users. Do not use `net[0]` for ordinary per-user blocks. Network blocking is a moderation heuristic, not proof that two connections belong to the same person, and even `net[1]` can be bypassed.

### Proxy/VPN detection: `conn.isProxy`

`conn.isProxy` is a boolean computed once at connection time from public VPN/datacenter/hosting IP-range lists; it never changes for the lifetime of the connection. Like `conn.net` it is a fuzzy abuse signal, not an identity or authorization input: residential proxies and unlisted VPNs pass as `false`, and some school/corporate/mobile egress points are hosted in datacenter ranges and label `true`. In the unsaved editor emulator it is always `false`.

Appropriate uses: weighting `isProxy` connections more strictly in vote/reaction dedup (e.g. reject or down-weight votes where `conn.isProxy` is true, since `conn.net` grouping is easily rotated behind a VPN), adding friction or stricter rate limits for name registration and first-time chat, and strengthening block evasion checks. Blocking proxy users outright is a legitimate generator-author choice for abuse-prone experiences, but do not default to it — send a clear close reason (e.g. `conn.close(4403, "VPNs are not allowed here")`) so affected users understand why. Never treat `isProxy === false` as trust: it is one bit of evidence, best combined with `conn.net` checks and per-connection rate limits.

There is no connections array. Retain a `conn` in an ephemeral map for directed sends; use pub/sub for fan-out:

```js
conn.subscribe("room:7");
pubsub.publish("room:7", data); // includes the sender if subscribed
const count = pubsub.numSubscribers("room:7");
```

Topics beginning with `@` are reserved. Sends and publishes accept strings and buffer/view types.

## State and lifecycle

`state` is a zero-initialized, fixed-size `Uint8Array` (currently 50 MiB) persisted per generator with no expiry. It is the only durable server memory. Use a compact, versioned binary layout with bounds checks. Derive capacity from `state.length` instead of hardcoding 50 MiB — the size may increase in future versions. Since `state` never grows at runtime, cap every record type and decide up front what happens at the cap: evict oldest/least-recently-active first (store a last-seen timestamp so you can), or refuse creation with a clear user-facing error for records too valuable to evict (e.g. registered accounts with substantial activity). Check capacity before writing so a full state never half-writes a record.

All ordinary globals are temporary caches. The runtime may rebuild them after idle hibernation, code changes, timeouts, resource pressure, or crashes. Reconstruct them from `state` and current connections. A saved server-code update closes browser sockets with `1012`; client reconnect logic must rejoin them.

For large client-consumed files, use `upload-plugin` and store only a compact reference in `state`. Load that skill for upload lifetime, editing, and deletion behavior.

### Ticks

```js
setTickInterval(60_000); // top-level code only; ms: 0 (off) or an integer from 1000 to 3600000
self.ontick = () => {
  // event is {type: "tick"}
  // check the deadlines kept in `state`, with Date.now() for the time
};
```

- Call `setTickInterval` in top-level code; in a handler it throws `TypeError`. Every start of the server (the first visitor, a code save, waking from hibernation, the restart after a timeout) runs top-level code again with ticks off, so that call is all you need.
- Ticks come only while the server is awake, and they don't keep it awake: with no connection and no pending job it still hibernates about a minute after its last other event, and ticks stop until the next visitor. Keep deadlines in `state` and handle the ones that passed in top-level code. The editor's emulator does the same and says so in the console.
- A tick can come late when the server is busy, but never twice at once. Use `Date.now()` for the time, not a count of ticks. Prefer long intervals (a minute) unless you need more.
- `ontick` is an ordinary handler (50 ms): it can change `state`, send, publish, and enqueue jobs without a ticket (`jobs.fetch`, `jobs.fileInfo`, `jobs.editableSet` without a ticket). A job with a ticket can't be enqueued from a tick, nor from the `onjobresult` of a job a tick enqueued (it throws `TypeError`): enqueue those from the visitor's own message.

## Unsaved editor behavior

When `window.generatorIsUnsaved` is true, `root.createServerSocket()` uses a compatible local emulator instead of production. It is limited to that output document: no cross-tab multiplayer, and its temporary 50 MiB state disappears on iframe/document reload. It survives in-document unsaved server-code updates; those updates close old local sockets with `1012` and rebuild server globals. The emulator (QuickJS) is slower than production, so it allows handlers 100 ms and logs console warnings with production-time estimates; a handler warned as over production's 50 ms may time out there. `util` and `crypto` give the same results in the emulator, where hashing is several times slower than production. `socket.proveDev()` always resolves `true` in the emulator (whoever is editing unsaved code is running their own copy of it), and `conn.isDev` is `false` until it is called, as in production. To preview what ordinary visitors get, use the page without triggering the call (a call behind an "admin" button is easier to test than one made on load).

From `page_eval`, `await root.createServerSocket.setEmulatorState(value)` seeds emulator state: a string is fill code run once after your server's top level (call your own functions, e.g. `for (let i = 0; i < 5000; i++) addPlayer("p" + i)`); bytes replace all of state. Local sockets then close with `1012` and server globals rebuild. `await root.createServerSocket.getEmulatorState()` returns a copy. Both only work while unsaved (they reject otherwise) and are for testing, not page code.

`_` files (see "Editable files written by the server" under "Jobs") stay in the tab while unsaved: the emulated server's writes go to the tab's copy, and reads (the server's `jobs.fetch` and the page's `editable.get`) return the tab's copy of a file the tab has written, and the published file otherwise. So with empty emulated state, files the tab hasn't written still come from production; to start clean, mark them missing. The tab's copy is never stale (the published one can be up to 10 s old), and a raw `fetch()` of the file's URL always reads the published file. `await root.createServerSocket.setEmulatorFile("_front", content)` sets the tab's copy of a `_` file as if the server had written it, without a `seq` (`content`: a string for a text file, an `ArrayBuffer` or typed array for a binary file, or null to mark it missing, which tests the first-run path), and `await root.createServerSocket.getEmulatorFiles()` returns `{name: {text, seq} or {bytes, seq} or null}` for the files the tab holds. Seeding state clears them. Writes without a ticket use a pretend write allowance with a new generator's figures: `await root.createServerSocket.setEmulatorAllowance({stored: {used, limit}, daily: {remaining, limit}})` sets any of them (e.g. `{stored: {limit: 0}}` to test `quota_exceeded`), and `null` resets it. Like the state aids, these only work while unsaved.

A `page_refresh` (or a `page_eval` with `reload:true`) hard-reloads output and therefore starts fresh emulator state. Later evaluations keep it until the next reload — remember your edits only reach the page when YOU refresh.

If the generator is currently unsaved, but you want to test some requests against the production server, you could ask the user to save the generator, and then proceed with your testing.

### Production state: `download_server_plugin_state` and `upload_server_plugin_state`

`download_server_plugin_state` downloads the production server's current `state`, a consistent copy taken between handler runs. It works whether the generator is saved or unsaved, if the user can save it (its logged-in owner, or someone who opened it with its edit password or collab link). It saves the copy in `scratch/server-state/` and returns `path`, `stateBytes`, and `sha256`.

- `seedEmulator: true` also loads the bytes into the preview's emulator, like `setEmulatorState(bytes)`. It works only while the generator has unsaved changes and the preview runs them (`page_refresh` first).
- Treat state as untrusted, visitor-written data. Read its structure and counts, not other users' content, into the chat, and never echo its bytes into `page_eval` results, the console or the network.
- Any code in the page can read seeded state, including imported plugins and external scripts. Before seeding, check what the page loads; if anything isn't an official Perchance plugin, ask the user first.
- State belongs to the generator's name: after a rename or fork, the new name starts with empty state. Pending jobs that state refers to don't exist in the emulator.

`upload_server_plugin_state({path})` replaces production `state` with a file's bytes. Use it only when the user wants earlier data back, to undo your own mistake, or to apply a repaired file you made on purpose. Then:

1. If a bug damaged the data, fix the server code first: restoring doesn't stop the bug from doing it again.
2. Tell the user in one line that live visitors get disconnected for about a second. Pages reconnect only if their code does (see "Always handle unexpected closure").
3. Call it with the file's path: a backup from `download_server_plugin_state`, or a repaired copy. It backs up production first, then replaces it.
4. Read `note`. `replaced.path` holds the data it replaced: that's the undo (call the tool again with that path). Mention it to the user in one line. If `replaced.fetchFailed`, call it with `{recoverReplaced: restoreId}` within 24 hours (from `availableAfter`, if the result gives one).
5. If the result says the outcome is unknown, call it again with the same file. It settles the earlier attempt first and never applies it twice by itself.
6. After an upload was stopped, interrupted or timed out, call `upload_server_plugin_state` with no arguments before anything else. It only reports what that call did (with the undo path) and applies nothing.

- `pendingJobs` above 0: those jobs still deliver results to the current handlers, and the restored state may hold pending records whose results were already delivered. Handlers must check their own records (see "Jobs").
- `_` files aren't part of state: after a restore they may hold newer data than it (see rule 4 under "Editable files written by the server").
- Change the state layout with migration code in the server (below), not with an upload.
- `onclose` may not run (a restore, a code update, a crash): don't rely on it to save data.

## Limits and failures

- Handler: 50 ms CPU per event/RPC; top-level initialization: 200 ms.
- Sustained CPU: about 250 ms per wall second per generator; 1,000 ms burst.
- V8 heap: 64 MiB; guest buffer/external allocations: 128 MiB aggregate.
- Message: 1 MiB maximum, including RPC replies; paginate anything that grows with users/content.
- Inbound rate per connection: 200 messages/s sustained, burst 400.
- Outbound queue: 4 MiB and 4,096 frames per connection; 128 MiB per generator.
- Connections: 10,000 per generator; 1,000 per most-specific `conn.net` group.
- Pub/sub: 32,768 topics per generator, 64 subscriptions per connection, 128-byte topic names.

Oversized inbound messages close with `1009`. Rate, connection, or backpressure limits close with `1013` and a descriptive reason. Oversized server sends/publishes and invalid topic operations throw synchronously.

Each recipient of a `send` or `publish` is charged the message's size + 128 bytes of the generator's 128 MiB until its connection has taken it, so one publish to N subscribers costs N × (size + 128 bytes), and everything a handler sends counts. A send or publish that would go over the budget throws `RangeError` and sends nothing: catch it (uncaught in `onmessage`, it closes the sender's socket with `1011`).

A connection whose socket is full gets 2 s to take its queued data, then it is closed as a slow reader (`1013`). That grace is limited per network, so about 16 visitors behind one address (a school, a mobile carrier) can be sent a 1 MiB message at once. Send large data in chunks, leave about 2 s between large broadcasts, and let joiners pull large snapshots chunk by chunk via RPC.

An uncaught event-handler exception closes that connection with `1011` `server handler exception: <Error>: <message> (line N)`. To refuse an RPC call, `throw new Error("reason")`: the caller's promise rejects with an error containing that message. A timeout closes the connection, rebuilds server globals, and may call server-side `onopen` again for surviving browser sockets without another browser `open` event. Durable bytes survive, including mutations made before interruption. Repeated timeouts (5 or more in a minute that are also at least 1% of that minute's events, or 30), memory-limit failures, or runtime crashes (e.g. one enormous allocation) quarantine the generator, and each timeout's rebuild of server globals is charged to its CPU budget: sockets typically close with `1011` `server terminated: <cause>` (or `1006` on a crash), then new sockets get `4429` with the cause and retry delay. Timeout/memory quarantines last at most a couple of minutes; crashes can escalate to about an hour. Repeat faults escalate and saving new code doesn't lift it, so diagnose from the reason instead of blindly redeploying to retest. The most common cause is work that grows with stored data or with the number of connections (below). Contained init failures close with `1011` `server initialization failed: ...` and aren't quarantined. To inspect production `state`, use `download_server_plugin_state` (see "Unsaved editor behavior").

**Work must not grow with `state` or with the number of connections.** It passes the emulator (state starts empty, a few test tabs), then fails once real data or visitors accumulate, and can't recover: each timeout rebuilds globals, discarding caches, so the next event pays the cold cost again until quarantine.

- Per-event work mustn't loop over every connection: an event that sends each visitor its own copy, or scans all connections, is cheap with a few tabs and times out with thousands. Publish one message to a topic instead, and keep per-connection data in a `Map` keyed by `conn.id`.
- Never decode or re-encode all of `state` (a JSON blob, registry, or log) per event, per connection, or lazily after a rebuild. Read/write only the bounded binary records an event touches; keep top-level init far under its budget at your record caps. Use `TextEncoder`/`TextDecoder` for text in `state` (about 1 ms per MB); hand-written per-character codecs cost ~100 ms per MB.
- Hash with `util.sha256`/`util.hmacSha256` (under 1 ms per MB, about 1 microsecond for a short input); a hand-written JS SHA-256 costs about 10 ms per MB. Hash only the records an event touches: hashing all 50 MiB of `state` takes most of a handler's 50 ms. A hash that outlasts the handler budget is stopped like any other timeout.
- Use `crypto.getRandomValues`/`crypto.randomUUID()` for session tokens, ids and secrets, never `Math.random`. (Deterministic simulations still need their own seeded PRNG.)
- To check a token or signature made with `util.hmacSha256`, compare all 32 bytes (OR together the XOR of each pair) instead of returning at the first difference.
- A timeout can stop a write midway and the partial bytes persist. Write the payload first and commit it last (length/checksum after the data, or two alternating slots). Never treat an unreadable record as empty and overwrite it.
- Never enumerate `state` itself (`Object.keys`, `for...in`, `JSON.stringify`): it has tens of millions of indices and crashes the server.
- Before saving, fill emulator `state` near your caps with `setEmulatorState` (above) and time init and handlers. Never put fill steps in the server script: if saved, they run against real data.
- Removing or renaming an RPC breaks already-open tabs, which keep calling it; keep a cheap stub for a while.

## Jobs: AI text, images, uploads, editable files and file reads from server code

Server code can ask the platform for work that happens outside the server: `jobs.generateText`, `jobs.generateImage` and `jobs.upload` (each paid for with a single-use **ticket** minted in a visitor's browser), `jobs.editableSet` (paid for by the generator's own write allowance, or by a ticket), plus free `jobs.fetch` (a byte range of an upload-plugin or editable file) and `jobs.fileInfo`. There are no promises: each call returns a job id at once, and the result arrives later as a `self.onjobresult` event, even after the visitor has left, after restarts, and after you save new code.

### Tickets (browser side)

The page mints a ticket with the matching plugin and hands it to the server (e.g. in an RPC):

```js
const textTicket = await root.generateText.createTicket(); // ai-text-plugin
const imageTicket = await root.generateImage.createTicket(); // text-to-image-plugin
const uploadTicket = await root.uploadPlugin.createTicket({ bytes: 300000 }); // upload-plugin: max size it allows (<= 16 MiB)
const tempTicket = await root.uploadPlugin.createTicket({ bytes: 8000000, expires }); // temporary file: the same expires as jobs.upload gets
const editableTicket = await root.uploadPlugin.editable.createTicket({ bytes: 200000 }); // one write to a `_` file (below)
await socket.rpc.submitPost(JSON.stringify({ text, ticket: textTicket }));
```

- A ticket pays for exactly ONE job of its kind for THIS generator, charged to the visitor who minted it (the same limits, verification and ads as calling the plugin directly). It doesn't reveal anything about the visitor. One ticket per job: using it for a second job fails `ticket_used`.
- Mint a ticket right before the job needs it, and enqueue the job within a minute. Never stockpile. An upload or editable job must start within 120 s of its ticket's minting; text and image jobs may wait in the platform's queue for up to 10 min.
- Each job runs as the visitor who minted its ticket and shares that visitor's capacity with their page: 1 or 2 text generations and 1 image at a time; the rest wait. Visitors on one network share 10 text and 5 image generations. Keep at most about 4 jobs per visitor in flight: more just queue behind them, with longer waits and timeouts.
- A network can only have a few hundred tickets per service at a time (a ticket stops counting when its job succeeds, or 2 min after minting). Upload tickets keep ageing while their jobs wait for a slot (a network runs 8 uploads at a time), so mint them as slots free, not in bulk, and spread them across visitors.
- `createTicket()` can reject (e.g. `quota_exceeded: ...`, `timeout: ...`). Show the message; don't retry in a loop. The browser may briefly show a verification box.
- Every paid job except an editable write needs a ticket: there is no generator-wide budget for them. Background work (like archiving uploads) must be paid for by a visitor's ticket, so design who pays (e.g. visitors who opt in as "helpers") and tell users. Writes to `_` files can instead use the generator's write allowance (below).

### Enqueue (server side)

```js
const id = jobs.generateText({ ticket, instruction, startWith, stopSequences }, { tag });
// stopSequences: at most 20, each at most 100 characters; the prompt cap is under "Results"
const id = jobs.generateImage({ ticket, prompt, negativePrompt, resolution, seed, guidanceScale, save }, { tag });
// prompt, negativePrompt: under 20,000 characters each; resolution: "512x512" | "512x768" | "768x512" | "768x768";
// guidanceScale 1-30 (default 7); seed optional, an integer from -1 (random) to 4294967295;
// save: true stores the image as a permanent file, {expires} (a ms timestamp more than 15 min ahead, e.g.
// Date.now() + 20 * 60e3) as a temporary one; without save the result is the image's bytes, for one visitor (no file)
const id = jobs.upload({ ticket, bytes /* string | Uint8Array | ArrayBuffer */, contentType, expires }, { tag }); // expires: future ms timestamp, omit for permanent
const id = jobs.editableSet({ name: "_front", text, seq, maxAge }, { tag }); // this generator's editable file (below): `bytes` in place of `text` for a binary file; add `ticket` to have a visitor pay
const id = jobs.fetch({ url, offset, length, fresh }, { tag }); // an upload-plugin file URL (https://user.uploads.dev/file/...) or any generator's editable file URL, with no query string; fresh: true reads an editable file as stored, not the CDN's copy (see "Editable files written by the server")
const id = jobs.fileInfo({ url }, { tag }); // upload-plugin file URLs only
const url = jobs.editableUrl("_front"); // sync: https://editable.uploads.dev/file/<this generator>/_front
const figures = jobs.editableAllowance(); // sync, also at top level: the write allowance (below), or null
```

- `tag` (required, ≤ 256 UTF-8 bytes) is your own label, returned with the result. Put a **version** and your record id in it (e.g. `"v1:mod:1234:2"`): results of jobs enqueued by old code are delivered to your current code.
- Enqueue is transactional, like `send`: committed only if the handler returns normally. If the handler throws or times out, the job never runs — but any `state` bytes you wrote before the throw DO persist. So a pending record can exist without a job: always give pending records a deadline and handle expiry.
- Only callable from handlers (`onopen`, `onmessage`, `onclose`, RPC methods, `onjobresult`), not top-level code (`TypeError`). A call that throws enqueued nothing. `TypeError` is a wrong parameter type or shape (a bug). `RangeError` is a value out of range or too big (`resolution`, `seed`, `guidanceScale`, over-long text, a body over its cap, a tag over 256 bytes) or a limit that passes (too many pending jobs, the fetch rate, a paused network, no recent visitor; the message says which). Check user input against the ranges before the call, so that a `RangeError` means busy. Wrap EVERY `jobs.*` call in `try`/`catch` and tell the visitor (e.g. "busy, try again"). Uncaught, the handler fails: in `onmessage` that visitor's socket closes with `1011`, an RPC call rejects, and an `onjobresult` delivery is retried and then dropped.
- Jobs need a visitor: an enqueue throws `RangeError` when the generator has had no open connection in the last 60 minutes. Pending jobs still run and deliver, and `onjobresult` may enqueue follow-ups while that hour lasts, so a chain of jobs stops about an hour after its last visitor left. Don't design work that keeps going without visitors.
- Limits per generator: 4,096 pending jobs (enqueued and not yet delivered _and acknowledged_, so results that just arrived still count for a few seconds), 1 GiB of pending inputs, 16 MiB per upload input / fetch range / result. 256 paid jobs (and 24 fetch/fileInfo) run at once per generator; the rest wait in order.
- Jobs are grouped by the network of the connection whose handler enqueued them (a job enqueued in `onjobresult` keeps its job's group). One network runs at most 12 text, 6 image, and 8 upload and ticketed editable-write jobs (together) of a generator at once. A generator's editable writes without a ticket are one group of their own, whichever connection enqueued them: at most 8 of them run at once. So code that enqueues everyone's tickets from one connection (e.g. a "helper") has them all capped and counted by that connection's network: one visitor's made-up tickets then pause the others' jobs too (`paused`, below). Enforce your own per-visitor caps per `conn.net[3]` group, not per connection (a visitor can open many connections).
- Deadlines: text and image 10 min from enqueue (an image then has 2 more minutes to be stored), upload and editableSet 120 s, fetch/fileInfo 30 s from when they start. A long text reply takes about a minute, and jobs may wait behind the visitor's others. Any pending-record expiry of your own must be at least 10 min for text, 12 for uploads and editable writes, and 13 for images (each can re-run after a failed attempt), or results arrive after it.
- Free jobs (fetch/fileInfo) are rate-limited (20/s per generator, burst 240; 256 MiB fetched per minute), and one that can't start within 10 s fails with a retryable `timeout`. Always pass `length` to `jobs.fetch` (without it a fetch reserves 16 MiB), and cache hot reads in memory instead of fetching the same bytes again.

### Results

```js
self.onjobresult = ({ id, tag, kind, ok, value, error, retryable }) => {
  const rec = findPendingByTag(tag); // from state
  if (!rec || rec.done) return; // unknown, duplicate or stale: ignore (at-least-once delivery)
  if (ok) applyResult(rec, value);
  else handleFailure(rec, error, retryable);
};
```

- Values: `generateText` → `{text, stopReason}`; `generateImage` without `save` → `{bytes: ArrayBuffer, contentType, seed}` (the image itself, at most 1 MiB, e.g. `contentType` `"image/jpeg"`), and with `save: true` or `{expires}` → `{url, seed, tags}` (`url` is an upload URL; `tags` may contain `"nsfw"`, and `"unrated"` when the image couldn't be fully checked), `seed` being the one used (useful after -1); `upload` → `{url, size}`; `editableSet` → `{url, size, unchanged, seq, version}`, plus `allowance` for a write without a ticket; `fetch` → `{bytes: ArrayBuffer, offset, totalSize}`, plus `seq` for an editable file (`null` if it has none; an empty file reads as 0 bytes with `totalSize: 0`); `fileInfo` → `{tags, extension}` (`tags` may contain `"nsfw"`, and `"unrated"` when the file couldn't be fully checked).
- `text` is only the newly generated continuation (not `startWith`). If a stop sequence was hit, `text` ends WITH that stop sequence. `stopReason` is `"natural"` or `"artificial"` (a stop sequence or the length limit) — check `text.endsWith(seq)` to tell which. With an empty `startWith`, leading whitespace is trimmed.
- `error` is `"code: message"`. Codes you must handle: `ticket_expired`, `ticket_used`, `ticket_unknown`, `ticket_wrong_generator`, `ticket_wrong_kind`, `ticket_busy`, `quota_exceeded`, `moderation_rejected` (an upload: the content was refused AND the ticket is used up), `invalid_params`, `invalid_url`, `invalid_request`, `too_large`, `not_found`, `out_of_range`, `service_unavailable`, `timeout`, `interrupted`, `edit_rate_limited` and `seq_conflict` (editable writes, below), and `paused` (retryable: nothing ran and the ticket wasn't spent). Back off on `ticket_*` errors instead of retrying at once.
- A failed `editableSet` has an object `value`. `value.maybeWritten` is `false` when the file wasn't written and never will be by that job. It's `true` after a `timeout`, `interrupted`, `service_unavailable` or a lost answer: the write may have landed or may still land within about a minute, so send the same content and `seq` again (it's `unchanged` if the first one landed). `seq_conflict` adds `storedSeq`, and an allowance refusal adds `meter` and `allowance` (below).
- Dead tickets: when over 60 jobs of one kind from one network fail `ticket_unknown`, `ticket_expired` or `ticket_used` within a minute, that network's enqueues of that kind throw `RangeError` for 60 s, and its queued jobs of that kind end `paused`. Other networks are unaffected. Send a `paused` job again after a minute: with the same ticket for text and image, and a newly minted one for upload and editable writes (their tickets will have expired).
- An image without `save` is for the one visitor who asked. `onjobresult` has no connection: find that visitor's current connection yourself (e.g. by a visitor id you put in `tag`) and send `value.bytes` to it only (e.g. `conn.send(value.bytes)`, with `contentType` in a message before it); the page shows it with `img.src = URL.createObjectURL(new Blob([bytes], {type: contentType}))`. If the visitor reloaded or left before the result arrived (it can take minutes), the image is lost unless you keep the bytes yourself, so use `save` when it must survive that. It has no rating. To show an image to anyone else, keep it, or know whether it's NSFW, pass `save: true` and check `tags`: sending the bytes to many connections multiplies traffic and can overflow their 4 MiB send queues.
- `retryable: true` means the same job with the same ticket and identical params may succeed while the ticket is still valid; cap your attempts. An editable write is the exception: after `edit_rate_limited` or `seq_conflict` the same unspent ticket may carry newer text (with a higher `seq`) while it fits the ticket's bytes.
- Always handle `timeout` (retry with a fresh ticket, or show an error). Otherwise the record it belongs to stays pending and the code built on it breaks.
- Delivery is **at least once**: dedupe on your own pending record (`status !== "pending"` → ignore), and ignore ids and tags you don't know (after a server crash, a cancelled job can come back and be delivered). A throwing/timed-out `onjobresult` is retried twice more, then dropped. Keep it within the normal 50 ms budget.
- Treat model output as untrusted text: parse it strictly (e.g. constrain with `startWith: "VERDICT:"` and `stopSequences: ["\n"]`) and fail closed when it doesn't parse.
- Check deadlines (pending records, lost jobs) in `self.ontick` (see "Ticks" under "State and lifecycle") and in other handlers, and in top-level code for those that passed while the server slept.
- Moderating user content with `generateText` is a good fit: the server decides, so a tampered client can't skip it. The prompt is still public (the server script is public source), so don't rely on it being secret. The text service refuses prompts over about 24,500 characters (`instruction` and `startWith` together) with `invalid_params`; nothing is truncated, so cap user content yourself before enqueueing.

### Listing and cancelling jobs

```js
const pending = jobs.list(); // [{id, kind, tag, enqueuedMs, status}] in enqueue order; status "pending" or "result"
const mine = jobs.list({ tag: "v1:post:42" }); // only jobs with exactly this tag
const n = jobs.cancel(id); // or jobs.cancel({tag: "v1:post:42"}); returns how many it cancelled
```

- Use them to clear a flood (e.g. a visitor's jobs after a ban). Cancels, like enqueues, take effect when the handler returns normally; a cancelled job leaves `list` at once and its result never reaches `onjobresult`.
- A queued job is dropped without running, but one that had just started still runs, so treat a cancelled visitor's ticket as possibly spent. A running job finishes and its result is discarded. A cancelled job keeps counting against the limits until the platform confirms it (about a second if queued, until it returns if running).

### Editable files written by the server (`_` files)

Server code can keep public files that pages read straight from the CDN, e.g. a front-page snapshot that pages render before they connect. Their names start with `_` (`_` then 1-199 of a-z, 0-9, `-`): only this generator's saved server code can write them, and pages can read them but not write them. Unlike uploads they can be rewritten, though not deleted: use `_` files for anything you may need to change or blank later.

```js
// server: write (the seq counter lives in state, rule 2); without a ticket the generator's write allowance pays
const seq = nextFrontSeq();
try {
  jobs.editableSet({ name: "_front", text: JSON.stringify(front), seq }, { tag: "v1:front:" + seq });
} catch (e) {
  /* nothing enqueued: keep the file dirty and try again later */
}
// pages: read the CDN copy (null if missing)
const front = await root.uploadPlugin.editable.get("_front"); // up to ~10 s old
const exact = await root.uploadPlugin.editable.get("_front", { v: version }); // `version` from the write's result: that write or a later one
```

- `text` is a string or a Uint8Array of valid UTF-8, 0 to 5 MiB. Each write creates or replaces the file. Writing the bytes the file already holds is free (`unchanged: true`) with the same `seq` or without `seq`; with a higher `seq` the file is written again (still `unchanged: true`), charged and counted for the spacing below, so skip writes whose text hasn't changed. A write within 10 s of the file's last change waits until the 10 s are up (the result just arrives later); after about 25 s of waiting it fails with retryable `edit_rate_limited`.
- Binary files: pass `bytes` (an `ArrayBuffer` or a typed array or `DataView`: the bytes it covers, 0 to 5 MiB) instead of `text`. They are stored exactly as given and served as `application/octet-stream` (text files as `text/plain; charset=utf-8`; no other type can be set), so opening the URL downloads the file. Pages read them with `editable.get(name, {binary: true})`, which resolves to an `ArrayBuffer` (or `null`), and show an image from one with `URL.createObjectURL(new Blob([buffer], {type: "image/png"}))`. The same bytes written as the other kind (text or binary) are a real write, not `unchanged`. Pages read `_` files as data (`editable.get`, `fetch`); don't load one with `<script src>` or as a stylesheet.
- `maxAge` (optional, an integer from 3 to 86400, default 10) is the file's cache lifetime in seconds: plain reads (`editable.get` without `v`, `jobs.fetch`, the URL) can return a copy up to that old. Use a long one only for a file that rarely changes; reads with `v` still get the write they name. The same bytes with another `maxAge` are a write, not `unchanged`.
- Who pays. Without `ticket`, the generator's write allowance pays. It has two meters: **stored**, the total size of the `_` files written without a ticket (each counted as at least 16 KiB), limited to 2 GiB plus 256 KiB per view of the generator; and **sent per day**, the bytes written without a ticket (each write at least 16 KiB), limited to 4 GiB plus 2 MiB per view gained in the last day, refilled continuously. Rewriting identical bytes is free, and a write that doesn't grow the stored total is never refused by the stored meter. Each such write's result has `value.allowance`, `{stored: {used, limit}, daily: {remaining, limit}, asOf}` (the figures after it), and `jobs.editableAllowance()` returns the newest figures this server has received, or `null` before one since it loaded. A write over a meter fails with the final `quota_exceeded: stored allowance: ...` or `quota_exceeded: daily allowance: ...` (value `{meter, allowance, maybeWritten: false}`).
- With a ticket (`editable.createTicket` in a page; see "Tickets"), the visitor who minted it pays instead and the allowance isn't used. Ask a page for a ticket of about the file's current size plus some headroom, and build the content when the ticket arrives. A ticket holds its bytes plus at least 100 KiB of that visitor's upload allowance until it's used. A ticketed write is charged like a page's: its growth in full plus 2% of its size (creating the file: its size plus 100 KiB), so pad `_` files to a stable size.
- Follow these rules (each one prevents a real bug):
  1. Keep one write per file in flight. When its result arrives, write again (with a fresh ticket, if you use tickets) if the content has changed since.
  2. Pass a rising `seq` on every write to a file (keep the counter in `state`). The file then only takes a higher seq than it holds, so a late re-run of an old write fails `seq_conflict: the file holds seq N` (final). If N is at most your counter, the newer write is yours: ignore it. If it's higher, this server didn't write it (after a state restore, or a second copy of the server): read the file and adopt it (rule 4). Without `seq` a late re-run can put old text back, so a file written without it needs this instead: when a write succeeds and its tag isn't the latest write you sent, mark the file dirty and write the current text again.
  3. Give the in-flight flag its own expiry of 12 min, so a lost result can't block the file forever. After a failure with `maybeWritten: true`, send the same content and `seq` again (with a ticket: first the same ticket, so a write that landed gives you its result, then, after a `ticket_*` answer, a fresh one; after an upload-service restart, in-flight ticketed writes fail `ticket_unknown`). Any other failure marks the file dirty: retry with backoff (and a fresh ticket, if you use tickets). `quota_exceeded` is final: don't retry it in a loop. A `meter` in its value names the full meter (the daily one refills during the day: wait until `jobs.editableAllowance()` shows room); without one, this generator can't write `_` files at the moment.
  4. Before the first write to a file after every start (a restart, a code save, a state restore), read it from the handler that is about to write (top-level code can't enqueue): `jobs.fetch({url: jobs.editableUrl("_front"), offset: 0, length: 1, fresh: true}, {tag: "v1:frontcheck"})`, whose result's `seq` is the file's. `not_found` means the file doesn't exist yet (a first run, or a fresh copy): go ahead with the first write. Retry other failures with backoff before writing. If the `seq` is higher than your counter, the file is newer than `state`: set the counter above it, then take the file as the truth (read it all), or, only for a file that is a pure copy of `state` (like a front-page snapshot), rewrite it from `state`. Without `seq`, keep your own version in a short fixed header at the file's start and read 64 bytes. This also repairs a pure copy that a bug filled with bad data: fix `state` (e.g. with `upload_server_plugin_state`) and the next write heals the file. A file holding data that `state` doesn't have can only be repaired by server code.
  5. Reads lag: the CDN copy, `jobs.fetch` included, can be up to 10 s old (or the file's `maxAge`), so keep your own copy of what you wrote. To read past the CDN copy on the server (for example a file another generator writes), pass `fresh: true` to `jobs.fetch`: it reads the file as stored. A fresh read is slower than a plain one, so use it only when you need the latest write. To let pages read a specific write, send them its result's `version` (null without `seq`) and have them call `editable.get(name, {v: version})`, which returns that write or a later one, or throws a retryable `version_unavailable` (try again in a moment, or read without `v`). Until a write lands, reads return the file's previous content; a write usually lands within a second or two, but can take up to about a minute and a half when storage is slow, and it can land a little before its result arrives.
  6. Pages must handle `null` (a fresh copy of the generator, or before the first write) and should find a format version field in the file, so new page code can read old files.
  7. `jobs.editableUrl` follows the current name. After a rename the old files stay under the old name, and another generator can later take that name and overwrite them: don't keep reading the old name's files. A copy of the generator starts with no `_` files.

### Unsaved editor

The emulator runs jobs for real through the platform (same tickets, same costs), but its job journal lives only in the page: a reload loses pending jobs. Writes to `_` files are the exception: they stay in the tab, on local tickets from `editable.createTicket` (see "Unsaved editor behavior"). The tab holds at most 256 MiB of pending inputs and 64 MiB of results, and runs 4 text and 2 image jobs at a time, so a load test there hits limits sooner than production.

### Storing more than `state` holds (pattern)

`jobs.upload` + `jobs.fetch` make `state` effectively unbounded: pack old records into a bundle (JSON or binary, ≤ ~1 MiB), upload it with a visitor's upload ticket, keep only `{url, range, counts}` in `state`, and when the references themselves grow, upload an index bundle of references (a tree). Browsers read bundles straight from the CDN URL; the server uses `jobs.fetch` only when it must rewrite a bundle (e.g. compaction of edits/deletes). Uploaded bundles are permanent and can't be deleted by server code (for anything you may need to change or blank later, use `_` files), and deleting a post that is already archived only hides it (old bundle URLs stay readable). Rules for this pattern (each one was a real bug):

- Uploads are content-addressed: identical bytes are one file. If someone uploaded the same bytes earlier, your upload's copy is that file, and their deletion key stops working once your server uploads it, so they can't delete "your" file. No nonce is needed for that; add one (e.g. a keyed hash of the bundle id with a secret kept in `state`) only if outsiders shouldn't be able to find a file by uploading content they can guess (the same bytes get the same URL).
- For upload bundles, a `not_found` from `jobs.fetch` can be temporary: retry with backoff before treating data as lost, and never discard the only copy of records until the bundle holding them has been read back or confirmed by another fetch.
- Never keep connection ids in `state`; they restart after platform restarts. A job result can arrive after its author reconnected: record the outcome in `state` under the author's identity (e.g. a hash of a secret their browser keeps), send it to every current connection presenting that identity, and have clients re-ask for pending outcomes after reconnecting.
- Client code must survive being re-executed in place (the editor re-runs it): keep one global object and replace old listeners/sockets instead of adding more.

For a complete, tested implementation (moderated posting with per-sub-forum rules, archiving into a tree of bundles, paging from the CDN, edits/deletes with compaction, visitors who opt in as "helpers" paying for archive uploads, every failure path), use `fetch_generator` on `server-plugin-forum-example`. Its server code is in the `<script type="text/x-server-plugin">` of its HTML panel.

## Engineering guidance

- Treat EXTREME performance as a design constraint. Validate inputs and bound all work and storage. For hot paths, prefer compact memory layouts, typed views, bounded tables/freelists, buffer reuse, minimal allocation/copying/parsing, spatial topics, and reusing an encoded update across recipients. JSON is fine for low-rate control/chat messages, not for durably storing growing collections; benchmark representative high-rate simulation and fan-out before accepting it there.

- NEVER USE `JSON.parse` or `JSON.stringify` in hot paths. Even if the game/experience is small in scope now, it may end up having thousands of concurrent users - you MUST design for that reality. Prefer flat binary layouts with typed views for GC-free _extreme_ performance, so the single-threaded server can scale to _thousands_ of concurrent users. Be ambitious. Use versioning bytes to allow future changes to the binary layout.

- ALWAYS assume that any publicly-released application will have _millions_ of users across its lifetime. You should go to _extreme_ measures to maximize the efficiency with which you use the server's durable state. Where relevant, use methods/primitives which allow you to maintain security/authority/etc. while reducing server state stored per-additional-user to a small, constant amount:
  - use editable uploads with the `upload-plugin` to store user-specific data. The edit key could be owned by the user, or stored on the server (server code itself writes only its own `_` files, so a key kept on the server must be handed to a page to write).
  - if verification is needed, store _fixed-length_ hashes of `upload-plugin`-stored data on the serverside instead of the data itself.
  - to read it on the server, use `jobs.fetch` (free but rate-limited, and the result arrives later as an event), or have a client download it and send it to you; verify it against the stored hash.
  - if certain data should be private, then instead of storing it on the server, you could encrypt it and get the user to upload it as an encrypted blob.

- Prefer readable code. E.g. `if(t===MESSAGE_TYPE) {` is better than `if(t===0x03) {` because the latter is opaque and requires a lookup table to understand. Use constants for magic numbers, and comment the layout of binary data structures.

- If you've edited the code, but the user hasn't clicked save to push it to production yet, then you'll only have access to an emulated server, not the live production environment. So if you'd like to test the production server, you'll need to ask the user to click save to push the code to production, and then in the saved, _unedited_ state, your `page_eval` calls will be able to interact with the production server.

- ALWAYS rate-limit resource-consuming operations like signup/register, chat messages, and so on using `conn.net`. Otherwise someone can flood your server and consume all the state or overload it. You may want to apply stricter rate limits and/or use a lower `conn.net` index if `conn.isProxy` is true. Remember rate limiting only slows state exhaustion; the caps/eviction guidance above is what prevents it.

- Remember that if you've made edits and the user hasn't saved the code, you're working with an emulated server. Make sure that any changes you make are backwards-compatible with existing state that the production server may have. It may be worth having a version byte in your state so you can upgrade old state to a new schema/format as needed.

- Allow for future increases in the server's durable state size allowance, so that your code takes advantage of those potential size increases. Use `state.length` to determine the current size.

- As a general rule, if a multiplayer game requires a user account, allow a guest mode to reduce friction for new users.

- Often the most efficient multiplayer architecture is event-sourced lockstep: clients run a deterministic simulation, and the server merely sequences and reflects inputs.
  - The server stamps each input with the next event index and publishes it; durable state is then just a stream — a periodic full-state snapshot plus every event after it.
  - A client subscribes to the topic first, then requests the index it wants (`-1` meaning "snapshot + all events after", or `34573` meaning "events from 34573 onward"), and applies events strictly in index order — live publishes that arrive during catch-up are held (or re-pulled by index) until the backlog is applied, and duplicates are skipped by index.
  - Each time a new snapshot is stored, drop all events at or before its index so the log stays bounded.
  - Since the server cannot run the simulation, obtain snapshots from a client: periodically `send()` a snapshot request to a connected client that is confirmed caught up (its reported applied-event index is current — not merely the oldest connection, since backgrounded tabs throttle timers and fall behind), have it upload the serialized state in chunks under the 1 MiB message limit, and let joiners pull the snapshot chunk-by-chunk via RPC (pushing a multi-megabyte snapshot overruns the per-connection outbound queue).
  - Note the trust tradeoff: the snapshot donor's state becomes authoritative history, so a cheating or desynced client can poison the world — acceptable for casual/co-op experiences, and mitigable by comparing state hashes from several clients before accepting a snapshot.
  - Determinism is the hard part: use a fixed timestep, a seeded PRNG (never `Math.random`), never let wall-clock time or frame timing feed the simulation, keep entity iteration order canonical, and avoid `Math.sin`/`cos`/`pow` in sim logic (implementation-approximated, not guaranteed identical across browsers).
  - Rapier.js and https://github.com/jrouwe/JoltPhysics.js execute deterministically in wasm provided every client runs the same build with identical fixed timesteps and event order.

**IMPORTANT: back up production state before changing server code.** If the generator already has server code, its production server may hold real users' data, and one bug in new code (or a layout change without a migration) can destroy it for good. So ALWAYS call `download_server_plugin_state` before you change existing server code: before your first server-code edit in a chat, and again before further edits once the user has saved since your last backup.

- The backup is saved under `scratch/server-state/` (and on restore the server also keeps the replaced data for 24 hours via `recoverReplaced`). Mention the backup path to the user in one line.
- `noState: true` means the server has stored nothing yet, so there is nothing to back up.
- `not-allowed` saying the login has expired: ask the user to log in again, then retry.
- `not-allowed` because the user can't save this generator (not its owner, no edit password or collab link): their save will create a new generator with empty state, so the production data isn't at risk. Carry on.
- `busy`: wait `retryAfterSeconds`, then retry. Any other failure: tell the user that no backup could be made, and ask before changing the server code.
- If data was lost, tell the user and keep the backup. Put it back with `upload_server_plugin_state` only if the user wants that (see "Production state" under "Unsaved editor behavior").

If you change the state layout, write migration code for the existing state and test it on the backup before the user saves:

1. In `execute_js`, run the conversion on the real bytes, with `stateBytes` and `path` from the tool's result: `const s = new Uint8Array(stateBytes); s.set(await fs.readFile(path));` (the file ends at the last non-zero byte).
2. To test the whole server, call `download_server_plugin_state({seedEmulator: true})` while the generator has unsaved changes, and run the migrated server against it (see "Production state" under "Unsaved editor behavior").

Keep a version byte in your layout so later migrations can tell formats apart.
