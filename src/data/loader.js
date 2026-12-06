// Gun-Smith Studio v5.2 — Lazy-Loading Per-Firearm & Footprint Data Loader
const modelCache = new Map();
let footprintsCache = null;
let tagIndexCache = null;

export async function loadCatalogIndex(basePath = './data') {
  const res = await fetch(`${basePath}/index.json`);
  if (!res.ok) throw new Error(`Failed to load catalog index: ${res.status}`);
  return res.json();
}

export async function loadFootprints(basePath = './data') {
  if (footprintsCache) return footprintsCache;
  const res = await fetch(`${basePath}/footprints.json`);
  if (!res.ok) throw new Error(`Failed to load footprints.json: ${res.status}`);
  footprintsCache = await res.json();
  return footprintsCache;
}

export async function loadTagIndex(basePath = './data') {
  if (tagIndexCache) return tagIndexCache;
  const res = await fetch(`${basePath}/tag_index.json`);
  if (!res.ok) throw new Error(`Failed to load tag_index.json: ${res.status}`);
  tagIndexCache = await res.json();
  return tagIndexCache;
}

export async function loadFirearmModel(rifleId, basePath = './data') {
  if (modelCache.has(rifleId)) return modelCache.get(rifleId);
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

  modelCache.set(rifleId, data);
  return data;
}

export async function loadPartContours(basePath = './data') {
  const res = await fetch(`${basePath}/part_contours.json`);
  if (!res.ok) throw new Error(`Failed to load part_contours.json: ${res.status}`);
  return res.json();
}
