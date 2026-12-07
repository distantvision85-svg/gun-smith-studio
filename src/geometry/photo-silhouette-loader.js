// Photo-driven 128-station stock silhouette loader & sampler
let _cache = null;
let _loading = null;

export async function loadPhotoSilhouettes(url = 'data/stock_silhouettes.json') {
  if (_cache) return _cache;
  if (!_loading) {
    _loading = fetch(url)
      .then((r) => (r.ok ? r.json() : { version: '1.0', profiles: {} }))
      .then((d) => { _cache = d.profiles || {}; return _cache; })
      .catch(() => { _cache = {}; return _cache; });
  }
  return _loading;
}

export function getPhotoProfile(presetId) {
  return (_cache && presetId && _cache[presetId]) ? _cache[presetId] : null;
}

export function samplePhotoStation(presetId, u, stockLengthIn = 30.0) {
  const prof = getPhotoProfile(presetId);
  if (!prof || !Array.isArray(prof.stations) || prof.stations.length < 2) return null;
  const clamped = Math.max(0, Math.min(1, u));
  const sts = prof.stations;
  const idx = Math.min(sts.length - 2, Math.floor(clamped * (sts.length - 1)));
  const a = sts[idx], b = sts[idx + 1];
  const t = (b.u === a.u) ? 0 : (clamped - a.u) / (b.u - a.u);
  return {
    yTop: (a.yTop + (b.yTop - a.yTop) * t) * stockLengthIn,
    yBot: (a.yBot + (b.yBot - a.yBot) * t) * stockLengthIn,
  };
}
