let _cache = null, _loading = null;
export async function loadPhotoSilhouettes(url = 'data/stock_silhouettes.json') {
  if (_cache) return _cache;
  if (!_loading) _loading = fetch(url).then((r) => (r.ok ? r.json() : { version: '1.0', profiles: {} })).then((d) => { _cache = d.profiles || {}; return _cache; }).catch(() => { _cache = {}; return _cache; });
  return _loading;
}
export function getPhotoProfile(id) { return (_cache && id && _cache[id]) ? _cache[id] : null; }
export function setPhotoProfile(id, prof) { if (!_cache) _cache = {}; if (id && prof) _cache[id] = prof; }
export function samplePhotoStation(id, u, len = 30.0) {
  const p = getPhotoProfile(id); if (!p || !Array.isArray(p.stations) || p.stations.length < 2) return null;
  const c = Math.max(0, Math.min(1, u)), s = p.stations, i = Math.min(s.length - 2, Math.floor(c * (s.length - 1)));
  const a = s[i], b = s[i + 1], t = (b.u === a.u) ? 0 : (c - a.u) / (b.u - a.u);
  const r = { yTop: (a.yTop + (b.yTop - a.yTop) * t) * len, yBot: (a.yBot + (b.yBot - a.yBot) * t) * len };
  if (typeof a.zHalf === 'number' && typeof b.zHalf === 'number') r.zHalf = a.zHalf + (b.zHalf - a.zHalf) * t;
  return r;
}
