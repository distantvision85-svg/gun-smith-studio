// Gun-Smith Studio v5.2.15 — Lazy-Loading Per-Firearm & Footprint Data Loader
const MAX_MODEL_CACHE = 40;
const modelCache = new Map();
const inFlightModels = new Map();
const jsonMemo = new Map();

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

export async function loadCatalogIndex(basePath = './data') {
  return fetchJsonCached(`${basePath}/index.json`, 'catalog index');
}

export async function loadFootprints(basePath = './data') {
  return fetchJsonCached(`${basePath}/footprints.json`, 'footprints.json');
}

export async function loadTagIndex(basePath = './data') {
  return fetchJsonCached(`${basePath}/tag_index.json`, 'tag_index.json');
}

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

export async function loadPartContours(basePath = './data') {
  return fetchJsonCached(`${basePath}/part_contours.json`, 'part_contours.json');
}
