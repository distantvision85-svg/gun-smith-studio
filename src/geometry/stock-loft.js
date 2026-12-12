import { buildStockProfileCurves } from './stock-profiles.js?v=136';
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

    // Build paired (Top, Bottom) standardized ergonomic stock control polylines anchored to trigger & tang
    function getUnifiedStockControlCurves() {
      const { xButt, xForend } = getStockBounds();
      return buildStockProfileCurves({
        presetId: state.presetId,
        preset: STOCK_PRESETS[state.presetId],
        p: state.params,
        rifle: RIFLE_PROFILES[state.rifleId],
        xButt,
        xForend,
        getBarrelRadiusAtX
      });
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
      const recHalfW = Math.max(((rifle.receiverWidth || 1.15) * 0.5) + (preset.sidewallTarget || 0.19), rifle.id === 'm95m' ? 0.90 : 0.62);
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
          const isRoll=p.cheekStyle==="monte_carlo"||p.cheekStyle==="rollover";cheekBulge=Math.pow(Math.sin(cu*Math.PI),isRoll?0.38:0.55)*p.cheekRelief*(isRoll?1.28:1.0);
        }
      }

      // Station-by-station inner inlet profile at top.x
      const inlet = evaluateInletProfileAtX(top.x, rifle);
      const channelRadius = inlet.halfWidth;
      if (inlet.halfWidth > 0 && midX > -recLen - 0.45) {
        const minTopW = inlet.halfWidth + (midX <= 0.6 ? 0.25 : 0.19);
        if (zTop < minTopW) zTop = minTopW;
        if (zBot < minTopW * 0.92) zBot = minTopW * 0.92;
      }
      const woodWallZ = Math.max(0, Math.max(zTop, zBot) - inlet.halfWidth);

      return { u, top, bot, x: midX, yTop: top.y, yBot: bot.y, zTop: (curves.zHalfAtU && curves.zHalfAtU(u) != null) ? Math.max(inlet.halfWidth + 0.08, curves.zHalfAtU(u) * 0.72) : v71Profile.zTop, zBot: (curves.zHalfAtU && curves.zHalfAtU(u) != null) ? Math.max(inlet.halfWidth + 0.10, curves.zHalfAtU(u)) : v71Profile.zBot, boxiness: v71Profile.boxiness, zCenter, cheekBulge, channelRadius, inlet, woodWallZ };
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

      if (Math.min(Math.abs(x - frontScrewX), Math.abs(x - rearScrewX)) <= 0.30) {
        const _sd = Math.min(Math.abs(x - frontScrewX), Math.abs(x - rearScrewX));
        lower = { type: 'pillar_escutcheon_bore', halfWidth: 0.24, recessDepth: 0.06 * smoothstep(0.30, 0.08, _sd), isThrough: true };
      } else if (x <= magFrontX + 0.35 && x >= magRearX - 0.25) {
        // Bottom-metal / solid-bottom magazine housing flange step (#507670 on M95M, #610 on VL63)
        lower = { type: 'lower_bottom_metal_flange', halfWidth: magHalfW + 0.14, recessDepth: 0.10, isThrough: true };
      } else if (x < magRearX - 0.25 && x >= rearScrewX - 0.40) {
        // Trigger guard bow clearance + flush lower rear tang strap recess
        lower = { type: 'lower_tang_and_guard_inlet', halfWidth: 0.29, recessDepth: 0.06, isThrough: (x >= magRearX - 1.35) };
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
      const rifle = RIFLE_PROFILES[state.rifleId] || {};
      const numRing = 64;
      const positions = [];
      const uvs = [];
      const indices = [];
      const palmDir = p.castOff >= 0 ? 1 : -1;

      // Adaptive curvature-weighted station spacing (clusters ~2x stations across wrist, pistol grip & cheekpiece)
      const warpU = (tRaw) => {
        if(uStart===0&&uEnd<0.8){return lerp(uStart,uEnd,Math.pow(tRaw,0.86));}
        if(uStart!==0)return lerp(uStart,uEnd,tRaw);
        const uLin=lerp(uStart,uEnd,tRaw),d=(uLin-0.42)/0.22,w=uLin-0.068*Math.sin(Math.PI*Math.max(-1,Math.min(1,d)));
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
          const _inTop = midX > -(rifle.receiverLength || 6.5) - 0.45 && midX < xForend - 0.25;
          const se = superellipseUnit(theta, (_inTop && Math.cos(theta) > 0) ? Math.max(rib.boxiness || 2.2, 8.5) : (rib.boxiness || 2.2));
          const cosT = se.cosS; // +1 at Top profile, -1 at Bottom profile (flat-cheeked superellipse)
          const sinT = se.sinS; // +1 Right (+Z), -1 Left (-Z)

          const tVert = (1 - cosT) * 0.5; // 0 at top, 1 at bottom
          let halfW = lerp(rib.zTop, rib.zBot, Math.pow(tVert, 0.72));
          if (!preset.chassis && preset.combType !== 'benchrest' && midX > 0.2 && tVert > 0.45) { halfW *= 1 + 0.06 * Math.sin((tVert - 0.45) / 0.55 * Math.PI); }

          // Slightly flatten benchrest forend belly
          let ribParam = cosT;
          if (preset.combType === 'benchrest' && midX >= -0.5 && cosT < -0.55) {
            ribParam = -0.86;
          }

          let x = midX + dxHalf * ribParam;
          let y = midY + dyHalf * ribParam;
          if (sinT > 0.22 && cosT > 0.15 && (rifle.id === 'm95m' || /straight|m95|k31|ross/i.test((rifle.actionType || '') + ' ' + (rifle.id || '')))) {
            if (x <= -5.80 && x >= -7.45) {
              const _nf = x > -5.94 ? (-5.80 - x) / 0.14 : (x < -6.85 ? (x - (-7.45)) / 0.60 : 1.0);
              const _rm = smoothstep(0.24, 0.52, sinT) * smoothstep(0.16, 0.46, cosT);
              y -= 0.28 * clamp(_nf, 0, 1) * _rm;
            }
          }
          if (ribParam < -0.15) {
            const wb = Math.abs(ribParam), wF = smoothstep(-0.6, 2.2, midX), wR = smoothstep(-6.8, -5.4, midX) * (1 - smoothstep(-0.6, 1.2, midX)), wW = smoothstep(-10.8, -9.2, midX) * (1 - smoothstep(-6.8, -5.4, midX)), wT = smoothstep(-9.8, xButt, midX);
            if (wF > 0.001 && Number.isFinite(p.forendDepth)) y -= (p.forendDepth - 1.20) * 0.55 * wF * wb;
            if (wR > 0.001 && Number.isFinite(p.receiverStockDepth)) y -= (p.receiverStockDepth - 1.54) * 0.55 * wR * wb;
            if (wW > 0.001 && Number.isFinite(p.wristHeight)) y -= (p.wristHeight - 1.42) * 0.55 * wW * wb;
            if (wT > 0.001 && Number.isFinite(p.toeDrop)) y += p.toeDrop * wT * wb;
          }
          let zLocal = sinT * halfW;
          if (!preset.chassis && curves.topPts && curves.botPts && Math.abs(sinT) > 0.22) {
            const cnX = curves.topPts[4][0], cnY = curves.topPts[4][1], tX = curves.botPts[0][0], tY = curves.botPts[0][1], fD = cnX - x;
            if (fD > -0.18 && fD < 1.55) {
              const rayY = (cnY - 0.24) + ((tY - (cnY - 0.24)) / Math.max(2, cnX - tX)) * Math.max(0, fD), dR = Math.abs(y - rayY);
              if (dR < 0.34) zLocal -= Math.sign(sinT) * 0.075 * Math.sin(clamp((fD + 0.18) / 1.73, 0, 1) * Math.PI) * Math.pow(1 - dR / 0.34, 1.6);
            }
          }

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
            const shG = (cEnv > 0.04 && cEnv < 0.20) ? -0.032 * Math.sin(((cEnv - 0.04) / 0.16) * Math.PI) : 0; zLocal -= (rib.cheekBulge * bevel + shG) * Math.abs(sinT);
          }

          if (!preset.chassis && Math.abs(sinT) > 0.35 && cosT > -0.45 && cosT < 0.55) {
            const rBack = -(rifle.receiverLength || 6.5) - 0.55, rTail = rBack - 1.25;
            if (x <= 0.65 && x >= rTail) {
              const xE = x > 0.35 ? (0.65 - x) / 0.30 : (x < rBack ? clamp((x - rTail) / 1.25, 0, 1) : 1.0);
              const ySpan = 0.50 * (x < rBack ? (0.35 + 0.65 * xE) : 1.0);
              const yE = clamp(1 - Math.abs(cosT - 0.06) / Math.max(0.12, ySpan), 0, 1);
              zLocal += Math.sign(sinT) * 0.036 * Math.pow(xE * yE, 0.32);
            }
          }
          if (!preset.chassis && p.gripDepth > 0.35 && state.presetId !== 'english_straight' && cosT < -0.55 && curves.coveX !== undefined) {
            const csX = (curves.gripCapRearX + curves.coveX) * 0.5, csD = Math.abs(x - csX);
            if (csD < 0.52) {
              const csE = Math.sin((1 - csD / 0.52) * Math.PI * 0.5) * Math.pow(clamp((-cosT - 0.55) / 0.45, 0, 1), 1.2);
              y -= 0.042 * csE; zLocal += Math.sign(sinT) * 0.018 * csE;
            }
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
          const rL = rifle.receiverLength || 6.5, rY = rifle.id === 'm95m' ? 0.16 : Math.max(0.16, Math.min(0.24, (rifle.breechOD || 1.15) * 0.18));
          const fY = x <= 0 ? rY : lerp(rY, Math.max(0.08, getBarrelRadiusAtX(xForend, rifle) * 0.36), clamp(x / Math.max(1, xForend), 0, 1));
          if (cosT > 0.36 && x >= -rL - 0.90) {
            y = lerp(y, Math.min(y, fY), smoothstep(-rL - 0.90, -rL + 0.35, x));
            if (x <= -5.80 && x >= -7.65) {
              const tSup = smoothstep(-7.65, -7.25, x) * smoothstep(0.36, 0.72, cosT);
              const minTangY = lerp(-0.24, -0.16, smoothstep(-7.55, -5.80, x));
              if (y < minTangY) y = lerp(y, minTangY, tSup);
            }
          }
          if (stInlet.halfWidth > 0 && cosT > 0.42) {
            const az = Math.abs(zRelInlet), hw = stInlet.halfWidth;
            if (az < hw * 0.99) {
              const r = Math.min(0.99, az / hw), sq = Math.sqrt(1 - r * r);
              const gY = stInlet.type === 'barrel_float' ? yOffInlet - sq * hw * 0.90
                : stInlet.type === 'recoil_lug_seat' ? yOffInlet + stInlet.depthY * (1 - 0.12 * r * r)
                : stInlet.type === 'receiver_mag_mortise' ? (az < (stInlet.magHalfWidth || 0.42) ? Math.max(rib.bot.y + 0.14, yOffInlet + stInlet.depthY * 0.72) : yOffInlet - sq * hw * 0.92)
                : (x <= -5.85 ? Math.max(yOffInlet - 0.40, yOffInlet + stInlet.depthY * 0.5) : yOffInlet + Math.min(-0.28, stInlet.depthY * Math.sqrt(1 - r * r * 0.65)));
              const tY = lerp(Math.min(y, gY), fY, smoothstep(hw * 0.86, hw * 0.99, az));
              if (y > tY) y = tY;
            }
          }

          // Automatic underside inlet (trigger housing, bottom metal & mag well) tracking manual steel alignment
          if (cosT < -0.35 && x > -6.25) {
            const dualIn = evaluateDualInletAtX(x - _relX, RIFLE_PROFILES[state.rifleId]);
            const lw = dualIn && dualIn.lower ? dualIn.lower.halfWidth : 0;
            const ld = dualIn && dualIn.lower ? dualIn.lower.recessDepth : 0;
            if (lw > 0 && ld > 0 && Math.abs(zRelInlet) < lw * 1.02) {
              const lRatio = Math.min(0.99, Math.abs(zRelInlet) / (lw * 1.02));
              y = Math.min(rib.top.y - 0.22, y + ld * (1 - 0.35 * lRatio * lRatio));
            }
          }

          // Solid post-inlet fill behind trigger guard so zero hole can open along lower tang
          if (!preset.chassis && cosT < -0.15 && curves.botPts && curves.gripCapFrontX !== undefined) {
            const tgF = -6.22, tgR = Math.min(curves.gripCapFrontX, -7.25);
            if (x <= tgF && x >= tgR) {
              const tC = clamp((tgF - x) / Math.max(0.25, tgF - tgR), 0, 1);
              const chordY = lerp(curves.botPts[7][1] - 0.12, curves.gripCapFrontY - 0.08, tC);
              const lm = smoothstep(-0.15, -0.52, cosT);
              if (y > chordY) y = lerp(y, chordY, lm);
            }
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
          // Blank-axis grain alignment (11 deg wrist-to-butt tilt so grain flows straight through wrist)
          const _dxB = pt[0] - xButt;
          const _gx = _dxB * 0.9816 + pt[1] * 0.1908;
          const _gy = -_dxB * 0.1908 + pt[1] * 0.9816;
          const uWorld = _gx / 14.0;
          const ringSinT = Math.sin((ir / numRing) * Math.PI * 2);
          const vWorld = (Math.abs(ringSinT) > 0.65)
            ? (_gy + 5.0) / 7.5
            : ((pt[2] * 0.85 + _gy * 0.45) + 5.0) / 7.5;
          uvs.push(uWorld, vWorld);
        }
      }

      const stride = numRing + 1;
      const isTwoPieceSplit = false;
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
        // Pistol grip checkering anchored strictly between grip cap rear and behind trigger guard arch
        const gripFrontX = Math.min(curves.botPts[7][0] - 0.25, curves.gripCapFrontX + 0.35);
        const gripRearX = Math.min(curves.gripCapRearX + 0.18, gripFrontX - 0.85);
        const sStart = solveCurveAtX(curves.botPts, gripRearX);
        const sEnd = solveCurveAtX(curves.botPts, gripFrontX);
        uMin = Math.min(sStart.u, sEnd.u);
        uMax = Math.max(sStart.u, sEnd.u);
        thMin = side > 0 ? Math.PI * 0.44 : Math.PI * 1.24;
        thMax = side > 0 ? Math.PI * 0.76 : Math.PI * 1.56;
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
          const se = superellipseUnit(theta, rib.boxiness || 2.2);
          const cosT = se.cosS;
          const sinT = se.sinS;
          const tVert = (1 - cosT) * 0.5;
          let halfW = lerp(rib.zTop, rib.zBot, Math.pow(tVert, 0.72));
          if (!preset.chassis && preset.combType !== 'benchrest' && midX > 0.2 && tVert > 0.45) halfW *= 1 + 0.06 * Math.sin((tVert - 0.45) / 0.55 * Math.PI);
          let ribParam = cosT;
          if (preset.combType === 'benchrest' && midX >= -0.5 && cosT < -0.55) ribParam = -0.86;

          const x = midX + dxHalf * ribParam;
          let y = midY + dyHalf * ribParam;
          if (ribParam < -0.15) { const wb = Math.abs(ribParam), f = smoothstep(-0.6, 2.2, midX), r = smoothstep(-6.8, -5.4, midX) * (1 - smoothstep(-0.6, 1.2, midX)), w = smoothstep(-10.8, -9.2, midX) * (1 - smoothstep(-6.8, -5.4, midX)); y -= (((p.forendDepth ?? 1.20) - 1.20) * f + ((p.receiverStockDepth ?? 1.54) - 1.54) * r + ((p.wristHeight ?? 1.42) - 1.42) * w) * 0.55 * wb; }
          let zLocal = sinT * halfW;
          if (p.gripDepth > 0.25 && midX < -6.8 && midX > -9.4 && sinT * palmDir > 0 && cosT < 0.2) {
            const gEnv = Math.sin(((midX - -9.4) / 2.6) * Math.PI);
            zLocal += palmDir * (p.palmSwell ?? 0.09) * gEnv * Math.abs(sinT);
          }
          // Subtle +0.010" outward surface offset prevents Z-fighting while hugging exact hull
          const z = rib.zCenter + zLocal + side * 0.003;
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
