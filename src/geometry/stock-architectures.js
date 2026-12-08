/**
 * Gun-Smith Studio v73 — Sculpted 4-Architecture Stock Geometry Engine
 *   1. 'superellipse_precision' -> Flat-cheeked receiver + tapered sporter / MDT CRBN / Walnut tactical
 *   2. 'thumbhole_extruded'     -> Bezier-sculpted 3D-tapered thumbhole, horizontal wood-grain UVs,
 *                                  rollover cheekpiece, top inlet trough & pitched white-line recoil pad
 *   3. 'adjustable_composite'   -> GRS Bifrost style with articulated cheek riser, canted grip & rail blocks
 *   4. 'billet_chassis'         -> AICS AX / KRG / XLR / MPA / Bullpup multi-part billet & truss chassis
 */

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
};

export function superellipseUnit(theta, exponent = 2.0) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const p = 2.0 / Math.max(1.4, exponent);
  return {
    cosS: Math.sign(c) * Math.pow(Math.abs(c), p),
    sinS: Math.sign(s) * Math.pow(Math.abs(s), p)
  };
}

export function evaluateCrossSectionProfile(midX, rifle, params, preset, bounds) {
  const recLen = rifle.receiverLength || 6.50;
  const recZoneEnd = Math.min(-5.2, -(recLen - 0.35));
  const targetWall = Number.isFinite(params.sidewallTarget) ? params.sidewallTarget : (preset.sidewallTarget || 0.24);
  const userBoxiness = Number.isFinite(params.cheekBoxiness) ? Math.min(2.5, params.cheekBoxiness) : (preset.boxiness || 2.1);
  const userWristPinch = Number.isFinite(params.wristPinch) ? params.wristPinch : 0.10;

  const userRecHalfW = Number.isFinite(params.receiverStockWidth) ? (params.receiverStockWidth * 0.5) : null;
  const recHalfW = userRecHalfW || Math.max(
    ((rifle.receiverWidth || 1.15) * 0.5) + Math.min(targetWall, 0.22),
    rifle.id === 'm95m' ? 0.80 : 0.70
  );
  const wristHalfW = Number.isFinite(params.wristWidth) ? (params.wristWidth * 0.5) : 0.50;
  const buttHalfW = Number.isFinite(params.buttWidth) ? (params.buttWidth * 0.5) : 0.84;
  const forendHalfW = Math.max(
    (params.forendWidth || 1.48) * 0.5,
    ((rifle.breechOD || 1.12) * 0.5) + 0.18
  );

  let zTop = 0.42;
  let zBot = 0.78;
  let boxiness = 2.0;

  if (midX >= 0) {
    const tF = clamp(midX / Math.max(1, bounds.xForend), 0, 1);
    zTop = lerp(recHalfW, forendHalfW * 0.94, tF);
    zBot = lerp(recHalfW * 0.96, forendHalfW * (preset.flatForendBelly ? 1.02 : 0.88), tF);
    boxiness = lerp(userBoxiness, preset.flatForendBelly ? 4.6 : 2.6, tF);
  } else if (midX > recZoneEnd) {
    // Begin tapering cleanly behind the magazine so the trigger zone is slim and sleek
    const tR = smoothstep(recZoneEnd, -2.2, midX);
    const trigHalfW = Math.min(wristHalfW * 1.06, recHalfW * 0.66);
    zTop = lerp(trigHalfW * 0.92, recHalfW, tR);
    zBot = lerp(trigHalfW * 0.96, recHalfW * 0.94, tR);
    boxiness = lerp(1.82, Math.min(userBoxiness, 2.2), tR);
  } else if (midX > recZoneEnd - 4.2) {
    const tG = smoothstep(recZoneEnd - 4.2, recZoneEnd, midX);
    const slimW = Math.min(wristHalfW, 0.48);
    const trigHalfW = Math.min(wristHalfW * 1.06, recHalfW * 0.66);
    const wristPinch = Math.sin(tG * Math.PI) * Math.max(0.07, userWristPinch);
    zTop = lerp(slimW * 0.72, trigHalfW * 0.92, tG) - wristPinch * 0.20;
    zBot = lerp(slimW * 0.88, trigHalfW * 0.96, tG) - wristPinch * 0.24;
    boxiness = lerp(1.75, 1.82, tG);
  } else {
    const tB = clamp((-10.0 - midX) / Math.max(1, -10.0 - bounds.xButt), 0, 1);
    zTop = lerp(wristHalfW * 0.60, buttHalfW * 0.52, tB);
    zBot = lerp(wristHalfW * 1.05, buttHalfW, tB);
    boxiness = preset.bagRiderHook ? 3.2 : 2.2;
  }

  return { zTop, zBot, boxiness };
}

export function buildSuperellipseStockGeometry(THREE, curves, rifle, params, preset, bounds, evalCurve2D) {
  const numU = 136;
  const numRing = 64;
  const positions = [];
  const uvs = [];
  const indices = [];
  const palmDir = (params.castOff || 0) >= 0 ? 1 : -1;

  for (let iu = 0; iu <= numU; iu++) {
    const u = iu / numU;
    const top = evalCurve2D(curves.topPts, u);
    const bot = evalCurve2D(curves.botPts, u);
    const midX = (top.x + bot.x) * 0.5;
    const midY = (top.y + bot.y) * 0.5;
    const dxHalf = (top.x - bot.x) * 0.5;
    const dyHalf = (top.y - bot.y) * 0.5;

    const { zTop, zBot, boxiness } = evaluateCrossSectionProfile(midX, rifle, params, preset, bounds);
    const zCenter = midX < -6.5 ? (params.castOff || 0) * smoothstep(-6.5, bounds.xButt, midX) : 0;

    let cheekBulge = 0;
    if (params.cheekStyle !== 'none' && (params.cheekRelief || 0) > 0.005 && midX < -10.1 && midX > bounds.xButt + 1.45) {
      const cu = (-10.1 - midX) / (-10.1 - (bounds.xButt + 1.45));
      if (cu > 0 && cu < 1) cheekBulge = Math.pow(Math.sin(cu * Math.PI), 0.52) * params.cheekRelief;
    }

    for (let ir = 0; ir <= numRing; ir++) {
      const theta = (ir / numRing) * Math.PI * 2;
      const { cosS, sinS } = superellipseUnit(theta, boxiness);
      const tVert = (1 - cosS) * 0.5;
      const halfW = lerp(zTop, zBot, Math.pow(tVert, 0.78));

      let ribParam = cosS;
      if (preset.flatForendBelly && midX >= -0.8 && cosS < -0.62) {
        ribParam = -0.88;
      }

      const x = midX + dxHalf * ribParam;
      const y = midY + dyHalf * ribParam;
      let zLocal = sinS * halfW;

      if ((params.gripDepth || 0) > 0.35 && midX < -7.0 && midX > -9.2 && sinS * palmDir > 0 && cosS < 0.15) {
        const gEnv = Math.sin(((midX + 9.2) / 2.2) * Math.PI);
        zLocal += palmDir * 0.065 * gEnv * Math.abs(sinS);
      }

      if (cheekBulge > 0 && sinS < -0.18 && cosS > -0.55 && cosS < 0.78) {
        const cEnv = Math.sin(((cosS + 0.55) / 1.33) * Math.PI);
        const bevel = params.cheekStyle === 'bavarian' ? Math.pow(cEnv, 0.35) : Math.pow(cEnv, 0.50);
        zLocal -= cheekBulge * bevel * Math.abs(sinS);
      }

      positions.push(x, y, zCenter + zLocal);
      uvs.push((x - bounds.xButt) / Math.max(1, bounds.xForend - bounds.xButt), ir / numRing);
    }
  }

  const stride = numRing + 1;
  for (let iu = 0; iu < numU; iu++) {
    for (let ir = 0; ir < numRing; ir++) {
      const a = iu * stride + ir;
      const b = (iu + 1) * stride + ir;
      const c = (iu + 1) * stride + (ir + 1);
      const d = iu * stride + (ir + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  // Watertight butt (iu = 0) and forend tip (iu = numU) end caps
  const addEndCap = (iuRing, flipWinding) => {
    const base = iuRing * stride;
    let cx = 0, cy = 0, cz = 0;
    for (let ir = 0; ir < numRing; ir++) {
      const vi = (base + ir) * 3;
      cx += positions[vi]; cy += positions[vi + 1]; cz += positions[vi + 2];
    }
    const centerIdx = positions.length / 3;
    positions.push(cx / numRing, cy / numRing, cz / numRing);
    uvs.push(iuRing === 0 ? 0 : 1, 0.5);
    for (let ir = 0; ir < numRing; ir++) {
      const a = base + ir;
      const b = base + ir + 1;
      if (flipWinding) indices.push(centerIdx, b, a);
      else indices.push(centerIdx, a, b);
    }
  };
  addEndCap(0, true);
  addEndCap(numU, false);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Architecture 2 (v73): Sculpted 3D-Tapered Thumbhole Varmint / Rollover Walnut.
 * - Smooth Bezier silhouette (comb, rollover nose, deep thumb saddle, finger-grooved grip, curved forend)
 * - 3D vertex-sculpted lateral Z-taper, wrist pinch, left-side rollover cheekpiece, palm swell & top inlet
 * - Horizontal wood-grain UV re-projection (grain flows naturally lengthwise along the rifle blank)
 * - Pitched white-line spacer + black rubber recoil pad matching buttplate angle
 */
export function buildThumbholeStockGroup(THREE, rifle, params, preset, bounds, stockMat, accentMat, steelOffset = {}) {
  const group = new THREE.Group();
  const xB = bounds.xButt;
  const xF = bounds.xForend;
  const dropComb = Number(params.dropComb || 0.35);
  const dropHeel = Number(params.dropHeel || 0.90);
  const pitchRad = THREE.MathUtils.degToRad(Number(params.pitch || 2.5));
  const buttH = Number.isFinite(params.buttHeight) ? params.buttHeight : 4.85;
  const toeX = xB + Math.sin(pitchRad) * buttH;
  const heelY = -dropHeel;
  const toeY = heelY - Math.cos(pitchRad) * buttH + Number(params.toeDrop || 0);

  const recHalfW = Math.max(((rifle.receiverWidth || 1.15) * 0.5) + 0.24, rifle.id === 'm95m' ? 0.92 : 0.78);
  const baseHalfZ = recHalfW * 0.90;

  // 1. Smooth Bezier Side Silhouette
  const shape = new THREE.Shape();
  shape.moveTo(toeX, toeY);
  shape.lineTo(xB, heelY);
  // Monte Carlo rollover comb line
  shape.bezierCurveTo(xB + 2.4, heelY + 0.32, -13.2, -dropComb + 0.16, -10.85, -dropComb);
  // Crisp comb nose into deep thumb saddle
  shape.bezierCurveTo(-10.15, -dropComb - 0.08, -9.85, -dropComb - 0.78, -9.15, -dropComb - 0.72);
  // Sweeping wrist arch up into receiver top line
  shape.bezierCurveTo(-8.10, -0.35, -7.15, 0.06, -5.80, 0.04);
  // Top forend line toward muzzle
  shape.lineTo(xF, -0.08);
  // Contoured sporter / varmint forend tip
  shape.bezierCurveTo(xF + 0.08, -0.58, xF - 0.25, -1.28, xF - 0.95, -1.48);
  // Tapered forend belly & stepped receiver transition
  shape.bezierCurveTo(xF * 0.55, -1.62, 2.2, -1.64, 1.1, -1.86);
  shape.bezierCurveTo(0.2, -1.96, -2.5, -1.96, -5.85, -1.94);
  // Ergonomic vertical pistol grip with subtle finger contour
  shape.bezierCurveTo(-6.25, -2.55, -6.35, -3.55, -6.72, -4.48);
  shape.bezierCurveTo(-7.15, -4.78, -8.05, -4.76, -8.45, -4.52);
  // Lower grip heel sweeping smoothly into buttstock toe line
  shape.bezierCurveTo(-8.95, -3.72, -9.85, -3.55, -11.4, -3.88);
  shape.bezierCurveTo(-14.2, -4.42, toeX + 2.5, toeY + 0.42, toeX, toeY);

  // Real through-cut ergonomic teardrop thumbhole
  const hole = new THREE.Path();
  hole.absellipse(-9.55, -2.38, 1.18, 0.80, 0, Math.PI * 2, false, 0);
  shape.holes.push(hole);

  // Optional Barracuda-style vented forend cooling slots
  if (preset.ventedForend) {
    for (const sx of [xF - 3.6, xF - 6.7]) {
      const r = 0.14;
      const w = 1.05;
      const yTop = -0.66;
      const yBot = -0.96;
      const slot = new THREE.Path();
      slot.moveTo(sx - w + r, yTop);
      slot.lineTo(sx + w - r, yTop);
      slot.quadraticCurveTo(sx + w, yTop, sx + w, yTop - r);
      slot.lineTo(sx + w, yBot + r);
      slot.quadraticCurveTo(sx + w, yBot, sx + w - r, yBot);
      slot.lineTo(sx - w + r, yBot);
      slot.quadraticCurveTo(sx - w, yBot, sx - w, yBot + r);
      slot.lineTo(sx - w, yTop - r);
      slot.quadraticCurveTo(sx - w, yTop, sx - w + r, yTop);
      shape.holes.push(slot);
    }
  }

  const extrudeGeom = new THREE.ExtrudeGeometry(shape, {
    depth: baseHalfZ * 2,
    steps: 4,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.14,
    bevelSegments: 5,
    curveSegments: 28
  });
  extrudeGeom.translate(0, 0, -baseHalfZ);

  // 2. 3D Sculpting Pass: Lateral Z-taper, rollover cheekpiece, palm swell, fallback top inlet & horizontal UVs
  const pos = extrudeGeom.attributes.position;
  const uv = extrudeGeom.attributes.uv;
  const stockLen = Math.max(1, xF - xB);
  const yMinBound = toeY - 0.2;
  const yMaxBound = 0.25;
  const stockH = Math.max(1, yMaxBound - yMinBound);
  const castOff = Number(params.castOff || 0);
  const palmDir = castOff >= 0 ? 1 : -1;
  const cheekRelief = Number(params.cheekRelief || 0.24);
  const ox = Number(steelOffset.x || 0);
  const oy = Number(steelOffset.y || 0);
  const oz = Number(steelOffset.z || 0);
  const freeFloat = Number(params.freeFloat ?? 0.040);
  const bBreechR = (Number(rifle.breechOD || 1.15) * 0.5) + freeFloat;
  const bMuzzleR = (Number(rifle.muzzleOD || 0.65) * 0.5) + freeFloat;
  const recLen = Number(rifle.receiverLength || 6.50);
  const recInletHalfW = (Number(rifle.receiverWidth || 1.15) * 0.5) + 0.02;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Lateral Z-taper along X (slimmer forend tip, pinched wrist, fuller receiver cheeks)
    let zScale = 1.0;
    if (x > 0) {
      const tF = clamp(x / Math.max(1, xF), 0, 1);
      const targetForendRatio = clamp(((params.forendWidth || 1.65) * 0.5) / baseHalfZ, 0.62, 1.18);
      zScale = lerp(1.0, targetForendRatio * 0.88, tF);
    } else if (x < -6.2 && x > -10.8) {
      const pinch = Math.exp(-Math.pow((x + 8.3) / 1.35, 2)) * 0.22;
      zScale = 1.0 - pinch;
    } else if (x <= -10.8) {
      const tB = clamp((-10.8 - x) / Math.max(1, -10.8 - xB), 0, 1);
      // Taper top of comb slightly narrower than toe for authentic ergonomic cross-section
      const combNarrow = y > -1.8 ? lerp(0.76, 0.68, clamp((y + 1.8) / 1.6, 0, 1)) : 0.94;
      zScale = lerp(0.88, 0.96, tB) * combNarrow;
    }
    z *= zScale;

    // Subtle cast-off behind wrist
    const zCenter = x < -6.5 ? castOff * smoothstep(-6.5, xB, x) : 0;

    // Sculpted left-side (-Z) rollover cheekpiece
    if (cheekRelief > 0.005 && z < -0.15 && x < -10.6 && x > xB + 1.4 && y > -3.4 && y < -dropComb + 0.05) {
      const cu = clamp((-10.6 - x) / (-10.6 - (xB + 1.4)), 0, 1);
      const cv = clamp((y + 3.4) / Math.max(0.4, (-dropComb + 0.05) + 3.4), 0, 1);
      const env = Math.pow(Math.sin(cu * Math.PI), 0.55) * Math.pow(Math.sin(cv * Math.PI), 0.55);
      z -= cheekRelief * env;
    }

    // Subtle right-hand palm swell on vertical grip
    if (z * palmDir > 0.1 && x < -6.6 && x > -8.6 && y < -2.1 && y > -4.4) {
      const gx = Math.sin(clamp((x + 8.6) / 2.0, 0, 1) * Math.PI);
      const gy = Math.sin(clamp((y + 4.4) / 2.3, 0, 1) * Math.PI);
      z += palmDir * (Number.isFinite(params.palmSwell) ? params.palmSwell : 0.09) * gx * gy;
    }

    // Fallback top barrel & receiver inlet carving (ensures crisp bedding even without manifold.wasm)
    const xRel = x - ox;
    if (y > -0.85) {
      const zRel = (z + zCenter) - oz;
      if (xRel >= -0.05 && Math.abs(zRel) < bBreechR) {
        const tB = clamp(xRel / Math.max(1, xF), 0, 1);
        const rHere = lerp(bBreechR, bMuzzleR, tB);
        if (Math.abs(zRel) < rHere) {
          const grooveY = oy - Math.sqrt(Math.max(0, rHere * rHere - zRel * zRel)) * 0.92;
          if (y > grooveY) y = grooveY;
        }
      } else if (xRel < -0.05 && xRel > -recLen && Math.abs(zRel) < recInletHalfW) {
        const ratio = Math.min(0.99, Math.abs(zRel) / recInletHalfW);
        const grooveY = oy - Math.sqrt(1 - ratio * ratio * 0.45) * 0.72;
        if (y > grooveY) y = grooveY;
      }
    }

    pos.setXYZ(i, x, y, z + zCenter);

    // Horizontal wood-grain UVs: u runs lengthwise along stock X, v runs vertically along Y
    if (uv) {
      const uVal = (x - xB) / stockLen;
      const vVal = (y - yMinBound) / stockH;
      uv.setXY(i, uVal * 1.35, vVal * 0.85);
    }
  }
  pos.needsUpdate = true;
  if (uv) uv.needsUpdate = true;
  extrudeGeom.computeVertexNormals();

  const bodyMesh = new THREE.Mesh(extrudeGeom, stockMat);
  bodyMesh.name = 'stock_core_solid';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.userData.isStockPart = true;
  group.add(bodyMesh);

  // 3. Pitched White-Line Spacer + Contoured Black Rubber Recoil Pad
  const padThick = Math.max(0.35, Number(params.padThick || 0.75));
  const padCenterX = (xB + toeX) * 0.5;
  const padCenterY = (heelY + toeY) * 0.5;
  const padW = baseHalfZ * 1.72;

  const spacerMat = new THREE.MeshStandardMaterial({ color: 0xf1ece1, roughness: 0.40, metalness: 0.04 });
  const spacerGeom = new THREE.BoxGeometry(0.10, buttH * 0.98, padW);
  const spacerMesh = new THREE.Mesh(spacerGeom, spacerMat);
  spacerMesh.position.set(padCenterX - Math.cos(pitchRad) * 0.05, padCenterY + Math.sin(pitchRad) * 0.05, castOff);
  spacerMesh.rotation.z = pitchRad;
  spacerMesh.userData.isStockPart = true;
  group.add(spacerMesh);

  const padGeom = new THREE.BoxGeometry(padThick, buttH * 0.97, padW * 0.98);
  const padMesh = new THREE.Mesh(padGeom, accentMat);
  padMesh.position.set(
    padCenterX - Math.cos(pitchRad) * (0.10 + padThick * 0.5),
    padCenterY + Math.sin(pitchRad) * (0.10 + padThick * 0.5),
    castOff
  );
  padMesh.rotation.z = pitchRad;
  padMesh.castShadow = true;
  padMesh.userData.isStockPart = true;
  group.add(padMesh);

  return group;
}

export function buildAdjustableCompositeGroup(THREE, coreGeom, params, bounds, stockMat, hardwareMat) {
  const group = new THREE.Group();
  const core = new THREE.Mesh(coreGeom, stockMat);
  core.name = 'stock_core_solid';
  core.castShadow = true;
  core.receiveShadow = true;
  core.userData.isStockPart = true;
  group.add(core);

  const riserHeight = Math.max(0.0, 0.65 - (params.dropComb || 0.35));
  const riserX = bounds.xButt + 3.6;

  const postGeom = new THREE.CylinderGeometry(0.16, 0.16, 1.35 + riserHeight, 16);
  for (const dx of [-1.15, 1.15]) {
    const post = new THREE.Mesh(postGeom, hardwareMat);
    post.position.set(riserX + dx, -1.05 + riserHeight * 0.5, 0);
    post.userData.isStockPart = true;
    group.add(post);
  }

  const saddleGeom = new THREE.BoxGeometry(4.6, 0.95, 1.56);
  const saddle = new THREE.Mesh(saddleGeom, hardwareMat);
  saddle.position.set(riserX, -0.30 + riserHeight, 0);
  saddle.userData.isStockPart = true;
  group.add(saddle);

  const railGeom = new THREE.BoxGeometry(3.1, 0.24, 0.82);
  const botRail = new THREE.Mesh(railGeom, hardwareMat);
  botRail.position.set(bounds.xForend - 2.2, -1.78, 0);
  botRail.userData.isStockPart = true;
  group.add(botRail);

  return group;
}

export function buildBilletChassisGroup(THREE, rifle, params, preset, bounds, chassisMat, gripMat) {
  const group = new THREE.Group();
  const recLen = rifle.receiverLength || 6.50;
  const recW = Math.max(1.48, (rifle.receiverWidth || 1.25) + 0.38);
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
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.isStockPart = true;
    if (name) mesh.name = name;
    group.add(mesh);
    return mesh;
  };

  // Closed-wall octagonal hollow shroud via ExtrudeGeometry (100% manifold, no open cylinder)
  const makeClosedShroud = (outerR, innerR, len) => {
    const outer = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const x = Math.cos(a) * outerR, y = Math.sin(a) * outerR;
      if (i === 0) outer.moveTo(x, y); else outer.lineTo(x, y);
    }
    outer.closePath();
    const hole = new THREE.Path();
    for (let i = 0; i < 16; i++) {
      const a = -(i / 16) * Math.PI * 2;
      const x = Math.cos(a) * innerR, y = Math.sin(a) * innerR;
      if (i === 0) hole.moveTo(x, y); else hole.lineTo(x, y);
    }
    hole.closePath();
    outer.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(outer, { depth: len, bevelEnabled: false, steps: 1 });
    g.rotateY(Math.PI / 2);
    return g;
  };

  // 1. Central CNC Action Block
  const blockLen = isBullpup ? recLen + 5.5 : (isUltralight ? recLen + 1.4 : recLen + 2.2);
  const blockH = isUltralight ? 1.85 : 2.25;
  const blockCenterX = isBullpup ? -recLen * 0.5 - 1.5 : -recLen * 0.5 + 0.3;
  const actionBlock = addPart(new THREE.Mesh(new THREE.BoxGeometry(blockLen, blockH, recW), chassisMat), 'stock_core_solid');
  actionBlock.position.set(blockCenterX, -blockH * 0.5, 0);

  // 2. Forend / Handguard Architecture (closed manifold per chassis type)
  const hgLen = Math.max(8.5, params.forendLength || specs.forendLengthIn || 12.5);
  const fw = Math.max(1.45, params.forendWidth || (isUltralight ? 1.62 : 1.95));

  if (isAccElite || isKrg || isUltralight) {
    // Open-top U-channel competition / hunting forend with flat belly
    const bellyH = isUltralight ? 0.36 : 0.48;
    const wallH = isUltralight ? 0.82 : 1.08;
    const wallT = isUltralight ? 0.22 : 0.28;
    const belly = addPart(new THREE.Mesh(new THREE.BoxGeometry(hgLen, bellyH, fw), chassisMat));
    belly.position.set(hgLen * 0.5 + 0.5, -1.05, 0);
    for (const side of [-1, 1]) {
      const wall = addPart(new THREE.Mesh(new THREE.BoxGeometry(hgLen, wallH, wallT), chassisMat));
      wall.position.set(hgLen * 0.5 + 0.5, -1.05 + (bellyH + wallH) * 0.5 - 0.04, side * (fw * 0.5 - wallT * 0.5));
    }
    if (hasArca) {
      const arca = addPart(new THREE.Mesh(new THREE.BoxGeometry(hgLen * 0.96, 0.20, 1.50), gripMat));
      arca.position.set(hgLen * 0.5 + 0.5, -1.05 - bellyH * 0.5 - 0.08, 0);
    }
    if (isAccElite) {
      // Barricade stop + external competition weight blocks
      const stop = addPart(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.72, fw * 0.82), gripMat));
      stop.position.set(0.35, -1.42, 0);
      for (const wx of [3.5, 7.5, 11.5]) {
        if (wx < hgLen - 1.5) {
          for (const side of [-1, 1]) {
            const wt = addPart(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.48, 0.14), gripMat));
            wt.position.set(wx + 0.5, -0.58, side * (fw * 0.5 + 0.05));
          }
        }
      }
    }
  } else {
    // Closed-wall octagonal free-float tube (Cadex Dual Strike, AICS AX, Bullpup)
    const outerR = isCadex ? 1.12 : 0.96;
    const innerR = isCadex ? 0.86 : 0.74;
    const hgMesh = addPart(new THREE.Mesh(makeClosedShroud(outerR, innerR, hgLen), chassisMat));
    hgMesh.position.set(0.55, 0.0, 0);
    if (isCadex) {
      // Full-length enclosed 20 MOA Picatinny dual top rail spanning receiver + shroud
      const railLen = hgLen + recLen * 0.85;
      const topRail = addPart(new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.30, 0.84), gripMat));
      topRail.position.set(hgLen * 0.5 + 0.55 - recLen * 0.40, outerR + 0.12, 0);
      const railBridge = addPart(new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.45, 0.86), chassisMat));
      railBridge.position.set(-recLen * 0.35, outerR * 0.72, 0);
    }
  }

  // 3. Vertical Pistol Grip (+ ACC Elite connector bar)
  const gripX = isBullpup ? 1.8 : -recLen - 1.25;
  const grip = addPart(new THREE.Mesh(new THREE.BoxGeometry(1.42, 3.80, 1.16), gripMat));
  grip.position.set(gripX, -3.35, 0);
  grip.rotation.z = THREE.MathUtils.degToRad(90 - (params.gripAngle || 82));

  if (isAccElite && !isBullpup) {
    const connBar = addPart(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.28, 0.45), chassisMat));
    connBar.position.set(gripX - 1.0, -4.65, 0);
  }

  // 4. Buttstock Architecture (Folding hinge, Ultralight carbon boom vs Skeleton truss)
  if (!isBullpup) {
    const hingeX = -recLen - 1.35;
    if (hasFolding) {
      const hingeBlock = addPart(new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.55, recW * 0.96), chassisMat));
      hingeBlock.position.set(hingeX, -0.95, 0);
      const pin = addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.80, 12), gripMat));
      pin.position.set(hingeX, -0.95, recW * 0.5 + 0.10);
    }

    const buttLen = Math.max(6.5, Math.abs(bounds.xButt) - recLen - 1.5);
    const trussMidX = -recLen - 1.5 - buttLen * 0.5;

    if (isUltralight) {
      // Slim tubular carbon-fiber boom buttstock (HNT26 / XLR Element 4.0)
      const boom = addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, buttLen, 16), gripMat));
      boom.rotation.z = Math.PI / 2;
      boom.position.set(trussMidX, -0.82, 0);
      const cheek = addPart(new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.62, 1.26), gripMat));
      cheek.position.set(trussMidX - 0.3, -(params.dropComb || 0.22), 0);
      const buttPlate = addPart(new THREE.Mesh(new THREE.BoxGeometry(0.75, 4.55, 1.38), gripMat));
      buttPlate.position.set(bounds.xButt, -2.25, 0);
    } else {
      // Skeletonized precision truss buttstock (ACC Elite / KRG / Cadex / AICS)
      const topBeam = addPart(new THREE.Mesh(new THREE.BoxGeometry(buttLen, 0.72, 1.10), chassisMat));
      topBeam.position.set(trussMidX, -0.78, 0);
      const botStrut = addPart(new THREE.Mesh(new THREE.BoxGeometry(buttLen * 0.92, 0.56, 0.92), chassisMat));
      botStrut.position.set(trussMidX, -3.55, 0);
      botStrut.rotation.z = THREE.MathUtils.degToRad(isAccElite || isCadex ? -4 : -12);
      const buttPlate = addPart(new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.95, 1.52), gripMat));
      buttPlate.position.set(bounds.xButt, -2.55, 0);
      const cheekRiser = addPart(new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.80, 1.46), gripMat));
      cheekRiser.position.set(trussMidX - 0.4, -(params.dropComb || 0.22), 0);
      // Dual steel cheek-riser guide posts
      for (const px of [-1.2, 0.6]) {
        const post = addPart(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.05, 10), chassisMat));
        post.position.set(trussMidX + px, -0.58, 0);
      }
      if (isAccElite || isCadex || isKrg) {
        // Integrated rear bag rider / monopod rail
        const bagRider = addPart(new THREE.Mesh(new THREE.BoxGeometry(buttLen * 0.55, 0.30, 0.96), gripMat));
        bagRider.position.set(bounds.xButt + buttLen * 0.30, -4.45, 0);
      }
    }
  }

  return group;
}

export function getAccessoryDatums(rifle, preset, params, xForend, evaluateStation, opts = {}) {
  const recLen = rifle.receiverLength || 6.50;
  const recW = rifle.receiverWidth || 1.15;
  const pname = String((preset && preset.name) || '').toLowerCase();
  const specs = (preset && preset.chassisSpecs) || {};
  const isBillet = preset && preset.chassisArchitecture === 'billet_chassis';
  const isCadex = pname.includes('cadex') || pname.includes('dual strike');
  const isAccElite = pname.includes('acc elite');
  const isKrg = pname.includes('whiskey') || pname.includes('krg');
  const isUltralight = pname.includes('hnt26') || pname.includes('xlr') || (specs.weightLb && specs.weightLb <= 2.6);
  const hasArcaBuiltIn = isBillet && (/arca/i.test(String(specs.railInterface || '')) || isAccElite || isKrg || isUltralight);

  const recTopY = isCadex ? 1.27 : Math.max(0.62, recW * 0.52);
  const railX = -recLen * 0.46;
  const railLen = Math.min(7.2, Math.max(4.8, recLen * 0.90));
  const scopeBaseY = recTopY + (opts.showPicRail && !isCadex ? 0.24 : 0.0);
  const scopeY = Math.max(opts.scopeHeightIn || 1.50, scopeBaseY + 0.72);
  const scopeX = railX + 0.35;

  const effForend = Math.max(6.5, isBillet ? Math.max(8.5, params.forendLength || specs.forendLengthIn || 12.5) : xForend);
  const bipodX = Math.max(2.5, Math.min(effForend - 1.35, 13.5));

  let forendBellyY;
  if (isBillet) {
    if (isAccElite || isKrg || isUltralight) {
      const bellyH = isUltralight ? 0.36 : 0.48;
      forendBellyY = -1.05 - bellyH * 0.5 - (hasArcaBuiltIn ? 0.18 : 0.0);
    } else {
      forendBellyY = isCadex ? -1.12 : -0.96;
    }
  } else {
    const st = evaluateStation(bipodX);
    forendBellyY = (st && Number.isFinite(st.yBot)) ? st.yBot : -1.05;
  }

  return {
    recTopY, railX, railLen, isCadex, hasArcaBuiltIn,
    scopeBaseY, scopeY, scopeX,
    effForend, bipodX, forendBellyY,
    forendHalfW: Math.max(0.72, (params.forendWidth || 1.65) * 0.5),
    muzzleX: rifle.barrelLength || 22.0,
    muzzleOD: rifle.muzzleOD || 0.65
  };
}
