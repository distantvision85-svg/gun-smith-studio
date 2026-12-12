export function createBorderedCheckeringMaps(THREE, lpi = 20) {
  const sz = 256, c = document.createElement('canvas');
  c.width = c.height = sz;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, sz, sz);
  ctx.fillStyle = 'rgba(42,24,12,0.16)'; ctx.fillRect(6, 6, sz - 12, sz - 12);
  const step = Math.max(7, Math.round(256 / Math.max(12, lpi)));
  ctx.strokeStyle = 'rgba(26,14,7,0.72)'; ctx.lineWidth = 1.4;
  for (let i = -sz; i < sz * 2; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 6); ctx.lineTo(i + sz * 0.34, sz - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, 6); ctx.lineTo(i - sz * 0.34, sz - 6); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(20,10,4,0.88)'; ctx.lineWidth = 4; ctx.strokeRect(5, 5, sz - 10, sz - 10);
  ctx.strokeStyle = 'rgba(148,100,60,0.45)'; ctx.lineWidth = 1.5; ctx.strokeRect(9, 9, sz - 18, sz - 18);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap: map, roughnessMap: map, roughness: 0.90 };
}
if (typeof window !== 'undefined') window.GSSCheckering = { createBorderedCheckeringMaps };
