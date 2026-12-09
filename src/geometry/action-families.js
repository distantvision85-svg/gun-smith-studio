// Gun-Smith Studio v111 — Complete Internal-Component 3D Action Systems + Data-Driven Calibrated Contours
// Grounded in public-domain USPTO patents & footprints.json engineering datums across all 10 shared architectures:
//   break_ou, break_sxs, pump_semi_shotgun, lever_tubular, msr_semi, ag42b,
//   straight_pull_modern, rimfire_semi, falling_block_muzzle, turn_bolt_detailed

import { buildExtraActionFamily, classifyExtraActionArchitecture } from './action-families-extra.js?v=127';
import { buildActionDetails } from './action-details.js?v=127';

export function classifyActionArchitecture(rifle) {
  const id = String(rifle.id || '').toLowerCase();
  const name = `${rifle.name || ''} ${rifle.make || ''} ${rifle.model || ''}`.toLowerCase();
  const cat = String(rifle.category || '').toLowerCase();
  const act = String(rifle.actionFamily || '').toLowerCase();
  const fid = String(rifle.footprintId || '').toLowerCase();

  if (id === 'ag42_hakim' || fid === 'ag42_hakim' || name.includes('ljungman') || name.includes('hakim')) {
    return 'ag42b';
  }
  const extraArch = classifyExtraActionArchitecture(rifle);
  if (extraArch) return extraArch;
  if (/citori|cynergy|superposed|686|dt11|perazzi|krieghoff_k80|huglu|condor|orion|redlabel|stevens_555|rizzini|skb_505|franchi_instinct|benelli_828u|cg_summit|o\/u|over.?under/.test(id + ' ' + name)) {
    return 'break_ou';
  }
  if (/sxs|side.?by.?side|sterlingworth|lc_smith|win_m21|beretta_486|stevens_311|win_model37|handi|topper|cva_scout|blaser_k95|merkel_k5|chiappa_badger|krieghoff_drilling/.test(id + ' ' + name)) {
    return 'break_sxs';
  }
  if (cat.includes('shotgun') || /benelli_m|benelli_sbe|benelli_nova|benelli_vinci|beretta_a|rem_870|rem_1100|versamax|mossberg_500|mossberg_590|ithaca_37|browning_a5|browning_bps|browning_maxus|browning_silver|franchi_affinity|stoeger_m3000|win_sx/.test(id + ' ' + name)) {
    return 'pump_semi_shotgun';
  }
  if ((cat.includes('lever') || act === 'lever') && id !== 'vl63' && fid !== 'sako_vl63' && !cat.includes('airgun')) {
    return 'lever_tubular';
  }
  if (/ar15|ar10|dpms|fn_fal|hk_g3|barrett_m82|browning_bar|benelli_r1|m1_garand|fn_49|sks|svt|cz_scorpion|beretta_cx4|keltec_su16|win_100/.test(id + ' ' + name) || act === 'ag42b') {
    return 'msr_semi';
  }
  if (cat.includes('muzzleloader') || /sharps|rolling_block|ruger_no1|lyman_gpr|trad_penn|brown_bess|knight_disc|hawken/.test(id + ' ' + name)) {
    return 'falling_block_muzzle';
  }
  if (act === 'straight_pull' || /blaser_r|heym_sr30|beretta_brx1|savage_impulse|swiss_k31|swiss_1911|browning_tbolt/.test(id + ' ' + name)) {
    return 'straight_pull_modern';
  }
  if (/1022|10\/22|sa22|nylon66|marlin_60|win_m62/.test(id + ' ' + name)) {
    return 'rimfire_semi';
  }
  return 'turn_bolt_detailed';
}


// v111: Footprint & Model Alias Resolver for Calibrated data/part_contours.json Polygons
const CONTOUR_ALIAS_RULES = [
  [/remington.?700|rem.?700|bergara.?b14|christensen.?arms|defiance|impact.?737|lone.?peak|zermatt|bighorn|kelbly/i, 'rem700sa'],
  [/mauser.?98|k98k|m98|vz24|cz.?550|zastava.?m70/i, 'k98k'],
  [/winchester.?m?70|win.?m?70|model.?70/i, 'win_m70'],
  [/tikka.?t3|t3x/i, 'tikka_t3x'],
  [/savage.?110|savage.?10|savage.?11|savage.?12|savage.?16|sav110/i, 'sav110'],
  [/howa.?1500|weatherby.?vanguard/i, 'howa1500sa'],
  [/weatherby.?mark.?v|weatherby.?mkv/i, 'weatherby_mkv'],
  [/ruger.?10.?22|10\/22/i, 'ruger1022'],
  [/cz.?457|cz.?455|cz.?452/i, 'cz457_mtr'],
  [/lee.?enfield|smle|no\.?1.?mk/i, 'smle_no1'],
  [/mosin|91\/30|m44|m39/i, 'mosin9130'],
  [/m1903|springfield.?1903/i, 'm1903a3'],
  [/m1917|p14.?enfield/i, 'm1917'],
  [/arisaka|type.?99|type.?38/i, 'type99'],
  [/carcano/i, 'carcano91'],
  [/accuracy.?international|ai.?at|ai.?ax/i, 'ai_at'],
  [/barrett.?m82|m107/i, 'barrett_m82'],
  [/blaser.?r8|blaser.?r93/i, 'blaser_r8'],
  [/beretta.?brx1/i, 'beretta_brx1'],
  [/marlin.?336/i, 'marlin336'],
  [/marlin.?1895/i, 'marlin1895'],
  [/marlin.?60|glenfield.?60/i, 'marlin60'],
  [/winchester.?1894|win.?94|model.?94/i, 'win1894'],
  [/winchester.?1873|win.?1873/i, 'win1873'],
  [/winchester.?m?52|model.?52/i, 'win_m52'],
  [/benelli.?m4/i, 'benelli_m4'],
  [/browning.?a5|auto.?5/i, 'browning_a5'],
  [/browning.?bar/i, 'browning_bar'],
  [/fn.?fal|l1a1/i, 'fn_fal'],
  [/hk.?g3|cetme|ptr.?91/i, 'hk_g3'],
  [/henry.?golden.?boy/i, 'henry_gb'],
  [/swiss.?k11|k31|schmidt.?rubin/i, 'k11'],
  [/martini.?henry/i, 'martini_henry'],
  [/ross.?mk/i, 'ross_mk3'],
  [/ruger.?no\.?1|ruger.?#1/i, 'ruger_no1'],
  [/ruger.?pcc|pc.?carbine/i, 'ruger_pcc'],
  [/sharps.?1874/i, 'sharps1874'],
  [/ag42|ljungman|hakim/i, 'ag42b']
];

export function resolveCalibratedContourKey(rifle, partContours) {
  if (!partContours || !partContours.components || !rifle) return null;
  const byModel = partContours.byModel || {};
  const id = String(rifle.id || '');
  if (id && byModel[id] && byModel[id].length) return id;
  const hay = `${id} ${rifle.footprintId || ''} ${rifle.name || ''} ${rifle.make || ''} ${rifle.model || ''}`;
  for (const [rx, targetKey] of CONTOUR_ALIAS_RULES) {
    if (rx.test(hay) && byModel[targetKey] && byModel[targetKey].length) {
      return targetKey;
    }
  }
  return null;
}

export function buildCalibratedContourParts(ctx) {
  const {
    THREE, rifle, rifleGroup, isAssemblyView, state, ex,
    metalMat, boltSteelMat, darkSteelMat,
    evaluateStation, tagPartGroup, partContours, builtContourKeys
  } = ctx;
  const result = { hasCalibratedLug: false, hasCalibratedBottomMetal: false, count: 0 };
  if (!partContours || !partContours.components) return result;
  const modelKey = resolveCalibratedContourKey(rifle, partContours);
  if (!modelKey || modelKey === 'vl63' || modelKey === 'm95m') return result;

  const prefix = `${modelKey}:`;
  const entries = Object.entries(partContours.components).filter(([k]) => k.startsWith(prefix));
  if (!entries.length) return result;

  entries.forEach(([k, c]) => {
    const lowK = k.toLowerCase();
    const lowName = String(c.name || '').toLowerCase();
    const isLug = lowK.endsWith(':#lug') || lowName.includes('recoil lug') || lowName.includes('v-block');
    const isBottom = lowK.endsWith(':#bottom_metal') || lowName.includes('trigger guard') || lowName.includes('bottom metal') || lowName.includes('mag box');

    if (isLug && isAssemblyView && state.partVis && state.partVis.upperRec === false) return;
    if (isBottom && isAssemblyView && state.partVis && state.partVis.lowerMag === false) return;

    const pType = c.type || 'extrude';
    let geom = null;
    if (pType === 'lathe' && Array.isArray(c.lathe_profile) && c.lathe_profile.length >= 2) {
      const pts = c.lathe_profile.map(([x, r]) => new THREE.Vector2(Math.max(0.005, r), x));
      geom = new THREE.LatheGeometry(pts, state.fastPreview ? 14 : 24);
      geom.rotateZ(-Math.PI / 2);
    } else if (pType === 'tube' && Array.isArray(c.tube_path) && c.tube_path.length >= 2) {
      const curve = new THREE.CatmullRomCurve3(c.tube_path.map(([x, y, z]) => new THREE.Vector3(x, y, z || 0)));
      geom = new THREE.TubeGeometry(curve, state.fastPreview ? 18 : 36, Number(c.tube_radius) || 0.04, 8, false);
    } else if (Array.isArray(c.outer_contour) && c.outer_contour.length >= 3) {
      const sh = new THREE.Shape();
      c.outer_contour.forEach(([x, y], i) => i === 0 ? sh.moveTo(x, y) : sh.lineTo(x, y));
      sh.closePath();
      if (Array.isArray(c.holes)) {
        c.holes.forEach(hPts => {
          if (hPts && hPts.type === 'circle' && typeof hPts.r === 'number') {
            const hole = new THREE.Path();
            hole.absarc(hPts.x || 0, hPts.y || 0, hPts.r, 0, Math.PI * 2, true);
            sh.holes.push(hole);
          } else if (Array.isArray(hPts) && hPts.length >= 3) {
            const hole = new THREE.Path();
            hPts.forEach(([hx, hy], j) => j === 0 ? hole.moveTo(hx, hy) : hole.lineTo(hx, hy));
            hole.closePath();
            sh.holes.push(hole);
          }
        });
      }
      const thick = Number(c.thickness_z) || 0.28;
      geom = new THREE.ExtrudeGeometry(sh, {
        depth: thick,
        curveSegments: state.fastPreview ? 12 : 28,
        bevelEnabled:true,bevelThickness:0.024,bevelSize:0.020,bevelSegments:state.fastPreview?1:3
      });
      geom.translate(0, 0, -thick * 0.5);
    }
    if (!geom) return;

    const partMat = c.material === 'dark_steel' ? darkSteelMat : (c.material === 'bolt_steel' || c.material === 'stainless' ? boltSteelMat : metalMat);
    const mesh = new THREE.Mesh(geom, partMat);
    if (Array.isArray(c.pivot) && c.pivot.length === 2) {
      let py = c.pivot[1];
      if (isBottom || c.anchorToStockBelly) {
        const aType=classifyActionArchitecture(rifle);const isTwoP=["lever_tubular","break_ou","break_sxs","pump_semi_shotgun"].includes(aType);py=(isTwoP?-0.38:(evaluateStation(c.pivot[0]).yBot+0.56))-ex*2.1;
      } else if (isLug) {
        py = c.pivot[1] - ex * 0.45;
      } else {
        py = c.pivot[1] - ex * 0.8;
      }
      mesh.position.set(c.pivot[0], py, 0);
    }
    const grp = new THREE.Group();
    grp.name = `calibrated_contour_${k}`;
    grp.add(mesh);
    tagPartGroup(grp, c.name || k, `Calibrated Contour (${modelKey} • ${c.epistemic || 'Verified'})`);
    rifleGroup.add(grp);

    if (builtContourKeys) builtContourKeys.add(k);
    if (isLug) result.hasCalibratedLug = true;
    if (isBottom) result.hasCalibratedBottomMetal = true;
    result.count++;
  });

  return result;
}

export function buildActionForModel(ctx) {
  const {
    THREE, rifle, rifleGroup, isAssemblyView, state, ex, cyc,
    metalMat, boltSteelMat, darkSteelMat, castHousingMat,
    brassPillarMat, recessSlotMat,
    makeHollowRingGeometry, makeHelicalSpringGeometry,
    makeSculptedTriggerGeom, makeGuardBowGeom,
    frontScrewX, rearScrewX, lowerTangY2, evaluateStation, tagPartGroup
  } = ctx;

  const arch = classifyActionArchitecture(rifle);
  const fp = ctx.fp || {};
  const fpSc = fp.actionScrews || {};
  const fpLug = fp.recoilLug || {};
  const fpLi = fp.lowerInlet || {};
  const recLen = Math.max(4.6, rifle.receiverLength || ((fpSc.centerToCenter_in || 6.5) + 0.5));
  const recW = Math.max(0.95, rifle.receiverWidth || 1.30);
  const bblLen = Math.max(14, rifle.barrelLength || 22);
  const bblR = Math.max(0.30, (rifle.breechOD || 1.15) * 0.5);
  const pillarR = Math.max(0.14, (fpSc.pillarOD_in || 0.375) * 0.5);
  const lugW = Math.min(recW * 1.05, Math.max(0.65, fpLug.width_in || recW * 0.86));
  const lugT = Math.min(0.45, Math.max(0.18, fpLug.thickness_in || 0.28));
  const lugD = Math.min(0.95, Math.max(0.40, fpLug.depthBelowReceiver_in || 0.62));
  const magStart = (typeof fpLi.magWellStartX_in === 'number') ? fpLi.magWellStartX_in : -recLen * 0.68;
  const magEnd = (typeof fpLi.magWellEndX_in === 'number') ? fpLi.magWellEndX_in : -recLen * 0.20;
  const magLenDatum = Math.min(4.0, Math.max(1.8, Math.abs(magEnd - magStart)));
  const magCenterX = (magStart + magEnd) * 0.5;
  const magWDatum = Math.min(1.15, Math.max(0.55, fpLi.magWellWidth_in || 0.84));
  const magHDatum = Math.min(1.65, Math.max(0.85, (fpLi.magWellDepth_in || 2.10) * 0.58));
  const makeChRec=(l,h,w,r=0.14)=>{const sh=new THREE.Shape(),hw=w*0.5,hh=h*0.5;sh.moveTo(-hw,-hh+0.04);sh.lineTo(-hw,hh-r);sh.absarc(-hw+r,hh-r,r,Math.PI,Math.PI*0.5,true);sh.lineTo(hw-r,hh);sh.absarc(hw-r,hh-r,r,Math.PI*0.5,0,true);sh.lineTo(hw,-hh+0.04);sh.lineTo(hw-0.05,-hh);sh.lineTo(-hw+0.05,-hh);sh.closePath();const g=new THREE.ExtrudeGeometry(sh,{depth:l,curveSegments:12,bevelEnabled:true,bevelThickness:0.03,bevelSize:0.025,bevelSegments:2});g.rotateY(Math.PI/2);g.translate(-l,0,0);return g;};
  const showInternals = isAssemblyView || state.xrayMode;
  const _contourRes = buildCalibratedContourParts({
    ...ctx,
    partContours: ctx.partContours || (typeof window !== 'undefined' ? window.PART_CONTOURS : null)
  });

  const addSpring = (parent, r, wireR, len, turns, pos, rotZ = Math.PI / 2, mat = boltSteelMat) => {
    if (!makeHelicalSpringGeometry) return;
    const sp = new THREE.Mesh(makeHelicalSpringGeometry(r, wireR, len, turns), mat);
    sp.rotation.z = rotZ;
    sp.position.set(pos[0], pos[1], pos[2]);
    parent.add(sp);
  };

  const addHollowBoxMag = (parent, mx, my, mLen, mH, mW, tiltZ = 0) => {
    const g = new THREE.Group();
    g.position.set(mx, my, 0);
    g.rotation.z = tiltZ;
    [-mW * 0.5 + 0.03, mW * 0.5 - 0.03].forEach(zW => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(mLen, mH, 0.06), darkSteelMat);
      w.position.set(0, 0, zW);
      g.add(w);
    });
    [mLen * 0.5 - 0.03, -mLen * 0.5 + 0.03].forEach(xW => {
      const ew = new THREE.Mesh(new THREE.BoxGeometry(0.06, mH, mW), darkSteelMat);
      ew.position.set(xW, 0, 0);
      g.add(ew);
    });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(mLen + 0.16, 0.10, mW + 0.06), metalMat);
    floor.position.set(0, -mH * 0.5, 0);
    g.add(floor);
    const fol = new THREE.Mesh(new THREE.BoxGeometry(mLen - 0.18, 0.14, mW - 0.16), boltSteelMat);
    fol.position.set(0, mH * 0.22, 0);
    g.add(fol);
    const wPts = [
      new THREE.Vector3(-mLen * 0.26, -mH * 0.44, 0),
      new THREE.Vector3(mLen * 0.24, -mH * 0.18, 0),
      new THREE.Vector3(-mLen * 0.24, 0.0, 0),
      new THREE.Vector3(mLen * 0.18, mH * 0.16, 0),
    ];
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wPts), 14, 0.032, 6, false), boltSteelMat));
    parent.add(g);
    return g;
  };

  const addActionHardware = () => {
    buildActionDetails(arch,{THREE,rifleGroup,isAssemblyView,state,ex,recLen,recW,bblR,bblLen,metalMat,darkSteelMat,boltSteelMat,brassPillarMat,tagPartGroup});
    if (!((isAssemblyView && state.partVis.hardware) || state.xrayMode)) return;
    const hw = new THREE.Group();
    hw.position.y = -ex * 3.85;
    const fX = (typeof fpSc.frontX_in === 'number' && fpSc.frontX_in <= -0.35) ? fpSc.frontX_in : Math.min(-0.55, frontScrewX || -0.65);
    const rX = (typeof fpSc.rearX_in === 'number' && fpSc.rearX_in < fX - 2.0) ? fpSc.rearX_in : Math.min(fX - 4.5, rearScrewX || -7.15);
    const screwXs = arch === 'rimfire_semi' ? [fX] : [fX, rX];
    screwXs.forEach((sx, idx) => {
      const stS = evaluateStation(sx);
      const topY = -0.56;
      // Keep lever-action rear tang screw cleanly above finger lever loop
      const botY = (arch === 'lever_tubular' && idx === 1) ? -1.16 : Math.min(stS.yBot + 0.02, -1.35);
      const pLen = Math.max(0.55, topY - botY);
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(pillarR, pillarR, pLen, 16), brassPillarMat);
      pil.position.set(sx, (topY + botY) * 0.5, 0);
      hw.add(pil);
      const scr = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, pLen + 0.20, 14), boltSteelMat);
      scr.position.set(sx, (topY + botY) * 0.5 + 0.04, 0);
      hw.add(scr);
    });
    rifleGroup.add(hw);
  };

  // =========================================================================
  // 1. OVER/UNDER SHOTGUN & DOUBLE RIFLE (Browning US1578638A / Beretta 686)
  // =========================================================================
  if (buildExtraActionFamily(arch,{THREE,rifle,rifleGroup,isAssemblyView,state,ex,cyc,recLen,recW,bblR,bblLen,metalMat,darkSteelMat,boltSteelMat,brassPillarMat,makeGuardBowGeom,makeSculptedTriggerGeom,addHollowBoxMag,addActionHardware,tagPartGroup})) return;

  if (arch === 'break_ou') {
    if (!isAssemblyView || state.partVis.barrel) {
      const underGrp = new THREE.Group();
      const lowBbl = new THREE.Mesh(new THREE.CylinderGeometry(bblR * 0.72, bblR * 0.88, bblLen, 22), metalMat);
      lowBbl.rotation.z = Math.PI / 2;
      lowBbl.position.set(bblLen * 0.5, -bblR * 1.48, 0);
      underGrp.add(lowBbl);
      const ventRib = new THREE.Mesh(new THREE.BoxGeometry(bblLen * 0.96, 0.14, 0.30), darkSteelMat);
      ventRib.position.set(bblLen * 0.49, bblR * 0.96, 0);
      underGrp.add(ventRib);for(let vi=1;vi<=12;vi++){const vp=new THREE.Mesh(new THREE.BoxGeometry(0.16,0.14,0.22),darkSteelMat);vp.position.set(vi*(bblLen*0.92/13),bblR*0.86,0);underGrp.add(vp);}const fBead=new THREE.Mesh(new THREE.SphereGeometry(0.06,12,12),brassPillarMat);fBead.position.set(bblLen-0.25,bblR*1.06,0);underGrp.add(fBead);
      // Monoblock hinge trunnions + underlugs + twin automatic ejector hammers
      const mono = new THREE.Mesh(new THREE.BoxGeometry(1.65, bblR * 2.6, recW * 0.82), darkSteelMat);
      mono.position.set(0.62, -bblR * 0.72, 0);
      underGrp.add(mono);
      const trunnion = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, recW + 0.06, 16), boltSteelMat);
      trunnion.rotation.x = Math.PI / 2;
      trunnion.position.set(0.15, -bblR * 1.55, 0);
      underGrp.add(trunnion);
      [-0.24, 0.24].forEach(zEj => {
        const ejBar = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.12, 0.10), boltSteelMat);
        ejBar.position.set(0.45 - cyc * 0.38, -bblR * 0.72, zEj);
        underGrp.add(ejBar);
      });
      tagPartGroup(underGrp, 'O/U Monoblock, Stacked Barrel & Ejectors', 'Monoblock trunnions, lower barrel, vent rib & twin ejectors');
      rifleGroup.add(underGrp);
    }
    if (!isAssemblyView || state.partVis.upperRec) {
      const recGrp = new THREE.Group();
      recGrp.position.y = ex * 0.8;
      // Twin hollowed side fences & standing breech framing internal hammers
      [-recW * 0.42, recW * 0.42].forEach(zW => {
        const wallShape = new THREE.Shape();
        wallShape.moveTo(0.10, 0.45);
        wallShape.lineTo(-1.85, 0.45);
        wallShape.quadraticCurveTo(-2.65, 0.38, -3.65, -0.18);
        wallShape.lineTo(-4.85, -0.42);
        wallShape.lineTo(-4.85, -0.82);
        wallShape.lineTo(-2.85, -1.25);
        wallShape.lineTo(0.10, -1.25);
        wallShape.closePath();
        const wGeom = new THREE.ExtrudeGeometry(wallShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
        wGeom.translate(0, 0, zW - 0.07);
        recGrp.add(new THREE.Mesh(wGeom, boltSteelMat));
      });
      const breechFace = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.65, recW * 0.92), boltSteelMat);
      breechFace.position.set(-0.20, -0.40, 0);
      recGrp.add(breechFace);
      const bottomBar = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.22, recW * 0.92), boltSteelMat);
      bottomBar.position.set(-1.42, -1.16, 0);
      recGrp.add(bottomBar);
      // Sliding underbolt locking bar (retracts rearward on cyc)
      const lockBolt = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.20, recW * 0.56), darkSteelMat);
      lockBolt.position.set(-0.72 - cyc * 0.35, -0.92, 0);
      recGrp.add(lockBolt);
      // Top Opening Lever + Spindle + Tang Safety Slide
      const leverPivot = new THREE.Group();
      leverPivot.position.set(-2.35, 0.42, 0);
      leverPivot.rotation.y = -cyc * 0.42;
      const topLev = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.14, 0.24), darkSteelMat);
      topLev.position.set(-0.62, 0.06, 0);
      leverPivot.add(topLev);
      const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.38, 12), darkSteelMat);
      spindle.position.set(0, -0.68, 0);
      leverPivot.add(spindle);
      recGrp.add(leverPivot);
      const tangSaf = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.26), darkSteelMat);
      tangSaf.position.set(-3.95, -0.18, 0);
      recGrp.add(tangSaf);
      const ouTangSafe=new THREE.Mesh(new THREE.BoxGeometry(0.45,0.10,0.22),boltSteelMat);ouTangSafe.position.set(-3.55,0.12,0);recGrp.add(ouTangSafe);
      tagPartGroup(recGrp, `${rifle.name} O/U Boxlock & Underbolt`, 'Hollowed boxlock frame, sliding underbolt & top lever spindle');
      rifleGroup.add(recGrp);
    }
    if (!isAssemblyView || state.partVis.boltGroup) {
      // Twin internal hammers, helical hammer springs, cocking rods & angled firing pins
      const intGrp = new THREE.Group();
      intGrp.position.y = ex * 1.4;
      [-0.20, 0.20].forEach((zH, idx) => {
        const hamPivot = new THREE.Group();
        hamPivot.position.set(-1.55, -0.82, zH);
        hamPivot.rotation.z = -0.18 + cyc * 0.65;
        const ham = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.72, 0.12), darkSteelMat);
        ham.position.set(0.08, 0.32, 0);
        hamPivot.add(ham);
        intGrp.add(hamPivot);
        if (showInternals) addSpring(intGrp, 0.085, 0.018, 0.88, 9, [-2.12, -0.58, zH], Math.PI / 2, boltSteelMat);
        // Cocking rod from forend iron to hammer
        const cRod = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.10, 0.08), boltSteelMat);
        cRod.position.set(-0.65 - cyc * 0.22, -1.04, zH);
        intGrp.add(cRod);
        // Angled upper/lower firing pin
        const fPin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.95, 10), boltSteelMat);
        fPin.rotation.z = Math.PI / 2 + (idx === 0 ? 0.18 : -0.14);
        fPin.position.set(-0.65, idx === 0 ? -0.05 : -0.78, zH * 0.5);
        intGrp.add(fPin);
      });
      tagPartGroup(intGrp, 'O/U Twin Hammers, Cocking Rods & Firing Pins', 'Internal coil-driven hammers, cocking rods & stacked firing pins');
      rifleGroup.add(intGrp);
    }
    if (!isAssemblyView || state.partVis.triggerGroup) {
      const tgGrp = new THREE.Group();
      // Single-selective trigger + inertia block
      const inertiaBlk = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.42, 0.26), castHousingMat);
      inertiaBlk.position.set(-3.45, -0.95 - ex * 1.4, 0);
      tgGrp.add(inertiaBlk);
      const ouBelly = (typeof lowerTangY2 === 'number' && Number.isFinite(lowerTangY2)) ? Math.max(-1.45, Math.min(-1.05, lowerTangY2)) : -1.24;
      const tgBow = new THREE.Mesh(makeGuardBowGeom(-3.10, -4.85, ouBelly - ex * 1.6, ouBelly - 0.84 - ex * 1.6, 0.42, 0.09), metalMat);
      tgGrp.add(tgBow);
      const trigger = new THREE.Mesh(makeSculptedTriggerGeom({ length: 0.70, width: 0.135, depth: 0.09, bow: 0.14 }), boltSteelMat);
      trigger.position.set(-3.95, ouBelly + 0.02 - ex * 1.5, 0);
      tgGrp.add(trigger);
      const fIron = new THREE.Mesh(new THREE.BoxGeometry(2.10, 0.14, Math.min(1.05, recW * 0.72)), darkSteelMat);
      fIron.position.set(1.15, -1.02 - ex * 0.6, 0);
      tgGrp.add(fIron);
      rifleGroup.add(tgGrp);
    }
    addActionHardware();
    return;
  }

  // =========================================================================
  // 2. SIDE-BY-SIDE & BREAK-ACTION SINGLE-SHOT (Anson & Deeley US207038A / M21)
  // =========================================================================
  if (arch === 'break_sxs') {
    const isSingle = /model37|handi|topper|scout|k95|k5|badger/.test((rifle.id + ' ' + rifle.name).toLowerCase());
    if (!isSingle && (!isAssemblyView || state.partVis.barrel)) {
      const sxsGrp = new THREE.Group();
      [-bblR * 0.88, bblR * 0.88].forEach(zOff => {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(bblR * 0.72, bblR * 0.88, bblLen, 20), metalMat);
        b.rotation.z = Math.PI / 2;
        b.position.set(bblLen * 0.5, 0, zOff);
        sxsGrp.add(b);
      });
      const centerRib = new THREE.Mesh(new THREE.BoxGeometry(bblLen * 0.95, 0.14, 0.28), darkSteelMat);
      centerRib.position.set(bblLen * 0.48, bblR * 0.62, 0);
      sxsGrp.add(centerRib);const sxsBead=new THREE.Mesh(new THREE.SphereGeometry(0.06,12,12),brassPillarMat);sxsBead.position.set(bblLen-0.25,bblR*0.74,0);sxsGrp.add(sxsBead);
      // Twin under-barrel lumps for Purdey double underbolt
      [0.45, 1.55].forEach(lx => {
        const lump = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.68, 0.34), darkSteelMat);
        lump.position.set(lx, -bblR * 0.95, 0);
        sxsGrp.add(lump);
      });
      tagPartGroup(sxsGrp, 'Side-by-Side Barrels & Under-Lumps', 'Twin barrels, concave rib & Purdey locking lumps');
      rifleGroup.add(sxsGrp);
    }
    if (!isAssemblyView || state.partVis.upperRec) {
      const recGrp = new THREE.Group();
      recGrp.position.y = ex * 0.8;
      const sxsW = isSingle ? recW : Math.max(recW, bblR * 3.4);
      const recShape = new THREE.Shape();
      recShape.moveTo(0.10, 0.36);
      recShape.lineTo(-1.75, 0.36);
      recShape.quadraticCurveTo(-2.45, 0.24, -3.55, -0.22);
      recShape.lineTo(-4.85, -0.40);
      recShape.lineTo(-4.85, -0.78);
      recShape.lineTo(-2.55, -0.95);
      recShape.lineTo(0.10, -0.82);
      recShape.closePath();
      const recGeom = new THREE.ExtrudeGeometry(recShape, { depth: sxsW, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 3 });
      recGeom.translate(0, 0, -sxsW * 0.5);
      recGrp.add(new THREE.Mesh(recGeom, boltSteelMat));
      // Purdey sliding double underbolt + top lever
      const purdeyBolt = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, 0.36), darkSteelMat);
      purdeyBolt.position.set(-0.65 - cyc * 0.32, -0.68, 0);
      recGrp.add(purdeyBolt);
      const sxsSafe=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.10,0.20),boltSteelMat);sxsSafe.position.set(-3.35,0.06,0);recGrp.add(sxsSafe);
      const topLev = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.13, 0.22), darkSteelMat);
      topLev.position.set(-2.75, 0.34, 0);
      topLev.rotation.y = -cyc * 0.40;
      recGrp.add(topLev);
      // Internal boxlock/sidelock hammers & V-mainsprings
      (isSingle ? [0] : [-0.34, 0.34]).forEach(zL => {
        const ham = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.12), darkSteelMat);
        ham.position.set(-1.35, -0.35, zL);
        ham.rotation.z = -0.15 + cyc * 0.55;
        recGrp.add(ham);
        const vSpr = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.08), boltSteelMat);
        vSpr.position.set(-2.05, -0.52, zL);
        recGrp.add(vSpr);
      });
      tagPartGroup(recGrp, `${rifle.name} Boxlock, Purdey Bolt & Hammers`, 'Anson & Deeley boxlock, Purdey underbolt & internal hammers');
      rifleGroup.add(recGrp);
    }
    if (!isAssemblyView || state.partVis.triggerGroup) {
      const tgBow = new THREE.Mesh(makeGuardBowGeom(-2.95, -4.95, -1.15 - ex * 1.6, -2.05 - ex * 1.6, 0.42, 0.09), metalMat);
      rifleGroup.add(tgBow);
      const trigXs = isSingle ? [-3.95] : [-3.68, -4.22];
      trigXs.forEach(tx => {
        const trigger = new THREE.Mesh(makeSculptedTriggerGeom({ length: 0.70, width: 0.13, depth: 0.09, bow: 0.14 }), boltSteelMat);
        trigger.position.set(tx, -1.12 - ex * 1.5, 0);
        rifleGroup.add(trigger);
      });
    }
    addActionHardware();
    return;
  }

  // =========================================================================
  // 3. PUMP & SEMI-AUTO SHOTGUNS (Rem 870 US2675638A / Benelli US3618456A)
  // =========================================================================
  if (arch === 'pump_semi_shotgun') {
    const isPump = /870|500|590|ithaca|bps|nova/.test((rifle.id + ' ' + rifle.name).toLowerCase());
    const tubeLen = Math.min(bblLen - 2.0, 17.5);
    if (!isAssemblyView || state.partVis.lowerMag) {
      const tubeGrp = new THREE.Group();
      tubeGrp.position.y = -ex * 1.2;
      const magTube = new THREE.Mesh(makeHollowRingGeometry(0.46, 0.39, tubeLen), darkSteelMat);
      magTube.position.set(tubeLen * 0.5, -0.78, 0);
      tubeGrp.add(magTube);
      // Internal tube follower + helical magazine spring
      const tubeFol = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.65, 16), brassPillarMat);
      tubeFol.rotation.z = Math.PI / 2;
      tubeFol.position.set(0.65, -0.78, 0);
      tubeGrp.add(tubeFol);
      if (showInternals) addSpring(tubeGrp, 0.28, 0.032, tubeLen * 0.72, 22, [tubeLen * 0.52, -0.78, 0]);
      const mCap=new THREE.Mesh(new THREE.CylinderGeometry(0.49,0.49,0.75,18),darkSteelMat);mCap.rotation.z=Math.PI/2;mCap.position.set(tubeLen+0.32,-0.78,0);tubeGrp.add(mCap);
      tagPartGroup(tubeGrp, 'Hollow Mag Tube, Follower & Spring', 'Under-barrel tubular magazine with high-vis follower & coil spring');
      rifleGroup.add(tubeGrp);
    }
    if (!isAssemblyView || state.partVis.upperRec) {
      const recGrp = new THREE.Group();
      recGrp.position.y = ex * 0.8;
      const sgRec=new THREE.Mesh(makeChRec(recLen,1.62,recW,recW*0.36),metalMat);sgRec.position.set(0,-0.08,0);recGrp.add(sgRec);
      const ePort = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.58, 0.12), recessSlotMat);
      ePort.position.set(-recLen * 0.42, 0.10, recW * 0.48);
      recGrp.add(ePort);
      // Recoil spring tube extending into buttstock for semi-autos
      if (!isPump) {
        const recTube = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 5.2, 16), darkSteelMat);
        recTube.rotation.z = Math.PI / 2 + 0.16;
        recTube.position.set(-recLen - 2.35, -0.45, 0);
        recGrp.add(recTube);
      }
      tagPartGroup(recGrp, `${rifle.name} Shotgun Receiver`, isPump ? 'Slab-sided pump receiver & ejection port' : 'Semi-auto receiver & buttstock recoil spring tube');
      rifleGroup.add(recGrp);
    }
    if (!isAssemblyView || state.partVis.boltGroup) {
      const bGrp = new THREE.Group();
      bGrp.position.set(-cyc * 2.9 - ex * 1.6, ex * 1.4, 0);
      const boltCarrier = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.58, 0.62), boltSteelMat);
      boltCarrier.position.set(-recLen * 0.42, 0.10, 0.08);
      bGrp.add(boltCarrier);
      if (isPump) {
        // Twin Rem 870 / Mossberg steel action bars linking forend slide to bolt carrier
        [-0.48, 0.48].forEach(zBar => {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.16, 0.08), boltSteelMat);
          bar.position.set(1.85, -0.45, zBar);
          bGrp.add(bar);
        });
      } else {
        // Rotating Benelli inertia bolt head + internal inertia spring + charging handle
        const rotHead = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.95, 16), boltSteelMat);
        rotHead.rotation.z = Math.PI / 2;
        rotHead.rotation.x = cyc * 0.85;
        rotHead.position.set(-recLen * 0.42 + 1.55, 0.10, 0);
        bGrp.add(rotHead);
        if (showInternals) addSpring(bGrp, 0.16, 0.025, 1.15, 10, [-recLen * 0.42 + 0.45, 0.10, 0]);
        const chHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.85, 14), boltSteelMat);
        chHandle.rotation.x = Math.PI / 2;
        chHandle.position.set(-recLen * 0.52, 0.10, recW * 0.5 + 0.36);
        bGrp.add(chHandle);
      }
      tagPartGroup(bGrp, isPump ? 'Pump Bolt Carrier & Twin Action Bars' : 'Semi-Auto Inertia Bolt & Carrier', isPump ? 'Dual action bars & locking slide' : 'Rotating bolt head, inertia spring & charging handle');
      rifleGroup.add(bGrp);
    }
    if (!isAssemblyView || state.partVis.triggerGroup) {
      const tgGrp = new THREE.Group();
      // Pivoting bottom shell carrier / elevator lifter (lifts upward on cycle!)
      const lifterPivot = new THREE.Group();
      lifterPivot.position.set(-recLen * 0.56, -0.82 - ex * 1.5, 0);
      lifterPivot.rotation.z = cyc * 0.42;
      const lifter = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.10, 0.64), boltSteelMat);
      lifter.position.set(1.25, 0, 0);
      lifterPivot.add(lifter);
      tgGrp.add(lifterPivot);
      // Removable trigger-plate housing + internal hammer
      const tpPlate = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.48, 0.46), castHousingMat);
      tpPlate.position.set(-recLen * 0.68, -0.82 - ex * 1.5, 0);
      tgGrp.add(tpPlate);
      const intHam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.68, 0.18), darkSteelMat);
      intHam.position.set(-recLen * 0.64, -0.48 - ex * 1.5, 0);
      intHam.rotation.z = -0.25 + cyc * 0.85;
      tgGrp.add(intHam);
      const tgBow = new THREE.Mesh(makeGuardBowGeom(-recLen * 0.56, -recLen * 0.84, -1.02 - ex * 1.6, -1.92 - ex * 1.6, 0.42, 0.095), darkSteelMat);
      tgGrp.add(tgBow);
      const trigger = new THREE.Mesh(makeSculptedTriggerGeom({ length: 0.72, width: 0.14, depth: 0.095, bow: 0.14 }), boltSteelMat);
      trigger.position.set(-recLen * 0.70, -1.00 - ex * 1.5, 0);
      tgGrp.add(trigger);
      rifleGroup.add(tgGrp);
    }
    addActionHardware();
    return;
  }

  // =========================================================================
  // 4. CLASSIC LEVER-ACTIONS (Win 94 US524702A / Marlin 336 US549722A / BLR)
  // =========================================================================
  if (arch === 'lever_tubular') {
    const hasBoxMag = /blr|longranger|savage_99/.test((rifle.id + ' ' + rifle.name).toLowerCase());
    if (!isAssemblyView || state.partVis.lowerMag) {
      const magGrp = new THREE.Group();
      if (hasBoxMag) {
        addHollowBoxMag(magGrp, -recLen * 0.42, -1.25 - ex * 2.5, 2.85, 1.25, 0.76);
      } else {
        const tubeLen = Math.min(bblLen - 1.2, 18.5);
        const magTube = new THREE.Mesh(makeHollowRingGeometry(0.32, 0.26, tubeLen), metalMat);
        magTube.position.set(tubeLen * 0.5, -0.64 - ex * 1.0, 0);
        magGrp.add(magTube);
        const fol = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.55, 14), brassPillarMat);
        fol.rotation.z = Math.PI / 2;
        fol.position.set(0.55, -0.64 - ex * 1.0, 0);
        magGrp.add(fol);
        if (showInternals) addSpring(magGrp, 0.19, 0.024, tubeLen * 0.72, 24, [tubeLen * 0.52, -0.64 - ex * 1.0, 0]);
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.18, 0.86), darkSteelMat);
        band.position.set(tubeLen * 0.72, -0.32, 0);
        magGrp.add(band);
      }
      rifleGroup.add(magGrp);
    }
    if (!isAssemblyView || state.partVis.upperRec) {
      const recGrp = new THREE.Group();
      recGrp.position.y = ex * 0.8;
      const lRec=new THREE.Mesh(makeChRec(recLen,1.50,recW*0.86,0.20),metalMat);lRec.position.set(0,-0.12,0);recGrp.add(lRec);const lPort=new THREE.Mesh(new THREE.BoxGeometry(2.15,0.42,0.08),recessSlotMat);lPort.position.set(-recLen*0.42,0.16,recW*0.43);recGrp.add(lPort);
      const recTang = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, recW * 0.56), metalMat);
      recTang.position.set(-recLen - 0.52, 0.44, 0);
      recGrp.add(recTang);
      const gate=new THREE.Mesh(new THREE.CylinderGeometry(0.20,0.20,0.06,16),boltSteelMat);gate.rotation.x=Math.PI/2;gate.scale.set(2.9,1,1);gate.position.set(-recLen*0.36,-0.22,recW*0.44);
      recGrp.add(gate);
      // Exposed external hammer + internal wrist mainspring & hammer strut
      const hamPivot = new THREE.Group();
      hamPivot.position.set(-recLen + 0.35, 0.22, 0);
      hamPivot.rotation.z = 0.12 + cyc * 0.78;
      const hamSpur = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.28, 0.24), darkSteelMat);
      hamSpur.position.set(-0.22, 0.36, 0);
      hamSpur.rotation.z = -0.35;
      hamPivot.add(hamSpur);
      recGrp.add(hamPivot);
      const mainStrut = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.14, 0.18), boltSteelMat);
      mainStrut.position.set(-recLen - 0.55, -0.36, 0);
      mainStrut.rotation.z = 0.22;
      recGrp.add(mainStrut);
      tagPartGroup(recGrp, `${rifle.name} Lever Receiver & Hammer`, 'Hollowed slab frame, loading gate, external hammer & mainspring');
      rifleGroup.add(recGrp);
    }
    if (!isAssemblyView || state.partVis.boltGroup) {
      const bGrp = new THREE.Group();
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(recLen * 0.62, 0.44, recW * 0.52), boltSteelMat);
      bolt.position.set(-recLen * 0.44 - cyc * 2.4 - ex * 1.8, 0.28 + ex * 1.4, 0);
      bGrp.add(bolt);
      // Vertical rising steel locking bolt (drops down -0.58" as lever opens!)
      const lockBlock = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.96, recW * 0.56), darkSteelMat);
      lockBlock.position.set(-recLen * 0.74, -0.14 - cyc * 0.58 + ex * 1.1, 0);
      bGrp.add(lockBlock);
      // Pivoting brass/steel cartridge carrier lifter (rises on open cycle!)
      const carrierPivot = new THREE.Group();
      carrierPivot.position.set(-recLen * 0.62, -0.62 - ex * 1.1, 0);
      carrierPivot.rotation.z = cyc * 0.32;
      const carrier = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.24, recW * 0.48), brassPillarMat);
      carrier.position.set(1.12, 0, 0);
      carrierPivot.add(carrier);
      bGrp.add(carrierPivot);
      tagPartGroup(bGrp, 'Lever Bolt, Rising Locking Block & Carrier', 'Reciprocating bolt, vertical locking lug & pivoting cartridge lifter');
      rifleGroup.add(bGrp);
    }
    if (!isAssemblyView || state.partVis.triggerGroup) {
      if(!_contourRes.hasCalibratedBottomMetal){
const levPivot = new THREE.Group();
      levPivot.position.set(-recLen * 0.42, -0.74 - ex * 1.6, 0);
      levPivot.rotation.z = -cyc * 0.96;
      const loop = new THREE.Mesh(makeGuardBowGeom(0, -3.45, 0, -1.05, 0.42, 0.11), metalMat);
      levPivot.add(loop);
      rifleGroup.add(levPivot);
}
      const trigger = new THREE.Mesh(makeSculptedTriggerGeom({ length: 0.72, width: 0.135, depth: 0.095, bow: 0.14 }), boltSteelMat);
      trigger.position.set(-recLen * 0.64, -0.78 - ex * 1.5, 0);
      rifleGroup.add(trigger);
    }
    addActionHardware();
    return;
  }

  // =========================================================================
  // 5. MSR / SEMI-AUTO BATTLE & HUNTING (Stoner AR-15 US2951424A / M1 Garand)
  // =========================================================================
  if (arch === 'msr_semi') {
    const gasX = Math.min(bblLen * 0.55, 11.0);
    if (!isAssemblyView || state.partVis.upperRec) {
      const recGrp = new THREE.Group();
      recGrp.position.y = ex * 0.8;
      const upRec=new THREE.Mesh(makeChRec(recLen,1.08,recW,0.22),darkSteelMat);upRec.position.set(0,0.12,0);recGrp.add(upRec);const bDef=new THREE.Mesh(new THREE.BoxGeometry(0.55,0.44,0.28),darkSteelMat);bDef.position.set(-recLen*0.66,0.16,recW*0.54);recGrp.add(bDef);const fAsst=new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.12,0.68,12),darkSteelMat);fAsst.rotation.set(0,0.35,Math.PI/2);fAsst.position.set(-recLen*0.80,0.06,recW*0.56);recGrp.add(fAsst);const a2Muz=new THREE.Mesh(makeHollowRingGeometry(0.43,0.24,1.65),darkSteelMat);a2Muz.position.set(bblLen+0.72,0,0);recGrp.add(a2Muz);
      const picRail = new THREE.Mesh(new THREE.BoxGeometry(recLen * 1.15, 0.22, 0.84), darkSteelMat);
      picRail.position.set(-recLen * 0.44, 0.72, 0);
      recGrp.add(picRail);for(let pi=0;pi<10;pi++){const sl=new THREE.Mesh(new THREE.BoxGeometry(0.20,0.06,0.86),recessSlotMat);sl.position.set(-0.35-pi*(recLen*0.105),0.83,0);recGrp.add(sl);}
      const lowRec=new THREE.Mesh(makeChRec(recLen*0.88,1.02,recW*0.94,0.12),metalMat);lowRec.position.set(-recLen*0.08,-0.82,0);recGrp.add(lowRec);
      const ePort = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.48, 0.12), recessSlotMat);
      ePort.position.set(-recLen * 0.40, 0.16, recW * 0.49);
      recGrp.add(ePort);
      // Gas block + stainless direct-impingement gas tube running into upper receiver
      const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 0.72), darkSteelMat);
      gasBlock.position.set(gasX, 0.24, 0);
      recGrp.add(gasBlock);
      const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, gasX + 1.2, 12), boltSteelMat);
      gasTube.rotation.z = Math.PI / 2;
      gasTube.position.set((gasX - 1.2) * 0.5, 0.46, 0);
      recGrp.add(gasTube);
      // Receiver extension / buffer tube + reciprocating buffer & helical recoil spring
      const bufTube = new THREE.Mesh(makeHollowRingGeometry(0.56, 0.46, 6.8), darkSteelMat);
      bufTube.position.set(-recLen - 3.4, 0.12, 0);
      recGrp.add(bufTube);
      const bufWeight = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 2.25, 16), boltSteelMat);
      bufWeight.rotation.z = Math.PI / 2;
      bufWeight.position.set(-recLen - 1.25 - cyc * 3.1, 0.12, 0);
      recGrp.add(bufWeight);
      if (showInternals) addSpring(recGrp, 0.36, 0.036, Math.max(1.8, 5.4 - cyc * 2.8), 18, [-recLen - 4.1 - cyc * 1.4, 0.12, 0]);
      tagPartGroup(recGrp, `${rifle.name} Split Receiver, Gas Tube & Buffer`, 'Upper/lower receiver, gas tube, buffer tube & recoil spring');
      rifleGroup.add(recGrp);
    }
    if (!isAssemblyView || state.partVis.boltGroup) {
      const bcgGrp = new THREE.Group();
      bcgGrp.position.set(-cyc * 3.1 - ex * 2.0, ex * 1.6, 0);
      const carrier = new THREE.Mesh(makeHollowRingGeometry(0.38, 0.24, 3.8), boltSteelMat);
      carrier.position.set(-recLen * 0.48, 0.12, 0);
      bcgGrp.add(carrier);
      const gasKey = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.26, 0.26), darkSteelMat);
      gasKey.position.set(-recLen * 0.40, 0.52, 0);
      bcgGrp.add(gasKey);
      // Multi-lug rotating bolt head + cam pin + firing pin
      const boltHead = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 1.35, 16), boltSteelMat);
      boltHead.rotation.z = Math.PI / 2;
      boltHead.rotation.x = cyc * 0.45;
      boltHead.position.set(-recLen * 0.48 + 2.1, 0.12, 0);
      bcgGrp.add(boltHead);
      for (let li = 0; li < 7; li++) {
        const a = (li * Math.PI * 2) / 7 + cyc * 0.45;
        const lug = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.10, 0.10), boltSteelMat);
        lug.position.set(-recLen * 0.48 + 2.55, 0.12 + Math.sin(a) * 0.25, Math.cos(a) * 0.25);
        bcgGrp.add(lug);
      }
      const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.6, 10), darkSteelMat);
      fp.rotation.z = Math.PI / 2;
      fp.position.set(-recLen * 0.48, 0.12, 0);
      bcgGrp.add(fp);
      tagPartGroup(bcgGrp, 'Hollow BCG, 7-Lug Rotating Bolt & Gas Key', 'Multi-lug Stoner bolt, carrier key & firing pin');
      rifleGroup.add(bcgGrp);
    }
    if (!isAssemblyView || state.partVis.lowerMag) {
      const mGrp = new THREE.Group();
      addHollowBoxMag(mGrp, -recLen * 0.34, -2.55 - ex * 3.1, 2.45, 3.45, 0.92, 0.12);
      tagPartGroup(mGrp, 'Hollow Detachable Box Magazine', '4-wall mag body, anti-tilt follower & W-spring');
      rifleGroup.add(mGrp);
    }
    if (!isAssemblyView || state.partVis.triggerGroup) {
      const tgGrp = new THREE.Group();
      // Internal pivoting AR hammer + disconnector + selector drum
      const ham = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.92, 0.22), darkSteelMat);
      ham.position.set(-recLen * 0.62, -0.58 - ex * 1.5, 0);
      ham.rotation.z = -0.25 + cyc * 1.15;
      tgGrp.add(ham);
      const selDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, recW + 0.18, 12), darkSteelMat);
      selDrum.rotation.x = Math.PI / 2;
      selDrum.position.set(-recLen * 0.80, -0.86 - ex * 1.5, 0);
      tgGrp.add(selDrum);
      const tgBow = new THREE.Mesh(makeGuardBowGeom(-recLen * 0.58, -recLen * 0.88, -1.32 - ex * 1.7, -2.18 - ex * 1.7, 0.44, 0.095), darkSteelMat);
      tgGrp.add(tgBow);
      const trigger = new THREE.Mesh(makeSculptedTriggerGeom({ length: 0.74, width: 0.14, depth: 0.095, bow: 0.12 }), boltSteelMat);
      trigger.position.set(-recLen * 0.72, -1.30 - ex * 1.5, 0);
      tgGrp.add(trigger);
      rifleGroup.add(tgGrp);
    }
    addActionHardware();
    return;
  }

  // =========================================================================
  // 6. AG-42B / HAKIM (Erik Eklund US2398912A Direct-Impingement Tilting Bolt)
  // =========================================================================
  if (arch === 'ag42b') {
    if (!isAssemblyView || state.partVis.upperRec) {
      const recGrp = new THREE.Group();
      recGrp.position.y = ex * 0.7;
      const recBox=new THREE.Mesh(makeChRec(9.2,1.32,1.44,0.22),metalMat);recBox.position.set(0,0.05,0);recGrp.add(recBox);
      const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 15.5, 14), boltSteelMat);
      gasTube.rotation.z = Math.PI / 2;
      gasTube.position.set(7.75, 0.68 + ex * 0.4, 0);
      recGrp.add(gasTube);
      rifleGroup.add(recGrp);
    }
    if (!isAssemblyView || state.partVis.boltGroup) {
      const covGrp = new THREE.Group();
      covGrp.position.set(-(ex * 2.4 + cyc * 3.8), ex * 2.2, 0);
      const cover=new THREE.Mesh(makeChRec(6.8,0.50,1.50,0.34),darkSteelMat);cover.position.set(-1.4,0.74,0);covGrp.add(cover);
      // Direct-impingement gas cup + tilting rear-locking bolt + twin nested recoil springs
      const gasCup = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.55, 14), boltSteelMat);
      gasCup.rotation.z = Math.PI / 2;
      gasCup.position.set(-1.25, 0.68, 0);
      covGrp.add(gasCup);
      const tiltBolt = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.46, 0.78), boltSteelMat);
      tiltBolt.position.set(-3.45, 0.18, 0);
      tiltBolt.rotation.z = cyc * 0.08;
      covGrp.add(tiltBolt);
      if (showInternals) {
        [-0.24, 0.24].forEach(zS => addSpring(covGrp, 0.11, 0.02, 4.2, 16, [-6.8, 0.35, zS]));
      }
      [-0.84, 0.84].forEach(zK => {
        const knob = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.34, 16), boltSteelMat);
        knob.rotation.z = zK > 0 ? -Math.PI / 2 : Math.PI / 2;
        knob.rotation.x = zK > 0 ? Math.PI / 2 : -Math.PI / 2;
        knob.position.set(-6.1, 0.74, zK);
        covGrp.add(knob);
      });
      rifleGroup.add(covGrp);
    }
    if (!isAssemblyView || state.partVis.lowerMag) {
      const mGrp = new THREE.Group();
      addHollowBoxMag(mGrp, -3.1, -2.35 - ex * 3.1, 3.4, 2.35, 0.92);
      rifleGroup.add(mGrp);
    }
    if (!isAssemblyView || state.partVis.triggerGroup) {
      const tgBow = new THREE.Mesh(makeGuardBowGeom(-5.05, -6.65, -1.64 - ex * 1.8, -2.48 - ex * 1.8, 0.38, 0.09), metalMat);
      rifleGroup.add(tgBow);
      const trigger = new THREE.Mesh(makeSculptedTriggerGeom({ length: 0.74, width: 0.135, depth: 0.095, bow: 0.14 }), boltSteelMat);
      trigger.position.set(-5.82, -1.56 - ex * 1.6, 0);
      rifleGroup.add(trigger);
    }
    addActionHardware();
    return;
  }

  // =========================================================================
  // 7. FALLING-BLOCK SINGLE-SHOTS & MUZZLELOADERS (Ruger No.1 US3358398A / Sharps)
  // =========================================================================
  if (arch === 'falling_block_muzzle') {
    const isMuzzle = String(rifle.category || '').toLowerCase().includes('muzzleloader') || /lyman|penn|brown_bess|hawken|knight/.test(rifle.id.toLowerCase());
    if (!isAssemblyView || state.partVis.upperRec) {
      const recGrp = new THREE.Group();
      recGrp.position.y = ex * 0.8;
      if (isMuzzle) {
        const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.96, 0.22), boltSteelMat);
        lockPlate.position.set(-1.95, -0.15, recW * 0.48);
        recGrp.add(lockPlate);
        // Internal tumbler, sear & V-mainspring behind lockplate
        const tumbler = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.24, 16), darkSteelMat);
        tumbler.rotation.x = Math.PI / 2;
        tumbler.position.set(-1.55, -0.15, recW * 0.26);
        recGrp.add(tumbler);
        const vMain = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.14, 0.12), boltSteelMat);
        vMain.position.set(-0.65, -0.26, recW * 0.26);
        recGrp.add(vMain);
        const ham = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, 0.24), darkSteelMat);
        ham.position.set(-1.35, 0.45, recW * 0.62);
        ham.rotation.z = 0.25 + cyc * 0.75;
        recGrp.add(ham);
        const ramrod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, bblLen * 0.92, 12), brassPillarMat);
        ramrod.rotation.z = Math.PI / 2;
        ramrod.position.set(bblLen * 0.48, -0.68, 0);
        recGrp.add(ramrod);[0.24,0.52,0.78].forEach(tf=>{const th=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.22,0.65,14),brassPillarMat);th.rotation.z=Math.PI/2;th.position.set(bblLen*tf,-0.68,0);recGrp.add(th);});
      } else {
        const fbW = Math.min(1.22, recW);
        const fbRec=new THREE.Mesh(makeChRec(3.45,1.55,fbW,0.22),boltSteelMat);fbRec.position.set(-0.02,-0.22,0);recGrp.add(fbRec);const fbTr=new THREE.Mesh(new THREE.BoxGeometry(1.45,0.18,fbW*0.48),recessSlotMat);fbTr.position.set(-1.55,0.52,0);recGrp.add(fbTr);
        const fbTang = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, fbW * 0.56), metalMat);
        fbTang.position.set(-4.15, 0.44, 0);
        recGrp.add(fbTang);
        const block = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.25, recW * 0.66), darkSteelMat);
        block.position.set(-1.45, -0.10 - cyc * 0.85, 0);
        recGrp.add(block);
        // Internal hammer + coil mainspring + pivoting extractor lever
        const fbHam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.86, 0.24), darkSteelMat);
        fbHam.position.set(-2.45, -0.25, 0);
        fbHam.rotation.z = -0.15 + cyc * 0.72;
        recGrp.add(fbHam);
        const extLev = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 0.22), boltSteelMat);
        extLev.position.set(-0.55 - cyc * 0.25, 0.12, 0);
        extLev.rotation.z = cyc * 0.35;
        recGrp.add(extLev);
      }
      tagPartGroup(recGrp, `${rifle.name} ${isMuzzle ? 'Sidelock Internals & Ramrod' : 'Falling-Block & Extractor'}`, isMuzzle ? 'Lockplate, tumbler, V-spring & hammer' : 'Vertical falling breechblock, hammer & pivoting extractor');
      rifleGroup.add(recGrp);
    }
    if (!isAssemblyView || state.partVis.triggerGroup) {
      const levPivot = new THREE.Group();
      levPivot.position.set(-1.85, -1.05 - ex * 1.6, 0);
      if (!isMuzzle) levPivot.rotation.z = -cyc * 0.85;
      const bow = new THREE.Mesh(makeGuardBowGeom(-0.65, -2.55, 0, -0.95, 0.42, 0.095), metalMat);
      levPivot.add(bow);
      rifleGroup.add(levPivot);
      // Double-set triggers on muzzleloaders / single on Ruger No.1
      (isMuzzle ? [-3.25, -3.72] : [-3.45]).forEach(tx => {
        const trigger = new THREE.Mesh(makeSculptedTriggerGeom({ length: 0.72, width: 0.135, depth: 0.095, bow: 0.14 }), boltSteelMat);
        trigger.position.set(tx, -1.08 - ex * 1.5, 0);
        rifleGroup.add(trigger);
      });
    }
    addActionHardware();
    return;
  }

  // =========================================================================
  // 8. SEMI-AUTO RIMFIRES (Ruger 10/22 US3296728A / SA-22 / Nylon 66)
  // =========================================================================
  if (arch === 'rimfire_semi') {
    if (!isAssemblyView || state.partVis.upperRec) {
      const recGrp = new THREE.Group();
      recGrp.position.y = ex * 0.8;
      const rW = Math.min(1.08, recW);
      const r1022=new THREE.Mesh(makeChRec(recLen,1.16,rW,rW*0.42),metalMat);r1022.position.set(0,0.04,0);recGrp.add(r1022);
      const vBlock = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.46, 0.96), darkSteelMat);
      vBlock.position.set(0.24, -0.44, 0);
      recGrp.add(vBlock);
      const ePort = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.48, 0.10), recessSlotMat);
      ePort.position.set(-recLen*0.36,0.08,rW*0.50);
      recGrp.add(ePort);
      // Rear receiver bolt buffer pin
      const bufPin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, recW * 0.92, 12), brassPillarMat);
      bufPin.rotation.x = Math.PI / 2;
      bufPin.position.set(-recLen + 0.45, 0.08, 0);
      recGrp.add(bufPin);
      tagPartGroup(recGrp, `${rifle.name} Receiver, V-Block & Buffer Pin`, 'Aluminum receiver, V-block clamp & rear bolt buffer');
      rifleGroup.add(recGrp);
    }
    if (!isAssemblyView || state.partVis.boltGroup) {
      const bGrp = new THREE.Group();
      bGrp.position.set(-cyc * 1.65 - ex * 1.4, ex * 1.2, 0);
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.52, 0.68), boltSteelMat);
      bolt.position.set(-recLen * 0.36, 0.08, 0.04);
      bGrp.add(bolt);
      // Blowback guide rod + recoil spring + top firing pin
      const gRod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.45, 10), darkSteelMat);
      gRod.rotation.z = Math.PI / 2;
      gRod.position.set(-recLen * 0.55, 0.18, 0.28);
      bGrp.add(gRod);
      if (showInternals) addSpring(bGrp, 0.095, 0.018, 1.85, 16, [-recLen * 0.60, 0.18, 0.28]);
      const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.10, 0.65, 12), boltSteelMat);
      ch.rotation.x = Math.PI / 2;
      ch.position.set(-recLen*0.44,0.08,Math.min(1.08,recW)*0.5+0.26);
      bGrp.add(ch);
      rifleGroup.add(bGrp);
    }
    if (!isAssemblyView || state.partVis.lowerMag) {
      // Hollow 10-round rotary magazine housing + internal gear rotor spool
      const mGrp = new THREE.Group();
      mGrp.position.set(-2.35, -1.22 - ex * 2.5, 0);
      const rotShell = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.32, 18, 1, true), darkSteelMat);
      mGrp.add(rotShell);
      const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.18, 10), brassPillarMat);
      mGrp.add(rotor);
      tagPartGroup(mGrp, '10-Rd Rotary Magazine & Spool Rotor', 'Ruger-style rotary housing & internal feed rotor');
      rifleGroup.add(mGrp);
    }
    if (!isAssemblyView || state.partVis.triggerGroup) {
      const tgGrp = new THREE.Group();
      const tHouse = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.68, 0.62), castHousingMat);
      tHouse.position.set(-4.35, -0.82 - ex * 1.5, 0);
      tgGrp.add(tHouse);
      const intHam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.58, 0.18), darkSteelMat);
      intHam.position.set(-3.95, -0.45 - ex * 1.5, 0);
      intHam.rotation.z = -0.20 + cyc * 0.85;
      tgGrp.add(intHam);
      const tgBow = new THREE.Mesh(makeGuardBowGeom(-3.65, -5.25, -1.18 - ex * 1.6, -1.98 - ex * 1.6, 0.38, 0.085), darkSteelMat);
      tgGrp.add(tgBow);
      const trigger = new THREE.Mesh(makeSculptedTriggerGeom({ length: 0.66, width: 0.13, depth: 0.09, bow: 0.14 }), boltSteelMat);
      trigger.position.set(-4.45, -1.14 - ex * 1.5, 0);
      tgGrp.add(trigger);
      rifleGroup.add(tgGrp);
    }
    addActionHardware();
    return;
  }

  // =========================================================================
  // 9. HOLLOW-RECEIVER TURN-BOLT & MODERN STRAIGHT-PULL RIFLES (419 models)
  // =========================================================================
  const isStraight = arch === 'straight_pull_modern';
  const isBlaser = /blaser/.test((rifle.id + ' ' + rifle.name).toLowerCase());
  const isTikkaSako = /tikka|sako/.test((rifle.id + ' ' + rifle.name).toLowerCase());
  const isMauserCRF = /mauser|k98|win70|win_70|ruger_m77|cz_550|cz_527|m1903/.test((rifle.id + ' ' + rifle.name).toLowerCase());

  if (!isAssemblyView || state.partVis.upperRec) {
    const recGrp = new THREE.Group();
    recGrp.position.y = ex * 0.8;
    const outerR = recW * 0.5;
    const boreR = Math.min(0.38, outerR * 0.62);
    const fRingLen = Math.min(1.55, recLen * 0.24);
    const rBridgeLen = Math.min(1.18, recLen * 0.19);
    const midLen = Math.max(2.2, recLen - fRingLen - rBridgeLen);

    const fRing = new THREE.Mesh(makeHollowRingGeometry(outerR, boreR, fRingLen), metalMat);
    fRing.position.set(-fRingLen * 0.5, 0.0, 0);
    recGrp.add(fRing);

    const rBridge = new THREE.Mesh(makeHollowRingGeometry(outerR * 0.94, boreR, rBridgeLen), metalMat);
    rBridge.position.set(-(recLen - rBridgeLen * 0.5), 0.0, 0);
    recGrp.add(rBridge);

    const cSh=new THREE.Shape(),a0=1.12*Math.PI,a1=2.62*Math.PI;cSh.absarc(0,0,outerR,a0,a1,false);cSh.lineTo(Math.cos(a1)*boreR,Math.sin(a1)*boreR);cSh.absarc(0,0,boreR,a1,a0,true);cSh.closePath();const cG=new THREE.ExtrudeGeometry(cSh,{depth:midLen+0.08,curveSegments:20,bevelEnabled:true,bevelThickness:0.015,bevelSize:0.014,bevelSegments:2});cG.rotateY(Math.PI/2);cG.translate(-(fRingLen+midLen+0.04),0,0);recGrp.add(new THREE.Mesh(cG,metalMat));

    if (isTikkaSako) {
      const dovetail = new THREE.Mesh(new THREE.BoxGeometry(recLen * 0.86, 0.14, 0.52), darkSteelMat);
      dovetail.position.set(-recLen * 0.5, outerR + 0.02, 0);
      recGrp.add(dovetail);
    }

    if (!_contourRes.hasCalibratedLug) {
      const lugX = (typeof fpLug.x_in === 'number' && fpLug.x_in <= 0.0) ? fpLug.x_in : (-lugT * 0.5 - 0.05);
      const lug = new THREE.Mesh(new THREE.BoxGeometry(lugT, lugD + 0.24, lugW), darkSteelMat);
      lug.position.set(lugX, -outerR - lugD * 0.38, 0);
      recGrp.add(lug);
    }

    const tang = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.20, recW * 0.52), metalMat);
    tang.position.set(-recLen - 0.50, -0.28, 0);
    recGrp.add(tang);

    // Tang decocking slide on modern straight-pulls (Blaser R8 / Heym SR30)
    if (isStraight) {
      const decock = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.36), darkSteelMat);
      decock.position.set(-recLen - 0.35, 0.36, 0);
      recGrp.add(decock);
    }

    tagPartGroup(recGrp, `${rifle.name} Hollow Receiver`, `${recLen.toFixed(2)}" hollow ring/bridge, open port & datum recoil lug`);
    rifleGroup.add(recGrp);
  }

  if (!isAssemblyView || state.partVis.boltGroup) {
    const liftT = isStraight ? 0 : Math.min(1, cyc / 0.28);
    const pullT = isStraight ? cyc : Math.max(0, (cyc - 0.28) / 0.72);
    const bGrp = new THREE.Group();
    bGrp.position.set(-(ex * 2.6 + pullT * 3.35), ex * 1.9, 0);

    const boltRotGrp = new THREE.Group();
    boltRotGrp.rotation.x = -liftT * 1.35;

    const bCyl = new THREE.Mesh(makeHollowRingGeometry(0.33, 0.21, recLen * 0.86), boltSteelMat);
    bCyl.position.set(-recLen * 0.48, 0.0, 0);
    boltRotGrp.add(bCyl);
    const fpRod = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, recLen * 0.92, 12), darkSteelMat);
    fpRod.rotation.z = Math.PI / 2;
    fpRod.position.set(-recLen * 0.48, 0.0, 0);
    boltRotGrp.add(fpRod);
    if (showInternals) addSpring(boltRotGrp, 0.145, 0.022, recLen * 0.52, 16, [-recLen * 0.54, 0.0, 0]);
    const fpTip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.06, 10), recessSlotMat);
    fpTip.rotation.z = Math.PI / 2;
    fpTip.position.set(-0.36, 0.0, 0);
    boltRotGrp.add(fpTip);

    if (isBlaser) {
      // Blaser R8/R93 14-petal radial collet locking sleeve
      const collet = new THREE.Mesh(makeHollowRingGeometry(0.41, 0.31, 0.62), boltSteelMat);
      collet.position.set(-0.68, 0.0, 0);
      boltRotGrp.add(collet);
    } else if (isStraight) {
      // 6-ball radial bearing lock (Heym SR30 / Savage Impulse) or K31 lugs
      for (let bi = 0; bi < 6; bi++) {
        const a = (bi * Math.PI * 2) / 6;
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), boltSteelMat);
        ball.position.set(-0.68, Math.sin(a) * 0.34, Math.cos(a) * 0.34);
        boltRotGrp.add(ball);
      }
    } else {
      [-1, 1].forEach(d => {
        const fLug = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.24), boltSteelMat);
        fLug.position.set(-0.62, d * 0.34, 0);
        boltRotGrp.add(fLug);
      });
    }

    const hx = -recLen - 0.14;
    if (isStraight) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 1.35, 16), boltSteelMat);
      stem.rotation.x = Math.PI / 2;
      stem.position.set(hx, 0.0, 0.92);
      boltRotGrp.add(stem);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.30, 18, 18), boltSteelMat);
      knob.position.set(hx, 0.0, 1.68);
      boltRotGrp.add(knob);
    } else {
      const hCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(hx, 0.0, 0.30),
        new THREE.Vector3(hx - 0.14, -0.08, 0.95),
        new THREE.Vector3(hx - 0.32, -0.46, 1.48)
      ]);
      boltRotGrp.add(new THREE.Mesh(new THREE.TubeGeometry(hCurve, 16, 0.115, 12, false), boltSteelMat));
      const kP=[[0.01,-0.34],[0.11,-0.3],[0.14,-0.16],[0.26,0.06],[0.28,0.2],[0.18,0.34],[0.01,0.38]].map(([x,y])=>new THREE.Vector2(x,y));const knob=new THREE.Mesh(new THREE.LatheGeometry(kP,20),darkSteelMat);knob.position.set(hx-0.38,-0.62,1.66);knob.rotation.set(1.12,0,-0.28);boltRotGrp.add(knob);for(let i=0;i<6;i++){const a=i*Math.PI/3,fl=new THREE.Mesh(new THREE.BoxGeometry(recLen*0.42,0.036,0.042),darkSteelMat);fl.position.set(-recLen*0.48,Math.sin(a)*0.322,Math.cos(a)*0.322);fl.rotation.x=-a;boltRotGrp.add(fl);}
    }
    bGrp.add(boltRotGrp);

    if (isMauserCRF) {
      const crf = new THREE.Mesh(new THREE.BoxGeometry(recLen * 0.62, 0.11, 0.09), darkSteelMat);
      crf.position.set(-recLen * 0.36, 0.04, 0.36);
      bGrp.add(crf);
    }

    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.34, 0.72, 18), darkSteelMat);
    shroud.rotation.z = Math.PI / 2;
    shroud.position.set(-recLen - 0.45, 0.0, 0);
    bGrp.add(shroud);const cN=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.22,0.28,14),boltSteelMat);cN.rotation.z=Math.PI/2;cN.position.set(-recLen-0.88,0.04,0);bGrp.add(cN);

    tagPartGroup(bGrp, `${rifle.name} ${isStraight ? 'Straight-Pull' : 'Turn-Bolt'} Internals`, isBlaser ? 'Radial collet, hollow carrier & firing pin' : (isMauserCRF ? 'CRF claw, hollow bolt, firing pin & shroud' : 'Hollow bolt, firing pin, mainspring & dual lugs'));
    rifleGroup.add(bGrp);
  }

  if (!isAssemblyView || state.partVis.triggerGroup) {
    const tgGrp = new THREE.Group();
    [-0.14, 0.14].forEach(zP => {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.78, 0.055), castHousingMat);
      plate.position.set(-recLen * 0.80, -0.92 - ex * 1.4, zP);
      tgGrp.add(plate);
    });
    const searBar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.16), boltSteelMat);
    searBar.position.set(-recLen * 0.78, -0.68 - ex * 1.4, 0);
    searBar.rotation.z = Math.sin(cyc * Math.PI) * 0.12;
    tgGrp.add(searBar);
    const safetyLev = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.22), darkSteelMat);
    safetyLev.position.set(-recLen * 0.88, -0.46 - ex * 1.4, 0.28);
    tgGrp.add(safetyLev);
    const boltStop = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.24, 0.12), darkSteelMat);
    boltStop.position.set(-recLen * 0.90, -0.18 - ex * 0.8, -(recW * 0.5 + 0.06));
    tgGrp.add(boltStop);

    const bellyY = (typeof lowerTangY2 === 'number' && Number.isFinite(lowerTangY2)) ? Math.max(-1.62, Math.min(-1.18, lowerTangY2)) : -1.42;
    if(!_contourRes.hasCalibratedBottomMetal){
if(!_contourRes.hasCalibratedBottomMetal){
const strap = new THREE.Mesh(new THREE.BoxGeometry(recLen * 0.92, 0.09, Math.min(0.88, recW * 0.68)), darkSteelMat);
    strap.position.set(-recLen * 0.52, bellyY + 0.02 - ex * 1.8, 0);
    tgGrp.add(strap);
    const tgBow = new THREE.Mesh(makeGuardBowGeom(-recLen * 0.68, -recLen * 0.94, bellyY - ex * 1.8, bellyY - 0.82 - ex * 1.8, 0.40, 0.09), metalMat);
    tgGrp.add(tgBow);
}
}
    const trigger = new THREE.Mesh(makeSculptedTriggerGeom({ length: 0.70, width: 0.13, depth: 0.09, bow: 0.14, serrations: true }), boltSteelMat);
    trigger.position.set(-recLen * 0.81, bellyY + 0.04 - ex * 1.6, 0);
    tgGrp.add(trigger);
    tagPartGroup(tgGrp, `${rifle.name} Trigger, Sear & Safety`, 'Twin-plate sear housing, bolt release & sculpted trigger');
    rifleGroup.add(tgGrp);
  }
  if (!isAssemblyView || state.partVis.lowerMag) {
    const magGrp = new THREE.Group();
    const mx = Math.min(-1.2, Math.max(-recLen * 0.72, magCenterX));
    addHollowBoxMag(magGrp, mx, -1.08 - ex * 3.1, magLenDatum, Math.min(1.22, magHDatum), magWDatum);
    tagPartGroup(magGrp, `${rifle.name} Hollow Magazine & Follower`, '4-wall datum box, hinged floorplate, follower & W-leaf spring');
    rifleGroup.add(magGrp);
  }
  addActionHardware();
}
