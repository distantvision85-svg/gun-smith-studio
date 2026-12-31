/**
 * Gun-Smith Studio v75 — Auto-Updating 3D Boolean Inlet Cutter & Exact-Fit X-Ray Overlay
 * - Boolean cutters use oversized top/bottom relief volumes for crisp Manifold WASM subtraction.
 * - Visual Cutter X-Ray uses exact-fit, centered inlet cavity geometry (no towering boxes above
 *   the receiver or oversized bars hanging below the stock) transformed identically to steelGroup.
 */

import { initManifoldEngine, subtractWithManifold, subtractWithCloudManifold } from '../backend/manifold-inlet-bridge.js?v=146';

function makeSteelMatrix(THREE, steelOffset = {}) {
  const ox = Number(steelOffset.x || 0);
  const oy = Number(steelOffset.y || 0);
  const oz = Number(steelOffset.z || 0);
  const pitchRad = THREE.MathUtils.degToRad(Number(steelOffset.pitch || 0));
  return new THREE.Matrix4()
    .makeTranslation(ox, oy, oz)
    .multiply(new THREE.Matrix4().makeRotationZ(pitchRad));
}

function pushTransformed(THREE, list, xform, geom, tx, ty, tz, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Matrix4()
    .makeTranslation(tx, ty, tz)
    .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  geom.applyMatrix4(m);
  geom.applyMatrix4(xform);
  list.push(geom);
}

/**
 * Oversized boolean cutter solids for crisp Manifold WASM subtraction.
 */
export function buildInletCutterGeometries(THREE, rifle, params = {}, steelOffset = {}) {
  const cutters = [];
  const xform = makeSteelMatrix(THREE, steelOffset);

  const freeFloat = Number(params.freeFloat ?? 0.040);
  const forendLen = Number(params.forendLength || 12.0) + 1.5;
  const rBreech = (Number(rifle.breechOD || 1.20) * 0.5) + freeFloat;
  const rMuzzle = (Number(rifle.muzzleOD || 0.70) * 0.5) + freeFloat;
  const recLen = Number(rifle.receiverLength || 6.50);
  const recW = Number(rifle.receiverWidth || 1.15) + 0.025;
  const recDepth = Number(rifle.receiverDepth || 1.15);

  // 1. Barrel channel + upper open-top relief
  pushTransformed(THREE, cutters, xform, new THREE.CylinderGeometry(rMuzzle, rBreech, forendLen, 28), forendLen * 0.5 - 0.1, 0.0, 0.0, 0, 0, -Math.PI / 2);
  pushTransformed(THREE, cutters, xform, new THREE.BoxGeometry(forendLen, rBreech * 2.0, rBreech * 2.0), forendLen * 0.5 - 0.1, rBreech, 0.0);

  // 2. Receiver mortise (open top)
  pushTransformed(THREE, cutters, xform, new THREE.BoxGeometry(recLen + 0.12, recDepth + 1.2, recW), -recLen * 0.5, 0.60 - recDepth * 0.5, 0.0);

  // 3. Recoil lug seat pocket
  const lugX = Number(rifle.recoilLugX ?? -0.65);
  const lugThick = Number(rifle.recoilLugThick || 0.34) + 0.03;
  const lugW = Number(rifle.recoilLugWidth || recW) + 0.04;
  const lugDepth = Number(rifle.recoilLugDepth || 1.05);
  pushTransformed(THREE, cutters, xform, new THREE.BoxGeometry(lugThick, lugDepth + 0.3, lugW), lugX, -lugDepth * 0.5, 0.0);

  // 4. Magazine well (closed-bottom for M95M, full through-cut for detachable/open)
  const magLen = Number(rifle.magBoxLength || 3.15);
  const magW = Number(rifle.magBoxWidth || 0.88) + 0.03;
  const magDepth = rifle.id === 'm95m' ? Number(rifle.magBoxDepth || 2.05) : 4.5;
  const magFrontX = rifle.id === 'm95m' ? -1.45 : -1.40;
  pushTransformed(THREE, cutters, xform, new THREE.BoxGeometry(magLen, magDepth, magW), magFrontX - magLen * 0.5, -magDepth * 0.5, 0.0);

  // 5. Trigger / lever linkage slot
  const isLever = rifle.id === 'vl63' || rifle.actionFamily === 'lever';
  const trigLen = isLever ? 2.65 : 1.75;
  const trigDepth = isLever ? 2.4 : 2.1;
  pushTransformed(THREE, cutters, xform, new THREE.BoxGeometry(trigLen, trigDepth, isLever ? 0.86 : 0.54), -recLen + 0.75, -trigDepth * 0.5, 0.0);

  // 6. Dual 3/8" OD bedding pillars
  const frontX = Number(rifle.frontScrewX ?? -0.65);
  const rearX = Number(rifle.rearScrewX ?? -(recLen + 0.50));
  for (const px of [frontX, rearX]) {
    pushTransformed(THREE, cutters, xform, new THREE.CylinderGeometry(0.1875, 0.1875, 2.6, 16), px, -1.25, 0.0);
  }

  return cutters;
}

/**
 * Exact-fit, centered visual X-Ray inlet cavity (no oversized boxes sticking above/below stock).
 */
export function buildInletXrayGeometries(THREE, rifle, params = {}, steelOffset = {}) {
  const parts = [];
  const xform = makeSteelMatrix(THREE, steelOffset);

  const freeFloat = Number(params.freeFloat ?? 0.040);
  const forendLen = Math.max(4.0, Number(params.forendLength || 11.5));
  const rBreech = (Number(rifle.breechOD || 1.20) * 0.5) + freeFloat;
  const rMuzzle = (Number(rifle.muzzleOD || 0.70) * 0.5) + freeFloat;
  const recLen = Number(rifle.receiverLength || 6.50);
  const recW = Number(rifle.receiverWidth || 1.15) + 0.025;
  const recDepth = Number(rifle.receiverDepth || 0.85);

  // 1. Barrel channel cylinder centered strictly on bore centerline (Y=0, Z=0)
  pushTransformed(THREE, parts, xform, new THREE.CylinderGeometry(rMuzzle, rBreech, forendLen, 24), forendLen * 0.5, 0.0, 0.0, 0, 0, -Math.PI / 2);

  // 2. Flush receiver bedding pocket (top flush at Y=0, depth = recDepth, centered at Z=0)
  pushTransformed(THREE, parts, xform, new THREE.BoxGeometry(recLen, recDepth, recW), -recLen * 0.5, -recDepth * 0.5, 0.0);

  // 3. Recoil lug seat (centered at Z=0)
  const lugX = Number(rifle.recoilLugX ?? -0.65);
  const lugThick = Number(rifle.recoilLugThick || 0.34);
  const lugW = Number(rifle.recoilLugWidth || recW * 0.95);
  const lugDepth = Number(rifle.recoilLugDepth || 1.05);
  pushTransformed(THREE, parts, xform, new THREE.BoxGeometry(lugThick, lugDepth, lugW), lugX, -lugDepth * 0.5, 0.0);

  // 4. Exact-depth magazine well (centered at Z=0)
  const magLen = Number(rifle.magBoxLength || 3.15);
  const magW = Number(rifle.magBoxWidth || 0.88);
  const magDepth = Math.min(2.05, Number(rifle.magBoxDepth || 1.90));
  const magFrontX = rifle.id === 'm95m' ? -1.45 : -1.40;
  pushTransformed(THREE, parts, xform, new THREE.BoxGeometry(magLen, magDepth, magW), magFrontX - magLen * 0.5, -magDepth * 0.5, 0.0);

  // 5. Bedding pillars (3/8" OD, centered at Z=0)
  const frontX = Number(rifle.frontScrewX ?? -0.65);
  const rearX = Number(rifle.rearScrewX ?? -(recLen + 0.50));
  for (const px of [frontX, rearX]) {
    pushTransformed(THREE, parts, xform, new THREE.CylinderGeometry(0.1875, 0.1875, 1.85, 16), px, -0.95, 0.0);
  }

  return parts;
}

export async function applyLiveBooleanInletting(THREE, stockCoreMesh, rifle, params, steelOffset, {
  enableBoolean = true,
  wasmUrl = './vendor/manifold.wasm'
} = {}) {
  const cutters = buildInletCutterGeometries(THREE, rifle, params, steelOffset);
  const cutterCount = cutters.length;

  try {
    if (enableBoolean && stockCoreMesh && stockCoreMesh.geometry) {
      const wasm = await initManifoldEngine(wasmUrl);
      if (wasm) {
        const carved = subtractWithManifold(THREE, stockCoreMesh.geometry, cutters);
        if (carved && carved !== stockCoreMesh.geometry) {
          stockCoreMesh.geometry.dispose();
          stockCoreMesh.geometry = carved;
        }
        stockCoreMesh.userData.inletMode = 'manifold_boolean';
      } else {
        const cloudCarved = await subtractWithCloudManifold(THREE, stockCoreMesh.geometry, cutters);
        if (cloudCarved && cloudCarved !== stockCoreMesh.geometry) {
          stockCoreMesh.geometry.dispose();
          stockCoreMesh.geometry = cloudCarved;
          stockCoreMesh.userData.inletMode = 'manifold3d_cloudrun';
        } else {
          stockCoreMesh.userData.inletMode = 'fallback_preview';
        }
      }
    }
  } finally {
    for (const cGeom of cutters) {
      if (cGeom && typeof cGeom.dispose === 'function') cGeom.dispose();
    }
  }

  // Exact-fit centered X-Ray cavity overlay
  const xrayGeoms = buildInletXrayGeometries(THREE, rifle, params, steelOffset);
  const xrayGroup = new THREE.Group();
  xrayGroup.name = 'inlet_cutter_xray';
  xrayGroup.userData.isXrayOverlay = true;
  const xrayMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.30,
    depthWrite: false
  });
  for (const geom of xrayGeoms) {
    xrayGroup.add(new THREE.Mesh(geom, xrayMat));
  }

  return {
    inletMode: stockCoreMesh?.userData?.inletMode || 'fallback_preview',
    cutterCount,
    xrayGroup
  };
}
