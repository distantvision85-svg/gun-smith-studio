const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function buildBilletChassisGroupImpl(THREE, rifle, params, preset, bounds, chassisMat, gripMat) {
  const group = new THREE.Group();
  const recLen = rifle.receiverLength || 6.50;
  const recW = clamp((rifle.receiverWidth || 1.25) + 0.34, 1.48, 1.88);
  const recHalfW = recW * 0.5;
  const isBullpup = Boolean(preset.bullpup);
  const specs = preset.chassisSpecs || {};
  const pname = String(preset.name || '').toLowerCase();
  const isCadex = pname.includes('cadex') || pname.includes('dual strike');
  const isAccElite = pname.includes('acc elite');
  const isKrg = pname.includes('whiskey') || pname.includes('krg');
  const isUltralight = pname.includes('hnt26') || pname.includes('xlr') || (specs.weightLb && specs.weightLb <= 2.6);
  const hasFolding = Boolean(specs.folding);
  const hasArca = /arca/i.test(String(specs.railInterface || '')) || isAccElite || isKrg || isUltralight;

  const addPart = (mesh, name) => {
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.isStockPart = true;
    if (name) mesh.name = name;
    group.add(mesh); return mesh;
  };

  const makeUChannel = (outerW, floorY, wallTopY, floorT, wallT, length) => {
    const hw = outerW * 0.5, ch = 0.10, s = new THREE.Shape();
    s.moveTo(-hw + ch, floorY); s.lineTo(hw - ch, floorY); s.lineTo(hw, floorY + ch);
    s.lineTo(hw, wallTopY); s.lineTo(hw - wallT, wallTopY); s.lineTo(hw - wallT, floorY + floorT);
    s.lineTo(-hw + wallT, floorY + floorT); s.lineTo(-hw + wallT, wallTopY); s.lineTo(-hw, wallTopY);
    s.lineTo(-hw, floorY + ch); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2, steps: 1 });
    g.rotateY(Math.PI / 2); return g;
  };

  const makeClosedShroud = (outerR, innerR, len) => {
    const outer = new THREE.Shape(), hole = new THREE.Path();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; i ? outer.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR) : outer.moveTo(Math.cos(a) * outerR, Math.sin(a) * outerR); }
    outer.closePath();
    for (let i = 0; i < 16; i++) { const a = -(i / 16) * Math.PI * 2; i ? hole.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR) : hole.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR); }
    hole.closePath(); outer.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(outer, { depth: len, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2, steps: 1 });
    g.rotateY(Math.PI / 2); return g;
  };

  const blockStartX = isBullpup ? -recLen - 4.2 : -recLen - 1.15, blockEndX = 0.65;
  const floorY = isUltralight ? -1.32 : -1.52;
  const cradle = addPart(new THREE.Mesh(makeUChannel(recW, floorY, 0.18, 0.42, 0.24, blockEndX - blockStartX), chassisMat), 'stock_core_solid');
  cradle.position.set(blockStartX, 0, 0);

  const magLen = clamp((rifle.magBoxLength || 3.15) + 0.45, 3.1, 4.1);
  const magW = clamp((rifle.magBoxWidth || 0.90) + 0.36, 1.15, 1.48), magFrontX = -0.65;
  const magWell = addPart(new THREE.Mesh(makeUChannel(magW, floorY - (isUltralight ? 0.72 : 0.98), floorY + 0.08, 0.14, 0.16, magLen), chassisMat));
  magWell.position.set(magFrontX - magLen, 0, 0);

  const tg = new THREE.Shape(), tgF = magFrontX - magLen, tgR = blockStartX + 0.05;
  tg.moveTo(tgF, floorY + 0.05); tg.lineTo(tgF, floorY - 0.82); tg.quadraticCurveTo(tgF - 0.15, floorY - 0.96, tgF - 0.35, floorY - 0.96);
  tg.lineTo(tgR + 0.25, floorY - 0.96); tg.lineTo(tgR, floorY - 0.62); tg.lineTo(tgR, floorY + 0.05);
  tg.lineTo(tgR + 0.38, floorY + 0.05); tg.lineTo(tgR + 0.42, floorY - 0.74); tg.lineTo(tgF - 0.22, floorY - 0.74); tg.lineTo(tgF - 0.22, floorY + 0.05); tg.closePath();
  const tgG = new THREE.ExtrudeGeometry(tg, { depth: 0.56, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2 });
  tgG.translate(0, 0, -0.28); addPart(new THREE.Mesh(tgG, chassisMat));

  const hgLen = clamp(params.forendLength || specs.forendLengthIn || 12.5, 8.5, Math.max(9.0, (rifle.barrelLength || 22) - 2.2));
  const fw = clamp(params.forendWidth || (isUltralight ? 1.56 : 1.84), 1.44, 2.15);
  if (isAccElite || isKrg || isUltralight) {
    const fgY = isUltralight ? -1.06 : -1.24, fgTop = isUltralight ? -0.10 : 0.04;
    const fg = addPart(new THREE.Mesh(makeUChannel(fw, fgY, fgTop, 0.30, isUltralight ? 0.18 : 0.22, hgLen), chassisMat));
    fg.position.set(blockEndX - 0.12, 0, 0);
    for (let s = 0; s < Math.floor((hgLen - 1.5) / 1.75); s++) {
      for (const side of [-1, 1]) {
        const slot = addPart(new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.24, 0.06), gripMat));
        slot.position.set(blockEndX + 1.0 + s * 1.75, (fgY + fgTop) * 0.52, side * (fw * 0.5 + 0.01));
      }
    }
    if (hasArca) { const arca = addPart(new THREE.Mesh(new THREE.BoxGeometry(hgLen * 0.96, 0.16, 1.48), gripMat)); arca.position.set(blockEndX + hgLen * 0.48, fgY - 0.10, 0); }
    if (isAccElite) { const stop = addPart(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.74, fw * 0.78), gripMat)); stop.position.set(magFrontX + 0.32, fgY - 0.34, 0); }
  } else {
    const outerR = isCadex ? 1.06 : 0.92, innerR = isCadex ? 0.84 : 0.72;
    const hg = addPart(new THREE.Mesh(makeClosedShroud(outerR, innerR, hgLen), chassisMat)); hg.position.set(blockEndX - 0.15, -0.04, 0);
    if (isCadex) {
      const topRail = addPart(new THREE.Mesh(new THREE.BoxGeometry(hgLen + recLen * 0.82, 0.24, 0.82), gripMat)); topRail.position.set(blockEndX + hgLen * 0.5 - recLen * 0.38, outerR + 0.08, 0);
      const bridge = addPart(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.84), chassisMat)); bridge.position.set(-recLen * 0.36, outerR * 0.68, 0);
    }
  }

  const gS = new THREE.Shape();
  gS.moveTo(0.55, 0.10); gS.lineTo(0.55, -0.65); gS.bezierCurveTo(0.42, -1.35, 0.32, -2.55, 0.28, -3.55);
  gS.lineTo(-0.78, -3.65); gS.bezierCurveTo(-0.92, -2.75, -0.82, -1.65, -0.78, -0.85); gS.quadraticCurveTo(-0.98, -0.35, -0.58, 0.10); gS.closePath();
  const gG = new THREE.ExtrudeGeometry(gS, { depth: 0.94, bevelEnabled: true, bevelThickness: 0.10, bevelSize: 0.09, bevelSegments: 4 });
  gG.translate(0, 0, -0.47);
  const grip = addPart(new THREE.Mesh(gG, gripMat));
  grip.position.set(isBullpup ? 1.8 : blockStartX - 0.12, floorY - 0.02, 0);
  grip.rotation.z = THREE.MathUtils.degToRad(clamp(90 - (params.gripAngle || 80), 4, 24));

  if (!isBullpup) {
    const rearX = blockStartX - 0.05;
    if (hasFolding) {
      const hb = addPart(new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.38, recW * 0.94), chassisMat)); hb.position.set(rearX - 0.40, -0.74, 0);
      const pin = addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.56, 14), gripMat)); pin.position.set(rearX - 0.40, -0.74, recHalfW + 0.08);
    }
    const bStart = hasFolding ? rearX - 0.78 : rearX, xB = Math.min(bounds.xButt, bStart - 6.8), span = bStart - xB, combY = -(params.dropComb || 0.22);
    if (isUltralight) {
      const boom = addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.44, span, 20), gripMat)); boom.rotation.z = Math.PI / 2; boom.position.set(xB + span * 0.5, -0.78, 0);
      const yk = new THREE.Shape(); yk.moveTo(xB + 0.35, -0.35); yk.lineTo(xB + 2.4, -0.48); yk.lineTo(xB + 1.4, -1.20); yk.lineTo(xB + 0.85, -4.45); yk.lineTo(xB + 0.35, -4.60); yk.closePath();
      const ykG = new THREE.ExtrudeGeometry(yk, { depth: 0.96, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3 }); ykG.translate(0, 0, -0.48); addPart(new THREE.Mesh(ykG, gripMat));
      const ck = addPart(new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.44, 1.18), gripMat)); ck.position.set(xB + span * 0.54, combY - 0.14, 0);
      const bp = addPart(new THREE.Mesh(new THREE.BoxGeometry(0.62, 4.45, 1.34), gripMat)); bp.position.set(xB, -2.48, 0);
    } else {
      const fr = new THREE.Shape(); fr.moveTo(bStart + 0.15, -0.32); fr.lineTo(xB + 0.35, -0.36); fr.lineTo(xB + 0.35, -4.62); fr.lineTo(xB + span * 0.52, -4.48); fr.lineTo(bStart - 0.10, -2.55); fr.lineTo(bStart + 0.15, -1.50); fr.closePath();
      const wn = new THREE.Path(); wn.moveTo(bStart - 0.65, -0.96); wn.lineTo(xB + 1.25, -0.96); wn.lineTo(xB + 1.25, -3.72); wn.lineTo(xB + span * 0.48, -3.68); wn.lineTo(bStart - 0.65, -2.05); wn.closePath(); fr.holes.push(wn);
      const frG = new THREE.ExtrudeGeometry(fr, { depth: 0.92, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 3 }); frG.translate(0, 0, -0.46); addPart(new THREE.Mesh(frG, chassisMat));
      const rX = xB + span * 0.56, rS = new THREE.Shape();
      rS.moveTo(-0.66, -0.36); rS.quadraticCurveTo(-0.68, 0.30, 0, 0.36); rS.quadraticCurveTo(0.68, 0.30, 0.66, -0.36); rS.lineTo(0.48, -0.36); rS.quadraticCurveTo(0.46, 0.14, 0, 0.18); rS.quadraticCurveTo(-0.46, 0.14, -0.48, -0.36); rS.closePath();
      const rG = new THREE.ExtrudeGeometry(rS, { depth: 4.1, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 3 }); rG.rotateY(Math.PI / 2); rG.translate(-2.05, 0, 0);
      const cr = addPart(new THREE.Mesh(rG, gripMat)); cr.position.set(rX, combY - 0.18, 0);
      for (const px of [-1.05, 0.85]) { const post = addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.95, 12), chassisMat)); post.position.set(rX + px, -0.52, 0); }
      if (isAccElite || isCadex || isKrg) { const bag = addPart(new THREE.Mesh(new THREE.BoxGeometry(span * 0.52, 0.24, 0.94), gripMat)); bag.position.set(xB + span * 0.28 + 0.25, -4.64, 0); }
      const bp = addPart(new THREE.Mesh(new THREE.BoxGeometry(0.68, 4.65, 1.44), gripMat)); bp.position.set(xB, -2.48, 0);
    }
  }
  return group;
}
