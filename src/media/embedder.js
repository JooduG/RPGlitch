/**
 * src/media/embedder.js
 * ============================================================================
 * 🧬 TIER 1 BACKGROUND EMBEDDER WORKER (Rank 2, @media)
 * ============================================================================
 *
 * Self-contained Blob-URL ES Module Web Worker loading `@huggingface/transformers@4.3.2`
 * from pinned jsDelivr CDN (`numThreads = 1`, `proxy = false`, strict serial queue,
 * sub-batch cap 8, `worker.terminate()` heap recycling).
 * Silently degrades to `null` (Tier 0) when offline, CSP-blocked, or low-storage.
 * ============================================================================
 */

const TRANSFORMERS_URL = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js";
const DEFAULT_MODEL_ID = "Supabase/gte-small";
const LOW_RAM_MODEL_ID = "Xenova/all-MiniLM-L6-v2";
const MIN_FREE_STORAGE_BYTES = 150 * 1024 * 1024;
const RECYCLE_INFERENCE_LIMIT = 150;

const WORKER_SOURCE = `
  let pipe = null;
  let queue = Promise.resolve();
  let callCount = 0;

  async function init({ modelId, dtype, transformersUrl }) {
    const { pipeline, env } = await import(transformersUrl);
    env.allowLocalModels = false;
    env.useBrowserCache = true;
    env.backends.onnx.wasm.numThreads = 1;
    env.backends.onnx.wasm.proxy = false;

    pipe = await pipeline("feature-extraction", modelId, {
      device: "wasm",
      dtype,
      progress_callback: (p) => self.postMessage({ type: "progress", p }),
    });
    return { modelId, dims: 384 };
  }

  async function embedBatch(texts) {
    if (!pipe) throw new Error("Pipeline not initialized");
    const results = [];
    for (let i = 0; i < texts.length; i += 8) {
      const slice = texts.slice(i, i + 8);
      const output = await pipe(slice, { pooling: "mean", normalize: true });
      const dim = output.dims[output.dims.length - 1];
      const raw = output.data;
      for (let r = 0; r < slice.length; r++) {
        results.push(new Float32Array(raw.subarray(r * dim, (r + 1) * dim)));
      }
      if (typeof output.dispose === "function") output.dispose();
      callCount += slice.length;
    }
    return results;
  }

  self.onmessage = (ev) => {
    const { id, op, payload } = ev.data;
    queue = queue
      .then(async () => {
        if (op === "init") {
          const meta = await init(payload);
          self.postMessage({ id, ok: true, data: meta });
        } else if (op === "embed") {
          const vecs = await embedBatch(payload.texts);
          self.postMessage({ id, ok: true, data: { vecs, callCount } }, vecs.map((v) => v.buffer));
        }
      })
      .catch((err) => {
        self.postMessage({ id, ok: false, error: String(err?.message || err) });
      });
  };
`;

async function has_sufficient_storage() {
  if (typeof navigator === "undefined") return false;
  if (navigator.connection?.saveData === true) return false;
  if (!navigator.storage?.estimate) return true;
  try {
    const { quota = 0, usage = 0 } = await navigator.storage.estimate();
    if (!quota) return true;
    return quota - usage >= MIN_FREE_STORAGE_BYTES && usage / quota <= 0.5;
  } catch {
    return true;
  }
}

export function create_embedder_worker(options = {}) {
  let worker = null;
  let blob_url = null;
  let seq = 0;
  let ready = false;
  let status = "idle"; // "idle" | "warming" | "ready" | "degraded"
  let last_error = null;
  let init_promise = null;
  let inference_count = 0;
  const pending = new Map();

  const model_id = options.model_id || (typeof navigator !== "undefined" && navigator.deviceMemory <= 4 ? LOW_RAM_MODEL_ID : DEFAULT_MODEL_ID);
  const model_key = `${model_id}:q8:384`;

  function revoke_url() {
    if (blob_url) {
      URL.revokeObjectURL(blob_url);
      blob_url = null;
    }
  }

  function recycle() {
    revoke_url();
    for (const [id, entry] of pending) {
      clearTimeout(entry.timer);
      entry.reject(new Error("Embedder worker recycled"));
      pending.delete(id);
    }
    if (worker) {
      worker.terminate();
      worker = null;
    }
    ready = false;
    status = "idle";
    last_error = null;
    init_promise = null;
    inference_count = 0;
  }

  function spawn() {
    if (typeof Worker === "undefined" || typeof Blob === "undefined" || typeof URL === "undefined") return false;
    try {
      const blob = new Blob([WORKER_SOURCE], { type: "text/javascript" });
      blob_url = URL.createObjectURL(blob);
      worker = new Worker(blob_url, { type: "module" });
    } catch {
      revoke_url();
      return false;
    }
    worker.onmessage = ({ data }) => {
      revoke_url();
      if (data.type === "progress") return options.on_progress?.(data.p);
      const entry = pending.get(data.id);
      if (!entry) return;
      pending.delete(data.id);
      if (data.ok) {
        entry.resolve(data.data);
      } else {
        entry.reject(new Error(data.error));
      }
    };
    worker.onerror = (err) => {
      for (const p of pending.values()) p.reject(err);
      pending.clear();
      recycle();
    };
    return true;
  }

  function call(op, payload, timeout_ms = 15000) {
    return new Promise((resolve, reject) => {
      if (!worker && !spawn()) return reject(new Error("Worker unavailable"));
      const id = ++seq;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Worker timeout on ${op}`));
      }, timeout_ms);
      pending.set(id, {
        resolve: (v) => {
          clearTimeout(timer);
          resolve(v);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        },
      });
      worker.postMessage({ id, op, payload });
    });
  }

  async function init() {
    if (ready) return true;
    if (status === "degraded") return false;
    if (init_promise) return init_promise;
    status = "warming";
    init_promise = (async () => {
      if (!(await has_sufficient_storage())) {
        status = "degraded";
        last_error = "Insufficient browser storage headroom or Save-Data enabled";
        console.warn("[Embedder] Tier 1 degraded to Tier 0:", last_error);
        return false;
      }
      try {
        await call("init", { modelId: model_id, dtype: "q8", transformersUrl: TRANSFORMERS_URL }, 60000);
        ready = true;
        status = "ready";
        last_error = null;
        return true;
      } catch (err) {
        recycle();
        status = "degraded";
        last_error = String(err?.message || err || "Worker initialization failed");
        console.warn("[Embedder] Tier 1 degraded to Tier 0:", last_error);
        return false;
      }
    })();
    return init_promise;
  }

  async function embed(texts) {
    if (!Array.isArray(texts) || texts.length === 0) return [];
    const ok = await init();
    if (!ok) return null;
    try {
      const res = await call("embed", { texts }, 15000);
      inference_count += texts.length;
      if (inference_count >= RECYCLE_INFERENCE_LIMIT) {
        recycle();
      }
      return res?.vecs || null;
    } catch {
      recycle();
      return null;
    }
  }

  async function embed_query(text, timeout_ms = 100) {
    if (!text || typeof text !== "string") return null;
    if (!ready) {
      if (status === "idle") init().catch(() => {});
      return null;
    }
    try {
      const res = await call("embed", { texts: [text] }, timeout_ms);
      inference_count += 1;
      if (inference_count >= RECYCLE_INFERENCE_LIMIT) {
        recycle();
      }
      return res?.vecs?.[0] || null;
    } catch {
      return null;
    }
  }

  return {
    init,
    embed,
    embed_query,
    recycle,
    get_model_key: () => model_key,
    is_ready: () => ready,
    get_status: () => status,
    get_last_error: () => last_error,
  };
}

export const embedder = create_embedder_worker();
