export function buildStockHardwareAccents(THREE, bounds, curves, preset = {}) {
  const grp = new THREE.Group();
  grp.name = 'stock_hardware_accents';
  const ebony = new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.35, metalness: 0.08 });
  const spacer = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.5, metalness: 0.05 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.32, metalness: 0.82 });

  // Forend tip cap + contrasting spacer line (non-chassis)
  if (!preset.chassis && bounds?.xForend) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 1.18), ebony);
    tip.position.set(bounds.xForend - 0.25, -0.38, 0);
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.74, 1.20), spacer);
    sp.position.set(bounds.xForend - 0.55, -0.38, 0);
    grp.add(tip, sp);
  }
  // Front & rear sling swivel studs
  for (const sx of [bounds?.xForend ? bounds.xForend - 2.1 : 8.5, bounds?.xButt ? bounds.xButt + 2.4 : -15.2]) {
    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.34, 12), steel);
    stud.position.set(sx, sx > 0 ? -1.18 : -4.45, 0);
    grp.add(stud);
  }
  return grp;
}
if (typeof window !== 'undefined') window.GSSHardwareAccents = { buildStockHardwareAccents };
