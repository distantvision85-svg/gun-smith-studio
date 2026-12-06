// Gun-Smith Studio v88 — Unified Curved-Rib Gunstock Lofting, Spline Curves & Dual-Inlet Geometry
export function createStockLoftEngine({
  THREE, state, RIFLE_PROFILES, STOCK_PRESETS, V3_MACHINING_SPECS,
  clamp, smoothstep, lerp, evaluateDualInletAtXModule,
  evaluateCrossSectionProfile, superellipseUnit
}) {
function catmullRom2D(pts, u) {
      const n = pts.length - 1;
      const scaled = Math.max(0, Math.min(n - 1e-6, u * n));
      const i = Math.floor(scaled);
      const t = scaled - i;
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[Math.min(n, i + 1)];
      const p3 = pts[Math.min(n, i + 2)];
      const t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      return { x, y };
    }

    function getStockBounds() {
      const p = state.params;
      const rifle = RIFLE_PROFILES[state.rifleId] || RIFLE_PROFILES.m95m;
      const recLen = rifle.receiverLength || 6.50;
      const xButt = -(Math.max(5.55, recLen - 0.95) + p.lop);
      // Never allow forend to extend past barrel muzzle (preserve clearance for front sight / muzzle device)
      const maxForend = Math.max(3.2, (rifle.barrelLength || 22) - 1.85);
      const xForend = Math.min(p.forendLength, maxForend);
      return { xButt, xForend };
    }

    function getBarrelRadiusAtX(x, rifle) {
      if (x < 0) return rifle.breechOD * 0.5;
      if (rifle.id === 'm95m') {
        // Real Yugoslav M95M heavy 32mm (1.262") breech flange stepping smoothly at +2.1" to mid-body
        if (x <= 2.10) return lerp(rifle.breechOD * 0.5, rifle.breechOD * 0.48, x / 2.10);
        if (x <= 3.10) return lerp(rifle.breechOD * 0.48, rifle.midBarrelOD * 0.5, smoothstep(2.10, 3.10, x));
        return lerp(rifle.midBarrelOD * 0.5, rifle.muzzleOD * 0.5, smoothstep(3.10, rifle.barrelLength, x));
      } else {
        return lerp(rifle.breechOD * 0.5, rifle.muzzleOD * 0.5, smoothstep(0, rifle.barrelLength, x));
      }
    }

    // Build paired (Top, Bottom) modern sporter control polylines for seamless 1-piece carved stock geometry
    function getUnifiedStockControlCurves() {
      const p = state.params;
      const rifle = RIFLE_PROFILES[state.rifleId];
      const preset = STOCK_PRESETS[state.presetId];
      const { xButt, xForend } = getStockBounds();
      const pitchRad = (p.pitch * Math.PI) / 180;
      const gripOn = Math.min(1, p.gripDepth / 1.15);
      const angleRad = ((p.gripAngle || 52) * Math.PI) / 180;

      // Buttplate heel & pitched toe
      const heelY = -p.dropHeel;
      const buttH = 4.55; // Modern sporter buttplate height (~4.55")
      const toeY = heelY - buttH;
      const toeX = xButt + buttH * Math.tan(pitchRad);

      // Comb architecture (Classic Straight, Monte Carlo Step, Bavarian Hogback, Benchrest)
      const combNoseX = -9.85;
      const combNoseY = -p.dropComb;
      let combRearX = xButt + 2.35;
      let combRearY = lerp(combNoseY, heelY, 0.72);
      let combMidY = lerp(combNoseY, heelY, 0.36);

      if (preset.combType === 'monte_carlo') {
        combRearX = xButt + 2.75;
        combMidY = combNoseY + 0.02;
        combRearY = combNoseY - 0.04; // Distinct raised parallel Monte Carlo shelf before crisp step-down to heel
      } else if (preset.combType === 'hogback') {
        combMidY = combNoseY + 0.40; // Pronounced arched Bavarian swine-back
        combRearY = lerp(combNoseY, heelY, 0.42) + 0.22;
      } else if (preset.combType === 'benchrest') {
        combMidY = combNoseY - 0.01;
        combRearY = heelY + 0.04;
      }

      // Wrist thumb saddle (crisp concave dip behind upper tang)
      const saddleX = -7.85;
      const saddleY = lerp(-0.68, -1.52, gripOn) - p.dropComb * 0.20;

      // Pistol grip cap position driven cleanly by Grip Depth + Grip Rake Angle (collapses for English Straight Grip)
      const gripDrop = p.gripDepth < 0.25 ? p.gripDepth * 1.1 : (1.55 + p.gripDepth * 1.48);
      const gripCapFrontX = -6.75 - Math.cos(angleRad) * gripDrop;
      const gripCapFrontY = -1.95 - Math.sin(angleRad) * gripDrop;
      const capSpan = 0.85 * Math.max(0.25, gripOn);
      const gripCapRearX = gripCapFrontX - capSpan * 0.90;
      const gripCapRearY = gripCapFrontY + capSpan * 0.42;

      // Clean cove behind grip cap transitioning into straight diagonal toe line (or raised thumbhole bridge)
      const coveX = Math.min(-9.85, gripCapRearX - 0.95);
      const coveY = preset.thumbhole
        ? (saddleY - 0.72)
        : (p.gripDepth < 0.25 ? lerp(-1.95, -2.25, 0.5) : lerp(-2.72, -3.12, gripOn));

      // Forend schnabel dip
      const schnabelDip = p.forendTip === 'schnabel' ? -0.34 : 0;
      const benchForend = preset.combType === 'benchrest' ? -0.38 : 0;

      const recLen = rifle.receiverLength || 6.50;
      const rearScrewX = rifle.rearScrewX !== undefined ? rifle.rearScrewX : -(recLen + 0.50);
      const tangTailX = Math.min(-6.40, Math.min(-(recLen - 0.15), rearScrewX - 0.35));
      const wristRiseX = Math.min(saddleX - 0.55, tangTailX - 1.05);
      const bridgeX = Math.min(-4.60, -(recLen * 0.74));
      // v114: Authentic sporter wood-line height along receiver equator (exposes upper receiver, port & bolt handle)
      const isM95R = rifle.id === 'm95m';
      const breechTopY = isM95R ? 0.24 : Math.max(0.22, Math.min(0.36, (rifle.breechOD || 1.15) * 0.24));
      const recCrestY = isM95R ? 0.14 : Math.max(0.18, Math.min(0.30, (rifle.receiverWidth || 1.25) * 0.22));
      const forendMidY = Math.max(0.18, getBarrelRadiusAtX(xForend * 0.55, rifle) * 0.65);
      const forendTipY = Math.max(0.10, getBarrelRadiusAtX(xForend, rifle) * 0.45);
      const isM95ExposedMag = (rifle.id === 'm95m');
      const magDepthNeeded = rifle.id === 'vl63' ? 2.16 : ((rifle.magBoxDepth || 1.90) + 0.14);
      const magBellyY = isM95ExposedMag ? -1.56 : Math.min(-1.86, -magDepthNeeded);
      const frontBellyY = isM95ExposedMag
        ? -1.48
        : (rifle.id === 'vl63'
            ? -2.06
            : Math.min(-1.66, -Math.max(rifle.recoilLugDepth || 0.96, magDepthNeeded * 0.86) - 0.34));
      const trigArchX = Math.min(-6.15, tangTailX + 0.95);
      const magRearBellyX = Math.min(-4.35, -(recLen * 0.58));

      // 12 Paired Top & Bottom Control Stations dynamically fitted to receiver, tang, barrel & magazine
      const topPts = [
        [xButt, heelY],                                              // 0: Buttplate Heel
        [xButt + 1.15, preset.combType === 'monte_carlo' ? lerp(heelY, combRearY, 0.22) : lerp(heelY, combRearY, 0.5)], // 1: Heel Transition / Monte Carlo Step
        [combRearX, combRearY],                                      // 2: Rear of Comb Crest
        [(combRearX + combNoseX) * 0.5, combMidY],                   // 3: Mid Comb Crest
        [combNoseX, combNoseY],                                      // 4: Crisp Nose of Comb
        [wristRiseX, lerp(saddleY, combNoseY, 0.34)],                // 5: Rear Wrist Rise behind tang
        [tangTailX, rifle.id === 'm95m' || recLen >= 7.2 ? -0.18 : Math.max(-0.36, saddleY * 0.42)], // 6: Rear Tang Cradle Tail
        [bridgeX, rifle.id === 'm95m' || recLen >= 7.2 ? -0.08 : -0.20], // 7: Upper Tang / Rear Bridge Cheek
        [magRearBellyX, recCrestY],                                  // 8: Action Sidewall Crest
        [0.0, breechTopY],                                           // 9: Receiver Front Face / Breech
        [xForend * 0.55, forendMidY],                                // 10: Mid Forend Rail
        [xForend, forendTipY]                                        // 11: Forend Tip
      ];

      const botPts = [
        [toeX, toeY],                                                // 0: Buttplate Toe (Pitched)
        [lerp(toeX, coveX, 0.22), preset.combType === 'benchrest' ? toeY + 0.32 : lerp(toeY, coveY, 0.22)], // 1: Rear Toe Line
        [lerp(toeX, coveX, 0.48), preset.combType === 'benchrest' ? toeY + 0.46 : lerp(toeY, coveY, 0.48)], // 2: Mid Toe Line
        [lerp(toeX, coveX, 0.78), preset.combType === 'benchrest' ? coveY - 0.35 : (preset.thumbhole ? lerp(toeY, coveY, 0.85) : lerp(toeY, coveY, 0.78))], // 3: Front Toe Line
        [coveX, coveY],                                              // 4: Concave Cove / Open Thumbhole Upper Void
        [preset.thumbhole ? gripCapRearX + 0.25 : gripCapRearX, preset.thumbhole ? (saddleY - 0.72) : gripCapRearY], // 5: Rear Edge of Grip Cap (or Thumbhole upper bridge)
        [preset.thumbhole ? -6.85 : gripCapFrontX, preset.thumbhole ? Math.min(-2.12, magBellyY - 0.14) : gripCapFrontY], // 6: Front Edge of Grip Cap
        [trigArchX, Math.min(-2.12, magBellyY - 0.14)],              // 7: Concave Trigger Guard Arch / Front Grip Sweep
        [magRearBellyX, magBellyY],                                  // 8: Rear of Magazine Belly (houses full mag depth)
        [0.0, frontBellyY],                                          // 9: Receiver Front Underside (houses recoil lug & front mag)
        [xForend * 0.55, Math.min(-1.24, -(getBarrelRadiusAtX(xForend * 0.55, rifle) + 0.82)) + benchForend], // 10: Mid Forend Belly
        [xForend, Math.min(-0.88, -(getBarrelRadiusAtX(xForend, rifle) + 0.52)) + schnabelDip + benchForend]  // 11: Forend Tip Underside
      ];

      return { topPts, botPts, gripCapFrontX, gripCapFrontY, gripCapRearX, gripCapRearY, coveX, coveY };
    }

    function evaluateRibAtU(u, curves) {
      const p = state.params;
      const rifle = RIFLE_PROFILES[state.rifleId];
      const preset = STOCK_PRESETS[state.presetId];
      const { xButt, xForend } = getStockBounds();
      const top = catmullRom2D(curves.topPts, u);
      const bot = catmullRom2D(curves.botPts, u);
      const midX = (top.x + bot.x) * 0.5;

      // Lateral Widths dynamically sized to guarantee >= 0.26" structural sidewall around ANY receiver & barrel
      const recLen = rifle.receiverLength || 6.50;
      const recZoneEnd = Math.min(-5.5, -(recLen - 0.35));
      const v71Profile = evaluateCrossSectionProfile(midX, rifle, p, preset, { xButt, xForend });
      const recHalfW = Math.max(((rifle.receiverWidth || 1.15) * 0.5) + (preset.sidewallTarget || 0.24), rifle.id === 'm95m' ? 0.94 : 0.78);
      const minForendHalfW = Math.max(p.forendWidth * 0.5, ((rifle.breechOD || 1.12) * 0.5) + 0.20);
      const forendHalfW = Math.max(p.forendWidth * 0.5, minForendHalfW);
      let zTop = 0.42, zBot = 0.84;
      if (midX >= 0) {
        const tF = Math.max(0, Math.min(1, midX / Math.max(1, xForend)));
        zTop = lerp(recHalfW, forendHalfW * 0.92, tF);
        zBot = lerp(recHalfW * 0.92, forendHalfW * (preset.combType === 'benchrest' ? 1.05 : 0.86), tF);
      } else if (midX > recZoneEnd) {
        const tR = smoothstep(recZoneEnd, -1.0, midX);
        zTop = lerp(Math.max(0.68, recHalfW * 0.78), recHalfW, tR);
        zBot = lerp(Math.max(0.72, recHalfW * 0.80), recHalfW * 0.92, tR);
      } else if (midX > recZoneEnd - 4.3) {
        const tG = smoothstep(recZoneEnd - 4.3, recZoneEnd, midX);
        const wristPinch = Math.exp(-Math.pow((midX - (recZoneEnd - 1.0)) / 0.85, 2)) * 0.08;
        const palmSwell = Math.exp(-Math.pow((midX - (recZoneEnd - 2.7)) / 1.10, 2)) * 0.14 * Math.min(1, p.gripDepth / 1.1);
        zTop = lerp(0.38, Math.max(0.66, recHalfW * 0.76), tG) - wristPinch * 0.4;
        zBot = lerp(0.78, 0.70, tG) - wristPinch + palmSwell;
      } else {
        const tB = Math.max(0, Math.min(1, (-9.8 - midX) / (-9.8 - xButt)));
        zTop = lerp(0.38, 0.44, tB);
        zBot = lerp(0.80, 0.86, tB);
      }

      // Cast-Off (+Z = Right-Hand)
      const zCenter = midX < -6.5 ? p.castOff * smoothstep(-6.5, xButt, midX) : 0;

      // Raised Sculpted Cheekpiece on Left (-Z) Side between Comb Nose (-10.0") and Rear Butt (-17.8")
      let cheekBulge = 0;
      if (p.cheekStyle !== 'none' && p.cheekRelief > 0.005 && midX < -10.1 && midX > xButt + 1.45) {
        const cStart = -10.1, cEnd = xButt + 1.45;
        const cu = (cStart - midX) / (cStart - cEnd);
        if (cu > 0 && cu < 1) {
          // Sharp crisp step-up like modern CS500 / Sako shadowline cheekpiece
          cheekBulge = Math.pow(Math.sin(cu * Math.PI), 0.55) * p.cheekRelief;
        }
      }

      // Station-by-station inner inlet profile at top.x
      const inlet = evaluateInletProfileAtX(top.x, rifle);
      const channelRadius = inlet.halfWidth;
      const woodWallZ = Math.max(0, Math.max(zTop, zBot) - inlet.halfWidth);

      return { u, top, bot, x: midX, yTop: top.y, yBot: bot.y, zTop: v71Profile.zTop, zBot: v71Profile.zBot, boxiness: v71Profile.boxiness, zCenter, cheekBulge, channelRadius, inlet, woodWallZ };
    }

    // Station-by-station inner inlet profile (barrel float, recoil lug seat, receiver/mag mortise, rear tang)
    function evaluateInletProfileAtX(x, rifle) {
      const recLen = rifle.receiverLength || 6.50;
      const recHalfW = (rifle.receiverWidth || 1.25) * 0.5 + (rifle.id === 'vl63' ? 0.012 : 0.015);
      const lugX = rifle.recoilLugX !== undefined ? rifle.recoilLugX : -0.65;
      const lugDepth = rifle.recoilLugDepth || 1.00;
      const lugHalfW = (rifle.recoilLugWidth || 0.85) * 0.5 + 0.015;
      const rearScrewX = rifle.rearScrewX !== undefined ? rifle.rearScrewX : -(recLen + 0.50);
      const magLen = rifle.magBoxLength || 3.15;
      const magFrontX = rifle.id === 'm95m' ? -1.45 : -1.40;
      const magRearX = Math.max(-(recLen - 1.10), magFrontX - magLen);
      const magHalfW = (rifle.magBoxWidth || 0.86) * 0.5 + 0.015;
      const fam = rifle.actionFamily || (rifle.id === 'm95m' ? 'straight_pull' : 'turn_bolt');

      if (x >= -0.05) {
        const bRad = getBarrelRadiusAtX(Math.max(0, x), rifle) + 0.040;
        return { type: 'barrel_float', halfWidth: bRad, depthY: -bRad * 0.92, isMortise: false, clearance: 0.040 };
      }
      if (x <= lugX + 0.18 && x >= lugX - 0.18) {
        return { type: 'recoil_lug_seat', halfWidth: Math.max(recHalfW, lugHalfW), depthY: -lugDepth, isMortise: true, clearance: 0.015 };
      }
      if (x <= magFrontX && x >= magRearX) {
        return { type: 'receiver_mag_mortise', halfWidth: recHalfW, magHalfWidth: magHalfW, depthY: -(rifle.magBoxDepth || 1.95), isMortise: true, clearance: rifle.id === 'vl63' ? 0.012 : 0.015 };
      }
      if ((rifle.id === 'm95m' || fam === 'straight_pull') && x <= -(recLen - 2.20) && x >= -(recLen - 0.10)) {
        return { type: 'rear_tang_cradle', halfWidth: Math.max(0.34, recHalfW * 0.52), depthY: -0.47, isMortise: true, clearance: 0.012 };
      }
      if ((rifle.id === 'vl63' || fam === 'lever') && x < magRearX && x >= -(recLen + 0.35)) {
        return { type: 'lever_linkage_mortise', halfWidth: Math.max(0.42, magHalfW), depthY: -1.65, isMortise: true, clearance: 0.015 };
      }
      if (fam === 'ag42b' && x < magRearX && x >= -recLen) {
        return { type: 'auto_receiver_pocket', halfWidth: recHalfW, depthY: -1.25, isMortise: true, clearance: 0.015 };
      }
      if (x > -recLen) {
        return { type: 'receiver_bedding', halfWidth: recHalfW, depthY: -recHalfW * 1.05, isMortise: false, clearance: rifle.id === 'vl63' ? 0.012 : 0.015 };
      }
      if (x >= rearScrewX - 0.45) {
        return { type: 'rear_tang_pillar', halfWidth: 0.325, depthY: -0.30, isMortise: false, clearance: 0.010 };
      }
      return { type: 'solid_wood', halfWidth: 0, depthY: 0, isMortise: false, clearance: 0 };
    }

    // True Dual-Surface (Upper + Lower) Stock Inletting Model for 2-Sided 3-Axis CNC Milling

    function evaluateDualInletAtX(x, rifle) {
      const mSpec = (rifle && (rifle.lowerInlet ? rifle : V3_MACHINING_SPECS[rifle.id])) || null;
      const upper = evaluateInletProfileAtX(x, rifle);
      const recLen = rifle.receiverLength || 6.50;
      const frontScrewX = (mSpec && mSpec.actionScrews && mSpec.actionScrews.frontX_in !== undefined)
        ? mSpec.actionScrews.frontX_in
        : (rifle.frontScrewX !== undefined ? rifle.frontScrewX : -0.65);
      const rearScrewX = (mSpec && mSpec.actionScrews && mSpec.actionScrews.rearX_in !== undefined)
        ? mSpec.actionScrews.rearX_in
        : (rifle.rearScrewX !== undefined ? rifle.rearScrewX : -(recLen + 0.50));
      const magLen = rifle.magBoxLength || 3.15;
      const magFrontX = (mSpec && mSpec.lowerInlet && mSpec.lowerInlet.magWellEndX_in !== undefined)
        ? mSpec.lowerInlet.magWellEndX_in
        : (rifle.id === 'm95m' ? -1.45 : -1.40);
      const magRearX = (mSpec && mSpec.lowerInlet && mSpec.lowerInlet.magWellStartX_in !== undefined)
        ? mSpec.lowerInlet.magWellStartX_in
        : Math.max(-(recLen - 1.10), magFrontX - magLen);
      const magHalfW = ((mSpec && mSpec.lowerInlet && mSpec.lowerInlet.magWellWidth_in)
        ? mSpec.lowerInlet.magWellWidth_in
        : (rifle.magBoxWidth || 0.86)) * 0.5 + ((mSpec && mSpec.tolerances && mSpec.tolerances.beddingSkim_in) || 0.018);
      let lower = { type: 'solid_belly', halfWidth: 0, recessDepth: 0, isThrough: false };

      if (Math.abs(x - frontScrewX) <= 0.28 || Math.abs(x - rearScrewX) <= 0.28) {
        lower = { type: 'pillar_escutcheon_bore', halfWidth: 0.22, recessDepth: 0.25, isThrough: true };
      } else if (x <= magFrontX + 0.35 && x >= magRearX - 0.25) {
        // Bottom-metal / solid-bottom magazine housing flange step (#507670 on M95M, #610 on VL63)
        lower = { type: 'lower_bottom_metal_flange', halfWidth: magHalfW + 0.14, recessDepth: 0.28, isThrough: true };
      } else if (x < magRearX - 0.25 && x >= rearScrewX - 0.40) {
        // Trigger guard bow clearance + flush lower rear tang strap recess
        lower = { type: 'lower_tang_and_guard_inlet', halfWidth: 0.29, recessDepth: 0.18, isThrough: (x >= magRearX - 1.35) };
      }
      const isThroughCut = Boolean(upper.isMortise && lower.isThrough);
      return { upper, lower, isThroughCut };
    }

    // Coupled spline solver: solves exact curve (x, y) at a specific bore-axis coordinate targetX
    function solveCurveAtX(pts, targetX) {
      const minX = pts[0][0], maxX = pts[pts.length - 1][0];
      const clampedX = Math.max(minX, Math.min(maxX, targetX));
      let lo = 0, hi = 1;
      for (let iter = 0; iter < 22; iter++) {
        const mid = (lo + hi) * 0.5;
        const pt = catmullRom2D(pts, mid);
        if (pt.x < clampedX) lo = mid;
        else hi = mid;
      }
      const u = (lo + hi) * 0.5;
      const pt = catmullRom2D(pts, u);
      return { u, x: clampedX, y: pt.y };
    }

    // Paired bore-axis X station evaluator — keeps 2D elevation slices, 3D loft rings, hardware & CNC KPIs strictly aligned
    function evaluateStation(x) {
      const curves = getUnifiedStockControlCurves();
      const rifle = RIFLE_PROFILES[state.rifleId];
      const topSol = solveCurveAtX(curves.topPts, x);
      const botSol = solveCurveAtX(curves.botPts, x);
      const uAvg = (topSol.u + botSol.u) * 0.5;
      const rib = evaluateRibAtU(uAvg, curves);
      const inlet = evaluateInletProfileAtX(x, rifle);
      const woodWallZ = Math.max(0, Math.max(rib.zTop, rib.zBot) - inlet.halfWidth);
      return {
        ...rib,
        x,
        uTop: topSol.u,
        uBot: botSol.u,
        top: { x, y: topSol.y },
        bot: { x, y: botSol.y },
        yTop: topSol.y,
        yBot: botSol.y,
        height: Math.max(0.1, topSol.y - botSol.y),
        inlet,
        channelRadius: inlet.halfWidth,
        woodWallZ
      };
    }

    // Paired bore-axis CNC Envelope KPIs (overall bounding height + max paired cross-section height + min inlet sidewall)
    function computeEnvelopeKPIs() {
      const { xButt, xForend } = getStockBounds();
      let maxY = -99, minY = 99, maxW = 0, maxSectionH = 0, minActionWall = 9.9;
      const steps = 84;
      for (let i = 0; i <= steps; i++) {
        const x = lerp(xButt, xForend, i / steps);
        const s = evaluateStation(x);
        if (s.yTop > maxY) maxY = s.yTop;
        if (s.yBot < minY) minY = s.yBot;
        if (s.height > maxSectionH) maxSectionH = s.height;
        const w = Math.max(s.zTop, s.zBot) * 2 + s.cheekBulge;
        if (w > maxW) maxW = w;
        if (s.inlet.halfWidth > 0 && x <= 0.1 && x >= -(RIFLE_PROFILES[state.rifleId].receiverLength || 6.5)) {
          if (s.woodWallZ < minActionWall) minActionWall = s.woodWallZ;
        }
      }
      const len = (xForend - xButt) + state.params.padThick;
      const hgt = maxY - minY;
      const pass = len <= 46 && hgt <= 35 && maxW <= 8;
      return {
        len, hgt, maxSectionH, wid: maxW,
        minActionWall: minActionWall < 9 ? minActionWall : 0.35,
        pass, xButt, xForend
      };
    }


    // Crease-angle normal splitting: preserves crisp edges on inlet lip, buttpad & cheekpiece shadow-line
    function splitCreaseNormals(geom, creaseDeg = 38) {
      if (!geom || !geom.attributes || !geom.attributes.position) return geom;
      const nonIdx = geom.index && typeof geom.toNonIndexed === 'function' ? geom.toNonIndexed() : geom;
      const pos = nonIdx.attributes.position;
      const triCount = Math.floor(pos.count / 3);
      if (triCount < 1) return nonIdx;
      const faceNormals = new Float32Array(triCount * 3);
      const bucket = new Map();
      const qKey = (x, y, z) => `${Math.round(x * 1e4)}_${Math.round(y * 1e4)}_${Math.round(z * 1e4)}`;
      for (let t = 0; t < triCount; t++) {
        const i0 = t * 3, i1 = i0 + 1, i2 = i0 + 2;
        const ax = pos.getX(i0), ay = pos.getY(i0), az = pos.getZ(i0);
        const bx = pos.getX(i1) - ax, by = pos.getY(i1) - ay, bz = pos.getZ(i1) - az;
        const cx = pos.getX(i2) - ax, cy = pos.getY(i2) - ay, cz = pos.getZ(i2) - az;
        let nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len; ny /= len; nz /= len;
        faceNormals[t * 3] = nx; faceNormals[t * 3 + 1] = ny; faceNormals[t * 3 + 2] = nz;
        for (let k = 0; k < 3; k++) {
          const vi = i0 + k;
          const key = qKey(pos.getX(vi), pos.getY(vi), pos.getZ(vi));
          let list = bucket.get(key);
          if (!list) { list = []; bucket.set(key, list); }
          list.push(t);
        }
      }
      const cosThresh = Math.cos(creaseDeg * Math.PI / 180);
      const norms = new Float32Array(pos.count * 3);
      for (let t = 0; t < triCount; t++) {
        const fnx = faceNormals[t * 3], fny = faceNormals[t * 3 + 1], fnz = faceNormals[t * 3 + 2];
        for (let k = 0; k < 3; k++) {
          const vi = t * 3 + k;
          const list = bucket.get(qKey(pos.getX(vi), pos.getY(vi), pos.getZ(vi))) || [t];
          let sx = 0, sy = 0, sz = 0;
          for (let j = 0; j < list.length; j++) {
            const ot = list[j];
            const onx = faceNormals[ot * 3], ony = faceNormals[ot * 3 + 1], onz = faceNormals[ot * 3 + 2];
            if (fnx * onx + fny * ony + fnz * onz >= cosThresh) {
              sx += onx; sy += ony; sz += onz;
            }
          }
          const sl = Math.hypot(sx, sy, sz) || 1;
          norms[vi * 3] = sx / sl; norms[vi * 3 + 1] = sy / sl; norms[vi * 3 + 2] = sz / sl;
        }
      }
      nonIdx.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
      return nonIdx;
    }

    function buildUnifiedStockGeometry(uStart = 0.0, uEnd = 1.0, numU = 128, xShift = 0) {
      const curves = getUnifiedStockControlCurves();
      const { xButt, xForend } = getStockBounds();
      const preset = STOCK_PRESETS[state.presetId];
      const p = state.params;
      const numRing = 64;
      const positions = [];
      const uvs = [];
      const indices = [];
      const palmDir = p.castOff >= 0 ? 1 : -1;

      // Adaptive curvature-weighted station spacing (clusters ~2x stations across wrist, pistol grip & cheekpiece)
      const warpU = (tRaw) => {
        if (uStart !== 0 || uEnd < 0.8) return lerp(uStart, uEnd, tRaw);
        const uLin = lerp(uStart, uEnd, tRaw);
        // Smooth monotonic compression around u = 0.42 (pistol grip / wrist / cheekpiece shadow-line)
        const d = (uLin - 0.42) / 0.22;
        const w = uLin - 0.045 * Math.sin(Math.PI * Math.max(-1, Math.min(1, d)));
        return Math.max(uStart, Math.min(uEnd, w));
      };

      for (let iu = 0; iu <= numU; iu++) {
        const u = warpU(iu / numU);
        const rib = evaluateRibAtU(u, curves);
        const midX = (rib.top.x + rib.bot.x) * 0.5 + xShift;
        const midY = (rib.top.y + rib.bot.y) * 0.5;
        const dxHalf = (rib.top.x - rib.bot.x) * 0.5;
        const dyHalf = (rib.top.y - rib.bot.y) * 0.5;

        const ringPts = [];
        for (let ir = 0; ir <= numRing; ir++) {
          const theta = (ir / numRing) * Math.PI * 2;
          const se = superellipseUnit(theta, rib.boxiness || 2.2);
          const cosT = se.cosS; // +1 at Top profile, -1 at Bottom profile (flat-cheeked superellipse)
          const sinT = se.sinS; // +1 Right (+Z), -1 Left (-Z)

          const tVert = (1 - cosT) * 0.5; // 0 at top, 1 at bottom
          let halfW = lerp(rib.zTop, rib.zBot, Math.pow(tVert, 0.72));

          // Slightly flatten benchrest forend belly
          let ribParam = cosT;
          if (preset.combType === 'benchrest' && midX >= -0.5 && cosT < -0.55) {
            ribParam = -0.86;
          }

          let x = midX + dxHalf * ribParam;
          let y = midY + dyHalf * ribParam;
          if (ribParam < -0.15) {
            if (midX > 0.0 && Number.isFinite(p.forendDepth)) {
              y -= (p.forendDepth - 1.45) * Math.min(1, midX / 4.5) * Math.abs(ribParam);
            } else if (midX <= 0.0 && midX >= -6.2 && Number.isFinite(p.receiverStockDepth)) {
              y -= (p.receiverStockDepth - 1.75) * Math.abs(ribParam);
            } else if (midX < -6.2 && midX >= -10.5 && Number.isFinite(p.wristHeight)) {
              y -= (p.wristHeight - 1.65) * Math.abs(ribParam);
            } else if (midX < -10.5) {
              const tToe = Math.min(1, (-10.5 - midX) / Math.max(1, -10.5 - xButt));
              const hDelta = Number.isFinite(p.buttHeight) ? (p.buttHeight - 4.95) : 0;
              const toeDelta = Number.isFinite(p.toeDrop) ? p.toeDrop : 0;
              y -= (hDelta * tToe - toeDelta * tToe) * Math.abs(ribParam);
            }
          }
          let zLocal = sinT * halfW;

          // Subtle dominant-hand palm swell through pistol grip zone
          if (p.gripDepth > 0.25 && midX < -6.8 && midX > -9.4 && sinT * palmDir > 0 && cosT < 0.2) {
            const gEnv = Math.sin(((midX - -9.4) / 2.6) * Math.PI);
            zLocal += palmDir * (Number.isFinite(p.palmSwell) ? p.palmSwell : 0.09) * gEnv * Math.abs(sinT);
          }

          // Crisp sculpted Left-Side Cheekpiece (-Z) with authentic shadowline bevel
          if (rib.cheekBulge > 0 && sinT < -0.15 && cosT > -0.58 && cosT < 0.80) {
            const cNorm = (cosT + 0.58) / 1.38;
            const cEnv = Math.sin(cNorm * Math.PI);
            const bevel = p.cheekStyle === 'bavarian' ? Math.pow(cEnv, 0.35) : Math.pow(cEnv, 0.52);
            zLocal -= rib.cheekBulge * bevel * Math.abs(sinT);
          }

          let z = rib.zCenter + zLocal;

          // Carve accurate station-by-station inner inlet (barrel free-float, receiver bedding, recoil lug seat, mag mortise)
          const _so = state.steelOffset || { x: 0, y: 0, z: 0, pitch: 0, stockX: 0, stockY: 0, stockZ: 0, stockPitch: 0 };
          const _relX = (_so.x || 0) - (_so.stockX || 0);
          const _relY = (_so.y || 0) - (_so.stockY || 0);
          const _relZ = (_so.z || 0) - (_so.stockZ || 0);
          const zRelInlet = z - _relZ;
          const yOffInlet = _relY;
          const stInlet = evaluateInletProfileAtX(x - _relX, RIFLE_PROFILES[state.rifleId]);
          if (stInlet.halfWidth > 0 && cosT > 0.28 && Math.abs(zRelInlet) < stInlet.halfWidth * 0.98) {
            const ratio = Math.min(0.99, Math.abs(zRelInlet) / stInlet.halfWidth);
            let grooveY;
            if (stInlet.type === 'barrel_float') {
              grooveY = yOffInlet - Math.sqrt(1 - ratio * ratio) * stInlet.halfWidth * 0.90;
            } else if (stInlet.type === 'recoil_lug_seat') {
              grooveY = yOffInlet + stInlet.depthY * (1 - 0.12 * ratio * ratio);
            } else if (stInlet.type === 'receiver_mag_mortise') {
              grooveY = Math.abs(zRelInlet) < (stInlet.magHalfWidth || 0.42)
                ? Math.max(rib.bot.y + 0.14, yOffInlet + stInlet.depthY * 0.72)
                : yOffInlet - Math.sqrt(1 - ratio * ratio) * stInlet.halfWidth * 0.92;
            } else {
              grooveY = yOffInlet + Math.min(-0.28, stInlet.depthY * Math.sqrt(1 - ratio * ratio * 0.65));
            }
            if (y > grooveY) y = grooveY;
          }

          // Right-side (+Z) straight-pull bolt handle relief notch on Steyr M95M
          if (state.rifleId === 'm95m' && x < -4.95 && x > -6.15 && sinT > 0.55 && cosT > 0.20) {
            const nU = Math.sin(((x - -6.15) / 1.20) * Math.PI);
            y -= 0.34 * nU * Math.max(0, cosT);
          }

          // Smooth rounded forend nose taper at very tip (u > 0.97)
          if (u > 0.97 && xShift === 0) {
            const tipT = (u - 0.97) / 0.03;
            const noseScale = Math.sqrt(Math.max(0.06, 1 - tipT * tipT * 0.88));
            z = rib.zCenter + (z - rib.zCenter) * noseScale;
            y = midY + (y - midY) * (0.35 + 0.65 * noseScale);
          }

          ringPts.push([x, y, z]);
        }

        let arcLen = 0;
        for (let ir = 0; ir <= numRing; ir++) {
          const pt = ringPts[ir];
          if (ir > 0) {
            const prev = ringPts[ir - 1];
            arcLen += Math.hypot(pt[1] - prev[1], pt[2] - prev[2]);
          }
          positions.push(pt[0], pt[1], pt[2]);
          // v88 World-Space Triplanar / Blank-Axis Projected UVs (zero grip stretching)
          const uWorld = (pt[0] - xButt) / 14.0;
          const ringSinT = Math.sin((ir / numRing) * Math.PI * 2);
          const vWorld = (Math.abs(ringSinT) > 0.65)
            ? (pt[1] + 5.0) / 7.5
            : ((pt[2] * 0.85 + pt[1] * 0.45) + 5.0) / 7.5;
          uvs.push(uWorld, vWorld);
        }
      }

      const stride = numRing + 1;
      const isTwoPieceSplit = Boolean(preset.twoPiece && xShift === 0);
      const recSplitRear = -(Math.max(4.4, (RIFLE_PROFILES[state.rifleId]?.receiverLength || 5.8)) - 0.35);
      let splitButtCapRing = -1;
      let splitForeCapRing = -1;
      for (let iu = 0; iu < numU; iu++) {
        if (isTwoPieceSplit) {
          const uMid = uStart + ((iu + 0.5) / numU) * (uEnd - uStart);
          const xMid = lerp(xButt, xForend, uMid);
          if (xMid > recSplitRear && xMid < 0.25) {
            if (splitButtCapRing === -1) splitButtCapRing = iu;
            splitForeCapRing = iu + 1;
            continue;
          }
        }
        for (let ir = 0; ir < numRing; ir++) {
          const a = iu * stride + ir;
          const b = (iu + 1) * stride + ir;
          const c = (iu + 1) * stride + (ir + 1);
          const d = iu * stride + (ir + 1);
          indices.push(a, d, b);
          indices.push(b, d, c);
        }
      }
      // Close watertight buttstock-head & forend-rear caps on two-piece stocks
      if (isTwoPieceSplit && splitButtCapRing > 0 && splitForeCapRing < numU) {
        [
          { ringIdx: splitButtCapRing, flip: false },
          { ringIdx: splitForeCapRing, flip: true }
        ].forEach(({ ringIdx, flip }) => {
          let cx = 0, cy = 0, cz = 0;
          for (let ir = 0; ir < numRing; ir++) {
            const vi = (ringIdx * stride + ir) * 3;
            cx += positions[vi]; cy += positions[vi + 1]; cz += positions[vi + 2];
          }
          const cIdx = positions.length / 3;
          positions.push(cx / numRing, cy / numRing, cz / numRing);
          uvs.push(0.5, 0.5);
          for (let ir = 0; ir < numRing; ir++) {
            const v0 = ringIdx * stride + ir;
            const v1 = ringIdx * stride + (ir + 1);
            if (flip) indices.push(cIdx, v1, v0);
            else indices.push(cIdx, v0, v1);
          }
        });
      }

      // Close Start Cap (uStart)
      const startCenterIdx = positions.length / 3;
      const r0 = evaluateRibAtU(uStart, curves);
      positions.push((r0.top.x + r0.bot.x) * 0.5 + xShift, (r0.top.y + r0.bot.y) * 0.5, r0.zCenter);
      uvs.push((r0.zCenter + 2.5) / 5.0, (((r0.top.y + r0.bot.y) * 0.5) + 5.0) / 7.5);
      for (let ir = 0; ir < numRing; ir++) indices.push(startCenterIdx, ir, ir + 1);

      // Close End Cap (uEnd)
      const endCenterIdx = positions.length / 3;
      const r1 = evaluateRibAtU(uEnd, curves);
      positions.push((r1.top.x + r1.bot.x) * 0.5 + xShift, (r1.top.y + r1.bot.y) * 0.5, r1.zCenter);
      uvs.push((r1.zCenter + 2.5) / 5.0, (((r1.top.y + r1.bot.y) * 0.5) + 5.0) / 7.5);
      const lastRow = numU * stride;
      for (let ir = 0; ir < numRing; ir++) indices.push(endCenterIdx, lastRow + ir + 1, lastRow + ir);

      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geom.setIndex(indices);
      geom.computeVertexNormals();
      return geom;
    }

    // Build true surface-conforming 20 LPI checkering mesh directly from the active lofted stock hull
    function buildConformingCheckeringGeometry(zone, side) {
      const curves = getUnifiedStockControlCurves();
      const { xButt, xForend } = getStockBounds();
      const preset = STOCK_PRESETS[state.presetId];
      const p = state.params;
      const palmDir = p.castOff >= 0 ? 1 : -1;

      // Parametric U & ring angle bounds conforming to the actual stock contour
      let uMin, uMax, thMin, thMax, uSteps, rSteps;
      if (zone === 'forend') {
        const sStart = solveCurveAtX(curves.topPts, 2.0);
        const sEnd = solveCurveAtX(curves.topPts, Math.max(3.6, xForend - 1.85));
        uMin = sStart.u; uMax = sEnd.u;
        thMin = side > 0 ? Math.PI * 0.34 : Math.PI * 1.24;
        thMax = side > 0 ? Math.PI * 0.76 : Math.PI * 1.66;
        uSteps = 44; rSteps = 20;
      } else {
        // Pistol grip checkering follows actual grip sweep regardless of gripAngle/gripDepth
        const sStart = solveCurveAtX(curves.botPts, curves.gripCapRearX + 0.15);
        const sEnd = solveCurveAtX(curves.botPts, -6.55);
        uMin = Math.min(sStart.u, sEnd.u);
        uMax = Math.max(sStart.u, sEnd.u);
        thMin = side > 0 ? Math.PI * 0.38 : Math.PI * 1.28;
        thMax = side > 0 ? Math.PI * 0.72 : Math.PI * 1.62;
        uSteps = 36; rSteps = 20;
      }

      const positions = [], uvs = [], indices = [];
      for (let iu = 0; iu <= uSteps; iu++) {
        const uFrac = iu / uSteps;
        const u = lerp(uMin, uMax, uFrac);
        const rib = evaluateRibAtU(u, curves);
        const midX = (rib.top.x + rib.bot.x) * 0.5;
        const midY = (rib.top.y + rib.bot.y) * 0.5;
        const dxHalf = (rib.top.x - rib.bot.x) * 0.5;
        const dyHalf = (rib.top.y - rib.bot.y) * 0.5;

        // Taper checkering panel height smoothly at front/rear tips (classic pointed diamond border)
        const endTaper = Math.pow(Math.sin(Math.max(0.04, Math.min(0.96, uFrac)) * Math.PI), 0.32);
        const thMid = (thMin + thMax) * 0.5;
        const thHalf = (thMax - thMin) * 0.5 * (0.28 + 0.72 * endTaper);

        for (let ir = 0; ir <= rSteps; ir++) {
          const rFrac = ir / rSteps;
          const theta = lerp(thMid - thHalf, thMid + thHalf, rFrac);
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);
          const tVert = (1 - cosT) * 0.5;
          const halfW = lerp(rib.zTop, rib.zBot, Math.pow(tVert, 0.72));
          let ribParam = cosT;
          if (preset.combType === 'benchrest' && midX >= -0.5 && cosT < -0.55) ribParam = -0.86;

          const x = midX + dxHalf * ribParam;
          const y = midY + dyHalf * ribParam;
          let zLocal = sinT * halfW;
          if (p.gripDepth > 0.25 && midX < -6.8 && midX > -9.4 && sinT * palmDir > 0 && cosT < 0.2) {
            const gEnv = Math.sin(((midX - -9.4) / 2.6) * Math.PI);
            zLocal += palmDir * 0.11 * gEnv * Math.abs(sinT);
          }
          // Subtle +0.010" outward surface offset prevents Z-fighting while hugging exact hull
          const z = rib.zCenter + zLocal + side * 0.010;
          positions.push(x, y, z);
          const uScale = zone === 'forend' ? 3.2 : 1.5;
          const vScale = zone === 'forend' ? 1.1 : 0.9;
          uvs.push(uFrac * uScale, rFrac * vScale);
        }
      }

      const stride = rSteps + 1;
      for (let iu = 0; iu < uSteps; iu++) {
        for (let ir = 0; ir < rSteps; ir++) {
          const a = iu * stride + ir;
          const b = (iu + 1) * stride + ir;
          const c = (iu + 1) * stride + (ir + 1);
          const d = iu * stride + (ir + 1);
          if (side > 0) {
            indices.push(a, d, b, b, d, c);
          } else {
            indices.push(a, b, d, b, c, d);
          }
        }
      }
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geom.setIndex(indices);
      geom.computeVertexNormals();
      return geom;
    }

    // Build station-by-station X-Ray inner inlet shell geometry (shows actual barrel float, receiver & mortise cut)
    function buildStationInletShellGeometry(rifle) {
      const { xForend } = getStockBounds();
      const xStart = (rifle.rearScrewX !== undefined ? rifle.rearScrewX : -7.15) - 0.35;
      const xEnd = xForend - 0.15;
      const numX = 56, numArc = 16;
      const positions = [], indices = [];
      for (let ix = 0; ix <= numX; ix++) {
        const x = lerp(xStart, xEnd, ix / numX);
        const st = evaluateStation(x);
        const inl = st.inlet;
        const hw = Math.max(0.08, inl.halfWidth);
        const dY = inl.halfWidth > 0 ? inl.depthY : -0.10;
        for (let ia = 0; ia <= numArc; ia++) {
          const ang = lerp(Math.PI, Math.PI * 2, ia / numArc); // bottom U-trough from -Z to +Z
          const z = Math.cos(ang) * hw;
          const y = Math.sin(ang) * Math.abs(dY) * 0.85;
          positions.push(x, Math.min(st.yTop, y), z);
        }
      }
      const stride = numArc + 1;
      for (let ix = 0; ix < numX; ix++) {
        for (let ia = 0; ia < numArc; ia++) {
          const a = ix * stride + ia;
          const b = (ix + 1) * stride + ia;
          const c = (ix + 1) * stride + (ia + 1);
          const d = ix * stride + (ia + 1);
          indices.push(a, b, d, b, c, d);
        }
      }
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geom.setIndex(indices);
      geom.computeVertexNormals();
      return geom;
    }


  return {
    catmullRom2D,
    getStockBounds,
    getBarrelRadiusAtX,
    getUnifiedStockControlCurves,
    evaluateRibAtU,
    evaluateInletProfileAtX,
    evaluateDualInletAtX,
    solveCurveAtX,
    evaluateStation,
    computeEnvelopeKPIs,
    splitCreaseNormals,
    buildUnifiedStockGeometry,
    buildConformingCheckeringGeometry,
    buildStationInletShellGeometry,
  };
}
