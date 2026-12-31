const checkeringCache = new Map();

export function createBorderedCheckeringMaps(THREE, lpi = 20) {
  const key = Math.max(12, Math.round(Number(lpi) || 20));
  if (checkeringCache.has(key)) return checkeringCache.get(key);

  const sz = 256;
  const step = Math.max(7, Math.round(256 / key));

  // 1. Albedo / diffuse overlay (sRGB)
  const c = document.createElement('canvas');
  c.width = c.height = sz;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, sz, sz);
  ctx.fillStyle = 'rgba(42,24,12,0.16)';
  ctx.fillRect(6, 6, sz - 12, sz - 12);
  ctx.strokeStyle = 'rgba(26,14,7,0.72)';
  ctx.lineWidth = 1.4;
  for (let i = -sz; i < sz * 2; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 6); ctx.lineTo(i + sz * 0.34, sz - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, 6); ctx.lineTo(i - sz * 0.34, sz - 6); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(20,10,4,0.88)';
  ctx.lineWidth = 4;
  ctx.strokeRect(5, 5, sz - 10, sz - 10);
  ctx.strokeStyle = 'rgba(148,100,60,0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(9, 9, sz - 18, sz - 18);

  // 2. Heightfield -> proper tangent-space normal map + roughness map (linear)
  const hC = document.createElement('canvas');
  hC.width = hC.height = sz;
  const hCtx = hC.getContext('2d');
  hCtx.fillStyle = '#d8d8d8';
  hCtx.fillRect(0, 0, sz, sz);
  hCtx.strokeStyle = '#303030';
  hCtx.lineWidth = 1.6;
  for (let i = -sz; i < sz * 2; i += step) {
    hCtx.beginPath(); hCtx.moveTo(i, 6); hCtx.lineTo(i + sz * 0.34, sz - 6); hCtx.stroke();
    hCtx.beginPath(); hCtx.moveTo(i, 6); hCtx.lineTo(i - sz * 0.34, sz - 6); hCtx.stroke();
  }
  hCtx.strokeStyle = '#202020';
  hCtx.lineWidth = 4;
  hCtx.strokeRect(5, 5, sz - 10, sz - 10);

  const hData = hCtx.getImageData(0, 0, sz, sz).data;
  const normC = document.createElement('canvas');
  normC.width = normC.height = sz;
  const nCtx = normC.getContext('2d');
  const nImg = nCtx.createImageData(sz, sz);

  const roughC = document.createElement('canvas');
  roughC.width = roughC.height = sz;
  const rCtx = roughC.getContext('2d');
  const rImg = rCtx.createImageData(sz, sz);

  const sampleH = (x, y) => {
    const cx = Math.max(0, Math.min(sz - 1, x));
    const cy = Math.max(0, Math.min(sz - 1, y));
    return hData[(cy * sz + cx) * 4] / 255.0;
  };

  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const dx = (sampleH(x + 1, y - 1) + 2 * sampleH(x + 1, y) + sampleH(x + 1, y + 1)) -
                 (sampleH(x - 1, y - 1) + 2 * sampleH(x - 1, y) + sampleH(x - 1, y + 1));
      const dy = (sampleH(x - 1, y + 1) + 2 * sampleH(x, y + 1) + sampleH(x + 1, y + 1)) -
                 (sampleH(x - 1, y - 1) + 2 * sampleH(x, y - 1) + sampleH(x + 1, y - 1));
      const nx = -dx * 2.4;
      const ny = -dy * 2.4;
      const nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      const idx = (y * sz + x) * 4;
      nImg.data[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;

      const hVal = sampleH(x, y);
      const roughByte = Math.round((0.94 - hVal * 0.24) * 255);
      rImg.data[idx] = roughByte;
      rImg.data[idx + 1] = roughByte;
      rImg.data[idx + 2] = roughByte;
      rImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(c);
  const normalMap = new THREE.CanvasTexture(normC);
  const roughnessMap = new THREE.CanvasTexture(roughC);
  if ('colorSpace' in map && THREE.SRGBColorSpace) {
    map.colorSpace = THREE.SRGBColorSpace;
    normalMap.colorSpace = THREE.NoColorSpace || '';
    roughnessMap.colorSpace = THREE.NoColorSpace || '';
  }
  [map, normalMap, roughnessMap].forEach((t) => {
    t.userData = Object.assign({}, t.userData, { sharedCached: true });
    t.needsUpdate = true;
  });

  const bundle = { map, normalMap, roughnessMap, roughness: 0.90 };
  checkeringCache.set(key, bundle);
  return bundle;
}
if (typeof window !== 'undefined') window.GSSCheckering = { createBorderedCheckeringMaps };
