// Gun-Smith Studio v5.2 — Fast Tag-Index & Faceted Catalog Search

export function filterIdsByTags(tagIndexDoc, requiredTags = []) {
  if (!requiredTags.length) return null;
  const tagMap = tagIndexDoc?.tags || {};
  let resultSet = null;

  for (const tag of requiredTags) {
    const ids = tagMap[tag] || [];
    if (resultSet === null) {
      resultSet = new Set(ids);
    } else {
      const next = new Set();
      for (const id of ids) {
        if (resultSet.has(id)) next.add(id);
      }
      resultSet = next;
    }
    if (resultSet.size === 0) break;
  }
  return resultSet;
}

export function searchCatalog(indexDoc, tagIndexDoc = null, filters = {}) {
  const models = indexDoc?.models || [];
  const {
    query = '',
    category = 'all',
    fidelity = 'all',
    canadianClass = 'all',
    footprintId = 'all',
    hasGlbOnly = false,
    tags = [],
  } = filters;

  const activeTags = [...tags];
  if (fidelity !== 'all') activeTags.push(`fidelity:${fidelity}`);
  if (footprintId !== 'all') activeTags.push(`footprint:${footprintId}`);

  const allowedIds = tagIndexDoc ? filterIdsByTags(tagIndexDoc, activeTags) : null;
  const q = query.trim().toLowerCase();

  return models.filter(m => {
    if (allowedIds !== null && !allowedIds.has(m.id)) return false;
    if (category !== 'all' && m.category !== category) return false;
    if (canadianClass !== 'all' && m.canadianClass !== canadianClass) return false;
    if (fidelity !== 'all' && m.fidelity_status !== fidelity) return false;
    if (footprintId !== 'all' && m.footprintId !== footprintId) return false;
    if (hasGlbOnly && !m.hasGlb) return false;
    if (q) {
      const hay = `${m.displayName || m.name || ''} ${m.make || ''} ${m.model || ''} ${m.caliber || ''} ${m.category || ''} ${m.actionFamily || ''} ${m.id}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
