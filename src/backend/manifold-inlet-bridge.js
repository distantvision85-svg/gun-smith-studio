function getAuthHeaders_() { const t = ((typeof localStorage !== 'undefined' && localStorage.getItem('gss_api_token')) || '').trim(); return t ? { 'Content-Type': 'application/json', Authorization: /^(Bearer|Basic)\s/i.test(t) ? t : 'Bearer ' + t } : { 'Content-Type': 'application/json' }; }
const CLOUD_RUN_BASE = (typeof location !== 'undefined' && location.hostname.endsWith('github.io')) ? 'https://apps-backend-659234514529.us-west1.run.app' : '';

/**
 * Gun-Smith Studio v88 — Hybrid Modeling Engine Bridge
 * 1. Fast Interactive Tier: Lazy-loads manifold-3d WASM (with spatial vertex welding)
 *    for watertight real-time stock inletting.
 * 2. Cloud Run Fallback Tier: Automatically routes boolean subtraction to Cloud Run's
 *    Python manifold3d engine (POST /api/cad/boolean) when local WASM is absent.
 * 3. Precision CAD/CAM Tier: Streams async build123d STEP/GLB compile jobs via SSE.
 */

let _manifoldModule = null;

/**
 * Weld coincident vertices in a Three.js BufferGeometry (1e-4" tolerance)
 * so Manifold receives a true closed, indexed watertight mesh instead of unindexed soup.
 */
export function weldGeometryVertices(geom, tol = 1e-4) {
  const posAttr = geom.getAttribute('position');
  if (!posAttr) return { positions: new Float32Array(0), indices: new Uint32Array(0) };
  const invTol = 1 / tol;
  const vertMap = new Map();
  const outPos = [];
  const remap = new Uint32Array(posAttr.count);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i), y = posAttr.getY(i), z = posAttr.getZ(i);
    const key = `${Math.round(x * invTol)},${Math.round(y * invTol)},${Math.round(z * invTol)}`;
    let idx = vertMap.get(key);
    if (idx === undefined) {
      idx = outPos.length / 3;
      vertMap.set(key, idx);
      outPos.push(x, y, z);
    }
    remap[i] = idx;
  }

  const outIdx = [];
  if (geom.index) {
    const arr = geom.index.array;
    for (let i = 0; i < arr.length; i += 3) {
      const a = remap[arr[i]], b = remap[arr[i + 1]], c = remap[arr[i + 2]];
      if (a !== b && b !== c && a !== c) outIdx.push(a, b, c);
    }
  } else {
    for (let i = 0; i < posAttr.count; i += 3) {
      const a = remap[i], b = remap[i + 1], c = remap[i + 2];
      if (a !== b && b !== c && a !== c) outIdx.push(a, b, c);
    }
  }

  return {
    positions: new Float32Array(outPos),
    indices: new Uint32Array(outIdx),
  };
}

export async function initManifoldEngine(wasmUrl = './vendor/manifold.wasm') {
  if (_manifoldModule) return _manifoldModule;
  try {
    const mod = await import(/* webpackIgnore: true */ './vendor/manifold.js');
    const wasm = await mod.default({ locateFile: () => wasmUrl });
    wasm.setup();
    _manifoldModule = wasm;
    return _manifoldModule;
  } catch (err) {
    console.info('[ManifoldBridge] Local WASM not present; will use Cloud Run /api/cad/boolean when enabled.');
    return null;
  }
}

export function subtractWithManifold(THREE, stockGeometry, cutterGeometries) {
  if (!_manifoldModule) return stockGeometry;
  const { Manifold, Mesh } = _manifoldModule;

  const toManifold = (geom) => {
    const welded = weldGeometryVertices(geom);
    return new Manifold(new Mesh({ numProp: 3, vertProperties: welded.positions, triVerts: welded.indices }));
  };

  let solid = toManifold(stockGeometry);
  try {
    for (const cutter of cutterGeometries) {
      let cutSolid = null;
      try {
        cutSolid = toManifold(cutter);
        const next = solid.subtract(cutSolid);
        solid.delete();
        solid = next;
      } finally {
        if (cutSolid) cutSolid.delete();
      }
    }

    const outMesh = solid.getMesh();
    const outGeom = new THREE.BufferGeometry();
    outGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(outMesh.vertProperties), 3));
    outGeom.setIndex(new THREE.BufferAttribute(new Uint32Array(outMesh.triVerts), 1));
    outGeom.computeVertexNormals();
    return outGeom;
  } finally {
    if (solid) solid.delete();
  }
}

/**
 * Cloud Run Python manifold3d boolean subtraction (POST /api/cad/boolean).
 */
export async function subtractWithCloudManifold(THREE, stockGeometry, cutterGeometries, apiBase = CLOUD_RUN_BASE) {
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') return null;
  try {
    const serialize = (geom) => {
      const welded = weldGeometryVertices(geom);
      return { positions: Array.from(welded.positions), indices: Array.from(welded.indices) };
    };
    const resp = await fetch(`${apiBase}/api/cad/boolean`, {
      method: 'POST',
      headers: getAuthHeaders_(),
      body: JSON.stringify({
        stock: serialize(stockGeometry),
        cutters: cutterGeometries.map(serialize),
      }),
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    if (!data.ok || !data.positions || !data.indices) return null;
    const outGeom = new THREE.BufferGeometry();
    outGeom.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
    outGeom.setIndex(data.indices);
    outGeom.computeVertexNormals();
    return outGeom;
  } catch (err) {
    console.info('[ManifoldBridge] Cloud boolean fallback skipped:', err.message);
    return null;
  }
}

export async function submitServerJob(endpoint, payload, onProgress = null) {
  const res = await fetch(`${CLOUD_RUN_BASE}/api/jobs/submit`, {
    credentials: 'include',
    method: 'POST',
    headers: getAuthHeaders_(),
    body: JSON.stringify({ type: endpoint, payload }),
  });
  if (!res.ok) throw new Error(`Job submit failed: ${res.status}`);
  const submitData = await res.json();
  const jobId = submitData.job_id || submitData.id;
  if (!jobId) throw new Error('Server did not return a job ID');

  const isDone = (s) => s === 'completed' || s === 'done';
  const isFailed = (s) => s === 'failed' || s === 'error';

  const pollUntilSettled = async () => {
    for (let attempt = 0; attempt < 90; attempt++) {
      const r = await fetch(`${CLOUD_RUN_BASE}/api/jobs/${encodeURIComponent(jobId)}`, {
        credentials: 'include',
        headers: getAuthHeaders_(),
      });
      if (!r.ok) throw new Error(`Job status HTTP ${r.status}`);
      const d = await r.json();
      if (onProgress) onProgress(d);
      if (isDone(d.status)) return d.result;
      if (isFailed(d.status)) throw new Error(d.error || 'Server job failed');
      await new Promise((resDelay) => setTimeout(resDelay, 1000));
    }
    throw new Error('Server job timed out');
  };

  return new Promise((resolve, reject) => {
    const es = new EventSource(`${CLOUD_RUN_BASE}/api/jobs/${encodeURIComponent(jobId)}/stream`, { withCredentials: true });
    let settled = false;
    const finish = (fn, val) => {
      if (settled) return;
      settled = true;
      es.close();
      fn(val);
    };
    es.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (onProgress) onProgress(msg);
        if (isDone(msg.status)) finish(resolve, msg.result);
        else if (isFailed(msg.status)) finish(reject, new Error(msg.error || 'Server job failed'));
      } catch (e) { /* keep streaming */ }
    };
    es.onerror = () => {
      if (settled) return;
      es.close();
      pollUntilSettled().then(
        (resVal) => finish(resolve, resVal),
        (err) => finish(reject, err)
      );
    };
  });
}

export async function getEngineHealth() {
  const res = await fetch(`${CLOUD_RUN_BASE}/api/health`);
  if (!res.ok) throw new Error(`Health check failed: ${res.status}`);
  return res.json();
}
