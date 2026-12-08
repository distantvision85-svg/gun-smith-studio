// Datum-Anchored Modern Accessories Builder (Scope, 1913 Rail, ARCA/M-LOK, Bipod, Muzzle Brake)
import { getAccessoryDatums } from './stock-architectures.js?v=124';

export function buildRifleAccessories({
  THREE, state, rifle, preset, p, xForend, ex, isAssemblyView,
  evaluateStation, actionTarget,
  metalMat, darkSteelMat, boltSteelMat, recessSlotMat
}) {
  const accD = getAccessoryDatums(rifle, preset, p, xForend, evaluateStation, {
    showPicRail: state.showPicRail,
    scopeHeightIn: state.scopeHeightIn
  });

  if (state.showScope && !isAssemblyView) {
    const scopeMat = new THREE.MeshStandardMaterial({ color: 0x14171c, metalness: 0.78, roughness: 0.22 });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.50, 11.5, 22), scopeMat);
    tube.rotation.z = Math.PI / 2;
    tube.position.set(accD.scopeX, accD.scopeY, 0);
    actionTarget.add(tube);
    const objBell = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.50, 2.4, 24), scopeMat);
    objBell.rotation.z = -Math.PI / 2;
    objBell.position.set(accD.scopeX + 6.4, accD.scopeY, 0);
    actionTarget.add(objBell);
    const eyeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.50, 2.1, 24), scopeMat);
    eyeBell.rotation.z = Math.PI / 2;
    eyeBell.position.set(accD.scopeX - 6.0, accD.scopeY, 0);
    actionTarget.add(eyeBell);
    const ringH = Math.max(0.45, accD.scopeY - accD.scopeBaseY);
    const ringMidY = (accD.scopeY + accD.scopeBaseY) * 0.5;
    [accD.scopeX + 1.6, accD.scopeX - 2.0].forEach(rx => {
      const ring = new THREE.Mesh(new THREE.BoxGeometry(0.65, ringH, 0.58), metalMat);
      ring.position.set(rx, ringMidY, 0);
      actionTarget.add(ring);
    });
  }

  if (state.showPicRail && !isAssemblyView && !accD.isCadex) {
    const railGrp = new THREE.Group();
    const railBase = new THREE.Mesh(new THREE.BoxGeometry(accD.railLen, 0.22, 0.84), darkSteelMat);
    railBase.position.set(accD.railX, accD.recTopY + 0.08, 0);
    railGrp.add(railBase);
    const lugCount = Math.max(8, Math.floor(accD.railLen / 0.43));
    const xStart = accD.railX - accD.railLen * 0.5 + 0.28;
    for (let ri = 0; ri < lugCount; ri++) {
      const lug = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.84), metalMat);
      lug.position.set(xStart + ri * 0.43, accD.recTopY + 0.22, 0);
      railGrp.add(lug);
    }
    actionTarget.add(railGrp);
  }

  if (state.showMlokArca && !isAssemblyView && !accD.hasArcaBuiltIn) {
    const arcaLen = Math.max(4.5, accD.effForend - 2.0);
    const arcaBar = new THREE.Mesh(new THREE.BoxGeometry(arcaLen, 0.18, 1.48), darkSteelMat);
    arcaBar.position.set(accD.effForend * 0.48, accD.forendBellyY - 0.08, 0);
    actionTarget.add(arcaBar);
    [-1, 1].forEach(side => {
      for (let mi = 0; mi < 3; mi++) {
        const mSlot = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.24, 0.08), recessSlotMat);
        mSlot.position.set(3.2 + mi * 2.1, -0.46, side * (accD.forendHalfW * 0.96));
        actionTarget.add(mSlot);
      }
    });
  }

  if (state.showBipod && !isAssemblyView) {
    const bpX = accD.bipodX;
    const bpGrp = new THREE.Group();
    const mountY = accD.forendBellyY - (state.showMlokArca && !accD.hasArcaBuiltIn ? 0.26 : 0.14);
    const cradle = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.40, 1.08), darkSteelMat);
    cradle.position.set(bpX, mountY, 0);
    bpGrp.add(cradle);
    const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 1.24, 14), boltSteelMat);
    hingePin.rotation.x = Math.PI / 2;
    hingePin.position.set(bpX, mountY - 0.14, 0);
    bpGrp.add(hingePin);
    [-1, 1].forEach(side => {
      const legPivot = new THREE.Group();
      legPivot.position.set(bpX, mountY - 0.14, side * 0.44);
      legPivot.rotation.x = -side * 0.34;
      legPivot.rotation.z = 0.12;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 6.2, 14), metalMat);
      leg.position.set(0, -3.1, 0);
      legPivot.add(leg);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.34, 14), recessSlotMat);
      foot.position.set(0, -6.2, 0);
      legPivot.add(foot);
      bpGrp.add(legPivot);
    });
    actionTarget.add(bpGrp);
  }

  if (state.showMuzzleBrake) {
    const mbGrp = new THREE.Group();
    mbGrp.position.x = ex * 4.4;
    const brakeBody = new THREE.Mesh(new THREE.CylinderGeometry(accD.muzzleOD * 0.62, accD.muzzleOD * 0.56, 2.05, 22), darkSteelMat);
    brakeBody.rotation.z = Math.PI / 2;
    brakeBody.position.set(accD.muzzleX + 0.95, 0, 0);
    mbGrp.add(brakeBody);
    for (let bi = 0; bi < 3; bi++) {
      const port = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, accD.muzzleOD * 1.32), recessSlotMat);
      port.position.set(accD.muzzleX + 0.45 + bi * 0.48, 0, 0);
      mbGrp.add(port);
    }
    actionTarget.add(mbGrp);
  }
}
