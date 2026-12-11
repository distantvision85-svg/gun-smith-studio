export function createBorderedCheckeringMaps(THREE, lpi = 20) {
  const sz = 256, c = document.createElement('canvas');
  c.width = c.height = sz;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4a2e1b'; ctx.fillRect(0, 0, sz, sz);
  const step = Math.max(6, Math.round(256 / Math.max(12, lpi)));
  ctx.strokeStyle = '#1b0f08'; ctx.lineWidth = 1.6;
  for (let i = -sz; i < sz * 2; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + sz * 0.58, sz); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i - sz * 0.58, sz); ctx.stroke();
  }
  ctx.strokeStyle = '#120904'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, sz - 8, sz - 8);
  ctx.strokeStyle = '#7c5032'; ctx.lineWidth = 2; ctx.strokeRect(10, 10, sz - 20, sz - 20);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap: map, bumpScale: 0.045, roughness: 0.88 };
}
if (typeof window !== 'undefined') window.GSSCheckering = { createBorderedCheckeringMaps };
