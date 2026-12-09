// Datum-Anchored Modern Accessories Builder (Optics, 1913 Rail, ARCA/M-LOK, Bipod, Monopod, Brake/Suppressor)
import { getAccessoryDatums } from './stock-architectures.js?v=127';
import { classifyActionArchitecture } from './action-families.js?v=127';

export function buildRifleAccessories({
  THREE, state, rifle, preset, p, xForend, ex, isAssemblyView,
  evaluateStation, actionTarget,
  metalMat, darkSteelMat, boltSteelMat, recessSlotMat
}) {
  if(classifyActionArchitecture(rifle)==='handgun_revolver'){
    if(state.showScope&&!isAssemblyView){const rd=new THREE.Mesh(new THREE.BoxGeometry(1.75,0.78,0.96),new THREE.MeshStandardMaterial({color:0x181c22,metalness:0.78,roughness:0.25}));rd.position.set(-1.35,1.05,0);rd.name='pistol_red_dot';actionTarget.add(rd);}
    if(state.showBipod&&!isAssemblyView){const lt=new THREE.Mesh(new THREE.BoxGeometry(2.45,0.76,0.92),new THREE.MeshStandardMaterial({color:0x20252d,metalness:0.72,roughness:0.30}));lt.position.set(1.35,-1.28,0);lt.name='pistol_weapon_light';actionTarget.add(lt);}
    return;
  }
  const accD = getAccessoryDatums(rifle, preset, p, xForend, evaluateStation, {
    showPicRail: state.showPicRail,
    scopeHeightIn: state.scopeHeightIn
  });

  if (state.showScope && !isAssemblyView) {
    const style = state.opticStyle || 'standard';
    const scopeMat = new THREE.MeshStandardMaterial({ color: 0x14171c, metalness: 0.78, roughness: 0.22 });
    const tubeLen = style === 'lpvo' ? 9.8 : (style === 'target_lr' ? 14.2 : 11.5);
    const objR = style === 'lpvo' ? 0.56 : (style === 'target_lr' ? 1.12 : 0.92);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.50, tubeLen, 22), scopeMat);
    tube.rotation.z = Math.PI / 2;
    tube.position.set(accD.scopeX, accD.scopeY, 0);
    actionTarget.add(tube);

    const objBell = new THREE.Mesh(new THREE.CylinderGeometry(objR, 0.50, 2.4, 24), scopeMat);
    objBell.rotation.z = -Math.PI / 2;
    objBell.position.set(accD.scopeX + tubeLen * 0.5 + 1.0, accD.scopeY, 0);
    actionTarget.add(objBell);

    if (style === 'target_lr') {
      // Extended sunshade + exposed tactical elevation/windage turrets
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(objR, objR, 3.0, 24), scopeMat);
      shade.rotation.z = Math.PI / 2;
      shade.position.set(accD.scopeX + tubeLen * 0.5 + 3.6, accD.scopeY, 0);
      actionTarget.add(shade);
      const elevTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.72, 16), darkSteelMat);
      elevTurret.position.set(accD.scopeX - 0.2, accD.scopeY + 0.72, 0);
      actionTarget.add(elevTurret);
      const windTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.62, 16), darkSteelMat);
      windTurret.rotation.x = Math.PI / 2;
      windTurret.position.set(accD.scopeX - 0.2, accD.scopeY, 0.65);
      actionTarget.add(windTurret);
    }

    const eyeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.50, 2.1, 24), scopeMat);
    eyeBell.rotation.z = Math.PI / 2;
    eyeBell.position.set(accD.scopeX - tubeLen * 0.5 - 0.9, accD.scopeY, 0);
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

  if (state.showMonopod && !isAssemblyView) {
    const mpX = -(p.lop || 13.75) - 0.6;
    const mpBase = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.32, 0.88), darkSteelMat);
    mpBase.position.set(mpX, -4.55, 0);
    actionTarget.add(mpBase);
    const mpLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.2, 16), metalMat);
    mpLeg.position.set(mpX - 0.2, -5.75, 0);
    actionTarget.add(mpLeg);
    const mpFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.40, 0.28, 16), recessSlotMat);
    mpFoot.position.set(mpX - 0.2, -6.95, 0);
    actionTarget.add(mpFoot);
  }

  if (state.showSuppressor) {
    const supGrp = new THREE.Group();
    supGrp.position.x = ex * 4.4;
    const canR = Math.max(0.72, accD.muzzleOD * 1.05);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(canR, canR, 7.2, 24), darkSteelMat);
    can.rotation.z = Math.PI / 2;
    can.position.set(accD.muzzleX + 3.4, 0, 0);
    supGrp.add(can);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(canR * 1.06, canR * 1.06, 0.55, 24), metalMat);
    collar.rotation.z = Math.PI / 2;
    collar.position.set(accD.muzzleX + 0.1, 0, 0);
    supGrp.add(collar);
    actionTarget.add(supGrp);
  } else if (state.showMuzzleBrake) {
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
