/**
 * src/media/embedder.svelte.js
 * ============================================================================
 * 🧬 TIER 1 WEBGPU + OPFS EMBEDDER (Rank 2, @media)
 * ============================================================================
 *
 * Lazily loads `@litert-lm/core@0.20.1` (`EmbeddingEngine`) from pinned jsDelivr
 * CDN ESM and caches `embeddinggemma-2-text-270m.litertlm` (~163 MB) in OPFS.
 * Silently degrades to `null` (Tier 0 BM25) when WebGPU, OPFS, or storage
 * headroom is unavailable, or when `Save-Data` is enabled.
 * ============================================================================
 */

const LITERT_CORE_URL = "https://cdn.jsdelivr.net/npm/@litert-lm/core@0.20.1/+esm";
const MODEL_FILENAME = "embeddinggemma-2-text-270m.litertlm";
const MODEL_URL =
  "https://huggingface.co/litert-community/embeddinggemma-2-text-270m-litert-lm/resolve/9be6e8b90982095dc05c2bd162e4b954ee4dbac7/embeddinggemma-2-text-270m.litertlm";
const MODEL_KEY = "embeddinggemma-2-text-270m:gpu";
const EXPECTED_MODEL_BYTES = 164626432;
const MIN_FREE_STORAGE_BYTES = 250 * 1024 * 1024;
const OPFS_DIR_NAME = "ml-models";

async function evict_opfs_model() {
  try {
    const root = await navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle(OPFS_DIR_NAME);
    await dir.removeEntry(MODEL_FILENAME).catch(() => {});
    await dir.removeEntry(`${MODEL_FILENAME}.tmp`).catch(() => {});
  } catch {
    /* Best-effort cache eviction */
  }
}

async function probe_webgpu_and_opfs() {
  if (typeof navigator === "undefined") return { ok: false, reason: "Navigator unavailable" };
  if (navigator.connection?.saveData === true) return { ok: false, reason: "Save-Data enabled" };
  if (navigator.storage?.estimate) {
    try {
      const { quota = 0, usage = 0 } = await navigator.storage.estimate();
      if (quota > 0 && quota - usage < MIN_FREE_STORAGE_BYTES) {
        return { ok: false, reason: "Insufficient browser storage headroom" };
      }
    } catch {
      /* estimate() is best-effort */
    }
  }
  const gpu = navigator.gpu;
  if (!gpu || typeof gpu.requestAdapter !== "function") {
    return { ok: false, reason: "WebGPU unavailable" };
  }
  try {
    const adapter = await gpu.requestAdapter();
    if (!adapter) return { ok: false, reason: "No WebGPU adapter available" };
  } catch {
    return { ok: false, reason: "WebGPU adapter probe failed" };
  }
  if (typeof navigator.storage?.getDirectory !== "function") {
    return { ok: false, reason: "OPFS unavailable" };
  }
  try {
    await navigator.storage.getDirectory();
  } catch {
    return { ok: false, reason: "OPFS access denied" };
  }
  return { ok: true };
}

async function load_or_fetch_opfs_model(on_progress) {
  const root = await navigator.storage.getDirectory();
  const dir = await root.getDirectoryHandle(OPFS_DIR_NAME, { create: true });
  const tmp_name = `${MODEL_FILENAME}.tmp`;

  // Sweep any orphaned .tmp left by a crashed mid-download
  await dir.removeEntry(tmp_name).catch(() => {});

  try {
    const existing_handle = await dir.getFileHandle(MODEL_FILENAME);
    const existing_file = await existing_handle.getFile();
    if (existing_file.size === EXPECTED_MODEL_BYTES) {
      on_progress?.(existing_file.size, existing_file.size);
      return existing_file;
    }
    await dir.removeEntry(MODEL_FILENAME).catch(() => {});
  } catch {
    /* Cache miss; stream from CDN */
  }

  const res = await fetch(MODEL_URL);
  if (!res.ok || !res.body) {
    throw new Error(`Model fetch failed (${res.status})`);
  }

  const total = Number(res.headers.get("content-length") ?? EXPECTED_MODEL_BYTES);
  const tmp_handle = await dir.getFileHandle(tmp_name, { create: true });
  const writable = await tmp_handle.createWritable();
  const reader = res.body.getReader();
  let loaded = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      await writable.write(value);
      loaded += value.byteLength;
      on_progress?.(loaded, total);
    }
    await writable.close();
    if (loaded !== EXPECTED_MODEL_BYTES) {
      throw new Error(`Model download incomplete (${loaded}/${EXPECTED_MODEL_BYTES} bytes)`);
    }
  } catch (err) {
    await writable.abort().catch(() => {});
    await dir.removeEntry(tmp_name).catch(() => {});
    throw err;
  }

  if (typeof tmp_handle.move === "function") {
    await tmp_handle.move(dir, MODEL_FILENAME);
  } else {
    const tmp_file = await tmp_handle.getFile();
    const final_handle = await dir.getFileHandle(MODEL_FILENAME, { create: true });
    const final_writable = await final_handle.createWritable();
    await tmp_file.stream().pipeTo(final_writable);
    await dir.removeEntry(tmp_name).catch(() => {});
  }

  const final_handle = await dir.getFileHandle(MODEL_FILENAME);
  return final_handle.getFile();
}

function l2_normalize(result) {
  const raw = result && typeof result === "object" && "embedding" in result ? result.embedding : result;
  if (!raw || !raw.length) return null;
  const arr = raw instanceof Float32Array ? raw : new Float32Array(raw);
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i] * arr[i];
  const norm = Math.sqrt(sum);
  if (norm > 0 && Math.abs(norm - 1) > 1e-4) {
    const out = new Float32Array(arr.length);
    for (let i = 0; i < arr.length; i++) out[i] = arr[i] / norm;
    return out;
  }
  return arr;
}

export function create_embedder(options = {}) {
  let engine = null;
  let init_promise = null;
  let queue = Promise.resolve();

  let ready = $state(false);
  let status = $state("idle"); // "idle" | "warming" | "ready" | "degraded"
  let progress = $state(null); // 0..100 | null (indeterminate)
  let last_error = $state(null);

  function enqueue(fn) {
    const next = queue.then(fn, fn);
    queue = next.catch(() => {});
    return next;
  }

  async function recycle() {
    const active = engine;
    engine = null;
    ready = false;
    status = "idle";
    progress = null;
    last_error = null;
    init_promise = null;
    if (active && typeof active.delete === "function") {
      await active.delete().catch(() => {});
    }
  }

  async function init() {
    if (ready) return true;
    if (status === "degraded") return false;
    if (init_promise) return init_promise;

    status = "warming";
    progress = null;

    init_promise = (async () => {
      const probe = await probe_webgpu_and_opfs();
      if (!probe.ok) {
        status = "degraded";
        last_error = probe.reason;
        console.warn("[Embedder] Tier 1 degraded to Tier 0:", last_error);
        return false;
      }

      try {
        const model_file = await load_or_fetch_opfs_model((loaded, total) => {
          progress = total > 0 ? Math.min(90, Math.round((loaded / total) * 90)) : null;
          options.on_progress?.({ loaded, total });
        });
        progress = 95; // Runtime import + WebGPU shader compilation

        const { Backend, EmbeddingEngine } = await import(/* @vite-ignore */ LITERT_CORE_URL);
        engine = await EmbeddingEngine.create({ model: model_file, backend: Backend.GPU, maxInputLength: 512 });
        await engine.computeEmbedding("warmup");
        ready = true;
        status = "ready";
        progress = 100;
        last_error = null;
        return true;
      } catch (err) {
        await recycle();
        status = "degraded";
        last_error = String(err?.message || err || "WebGPU embedder initialization failed");
        console.warn("[Embedder] Tier 1 degraded to Tier 0:", last_error);
        return false;
      }
    })();

    return init_promise;
  }

  async function embed(texts) {
    if (!Array.isArray(texts) || texts.length === 0) return [];
    const ok = await init();
    if (!ok || !engine) return null;
    try {
      return await enqueue(async () => {
        const results = [];
        for (const text of texts) {
          const vec = l2_normalize(await engine.computeEmbedding(String(text)));
          if (!vec) return null;
          results.push(vec);
        }
        return results;
      });
    } catch {
      return null;
    }
  }

  async function embed_query(text, timeout_ms = 400) {
    if (!text || typeof text !== "string") return null;
    if (!ready || !engine) {
      if (status === "idle") init().catch(() => {});
      return null;
    }
    let timer = null;
    try {
      const work = enqueue(async () => {
        const vec = await engine.computeEmbedding(text);
        return l2_normalize(vec);
      });
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Embed query timeout")), timeout_ms);
      });
      return await Promise.race([work, timeout]);
    } catch {
      return null;
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  return {
    get status() {
      return status;
    },
    get progress() {
      return progress;
    },
    get ready() {
      return ready;
    },
    get last_error() {
      return last_error;
    },
    init,
    embed,
    embed_query,
    recycle,
    evict_cache: evict_opfs_model,
    get_model_key: () => MODEL_KEY,
    is_ready: () => ready,
    get_status: () => status,
    get_last_error: () => last_error,
  };
}

export const embedder = create_embedder();
