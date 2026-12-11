export function createBorderedCheckeringMaps(THREE, lpi = 20) {
  const sz = 256, c = document.createElement('canvas');
  c.width = c.height = sz;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#52341f'; ctx.fillRect(0, 0, sz, sz);
  const step = Math.max(6, Math.round(256 / Math.max(12, lpi)));
  ctx.strokeStyle = '#180d06'; ctx.lineWidth = 1.8;
  for (let i = -sz; i < sz * 2; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + sz * 0.34, sz); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i - sz * 0.34, sz); ctx.stroke();
  }
  ctx.strokeStyle = '#0f0703'; ctx.lineWidth = 9; ctx.strokeRect(4, 4, sz - 8, sz - 8);
  ctx.strokeStyle = '#8b5c38'; ctx.lineWidth = 2.5; ctx.strokeRect(11, 11, sz - 22, sz - 22);
  ctx.strokeStyle = '#140a04'; ctx.lineWidth = 2; ctx.strokeRect(14, 14, sz - 28, sz - 28);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap: map, roughnessMap: map, roughness: 0.92 };
}
if (typeof window !== 'undefined') window.GSSCheckering = { createBorderedCheckeringMaps };
