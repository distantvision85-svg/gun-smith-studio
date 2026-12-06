/**
 * Gun-Smith Studio v81 — Photo-Exact Sako VL63 Finnwolf (.243 Win) 3D Mechanical Assembly
 * Calibrated directly against all 6 uploaded VL63 reference photos:
 *   - Finnwolf 243.jpg (flat-lay internal parts: #401/#402 curved L-racks, #419 16-tooth tabbed gears,
 *     #303/#304 S-curved links, #207+#521 rear bridge/trigger housing, #411/#413 lever w/ triangular
 *     windowed front drive bracket, #310/#302/#318 compact 3-lug bolt & rear firing pin/spring)
 *   - Finnwolf 243 receiver.jpg (underside receiver: hollow open-port slab frame, twin parallel rear
 *     side-frame plates w/ lightening holes, U-shaped #210 hammer cradle + #511 hammer/#515 rod,
 *     stepped #214/#653 forward magazine catch & recoil-lug screw tongue)
 *   - Finnwolf 243 Lever Action.jpeg (open -60 deg unitary front-hinged trigger guard + teardrop lever)
 *   - Finnwolf butt-cap.jpg & Finnwolf 243 OEM stock.jpeg (ribbed black Sako buttplate w/ medallion)
 */

/**
 * Photo-exact #419 16-Tooth Circular Sector Gear (~235 deg) with Protruding Rectangular Drive Tab.
 */
function makeVL63TabbedSectorGear(THREE, pitchR = 0.44, toothH = 0.068, teeth = 16, thickness = 0.11) {
  const s = new THREE.Shape();
  const startA = -Math.PI * 0.12;
  const endA = Math.PI * 1.18; // ~234 deg toothed arc matching Finnwolf 243.jpg
  const steps = teeth * 4;
  for (let i = 0; i <= steps; i++) {
    const a = startA + (i / steps) * (endA - startA);
    const mod = i % 4;
    const r = (mod === 1 || mod === 2) ? (pitchR + toothH) : (pitchR - toothH * 0.55);
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) s.moveTo(px, py);
    else s.lineTo(px, py);
  }
  // Flat rectangular drive-pin tab protruding off the untoothed side (exact match to Finnwolf 243.jpg)
  s.lineTo(-0.18, -0.24);
  s.lineTo(-0.16, -0.78);
  s.quadraticCurveTo(0.0, -0.88, 0.16, -0.78);
  s.lineTo(0.18, -0.24);
  s.closePath();

  // Center axle bore
  const centerBore = new THREE.Path();
  centerBore.absarc(0, 0, 0.11, 0, Math.PI * 2, true);
  s.holes.push(centerBore);

  // Tab pivot hole
  const tabHole = new THREE.Path();
  tabHole.absarc(0, -0.64, 0.055, 0, Math.PI * 2, true);
  s.holes.push(tabHole);

  const g = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.010,
    bevelSize: 0.008,
    bevelSegments: 2
  });
  g.translate(0, 0, -thickness * 0.5);
  return g;
}

/**
 * Photo-exact #401/#402 Curved-Arc L-Shaped 11-Tooth Rack with 3 Lightening/Pin Holes.
 */
function makeVL63CurvedLRack(THREE, thickness = 0.10) {
  const s = new THREE.Shape();
  // Outer right-angle L-spine (long horizontal arm + vertical front leg)
  s.moveTo(-1.15, -0.24);
  s.lineTo(0.88, -0.24);
  s.lineTo(0.88, 0.96);
  s.lineTo(0.60, 0.96);

  // Concave toothed hypotenuse descending from (0.60, 0.92) down to (-1.12, -0.14) with 11 sharp teeth
  const numTeeth = 11;
  for (let i = 0; i < numTeeth; i++) {
    const t0 = i / numTeeth;
    const t1 = (i + 0.5) / numTeeth;
    const t2 = (i + 1.0) / numTeeth;
    const curvePt = (t, outOffset) => {
      // Quadratic bezier along concave inner arc
      const x = (1 - t) * (1 - t) * 0.58 + 2 * (1 - t) * t * 0.12 + t * t * (-1.08);
      const y = (1 - t) * (1 - t) * 0.88 + 2 * (1 - t) * t * 0.06 + t * t * (-0.12);
      // Normal pointing roughly up-left (-0.65, +0.76)
      return [x - 0.62 * outOffset, y + 0.78 * outOffset];
    };
    const [bx0, by0] = curvePt(t0, 0.0);
    const [tx, ty] = curvePt(t1, 0.14);
    const [bx1, by1] = curvePt(t2, 0.0);
    s.lineTo(bx0, by0);
    s.lineTo(tx, ty);
    s.lineTo(bx1, by1);
  }
  s.lineTo(-1.15, -0.24);
  s.closePath();

  // 3 circular lightening/pin holes along vertical front leg (visible in Finnwolf 243.jpg)
  [0.10, 0.38, 0.66].forEach((hy) => {
    const h = new THREE.Path();
    h.absarc(0.72, hy, 0.065, 0, Math.PI * 2, true);
    s.holes.push(h);
  });

  const g = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2
  });
  g.translate(0, 0, -thickness * 0.5);
  return g;
}

/**
 * Photo-exact #303/#304 S-Curved Dog-Leg Connector Link with Rounded Bosses & Pivot Holes.
 */
function makeVL63SCurvedLink(THREE, thickness = 0.08) {
  const s = new THREE.Shape();
  s.moveTo(-0.92, -0.10);
  s.bezierCurveTo(-0.45, -0.12, -0.12, -0.22, 0.35, -0.02);
  s.bezierCurveTo(0.62, 0.08, 0.84, 0.12, 0.94, 0.10);
  s.quadraticCurveTo(1.04, 0.18, 0.94, 0.28);
  s.bezierCurveTo(0.75, 0.30, 0.48, 0.22, 0.22, 0.12);
  s.bezierCurveTo(-0.18, -0.04, -0.50, 0.06, -0.92, 0.08);
  s.quadraticCurveTo(-1.02, -0.01, -0.92, -0.10);
  s.closePath();

  [-0.88, 0.88].forEach((hx, idx) => {
    const h = new THREE.Path();
    h.absarc(hx, idx === 0 ? -0.01 : 0.19, 0.048, 0, Math.PI * 2, true);
    s.holes.push(h);
  });

  const g = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2
  });
  g.translate(0, 0, -thickness * 0.5);
  return g;
}

export function buildVL63Assembly(ctx) {
  const {
    THREE, rifle, rifleGroup, isAssemblyView, state, ex, cyc,
    metalMat, boltSteelMat, darkSteelMat,
    makeHollowRingGeometry, makeHelicalSpringGeometry,
    splitCreaseNormals, tagPartGroup
  } = ctx;

  const rw = (rifle.receiverWidth || 1.10) * 0.5; // 0.55"

  // =========================================================================
  // 1. HOLLOW OPEN-PORT SLAB RECEIVER + TWIN REAR SIDE PLATES + STEPPED FRONT LUG BLOCK
  //    (Directly calibrated from Finnwolf 243 receiver.jpg & Finnwolf 243.jpg)
  // =========================================================================
  if (!isAssemblyView || state.partVis.upperRec) {
    const vlRecGrp = new THREE.Group();
    vlRecGrp.position.y = ex * 0.80;

    // Front receiver ring (1.220" OD, hollow bore)
    const fRing = new THREE.Mesh(makeHollowRingGeometry(0.61, 0.34, 1.28), metalMat);
    fRing.position.set(-0.64, 0.0, 0);
    vlRecGrp.add(fRing);

    // #200 Hollow 4-wall slab receiver (X = -1.25" to -5.45") with REAL open right-side ejection port
    const wallT = 0.14;
    const topBridge = new THREE.Mesh(new THREE.BoxGeometry(4.20, 0.24, rw * 1.62), metalMat);
    topBridge.position.set(-3.35, 0.48, 0);
    vlRecGrp.add(topBridge);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(4.20, 1.08, wallT), metalMat);
    leftWall.position.set(-3.35, -0.04, -(rw - wallT * 0.5));
    vlRecGrp.add(leftWall);

    const rightLower = new THREE.Mesh(new THREE.BoxGeometry(4.20, 0.48, wallT), metalMat);
    rightLower.position.set(-3.35, -0.34, rw - wallT * 0.5);
    vlRecGrp.add(rightLower);
    const rightFrontPost = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, wallT), metalMat);
    rightFrontPost.position.set(-1.52, 0.20, rw - wallT * 0.5);
    vlRecGrp.add(rightFrontPost);
    const rightRearPost = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.62, wallT), metalMat);
    rightRearPost.position.set(-4.77, 0.20, rw - wallT * 0.5);
    vlRecGrp.add(rightRearPost);

    // #209 Twin parallel internal rear side-frame extensions tucked strictly inside wrist inlet & beneath #207 bridge
    const extPlateShape = new THREE.Shape();
    extPlateShape.moveTo(-5.25, -0.22);
    extPlateShape.lineTo(-6.18, -0.44);
    extPlateShape.lineTo(-7.05, -0.78);
    extPlateShape.lineTo(-7.05, -1.24);
    extPlateShape.lineTo(-5.25, -1.12);
    extPlateShape.closePath();
    const bigHole = new THREE.Path();
    bigHole.absarc(-6.08, -0.80, 0.16, 0, Math.PI * 2, true);
    extPlateShape.holes.push(bigHole);
    [[-6.78, -0.88], [-6.82, -1.10]].forEach(([hx, hy]) => {
      const ph = new THREE.Path();
      ph.absarc(hx, hy, 0.048, 0, Math.PI * 2, true);
      extPlateShape.holes.push(ph);
    });
    const extPlateGeom = new THREE.ExtrudeGeometry(extPlateShape, { depth: 0.065, bevelEnabled: false });
    [-rw + 0.06, rw - 0.125].forEach((zPos) => {
      const pMesh = new THREE.Mesh(extPlateGeom, darkSteelMat);
      pMesh.position.z = zPos;
      vlRecGrp.add(pMesh);
    });

    // #207 Contoured sloped rear receiver bridge flowing cleanly into the wrist wood (Finnwolf 243.jpg)
    const rearShape = new THREE.Shape();
    rearShape.moveTo(-5.42, 0.58);
    rearShape.bezierCurveTo(-6.05, 0.50, -6.58, 0.06, -7.08, -0.58);
    rearShape.lineTo(-7.08, -0.88);
    rearShape.lineTo(-5.42, -0.68);
    rearShape.closePath();
    const rpGeom = new THREE.ExtrudeGeometry(rearShape, {
      depth: 0.78, bevelEnabled: true, bevelThickness: 0.024, bevelSize: 0.02, bevelSegments: 3
    });
    rpGeom.translate(0, 0, -0.39);
    vlRecGrp.add(new THREE.Mesh(rpGeom, metalMat));

    // #662 Front & #661 Rear tapered Sako dovetail scope blocks + 4 slotted #155 screws
    [
      { x: -1.85, len: 1.16, w: 0.64, s1: -1.48, s2: -2.22 },
      { x: -4.75, len: 1.16, w: 0.54, s1: -4.38, s2: -5.12 }
    ].forEach((blk) => {
      const bMesh = new THREE.Mesh(new THREE.BoxGeometry(blk.len, 0.16, blk.w), darkSteelMat);
      bMesh.position.set(blk.x, 0.66, 0);
      vlRecGrp.add(bMesh);
      [blk.s1, blk.s2].forEach((sx) => {
        const scr = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.04, 14), boltSteelMat);
        scr.position.set(sx, 0.75, 0);
        vlRecGrp.add(scr);
      });
    });

    // #653/#214 Stepped forward magazine-catch & recoil-lug block w/ front action screw boss (Finnwolf 243 receiver.jpg)
    const lugShape = new THREE.Shape();
    lugShape.moveTo(-1.18, -0.46);
    lugShape.lineTo(-0.78, -0.46);
    lugShape.lineTo(-0.62, -0.88);
    lugShape.lineTo(0.10, -0.88);
    lugShape.lineTo(0.10, -1.16);
    lugShape.lineTo(-0.98, -1.16);
    lugShape.lineTo(-1.18, -0.98);
    lugShape.closePath();
    const lugGeom = new THREE.ExtrudeGeometry(lugShape, {
      depth: 0.62, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.015, bevelSegments: 2
    });
    lugGeom.translate(0, 0, -0.31);
    vlRecGrp.add(new THREE.Mesh(lugGeom, darkSteelMat));

    // #655 Circular black cross-bolt recoil-lug escutcheon nuts in forward forend (X=+0.85", matches image_08368c & 083722)
    [-0.74, 0.74].forEach((zEsc) => {
      const esc = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 24), darkSteelMat);
      esc.rotation.x = Math.PI / 2;
      esc.position.set(0.85, -0.58, zEsc);
      vlRecGrp.add(esc);
    });
    // Flush steel magazine-rear bridge plate & #414 pivot clevis ear (image_083722.jpg)
    const magBridgePlate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.72), metalMat);
    magBridgePlate.position.set(-4.58, -1.16, 0);
    vlRecGrp.add(magBridgePlate);

    tagPartGroup(vlRecGrp, 'VL63 Hollow Receiver (#200), Twin Rear Plates (#209), Rear Bridge (#207) & Lug (#653)', 'Photo-matched open-port slab frame, perforated rear side-plates & stepped front catch/lug block');
    rifleGroup.add(vlRecGrp);
  }

  // =========================================================================
  // 2. COMPACT 3-LUG BOLT (#310/#302/#318), S-CURVED LINKS (#303/#304) & CURVED L-RACKS (#401/#402)
  //    (Calibrated directly from Finnwolf 243.jpg)
  // =========================================================================
  if (!isAssemblyView || state.partVis.boltGroup) {
    const vlBoltGrp = new THREE.Group();
    vlBoltGrp.position.set(-(ex * 2.1 + cyc * 1.95), ex * 1.65, 0);

    // #310 Compact cylindrical 3-lug rotating breech bolt head (1.85" body)
    const breechHead = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.85, 24), boltSteelMat);
    breechHead.rotation.z = Math.PI / 2;
    breechHead.position.set(-1.72, 0.0, 0);
    vlBoltGrp.add(breechHead);

    const boltFace = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.038, 10, 20), darkSteelMat);
    boltFace.rotation.y = Math.PI / 2;
    boltFace.position.set(-0.78, 0.0, 0);
    vlBoltGrp.add(boltFace);
    // #320 Right-side spring-loaded extractor claw & #323 plunger ejector on #310 bolt face
    const extClaw = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.09, 0.09), darkSteelMat);
    extClaw.position.set(-1.22, 0.04, 0.33);
    vlBoltGrp.add(extClaw);
    const ejectorPin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 12), boltSteelMat);
    ejectorPin.rotation.z = Math.PI / 2;
    ejectorPin.position.set(-0.76, -0.06, -0.14);
    vlBoltGrp.add(ejectorPin);

    // 3 front locking lugs rotating 120 deg
    for (let li = 0; li < 3; li++) {
      const ang = (li * Math.PI * 2) / 3 + cyc * 1.05;
      const lug3 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.16), boltSteelMat);
      lug3.position.set(-1.02, Math.sin(ang) * 0.34, Math.cos(ang) * 0.34);
      lug3.rotation.x = ang;
      vlBoltGrp.add(lug3);
    }

    // Transverse bolt cam/retaining cross-pins visible on #310 in Finnwolf 243.jpg
    [-2.42, -2.02].forEach((px, idx) => {
      const cpin = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.78, 12), boltSteelMat);
      cpin.rotation.x = idx === 0 ? 0 : Math.PI / 2;
      cpin.position.set(px, 0.0, 0);
      vlBoltGrp.add(cpin);
    });

    // #302 Exposed rear firing pin + #318 coiled spring + stepped cylindrical rear striker nut (Finnwolf 243.jpg)
    const fpRod = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 2.35, 14), darkSteelMat);
    fpRod.rotation.z = Math.PI / 2;
    fpRod.position.set(-3.82, 0.0, 0);
    vlBoltGrp.add(fpRod);
    const fpSpring = new THREE.Mesh(makeHelicalSpringGeometry(0.115, 0.022, 1.45, 11), boltSteelMat);
    fpSpring.rotation.z = Math.PI / 2;
    fpSpring.position.set(-3.55, 0.0, 0);
    vlBoltGrp.add(fpSpring);
    const strikerNut = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, 0.36, 16), boltSteelMat);
    strikerNut.rotation.z = Math.PI / 2;
    strikerNut.position.set(-4.98, 0.0, 0);
    vlBoltGrp.add(strikerNut);

    // #303/#304 Twin S-curved dog-leg connector links (Finnwolf 243.jpg far-left)
    const linkGeom = makeVL63SCurvedLink(THREE, 0.08);
    [-0.30, 0.30].forEach((zLink) => {
      const cLink = new THREE.Mesh(linkGeom, boltSteelMat);
      cLink.position.set(-4.72, -0.34, zLink);
      cLink.rotation.z = 0.28 + cyc * 0.35;
      vlBoltGrp.add(cLink);
    });

    // #401/#402 Twin curved-arc L-shaped 11-tooth racks w/ 3 leg holes (Finnwolf 243.jpg left-center)
    const rackGeom = makeVL63CurvedLRack(THREE, 0.10);
    [-0.28, 0.28].forEach((zRack) => {
      const rack = new THREE.Mesh(rackGeom, darkSteelMat);
      rack.position.set(-3.86, -0.58, zRack); // Meshes directly with #419 sector gear pitch circle at X=-4.85
      vlBoltGrp.add(rack);
    });

    tagPartGroup(vlBoltGrp, 'VL63 3-Lug Bolt (#310/#302), S-Links (#303/#304) & Curved L-Racks (#401/#402)', 'Photo-exact compact 3-lug bolt, striker spring, dog-leg links & 11-tooth curved L-racks');
    rifleGroup.add(vlBoltGrp);
  }

  // =========================================================================
  // 3. FIRE CONTROL: TWIN 16-TOOTH TABBED #419 GEARS, #210 CRADLE, #511 HAMMER & #521 TRIGGER
  // =========================================================================
  if (!isAssemblyView || state.partVis.triggerGroup) {
    const vlTrigGrp = new THREE.Group();
    vlTrigGrp.position.y = -ex * 1.35;

    // Twin #419 16-tooth circular sector gears with protruding drive tabs (Finnwolf 243.jpg)
    const gearGeom = makeVL63TabbedSectorGear(THREE, 0.44, 0.068, 16, 0.11);
    [-0.28, 0.28].forEach((zGear) => {
      const gMesh = new THREE.Mesh(gearGeom, boltSteelMat);
      gMesh.position.set(-4.85, -0.82, zGear);
      gMesh.rotation.z = cyc * 1.33; // Synchronized to rack linear travel (1.95" stroke / 0.44" pitchR)
      vlTrigGrp.add(gMesh);
    });
    const gearAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.96, 14), darkSteelMat);
    gearAxle.rotation.x = Math.PI / 2;
    gearAxle.position.set(-4.85, -0.82, 0);
    vlTrigGrp.add(gearAxle);

    // #210 Hollow U-channel internal hammer cradle (twin sidewalls + floor so #511 hammer & #515 rod stay visible)
    [-0.29, 0.29].forEach((zW) => {
      const cWall = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 0.09), darkSteelMat);
      cWall.position.set(-6.05, -0.68, zW);
      vlTrigGrp.add(cWall);
    });
    const cFloor = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.10, 0.68), darkSteelMat);
    cFloor.position.set(-6.05, -0.99, 0);
    vlTrigGrp.add(cFloor);

    const hShape = new THREE.Shape();
    hShape.moveTo(-0.14, -0.48);
    hShape.lineTo(0.14, -0.48);
    hShape.quadraticCurveTo(0.28, -0.08, 0.34, 0.34);
    hShape.lineTo(0.14, 0.46);
    hShape.quadraticCurveTo(0.0, 0.16, -0.14, -0.48);
    hShape.closePath();
    const hGeom = new THREE.ExtrudeGeometry(hShape, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 2 });
    hGeom.translate(0, 0, -0.09);
    const hammer = new THREE.Mesh(hGeom, boltSteelMat);
    hammer.position.set(-6.35, -0.74, 0);
    hammer.rotation.z = -0.35 + cyc * 0.55;
    vlTrigGrp.add(hammer);

    const hGuide = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 1.45, 10), boltSteelMat);
    hGuide.rotation.z = Math.PI * 0.38;
    hGuide.position.set(-6.02, -0.88, 0);
    vlTrigGrp.add(hGuide);

    // Open-sided twin-plate triangular trigger/sear housing + stationary curved #521 trigger
    [-0.18, 0.18].forEach((zP) => {
      const tPlate = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.28, 0.08), darkSteelMat);
      tPlate.position.set(-5.55, -1.21, zP);
      vlTrigGrp.add(tPlate);
    });

    // Forward-facing curved trigger (#521): concave finger face points FORWARD (+X muzzle)
    const trigShape = new THREE.Shape();
    trigShape.moveTo(0.07, 0.0);
    trigShape.lineTo(-0.09, 0.0);
    trigShape.quadraticCurveTo(-0.15, -0.36, -0.02, -0.68);
    trigShape.quadraticCurveTo(0.09, -0.78, 0.18, -0.64);
    trigShape.quadraticCurveTo(0.02, -0.40, 0.07, 0.0);
    trigShape.closePath();
    const trigGeom = new THREE.ExtrudeGeometry(trigShape, { depth: 0.10, curveSegments: 28, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3 });
    trigGeom.translate(-5.36, -1.86, -0.05);
    vlTrigGrp.add(new THREE.Mesh(trigGeom, boltSteelMat));

    tagPartGroup(vlTrigGrp, 'VL63 16-Tooth Tabbed Gears (#419), Hammer Cradle (#210/#511) & Trigger (#521)', 'Photo-exact 16-tooth tabbed #419 gears, #210/#511 hammer assembly & stationary #521 trigger');
    rifleGroup.add(vlTrigGrp);
  }

  // =========================================================================
  // 4. FRONT-HINGED UNITARY TRIGGER GUARD + TEARDROP LEVER + TRIANGULAR DRIVE ARM (#411/#413) & #610 MAG
  //    (Calibrated directly from Finnwolf 243.jpg upper-right & Finnwolf 243 Lever Action.jpeg)
  // =========================================================================
  if (!isAssemblyView || state.partVis.lowerMag) {
    // Front hinge pin (#414) sits at the lower-front receiver belly (-4.72", -1.24").
    // Right-hand rule around +Z: POSITIVE rotation.z swings the -X teardrop loop DOWNWARD (-Y)
    // by 60 deg while swinging the +X triangular front drive arm UPWARD into the #419 gears.
    // v113: Wrist-hugging VL63 lever pivot & natural -12 deg closed grip-sweep angle
    const pivX = -4.78;
    const pivY = -1.84;
    const leverGrp = new THREE.Group();
    leverGrp.position.set(pivX, pivY - ex * 2.15, 0);
    leverGrp.rotation.z = 0.21 + cyc * (Math.PI / 3);

    // #414 Front Hinge Pivot Pin + Circular Drive Bushing
    const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.52, 16), boltSteelMat);
    hingePin.rotation.x = Math.PI / 2;
    leverGrp.add(hingePin);

    // Outer silhouette: hollow triangular forward drive arm + oval #411 bow + teardrop #413 finger loop
    const outer = new THREE.Shape();
    outer.moveTo(0.76, -0.34); // Forward drive bushing boss extending +X into receiver
    outer.quadraticCurveTo(0.94, -0.18, 0.78, 0.02);
    outer.lineTo(0.16, 0.14);  // Upper front hinge shoulder
    outer.lineTo(-0.34, 0.06);
    // Sweeps rearward hugging walnut wrist cleanly
    outer.bezierCurveTo(-0.98, -0.02, -1.86, -0.26, -2.94, -0.82);
    outer.bezierCurveTo(-3.40, -1.06, -3.54, -1.50, -3.30, -1.84);
    outer.bezierCurveTo(-3.00, -2.18, -2.38, -2.00, -1.84, -1.56);
    // Sweeps forward into rounded trigger guard bow bottom
    outer.bezierCurveTo(-1.40, -1.24, -1.14, -1.12, -0.72, -1.12);
    outer.bezierCurveTo(-0.20, -1.12, 0.12, -0.84, 0.22, -0.46);
    outer.lineTo(0.76, -0.34);
    outer.closePath();

    // Hole 1: Triangular cutout window inside forward drive arm (visible in Finnwolf 243.jpg!)
    const triWin = new THREE.Path();
    triWin.moveTo(0.24, -0.06);
    triWin.lineTo(0.68, -0.32);
    triWin.lineTo(0.26, -0.44);
    triWin.closePath();
    outer.holes.push(triWin);

    // Hole 2: Oval trigger guard bow opening
    const bowHole = new THREE.Path();
    bowHole.absellipse(-0.56, -0.54, 0.44, 0.40, 0, Math.PI * 2, false, 0);
    outer.holes.push(bowHole);

    // Hole 3: Ergonomic teardrop finger loop
    const loopHole = new THREE.Path();
    loopHole.moveTo(-1.32, -0.34);
    loopHole.bezierCurveTo(-1.82, -0.44, -2.45, -0.72, -2.86, -0.96);
    loopHole.bezierCurveTo(-3.16, -1.14, -3.22, -1.44, -3.04, -1.60);
    loopHole.bezierCurveTo(-2.82, -1.78, -2.35, -1.62, -1.86, -1.28);
    loopHole.bezierCurveTo(-1.48, -1.02, -1.22, -0.78, -1.20, -0.52);
    loopHole.quadraticCurveTo(-1.20, -0.36, -1.32, -0.34);
    loopHole.closePath();
    outer.holes.push(loopHole);

    const leverGeom = new THREE.ExtrudeGeometry(outer, {
      depth: 0.30, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.018, bevelSegments: 4, curveSegments: 36
    });
    leverGeom.translate(0, 0, -0.15);
    splitCreaseNormals(leverGeom, 38);
    leverGrp.add(new THREE.Mesh(leverGeom, metalMat));

    // Forward pivot bushing ring on triangular drive arm tip
    const driveBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 18), darkSteelMat);
    driveBoss.rotation.x = Math.PI / 2;
    driveBoss.position.set(0.74, -0.16, 0);
    leverGrp.add(driveBoss);

    // Lever return coil spring tucked right behind #414 pivot clevis (visible in image_083a4e.jpg)
    const levSpring = new THREE.Mesh(makeHelicalSpringGeometry(0.065, 0.016, 0.48, 8), boltSteelMat);
    levSpring.rotation.z = -0.55;
    levSpring.position.set(-0.28, -0.14, 0);
    leverGrp.add(levSpring);

    // #530 Knurled cross-bolt safety button at upper-rear web + #411/#413 two-piece joint pin (image_083a4e.jpg)
    const safetyBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.40, 18), darkSteelMat);
    safetyBtn.rotation.x = Math.PI / 2;
    safetyBtn.position.set(-1.04, -0.44, 0);
    leverGrp.add(safetyBtn);
    const jointPin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 12), boltSteelMat);
    jointPin.rotation.x = Math.PI / 2;
    jointPin.position.set(-1.08, -0.86, 0);
    leverGrp.add(jointPin);

    tagPartGroup(leverGrp, 'VL63 Front-Hinged Unitary Trigger Guard & Lever (#411/#413/#530)', 'Photo-exact unitary bow, teardrop loop & windowed triangular front drive arm (-60° throw)');
    rifleGroup.add(leverGrp);

    // #610 Detachable Double-Stack Box Magazine w/ vertical side rib, beveled floorplate & #213 forward latch (image_083722.jpg)
    const vlMagGrp = new THREE.Group();
    vlMagGrp.position.y = -ex * 2.95;
    // Hollow 4-wall #610 sheet-steel box magazine w/ top feed lips & internal zigzag W-spring
    [-0.365, 0.365].forEach((zSide) => {
      const mWall = new THREE.Mesh(new THREE.BoxGeometry(2.86, 1.32, 0.05), darkSteelMat);
      mWall.position.set(-2.72, -1.24, zSide);
      vlMagGrp.add(mWall);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.05, 0.14), boltSteelMat);
      lip.position.set(-2.95, -0.57, zSide * 0.82);
      vlMagGrp.add(lip);
    });
    [-1.315, -4.125].forEach((xEnd) => {
      const eWall = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.32, 0.78), darkSteelMat);
      eWall.position.set(xEnd, -1.24, 0);
      vlMagGrp.add(eWall);
    });
    const wPts = [
      new THREE.Vector3(-2.10, -1.82, 0),
      new THREE.Vector3(-3.35, -1.52, 0),
      new THREE.Vector3(-2.15, -1.22, 0),
      new THREE.Vector3(-3.30, -0.92, 0),
      new THREE.Vector3(-2.55, -0.64, 0),
    ];
    vlMagGrp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wPts), 24, 0.028, 6, false), boltSteelMat));
    // Characteristic vertical stiffening rib down both magazine sidewalls
    const magRib = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.26, 0.84), metalMat);
    magRib.position.set(-2.52, -1.24, 0);
    vlMagGrp.add(magRib);
    // Beveled protruding bottom floorplate (sits ~0.18" proud below walnut belly as in image_08368c.jpg)
    const magFlange = new THREE.Mesh(new THREE.BoxGeometry(3.00, 0.08, 0.86), metalMat);
    magFlange.position.set(-2.72, -1.90, 0);
    vlMagGrp.add(magFlange);
    const magBottom = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.14, 0.72), darkSteelMat);
    magBottom.position.set(-2.72, -1.99, 0);
    vlMagGrp.add(magBottom);
    const follower = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.16, 0.64), boltSteelMat);
    follower.position.set(-2.72, -0.54, 0);
    vlMagGrp.add(follower);
    // #213 Recessed forward magazine release latch ahead of mag well (image_083722.jpg)
    const fwdLatch = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.34), boltSteelMat);
    fwdLatch.position.set(-1.12, -1.28, 0);
    vlMagGrp.add(fwdLatch);

    tagPartGroup(vlMagGrp, 'VL63 Flush Box Magazine (#610/#618)', 'Double-stack .243 magazine with sculpted follower & flush floorplate');
    rifleGroup.add(vlMagGrp);
  }
}
