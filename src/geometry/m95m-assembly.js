// Gun-Smith Studio v88 — Photo-Calibrated Steyr-Mannlicher M95M (7.92x57mm) 3D Mechanical Assembly
export function buildM95MAssembly(ctx) {
  const {
    THREE, rifle, rifleGroup, isAssemblyView, state, ex, cyc,
    metalMat, boltSteelMat, darkSteelMat, castHousingMat,
    knurledSteelMat, springSteelMat, brassPillarMat, recessSlotMat,
    makeHollowRingGeometry, makeHelixGeometry, makeHelicalSpringGeometry,
    makeSculptedTriggerGeom, makeGuardBowGeom,
    frontScrewX, rearScrewX, stFrontScrew, stRearScrew, lowerTangY1, lowerTangY2,
    evaluateStation, tagPartGroup
  } = ctx;

          // 2. UPPER RECEIVER, INTEGRAL RECOIL LUG & UPPER REAR TANG
          if (!isAssemblyView || state.partVis.upperRec) {
            const upperGrp = new THREE.Group();
            upperGrp.position.y = ex * 0.8;

            // 32.05mm (1.262" OD) Hollow Front Receiver Ring (true internal bolt raceway bore) + Stepped Shoulder Ring
            const frontRing = new THREE.Mesh(makeHollowRingGeometry(0.631, 0.385, 1.48), metalMat);
            frontRing.position.set(-0.74, 0.0, 0);
            upperGrp.add(frontRing);
            const breechCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.642, 0.631, 0.18, 32), metalMat);
            breechCollar.rotation.z = Math.PI / 2;
            breechCollar.position.set(-0.09, 0.0, 0);
            upperGrp.add(breechCollar);

            // Authentic Bare-Steel M95M Stepped Recoil Lug Block (matches 1000029663.jpg & 1000029664.jpg):
            // Forward vertical lip + flat bedding shelf w/ raised threaded screw boss + deep rear tapered recoil spur
            const lugShape = new THREE.Shape();
            lugShape.moveTo(-0.08, -0.50); // Forward vertical lip under breech ring
            lugShape.lineTo(-0.18, -0.96);
            lugShape.lineTo(-0.34, -0.78); // Flat horizontal center bedding shelf
            lugShape.lineTo(-1.12, -0.78);
            lugShape.lineTo(-1.26, -1.24); // Deep tapered rear recoil-lug spur ahead of mag well
            lugShape.lineTo(-1.46, -1.24);
            lugShape.lineTo(-1.54, -0.50);
            lugShape.closePath();
            const lugGeom = new THREE.ExtrudeGeometry(lugShape, { depth: 0.86, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
            lugGeom.translate(0, 0, -0.43);
            upperGrp.add(new THREE.Mesh(lugGeom, metalMat));
            // Raised cylindrical threaded front action-screw boss in center of bedding shelf (1000029664.jpg)
            const screwBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.18, 18), darkSteelMat);
            screwBoss.position.set(-0.68, -0.84, 0);
            upperGrp.add(screwBoss);

            // Asymmetric M95/M95M Receiver Sidewalls (Left -Z high wall, Right +Z lowered ejection/loading cutout, verified in 2500px photos)
            // Left (-Z) High Continuous Wall
            const leftTop = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 3.48, 16), metalMat);
            leftTop.rotation.z = Math.PI / 2;
            leftTop.position.set(-3.18, 0.34, -0.44);
            upperGrp.add(leftTop);
            const leftLower = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.78, 0.21), metalMat);
            leftLower.position.set(-3.18, -0.06, -0.43);
            upperGrp.add(leftLower);
            // Right (+Z) Lowered Ejection Cutout Wall
            const rightTop = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.48, 16), metalMat);
            rightTop.rotation.z = Math.PI / 2;
            rightTop.position.set(-3.18, 0.12, 0.44);
            upperGrp.add(rightTop);
            const rightLower = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.56, 0.20), metalMat);
            rightLower.position.set(-3.18, -0.18, 0.43);
            upperGrp.add(rightLower);
            // Internal machined bolt-lug raceway rails
            [-0.44, 0.44].forEach(zOff => {
              const rail = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.12, 0.09), darkSteelMat);
              rail.position.set(-3.18, 0.04, zOff * 0.72);
              upperGrp.add(rail);
            });

            // Hollow Rounded Rear Receiver Bridge + Low-Profile Sculpted Stripper-Clip Arch (matches 480721 & steyr M95M.jpeg)
            const rearBridge = new THREE.Mesh(makeHollowRingGeometry(0.55, 0.385, 0.96), metalMat);
            rearBridge.position.set(-5.37, 0.0, 0);
            upperGrp.add(rearBridge);
            // Low-profile crescent stripper-clip ears on top of bridge (replaces boxy block)
            [-0.22, 0.22].forEach(zEar => {
              const earShape = new THREE.Shape();
              earShape.moveTo(-4.92, 0.42);
              earShape.quadraticCurveTo(-5.06, 0.62, -5.24, 0.58);
              earShape.lineTo(-5.34, 0.44);
              earShape.closePath();
              const earGeom = new THREE.ExtrudeGeometry(earShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
              earGeom.translate(0, 0, zEar - 0.07);
              upperGrp.add(new THREE.Mesh(earGeom, metalMat));
            });

            // Flush Rounded-Tip Upper Rear Tang w/ Central Cocking-Piece Slot (matches steyr M95M.jpeg & 480721)
            const tangPlan = new THREE.Shape();
            tangPlan.moveTo(-5.82, -0.31);
            tangPlan.lineTo(-7.22, -0.26);
            tangPlan.absarc(-7.22, 0, 0.26, -Math.PI / 2, Math.PI / 2, true);
            tangPlan.lineTo(-5.82, 0.31);
            tangPlan.closePath();
            const tangSlot = new THREE.Path();
            tangSlot.moveTo(-5.88, -0.11);
            tangSlot.lineTo(-7.04, -0.11);
            tangSlot.lineTo(-7.04, 0.11);
            tangSlot.lineTo(-5.88, 0.11);
            tangSlot.closePath();
            tangPlan.holes.push(tangSlot);
            const tangGeom = new THREE.ExtrudeGeometry(tangPlan, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.015, bevelSegments: 2 });
            tangGeom.rotateX(Math.PI / 2);
            const tangMesh = new THREE.Mesh(tangGeom, metalMat);
            tangMesh.position.set(0, -0.26, 0);
            upperGrp.add(tangMesh);
            // Low flush side guide lips framing the open cocking-piece slot (no overhanging rear tab)
            [-0.22, 0.22].forEach(zRail => {
              const slideRail = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 0.09), metalMat);
              slideRail.position.set(-6.48, -0.20, zRail);
              upperGrp.add(slideRail);
            });
            // Internal sear & ejector guide blades inside the open rear slide slot
            [-0.085, 0.085].forEach(zBlade => {
              const blade = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.12, 0.032), darkSteelMat);
              blade.position.set(-6.46, -0.32, zBlade);
              upperGrp.add(blade);
            });
            // Flush slotted rear tang screw seated inside rounded tang tail
            const tangScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.06, 16), boltSteelMat);
            const tangPinX = -7.22;
            tangScrew.position.set(tangPinX, -0.24, 0);
            upperGrp.add(tangScrew);
            const tangScrewSlot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.03), recessSlotMat);
            tangScrewSlot.position.set(-7.22, -0.205, 0);
            upperGrp.add(tangScrewSlot);

            tagPartGroup(upperGrp, 'Steyr M95M Upper Receiver', '32.05mm ring, stepped lug, hollow raceway & beveled tang');
            rifleGroup.add(upperGrp);
          }

          // 3. COMPLETE 6-PART STEYR M95M STRAIGHT-PULL BOLT ASSEMBLY
          // Authentic 2-phase straight-pull kinematics:
          // Phase 1 (cyc 0->0.28): Handle & sleeve pull straight back (ZERO handle rotation) while ONLY the front bolt head rotates 90 deg to unlock lugs.
          // Phase 2 (cyc 0.28->1.0): Entire straight-pull bolt slides straight rearward along bore axis (-X); extractor stays non-rotating.
          if (!isAssemblyView || state.partVis.boltGroup) {
            const unlockT = Math.min(1, cyc / 0.28);
            const retractT = Math.max(0, (cyc - 0.28) / 0.72);
            const sleevePullX = -(ex * 3.2 + unlockT * 0.65 + retractT * 3.15);
            const headLagX = unlockT * 0.65; // Bolt head stays forward at breech while camming 90 deg unlocked

            const boltGrp = new THREE.Group();
            boltGrp.position.set(sleevePullX, ex * 2.2, 0);

            // 3a. Authentic Numrich #507410 M95M 8x57 Bolt Head (Compact Front Lugs + LONG Helical-Cammed Rear Stem!)
            const boltHeadPivot = new THREE.Group();
            boltHeadPivot.position.set(ex * 2.1 + headLagX, 0.0, 0);
            boltHeadPivot.rotation.x = unlockT * (Math.PI / 2); // 90 deg lug rotation driven by internal helical stem!

            // Front Locking Head Cylinder (short front collar) + Recessed Rimless 8x57 Bolt Face
            const headCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.78, 24), boltSteelMat);
            headCyl.rotation.z = Math.PI / 2;
            headCyl.position.set(-1.06, 0, 0);
            boltHeadPivot.add(headCyl);
            const faceRim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.042, 10, 22), boltSteelMat);
            faceRim.rotation.y = Math.PI / 2;
            faceRim.position.set(-0.67, 0, 0);
            boltHeadPivot.add(faceRim);
            // Recessed firing-pin aperture & 6-o'clock ejector slot on bolt face (M95M internals view.jpg)
            const fpHole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.05, 14), recessSlotMat);
            fpHole.rotation.z = Math.PI / 2;
            fpHole.position.set(-0.665, 0, 0);
            boltHeadPivot.add(fpHole);
            const ejSlot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.15, 0.065), recessSlotMat);
            ejSlot.position.set(-0.72, -0.22, 0);
            boltHeadPivot.add(ejSlot);

            // Chamfered dual opposed front locking lugs
            [-1, 1].forEach(dir => {
              const lShape = new THREE.Shape();
              lShape.moveTo(-1.24, dir * 0.22);
              lShape.lineTo(-0.76, dir * 0.22);
              lShape.lineTo(-0.80, dir * 0.43);
              lShape.lineTo(-1.20, dir * 0.43);
              lShape.closePath();
              const lGeom = new THREE.ExtrudeGeometry(lShape, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
              lGeom.translate(0, 0, -0.12);
              boltHeadPivot.add(new THREE.Mesh(lGeom, boltSteelMat));
            });

            // Long Slender Rear Stem of #507410 Bolt Head (~3.15" long extending inside hollow Bolt Body) + Twin Helical Cam Grooves on Rear Half
            const headStem = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 3.15, 22), darkSteelMat);
            headStem.rotation.z = Math.PI / 2;
            headStem.position.set(-2.98, 0, 0);
            boltHeadPivot.add(headStem);
            for (let sIdx = 0; sIdx < 2; sIdx++) {
              const hPts = [];
              for (let hi = 0; hi <= 16; hi++) {
                const ht = hi / 16;
                const ang = ht * Math.PI * 0.95 + sIdx * Math.PI;
                hPts.push(new THREE.Vector3(-2.65 - ht * 1.85, Math.sin(ang) * 0.265, Math.cos(ang) * 0.265));
              }
              const camRib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hPts), 18, 0.042, 8, false), boltSteelMat);
              boltHeadPivot.add(camRib);
            }
            boltGrp.add(boltHeadPivot);

            // External Non-Rotating Extractor Claw (tracks bolt head X without rotating with lugs!)
            const extGrp = new THREE.Group();
            extGrp.position.set(ex * 2.1 + headLagX, 0, 0);
            const extShape = new THREE.Shape();
            extShape.moveTo(-2.65, 0.08);
            extShape.lineTo(-0.72, 0.08);
            extShape.lineTo(-0.66, 0.16);
            extShape.lineTo(-0.76, 0.22);
            extShape.lineTo(-2.65, 0.18);
            extShape.closePath();
            const extGeom = new THREE.ExtrudeGeometry(extShape, { depth: 0.11, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
            extGeom.translate(0, 0, 0.30);
            extGrp.add(new THREE.Mesh(extGeom, darkSteelMat));
            boltGrp.add(extGrp);

            // 3b. Authentic Numrich #990030 M95M 8x57 Smooth Hollow Cylindrical Bolt Body + Top Guide Rib + Integral Straight 90° Handle
            // Hollow #990030 cylindrical bolt sleeve (0.365" OD / 0.275" ID bore) so helical stem & firing pin telescope inside
            const boltSleeve = new THREE.Mesh(makeHollowRingGeometry(0.365, 0.275, 4.20), boltSteelMat);
            boltSleeve.position.set(-4.14, 0.0, 0);
            boltGrp.add(boltSleeve);
            // Twin top longitudinal bolt-body flutes (1000029739.jpg & 1000029740.jpg)
            [-0.14, 0.14].forEach(zFlute => {
              const flute = new THREE.Mesh(new THREE.BoxGeometry(3.40, 0.04, 0.065), darkSteelMat);
              flute.position.set(-3.92, 0.35, zFlute);
              boltGrp.add(flute);
            });
            // Key 2 (#990030, p.1): front-right retaining/vent bore + rear collar index notch
            const frontVent = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 12), darkSteelMat);
            frontVent.rotation.x = Math.PI / 2;
            frontVent.position.set(-2.22, 0.04, 0.35);
            boltGrp.add(frontVent);
            const collarSlot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.22), darkSteelMat);
            collarSlot.position.set(-6.18, 0.28, 0);
            boltGrp.add(collarSlot);
            // Twin full-length flat-sided longitudinal guide rails + twin front rectangular guide lugs (matches 1000029666.jpg & 1000029668.jpg)
            [-0.36, 0.36].forEach(zRail => {
              const sideRail = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.14, 0.10), boltSteelMat);
              sideRail.position.set(-3.95, 0.0, zRail);
              boltGrp.add(sideRail);
              const frontLug = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.14), boltSteelMat);
              frontLug.position.set(-2.55, 0.0, zRail * 1.05);
              boltGrp.add(frontLug);
            });
            const topGuideRib = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.08, 0.15), boltSteelMat);
            topGuideRib.position.set(-3.98, 0.355, 0);
            boltGrp.add(topGuideRib);
            // Forged Rear Bolt-Handle Collar Ring wrapping #990030 just behind rearBridge (-5.85")
            const handleCollar = new THREE.Mesh(makeHollowRingGeometry(0.41, 0.275, 0.34), boltSteelMat);
            handleCollar.position.set(-6.06, 0.0, 0);
            boltGrp.add(handleCollar);
            // Integral Straight 90° Perpendicular Handle forged flush from collar + tapered stem + spherical ball knob
            const handleRoot = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.215, 0.36, 18), boltSteelMat);
            handleRoot.rotation.x = Math.PI / 2;
            handleRoot.position.set(-6.06, 0.0, 0.52);
            boltGrp.add(handleRoot);
            const boltStem = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.155, 1.18, 18), boltSteelMat);
            boltStem.rotation.x = Math.PI / 2;
            boltStem.position.set(-6.06, 0.0, 1.22);
            boltGrp.add(boltStem);
            const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 24), boltSteelMat);
            boltKnob.position.set(-6.06, 0.0, 1.96);
            boltGrp.add(boltKnob);

            // 3c. Authentic Numrich #507420 Stepped Firing Pin (Conical Striker Tip + Forward Spring-Stop Flange + Threaded Rear) & #507430 32-Coil Spring
            const pinGrp = new THREE.Group();
            pinGrp.position.x = -ex * 1.9;
            const firingPin = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 5.15, 14), springSteelMat);
            firingPin.rotation.z = Math.PI / 2;
            firingPin.position.set(-4.15, 0.0, 0);
            pinGrp.add(firingPin);
            const strikerTip = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.42, 14), boltSteelMat);
            strikerTip.rotation.z = -Math.PI / 2;
            strikerTip.position.set(-1.38, 0.0, 0);
            pinGrp.add(strikerTip);
            const pinFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.14, 16), boltSteelMat);
            pinFlange.rotation.z = Math.PI / 2;
            pinFlange.position.set(-1.72, 0.0, 0);
            pinGrp.add(pinFlange);
            if (isAssemblyView && ex > 0.05) {
              const mainHelix = new THREE.Mesh(makeHelixGeometry(0.165, -0.115, 29, 0.024, 'x'), springSteelMat);
              mainHelix.position.set(-1.86, 0.0, 0);
              pinGrp.add(mainHelix);
            }
            boltGrp.add(pinGrp);

            // 3e. Numrich #507440 Firing Pin Retaining Nut, #507450 Late-Type Cocking Piece (Round Checkered Knob + Long Sear Catch) & #507460 Ribbed Safety
            const cockingGrp = new THREE.Group();
            cockingGrp.position.x = -ex * 1.1 - unlockT * 0.24; // Cocking piece cams rearward on straight-pull unlock

            // #507440 Stepped Circular Firing Pin Retaining Nut w/ Radial Wedge Cutout Notch (M95M parts.pdf p.7)
            const nutShape = new THREE.Shape();
            nutShape.absarc(0, 0, 0.31, 0.42, Math.PI * 2 - 0.12, false);
            nutShape.lineTo(0.11, -0.02);
            nutShape.lineTo(0.14, 0.12);
            nutShape.closePath();
            const nutGeom = new THREE.ExtrudeGeometry(nutShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
            nutGeom.rotateY(Math.PI / 2);
            const retNut = new THREE.Mesh(nutGeom, darkSteelMat);
            retNut.position.set(-6.40, 0.0, 0);
            cockingGrp.add(retNut);
            const nutBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.12, 18), boltSteelMat);
            nutBoss.rotation.z = Math.PI / 2;
            nutBoss.position.set(-6.26, 0.0, 0);
            cockingGrp.add(nutBoss);

            // #507450 Cocking Piece Cylindrical Sleeve + Sear-Catch Lug + Swept Checkered Thumb Tab (matches 480721 & steyr M95M.jpeg)
            const strikerTail = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.21, 0.86, 18), boltSteelMat);
            strikerTail.rotation.z = Math.PI / 2;
            strikerTail.position.set(-6.74, 0.0, 0);
            cockingGrp.add(strikerTail);
            const searCatch = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.18), darkSteelMat);
            searCatch.position.set(-6.76, -0.22, 0);
            cockingGrp.add(searCatch);
            // Swept, rearward-angled teardrop checkered thumb paddle (NOT a sideways wheel)
            const paddleShape = new THREE.Shape();
            paddleShape.moveTo(-6.86, 0.08);
            paddleShape.quadraticCurveTo(-6.94, 0.36, -7.10, 0.48);
            paddleShape.quadraticCurveTo(-7.28, 0.50, -7.24, 0.28);
            paddleShape.quadraticCurveTo(-7.18, 0.08, -7.06, -0.02);
            paddleShape.lineTo(-6.86, 0.02);
            paddleShape.closePath();
            const paddleGeom = new THREE.ExtrudeGeometry(paddleShape, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 3 });
            paddleGeom.translate(0, 0, -0.13);
            cockingGrp.add(new THREE.Mesh(paddleGeom, knurledSteelMat));

            // Key 9 (#507460): Compact Upright Horizontally-Serrated Left-Side Safety tucked behind rearBridge (480721)
            const safBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.38, 16), boltSteelMat);
            safBody.position.set(-6.22, 0.16, -0.34);
            cockingGrp.add(safBody);
            for (let ri = 0; ri < 6; ri++) {
              const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.028, 16), darkSteelMat);
              rib.position.set(-6.22, 0.04 + ri * 0.052, -0.34);
              cockingGrp.add(rib);
            }
            const safEar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.20), boltSteelMat);
            safEar.position.set(-6.22, -0.02, -0.28);
            cockingGrp.add(safEar);
            const safScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.24, 12), darkSteelMat);
            safScrew.rotation.x = Math.PI / 2;
            safScrew.position.set(-6.22, -0.02, -0.35);
            cockingGrp.add(safScrew);
            boltGrp.add(cockingGrp);

            tagPartGroup(boltGrp, 'M95M Straight-Pull Bolt (#990030 / #507410)', 'Hollow body, helical-stem 8x57 bolt head, #507450 cocking piece & #507460 safety');
            rifleGroup.add(boltGrp);
          }

          // 4. AUTHENTIC STEYR M95 TRIGGER, SEAR, BOLT-STOP, EJECTOR & LEAF SPRING MECHANISM
          if (!isAssemblyView || state.partVis.triggerGroup) {
            const trigGrp = new THREE.Group();
            trigGrp.position.y = -ex * 1.45;

            // Authentic Numrich #508010 Compact Triangular/L-Shaped Sear Block + #532380 Domed Sear Retaining Pin
            const searShape = new THREE.Shape();
            searShape.moveTo(-5.65, -0.82); // Lower pivot eye
            searShape.lineTo(-5.88, -0.34); // Broad sloped upper sear nose
            searShape.lineTo(-6.34, -0.44); // Top sear ramp
            searShape.lineTo(-6.22, -0.72); // Rear stop notch
            searShape.lineTo(-6.44, -0.86); // Rear stop spur
            searShape.lineTo(-5.82, -0.98);
            searShape.closePath();
            const searGeom = new THREE.ExtrudeGeometry(searShape, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
            searGeom.translate(0, 0, -0.13);
            const searMesh = new THREE.Mesh(searGeom, darkSteelMat);
            searMesh.rotation.z = Math.sin(cyc * Math.PI) * 0.12;
            trigGrp.add(searMesh);

            // #532380 Domed-Head Sear Retaining Pin
            const searPin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.74, 14), springSteelMat);
            searPin.rotation.x = Math.PI / 2;
            searPin.position.set(-5.76, -0.86, 0);
            trigGrp.add(searPin);
            // #508040 10-Coil Helical Sear Spring & #508060 Ejector Pin (M95M parts.pdf p.45-47)
            const searCoil508040 = new THREE.Mesh(makeHelicalSpringGeometry(0.085, 0.018, 0.56, 10), springSteelMat);
            searCoil508040.position.set(-6.18, -0.84, 0);
            searCoil508040.rotation.z = 0.24;
            trigGrp.add(searCoil508040);
            const ejPin508060 = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.62, 12), boltSteelMat);
            ejPin508060.rotation.x = Math.PI / 2;
            ejPin508060.position.set(-5.48, -0.62, 0);
            trigGrp.add(ejPin508060);

            // Authentic Numrich #532420 Sear & Ejector Housing (matches 1000029691.jpg & 1000029693.jpg)
            const hShape = new THREE.Shape();
            hShape.moveTo(-4.72, -0.58); // Forward tapered nose
            hShape.lineTo(-5.38, -0.44);
            hShape.lineTo(-5.58, -0.58);
            hShape.lineTo(-6.22, -0.42); // Rear ejector spur seat
            hShape.lineTo(-6.68, -0.84);
            hShape.lineTo(-5.68, -1.02);
            hShape.lineTo(-4.72, -0.78);
            hShape.closePath();
            const hGeom = new THREE.ExtrudeGeometry(hShape, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
            hGeom.translate(0, 0, -0.17);
            trigGrp.add(new THREE.Mesh(hGeom, castHousingMat));

            // Duplicate #508040 sear spring removed in v97 (single searCoil508040 above)

            // Authentic Numrich #507990 Z-Shaped Steyr M95M Trigger (verified against B4C9494D6FED55AA.jpeg & 1000029676.jpg):
            // Horizontal top sear-actuating arm extending forward (+X), 45° diagonal strut sloping DOWN & FORWARD (+X),
            // and curved finger bow sweeping DOWN & REARWARD (-X) with concave pull face facing FORWARD (+X muzzle).
            const trigShape = new THREE.Shape();
            trigShape.moveTo(-6.22, -0.96); // Rear pivot boss
            trigShape.lineTo(-5.08, -0.96); // Horizontal top sear-actuating arm extending forward
            trigShape.lineTo(-5.08, -1.08);
            trigShape.lineTo(-5.94, -1.10);
            trigShape.lineTo(-5.36, -1.68); // 45-degree diagonal strut sloping DOWN & FORWARD (+X)
            trigShape.quadraticCurveTo(-5.68, -1.98, -5.50, -2.36); // Concave forward-facing finger bow
            trigShape.lineTo(-5.66, -2.38);
            trigShape.quadraticCurveTo(-5.88, -1.96, -5.58, -1.68);
            trigShape.lineTo(-6.22, -1.10);
            trigShape.closePath();
            const trigGeom = new THREE.ExtrudeGeometry(trigShape, { depth: 0.105, curveSegments: 36, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 4 });
            trigGeom.translate(0, 0, -0.0525);
            trigGrp.add(new THREE.Mesh(trigGeom, boltSteelMat));

            const trigPin = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.56, 12), springSteelMat);
            trigPin.rotation.x = Math.PI / 2;
            trigPin.position.set(-6.08, -1.03, 0);
            trigGrp.add(trigPin);

            tagPartGroup(trigGrp, 'M95M Z-Trigger (#507990) & Sear Housing (#532420)', 'Forward-facing Z-trigger, #508010 sear & #508040 coil spring');
            rifleGroup.add(trigGrp);
          }

          // 5. LOWER RECEIVER: PHOTO-CALIBRATED WATERTIGHT M95M MAGAZINE HOUSING + INTEGRAL TRIGGER GUARD + ROUNDED TANGS
          // Matches m95 underside.jpg & M95M Magazine.jpg: continuous wrapped steel spine, flush rounded front/rear tangs, slotted belly screw
          if (!isAssemblyView || state.partVis.lowerMag) {
            const lowerGrp = new THREE.Group();
            lowerGrp.position.y = -ex * 3.1;

            const yMagF = -1.52;
            const yMagR = -1.56;
            const yTgR = -1.60;
            const magDropF = yMagF - 0.80;
            const magDropR = yMagR - 0.88;
            const halfW = 0.365; // 0.73" overall magazine housing width

            // 5a. Flush Rounded-Tip Front Mounting Tang (replaces boxy brick; matches m95 underside.jpg)
            const fTangShape = new THREE.Shape();
            fTangShape.moveTo(-1.12, -0.34);
            fTangShape.lineTo(-0.62, -0.30);
            fTangShape.absarc(-0.62, 0, 0.30, -Math.PI / 2, Math.PI / 2, false);
            fTangShape.lineTo(-1.12, 0.34);
            fTangShape.closePath();
            const fTangGeom = new THREE.ExtrudeGeometry(fTangShape, { depth: 0.10, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.014, bevelSegments: 2 });
            fTangGeom.rotateX(Math.PI / 2);
            const frontTangMesh = new THREE.Mesh(fTangGeom, metalMat);
            frontTangMesh.position.set(0, yMagF + 0.02, 0);
            lowerGrp.add(frontTangMesh);
            // Flush slotted front action screw head on front mounting tang
            const fScrHead = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.04, 18), boltSteelMat);
            fScrHead.position.set(frontScrewX, yMagF - 0.095, 0);
            lowerGrp.add(fScrHead);
            const fScrSlot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.032), recessSlotMat);
            fScrSlot.position.set(frontScrewX, yMagF - 0.11, 0);
            lowerGrp.add(fScrSlot);

            // 5b. Exact Shared Outer Profile Path for Both Sidewalls AND Continuous Watertight Bottom/Front/Rear Spine
            const magPath = new THREE.CurvePath();
            magPath.add(new THREE.CubicBezierCurve(
              new THREE.Vector2(-1.02, yMagF),
              new THREE.Vector2(-1.22, yMagF - 0.54),
              new THREE.Vector2(-1.52, magDropF + 0.04),
              new THREE.Vector2(-1.98, magDropF)
            ));
            magPath.add(new THREE.LineCurve(
              new THREE.Vector2(-1.98, magDropF),
              new THREE.Vector2(-4.06, magDropR)
            ));
            magPath.add(new THREE.CubicBezierCurve(
              new THREE.Vector2(-4.06, magDropR),
              new THREE.Vector2(-4.46, magDropR + 0.04),
              new THREE.Vector2(-4.62, yMagR - 0.42),
              new THREE.Vector2(-4.76, yMagR - 0.16)
            ));
            const outerPts = magPath.getPoints(44);

            // Left & Right Sheet-Steel Magazine Sidewalls
            const magWallShape = new THREE.Shape();
            magWallShape.moveTo(outerPts[0].x, outerPts[0].y);
            for (let i = 1; i < outerPts.length; i++) magWallShape.lineTo(outerPts[i].x, outerPts[i].y);
            magWallShape.lineTo(-4.76, yMagR);
            magWallShape.lineTo(-1.02, yMagF);
            magWallShape.closePath();
            const wallGeom = new THREE.ExtrudeGeometry(magWallShape, { depth: 0.070, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.010, bevelSegments: 2 });
            [-halfW, halfW - 0.070].forEach(zWall => {
              const wMesh = new THREE.Mesh(wallGeom, metalMat);
              wMesh.position.z = zWall;
              lowerGrp.add(wMesh);
            });

            // Continuous Watertight Curved Steel Spine wrapping front nose -> belly -> rear waist (ZERO gaps/protrusions)
            const spineThick = 0.095;
            const innerPts = outerPts.map((pt, i) => {
              const prev = outerPts[Math.max(0, i - 1)];
              const next = outerPts[Math.min(outerPts.length - 1, i + 1)];
              const dx = next.x - prev.x;
              const dy = next.y - prev.y;
              const len = Math.hypot(dx, dy) || 1;
              return new THREE.Vector2(pt.x + (dy / len) * spineThick, pt.y + (-dx / len) * spineThick);
            });
            const spineShape = new THREE.Shape();
            spineShape.moveTo(outerPts[0].x, outerPts[0].y);
            for (let i = 1; i < outerPts.length; i++) spineShape.lineTo(outerPts[i].x, outerPts[i].y);
            for (let i = innerPts.length - 1; i >= 0; i--) spineShape.lineTo(innerPts[i].x, innerPts[i].y);
            spineShape.closePath();
            const spineGeom = new THREE.ExtrudeGeometry(spineShape, { depth: halfW * 2 - 0.01, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.010, bevelSegments: 2 });
            spineGeom.translate(0, 0, -(halfW - 0.005));
            lowerGrp.add(new THREE.Mesh(spineGeom, metalMat));

            // 5c. Slotted Follower-Spring Retaining Screw (#507980) on front-bottom belly (visible in m95 underside.jpg)
            const bellyScrewX = -2.36;
            const bellyScrewY = magDropF + ((bellyScrewX - (-1.98)) / (-4.06 - (-1.98))) * (magDropR - magDropF);
            const bScrHead = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.045, 16), boltSteelMat);
            bScrHead.position.set(bellyScrewX, bellyScrewY - 0.015, 0);
            lowerGrp.add(bScrHead);
            const bScrSlot = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.02, 0.028), recessSlotMat);
            bScrSlot.position.set(bellyScrewX, bellyScrewY - 0.032, 0);
            lowerGrp.add(bScrSlot);

            // Recessed M95M Closed-Bottom Floorplate Detail on rear half of belly (X = -2.72" to -3.96")
            const floorDetail = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.035, 0.50), darkSteelMat);
            floorDetail.position.set(-3.34, (magDropF + magDropR) * 0.5 - 0.035, 0);
            floorDetail.rotation.z = Math.atan2(magDropR - magDropF, -4.06 - (-1.98));
            lowerGrp.add(floorDetail);

            // 5d. Upper-Front & Upper-Rear Domed Slotted Magazine Cross-Pins (m95 underside.jpg & 480721)
            [
              { px: -1.34, py: yMagF - 0.16 },
              { px: -4.56, py: yMagR - 0.14 }
            ].forEach(({ px, py }) => {
              const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, halfW * 2 + 0.05, 16), boltSteelMat);
              pin.rotation.x = Math.PI / 2;
              pin.position.set(px, py, 0);
              lowerGrp.add(pin);
              [-1, 1].forEach(side => {
                const pSlot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.02), recessSlotMat);
                pSlot.position.set(px, py, side * (halfW + 0.026));
                lowerGrp.add(pSlot);
              });
            });

            // 5e. Real Slotted Flush Trigger Plate bridging mag housing (-4.68") to rear tang (-6.38")
            const tpY = (yMagR + yTgR) * 0.5 + 0.03;
            const tpShape = new THREE.Shape();
            tpShape.moveTo(-4.68, -0.24);
            tpShape.lineTo(-6.38, -0.24);
            tpShape.lineTo(-6.38,  0.24);
            tpShape.lineTo(-4.68,  0.24);
            tpShape.closePath();
            const tpHole = new THREE.Path();
            tpHole.moveTo(-5.16, -0.09);
            tpHole.lineTo(-5.96, -0.09);
            tpHole.lineTo(-5.96,  0.09);
            tpHole.lineTo(-5.16,  0.09);
            tpHole.closePath();
            tpShape.holes.push(tpHole);
            const tpGeom = new THREE.ExtrudeGeometry(tpShape, { depth: 0.09, bevelEnabled: false });
            tpGeom.rotateX(Math.PI / 2);
            const trigPlate = new THREE.Mesh(tpGeom, metalMat);
            trigPlate.position.set(0, tpY, 0);
            lowerGrp.add(trigPlate);

            // 5f. Seamless Integral Oval Trigger Guard Bow meeting the curved rear waist cleanly
            const tgTopY = (yMagR + yTgR) * 0.5;
            const tgBow = new THREE.Mesh(makeGuardBowGeom(-4.68, -6.36, tgTopY, tgTopY - 1.02, 0.46, 0.095), metalMat);
            lowerGrp.add(tgBow);

            // 5g. Flush Wrist-Conforming Rounded-Tip Rear Mounting Tang + Slotted Rear Action Screw
            const rTailX = -7.02;
            const stStrapFront = evaluateStation(-6.30);
            const stStrapRear = evaluateStation(rTailX);
            const strapY1 = Math.max(tgTopY, stStrapFront.yBot + 0.105);
            const strapY2 = stStrapRear.yBot + 0.115;
            const rtDx = rTailX - (-6.30);
            const rtDy = strapY2 - strapY1;
            const rtLen = Math.hypot(rtDx, rtDy);
            const rtAngle = Math.atan2(rtDy, rtDx) + Math.PI;
            const rTangGrp = new THREE.Group();
            rTangGrp.position.set(-6.30, strapY1, 0);
            rTangGrp.rotation.z = rtAngle;
            const rTangShape = new THREE.Shape();
            rTangShape.moveTo(0, -0.24);
            rTangShape.lineTo(-rtLen, -0.25);
            rTangShape.absarc(-rtLen, 0, 0.25, -Math.PI / 2, Math.PI / 2, true);
            rTangShape.lineTo(0, 0.24);
            rTangShape.closePath();
            const rTangGeom = new THREE.ExtrudeGeometry(rTangShape, { depth: 0.11, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.014, bevelSegments: 2 });
            rTangGeom.rotateX(Math.PI / 2);
            rTangGrp.add(new THREE.Mesh(rTangGeom, metalMat));
            const rScrHead = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.04, 18), boltSteelMat);
            rScrHead.position.set(-rtLen, -0.115, 0);
            rTangGrp.add(rScrHead);
            const rScrSlot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.032), recessSlotMat);
            rScrSlot.position.set(-rtLen, -0.13, 0);
            rTangGrp.add(rScrSlot);
            lowerGrp.add(rTangGrp);

            tagPartGroup(lowerGrp, 'M95M Solid-Bottom Mag Housing (#507670 / #507710)', 'Watertight wrapped 8x57 box, rounded tangs & integral trigger guard');
            rifleGroup.add(lowerGrp);
          }

          // 6. INTERNAL MAGAZINE FOLLOWER ARM, V-LEAF SPRING & YUGO 7.92x57mm SPACER BLOCK
          if (isAssemblyView && state.partVis.followerGroup) {
            const folGrp = new THREE.Group();
            folGrp.position.y = -ex * 1.95;

            // Authentic Numrich #1181480 8x57 Cartridge Follower Assembly (Ribbed Angled Lifter Arm + Ramped Top Platform + Rear Pivot Eye)
            const armShape = new THREE.Shape();
            armShape.moveTo(-1.72, -1.16);
            armShape.lineTo(-3.95, -2.02);
            armShape.lineTo(-3.82, -2.18);
            armShape.lineTo(-1.62, -1.32);
            armShape.closePath();
            const armGeom = new THREE.ExtrudeGeometry(armShape, { depth: 0.40, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
            armGeom.translate(0, 0, -0.20);
            folGrp.add(new THREE.Mesh(armGeom, darkSteelMat));
            // Ramped 8x57 Top Cartridge Platform (#1181480)
            const platShape = new THREE.Shape();
            platShape.moveTo(-1.55, -1.12);
            platShape.quadraticCurveTo(-2.65, -1.04, -3.95, -1.14);
            platShape.lineTo(-3.95, -1.24);
            platShape.quadraticCurveTo(-2.65, -1.16, -1.55, -1.22);
            platShape.closePath();
            const platGeom = new THREE.ExtrudeGeometry(platShape, { depth: 0.52, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
            platGeom.translate(0, 0, -0.26);
            folGrp.add(new THREE.Mesh(platGeom, boltSteelMat));

            // #507910 Arched Flat Leaf Spring Follower Assembly + #507940 U-Channel Magazine Housing Filler Block
            const archPts = [
              new THREE.Vector3(-1.85, -2.08, 0),
              new THREE.Vector3(-2.75, -1.88, 0),
              new THREE.Vector3(-3.65, -2.02, 0)
            ];
            folGrp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 16, 0.055, 8, false), springSteelMat));
            // Key 22 (#507940, p.39) U-Channel Magazine Housing Filler + Key 23 (#507960) Retaining Pin + Key 24 (#507980) Screw
            const fillerFloor = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.12, 0.56), darkSteelMat);
            fillerFloor.position.set(-2.90, -2.26, 0);
            folGrp.add(fillerFloor);
            [-0.24, 0.24].forEach(zWall => {
              const fWall = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.26, 0.08), darkSteelMat);
              fWall.position.set(-2.90, -2.14, zWall);
              folGrp.add(fWall);
            });
            const fillerPivotEar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.52), castHousingMat);
            fillerPivotEar.position.set(-4.04, -2.10, 0);
            folGrp.add(fillerPivotEar);
            const retPin507960 = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.78, 12), boltSteelMat);
            retPin507960.rotation.x = Math.PI / 2;
            retPin507960.position.set(-4.04, -2.10, 0);
            folGrp.add(retPin507960);
            const leafScrew507980 = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 14), darkSteelMat);
            leafScrew507980.position.set(-1.92, -2.28, 0);
            folGrp.add(leafScrew507980);

            // #507590 8x57 Magazine Catch Lever tucked cleanly inside rear mag housing (zero lower protrusion)
            const magCatchGrp = new THREE.Group();
            magCatchGrp.position.set(-4.38, -1.58, 0);
            magCatchGrp.rotation.z = -0.22;
            const magCatchBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.86, 0.26), darkSteelMat);
            magCatchGrp.add(magCatchBody);
            const catchLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.64, 0.22), springSteelMat);
            catchLeaf.position.set(0.10, 0.06, 0);
            catchLeaf.rotation.z = -0.10;
            magCatchGrp.add(catchLeaf);
            const catchScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.10, 12), boltSteelMat);
            catchScrew.rotation.z = Math.PI / 2;
            catchScrew.position.set(0.12, 0.32, 0);
            magCatchGrp.add(catchScrew);
            const thumbPad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.28), boltSteelMat);
            thumbPad.position.set(-0.08, -0.34, 0);
            magCatchGrp.add(thumbPad);
            folGrp.add(magCatchGrp);

            // Authentic Yugoslav M95M Hollow 3-Sided Sheet-Metal 7.92x57mm Permanent Clip/Feed-Lip Liner (M95M Magazine.jpg)
            const linerSideShape = new THREE.Shape();
            linerSideShape.moveTo(-3.45, -0.62);
            linerSideShape.lineTo(-4.18, -0.62);
            linerSideShape.lineTo(-4.42, -2.08);
            linerSideShape.lineTo(-3.78, -2.08);
            linerSideShape.closePath();
            const linerWallGeom = new THREE.ExtrudeGeometry(linerSideShape, { depth: 0.045, bevelEnabled: false });
            [-0.28, 0.235].forEach(zW => {
              const lw = new THREE.Mesh(linerWallGeom, boltSteelMat);
              lw.position.z = zW;
              folGrp.add(lw);
            });
            // Rear spine connecting the two hollow liner sidewalls
            const linerSpine = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.48, 0.56), boltSteelMat);
            linerSpine.position.set(-4.30, -1.35, 0);
            linerSpine.rotation.z = -0.16;
            folGrp.add(linerSpine);
            // 3 embossed cartridge-guide dimples on each outer side wall (M95M Magazine.jpg)
            [-0.29, 0.29].forEach(zSide => {
              [[-3.68, -0.92], [-4.04, -0.92], [-4.16, -1.56]].forEach(([dx, dy]) => {
                const dimple = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), boltSteelMat);
                dimple.scale.set(1.0, 1.2, 0.45);
                dimple.position.set(dx, dy, zSide);
                folGrp.add(dimple);
              });
            });

            tagPartGroup(folGrp, '8x57 Follower (#1181480) & M95M Clip Liner', 'Ribbed lifter arm, #507910 leaf spring, #507590 catch & 7.92mm liner');
            rifleGroup.add(folGrp);
          }

          // Helper: Precision Split-Head Slotted Gunsmithing Screw (True Recessed Drive Slot + Continuous Helical Thread)
          const addSlottedScrew = (parent, x, yTop, yBot, shaftR = 0.105, headR = 0.20, headAtBottom = true) => {
            const len = Math.max(0.25, Math.abs(yTop - yBot));
            const midY = (yTop + yBot) * 0.5;
            const shaft = new THREE.Mesh(new THREE.CylinderGeometry(shaftR, shaftR, len, 16), boltSteelMat);
            shaft.position.set(x, midY, 0);
            parent.add(shaft);

            // Continuous helical engagement thread
            const turns = Math.min(8, Math.max(3, Math.floor(len * 4)));
            const threadYStart = headAtBottom ? (yTop - turns * 0.065) : yBot + 0.04;
            const thHelix = new THREE.Mesh(makeHelixGeometry(shaftR * 1.02, 0.065, turns, 0.016, 'y'), darkSteelMat);
            thHelix.position.set(x, threadYStart, 0);
            parent.add(thHelix);

            // Split-head cheese/countersunk cap with real recessed drive slot
            const hy = headAtBottom ? yBot - 0.06 : yTop + 0.06;
            const baseHead = new THREE.Mesh(new THREE.CylinderGeometry(headR, headR * 0.92, 0.075, 18), boltSteelMat);
            baseHead.position.set(x, headAtBottom ? hy + 0.025 : hy - 0.025, 0);
            parent.add(baseHead);
            const slotFloor = new THREE.Mesh(new THREE.BoxGeometry(headR * 1.85, 0.02, 0.045), recessSlotMat);
            slotFloor.position.set(x, headAtBottom ? hy - 0.015 : hy + 0.015, 0);
            parent.add(slotFloor);
            [-1, 1].forEach(zSide => {
              const halfCyl = new THREE.Mesh(
                new THREE.CylinderGeometry(headR, headR, 0.06, 14, 1, false, zSide > 0 ? 0.16 : Math.PI + 0.16, Math.PI - 0.32),
                boltSteelMat
              );
              halfCyl.position.set(x, headAtBottom ? hy - 0.035 : hy + 0.035, 0);
              parent.add(halfCyl);
            });
          };

          // 7. ALL M95M SCREWS, BOLTS, PINS & 3/8" BEDDING PILLARS
          if ((isAssemblyView && state.partVis.hardware) || state.xrayMode) {
            const hwGrp = new THREE.Group();
            hwGrp.position.y = -ex * 3.85;

            // Front Action Screw & 3/8" Pillar seated flush under recoil lug bedding shelf (-0.80")
            const fTopY = -0.80;
            const fBotY = -1.56;
            const fLen = Math.max(0.55, fTopY - fBotY);
            const fPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.1875, 0.1875, fLen, 18), brassPillarMat);
            fPillar.position.set(frontScrewX, (fTopY + fBotY) * 0.5, 0);
            hwGrp.add(fPillar);
            addSlottedScrew(hwGrp, frontScrewX, fTopY + 0.14, fBotY - 0.04, 0.105, 0.21, true);

            // Rear Action / Tang Screw & 3/8" Pillar seated strictly flush beneath upper tang underside (-0.43")
            const rTopY = -0.43;
            const rBotY = lowerTangY2 + 0.02;
            const rLen = Math.max(0.72, rTopY - rBotY);
            const rPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.1875, 0.1875, rLen, 18), brassPillarMat);
            rPillar.position.set(-7.22, (rTopY + rBotY) * 0.5, 0);
            hwGrp.add(rPillar);
            addSlottedScrew(hwGrp, -7.22, rTopY + 0.12, rBotY + 0.06, 0.105, 0.21, true);

            // Transverse Recoil Crossbolt bearing behind recoil lug spur (X = -1.36", Y = -1.04", clear of front pillar)
            const crossShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 1.76, 16), boltSteelMat);
            crossShaft.rotation.x = Math.PI / 2;
            crossShaft.position.set(-1.36, -1.04, 0);
            hwGrp.add(crossShaft);
            [-0.90, 0.90].forEach(zNut => {
              const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.10, 18), darkSteelMat);
              nut.rotation.x = Math.PI / 2;
              nut.position.set(-1.36, -1.04, zNut);
              hwGrp.add(nut);
            });

            // Twin Numrich #507780 Magazine Housing Cross-Screws (Key 18 — front-lower & rear-upper corners per 1000029676.jpg)
            [[-1.68, -1.96], [-4.68, -1.78]].forEach(([cx, cy]) => {
              const cScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.88, 14), boltSteelMat);
              cScrew.rotation.x = Math.PI / 2;
              cScrew.position.set(cx, cy, 0);
              hwGrp.add(cScrew);
              const cHead = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16), darkSteelMat);
              cHead.rotation.x = Math.PI / 2;
              cHead.position.set(cx, cy, 0.44);
              hwGrp.add(cHead);
            });

            tagPartGroup(hwGrp, 'M95M Action Screws & 3/8" Pillars', 'Split-head #507740/#507790 action screws, #507780 cross-screws & crossbolt');
            rifleGroup.add(hwGrp);
          }

}
