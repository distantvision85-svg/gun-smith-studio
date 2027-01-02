/**
 * @module data/loader
 * Lazy-loading catalog, footprint, contour, and per-firearm JSON fetcher.
 *
 * Caching invariants:
 * - Static index payloads (`index.json`, `footprints.json`, `tag_index.json`,
 *   `part_contours.json`) are memoized by full URL so concurrent callers share
 *   a single in-flight request; rejected promises are evicted so retries work.
 * - Individual firearm models are deduplicated while in flight and retained in
 *   a bounded LRU `Map` (`MAX_MODEL_CACHE`) to prevent unbounded memory growth
 *   during long browsing sessions.
 */
const MAX_MODEL_CACHE = 40;
const modelCache = new Map();
const inFlightModels = new Map();
const jsonMemo = new Map();

/**
 * Fetches and memoizes a JSON document by URL, evicting failed promises so
 * subsequent calls can recover from transient network errors.
 *
 * @param {string} url - Fully qualified or relative URL to fetch.
 * @param {string} label - Human-readable asset label used in error messages.
 * @returns {Promise<any>} Parsed JSON payload.
 */
function fetchJsonCached(url, label) {
  if (jsonMemo.has(url)) return jsonMemo.get(url);
  const promise = fetch(url)
    .then(res => {
      if (!res.ok) throw new Error(`Failed to load ${label}: ${res.status}`);
      return res.json();
    })
    .catch(err => {
      jsonMemo.delete(url);
      throw err;
    });
  jsonMemo.set(url, promise);
  return promise;
}

/**
 * Loads the catalog index (`index.json`), memoized per `basePath`.
 * @param {string} [basePath='./data'] - Base directory containing catalog JSON files.
 * @returns {Promise<object>} Parsed catalog index document.
 */
export async function loadCatalogIndex(basePath = './data') {
  return fetchJsonCached(`${basePath}/index.json`, 'catalog index');
}

/**
 * Loads shared action footprint definitions (`footprints.json`), memoized per `basePath`.
 * @param {string} [basePath='./data'] - Base directory containing catalog JSON files.
 * @returns {Promise<object>} Parsed footprints document.
 */
export async function loadFootprints(basePath = './data') {
  return fetchJsonCached(`${basePath}/footprints.json`, 'footprints.json');
}

/**
 * Loads the inverted tag lookup index (`tag_index.json`), memoized per `basePath`.
 * @param {string} [basePath='./data'] - Base directory containing catalog JSON files.
 * @returns {Promise<object>} Parsed tag index document.
 */
export async function loadTagIndex(basePath = './data') {
  return fetchJsonCached(`${basePath}/tag_index.json`, 'tag_index.json');
}

/**
 * Loads a single firearm specification JSON and hydrates its sibling drop-in
 * compatibility list from `footprints.json`. Deduplicates concurrent requests
 * for the same `(basePath, rifleId)` key and enforces a 40-entry LRU cache.
 *
 * @param {string} rifleId - Unique firearm slug matching `data/models/<rifleId>.json`.
 * @param {string} [basePath='./data'] - Base directory containing catalog JSON files.
 * @returns {Promise<object>} Hydrated firearm specification object.
 */
export async function loadFirearmModel(rifleId, basePath = './data') {
  const cacheKey = `${basePath}::${rifleId}`;
  if (modelCache.has(cacheKey)) {
    const cached = modelCache.get(cacheKey);
    // Refresh LRU order on cache hit
    modelCache.delete(cacheKey);
    modelCache.set(cacheKey, cached);
    return cached;
  }
  if (inFlightModels.has(cacheKey)) return inFlightModels.get(cacheKey);

  const req = (async () => {
    const res = await fetch(`${basePath}/models/${encodeURIComponent(rifleId)}.json`);
    if (!res.ok) throw new Error(`Failed to load firearm model ${rifleId}: ${res.status}`);
    const data = await res.json();

    // Hydrate sibling drop-in models dynamically from footprints.json (single source of truth)
    try {
      const fpDoc = await loadFootprints(basePath);
      const fp = fpDoc?.footprints?.[data.footprintId];
      if (fp) {
        data.crossCompatibility = data.crossCompatibility || {};
        data.crossCompatibility.footprintCode = fp.footprintId;
        data.crossCompatibility.footprintLabel = fp.label;
        data.crossCompatibility.dropInModels = (fp.memberModels || []).filter(id => id !== data.id);
      }
    } catch (_) {}

    if (modelCache.size >= MAX_MODEL_CACHE) {
      const oldestKey = modelCache.keys().next().value;
      if (oldestKey !== undefined) modelCache.delete(oldestKey);
    }
    modelCache.set(cacheKey, data);
    return data;
  })().finally(() => {
    inFlightModels.delete(cacheKey);
  });

  inFlightModels.set(cacheKey, req);
  return req;
}

/**
 * Loads multi-view 2D component contours (`part_contours.json`), memoized per `basePath`.
 * @param {string} [basePath='./data'] - Base directory containing catalog JSON files.
 * @returns {Promise<object>} Parsed part contours document.
 */
export async function loadPartContours(basePath = './data') {
  return fetchJsonCached(`${basePath}/part_contours.json`, 'part_contours.json');
}
