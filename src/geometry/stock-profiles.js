import { getPhotoProfile, samplePhotoStation } from './photo-silhouette-loader.js?v=127';
// Gun-Smith Studio v120 — Independent Per-Category Photo-Calibrated Stock Profile Builders
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const alignGripCapRearY = (fx, fy, rx, d) => { const sl = (d.heelY - fy) / Math.min(-2, d.xButt - fx); return clamp(fy + sl * (rx - fx), fy + 0.06, fy + 0.16); };

function sharedDatums(ctx) {
  const { p, rifle, xButt, xForend, getBarrelRadiusAtX } = ctx;
  const recLen = rifle.receiverLength || 6.50;
  const trigX = rifle.id === 'vl63' ? -5.36 : (rifle.id === 'm95m' ? -5.60 : Math.min(-5.40, -(recLen * 0.80)));
  const trigArchX = trigX - 0.85;
  const magRearBellyX = Math.min(-4.10, -(recLen * 0.56));
  const pitchRad = ((p.pitch || 3.5) * Math.PI) / 180;
  const heelY = -(p.dropHeel || 1.0);
  const buttH = Number.isFinite(p.buttHeight) ? Math.max(4.15, Math.min(5.45, p.buttHeight)) : 4.70;
  const toeY = heelY - buttH;
  const toeX = xButt + buttH * Math.tan(pitchRad);

  const isM95 = rifle.id === 'm95m';
  const breechTopY = isM95 ? 0.14 : Math.max(0.14, Math.min(0.22, (rifle.breechOD || 1.15) * 0.16));
  const recCrestY = breechTopY;
  const forendMidY = lerp(breechTopY, Math.max(0.06, getBarrelRadiusAtX(xForend, rifle) * 0.32), 0.55);
  const forendTipY = Math.max(0.06, getBarrelRadiusAtX(xForend, rifle) * 0.32);
  const magDepthNeeded = rifle.id === 'vl63' ? 2.12 : (isM95 ? 1.88 : Math.max(1.98, Math.min(2.28, (rifle.magBoxDepth || 1.95) + 0.18)));
  const magBellyY = -magDepthNeeded;
  const frontBellyY = isM95 ? -1.78 : (rifle.id === 'vl63' ? -1.96 : -Math.max(1.68, Math.min(2.02, Math.max(rifle.recoilLugDepth || 1.05, magDepthNeeded * 0.88) + 0.24)));
  const trigArchY = Math.min(magBellyY + 0.04, isM95 ? -1.74 : -1.76);
  const forendMidBotY = -Math.max(1.02, Math.min(1.26, getBarrelRadiusAtX(xForend * 0.55, rifle) + 0.64));
  const forendTipBotY = -Math.max(0.62, Math.min(0.82, getBarrelRadiusAtX(xForend, rifle) + 0.36));

  return {
    p, rifle, xButt, xForend, recLen, trigX, trigArchX, magRearBellyX,
    heelY, buttH, toeY, toeX, breechTopY, recCrestY, forendMidY, forendTipY,
    magBellyY, frontBellyY, trigArchY, forendMidBotY, forendTipBotY
  };
}

function packCurves(d, cfg) {
  const { xButt, xForend, heelY, toeX, toeY, magRearBellyX, recCrestY, breechTopY, forendMidY, forendTipY, trigArchX, trigArchY, magBellyY, frontBellyY } = d;
  const topPts = [
    [xButt, heelY],
    [cfg.heelStepX, cfg.heelStepY],
    [cfg.combRearX, cfg.combRearY],
    [(cfg.combRearX + cfg.combNoseX) * 0.5, cfg.combMidY],
    [cfg.combNoseX, cfg.combNoseY],
    [cfg.wristX, cfg.saddleY],
    [cfg.tangTailX, cfg.tangY],
    [cfg.bridgeX, cfg.bridgeY],
    [magRearBellyX, recCrestY],
    [0.0, breechTopY],
    [xForend * 0.55, cfg.forendMidY ?? forendMidY],
    [xForend, cfg.forendTipY ?? forendTipY]
  ];
  const botPts = [
    [toeX, toeY],
    [lerp(toeX, cfg.coveX, 0.25), cfg.toe1Y],
    [lerp(toeX, cfg.coveX, 0.52), cfg.toe2Y],
    [lerp(toeX, cfg.coveX, 0.78), cfg.toe3Y],
    [cfg.coveX, cfg.coveY],
    [cfg.gripCapRearX, cfg.gripCapRearY],
    [cfg.gripCapFrontX, cfg.gripCapFrontY],
    [trigArchX, trigArchY],
    [magRearBellyX, magBellyY],
    [0.0, frontBellyY],
    [xForend * 0.55, cfg.forendMidBotY],
    [xForend, cfg.forendTipBotY]
  ];
  return {
    topPts, botPts,
    gripCapFrontX: cfg.gripCapFrontX, gripCapFrontY: cfg.gripCapFrontY,
    gripCapRearX: cfg.gripCapRearX, gripCapRearY: cfg.gripCapRearY,
    coveX: cfg.coveX, coveY: cfg.coveY
  };
}

function buildClassicSporterCurves(d) {
  const gripOn = Math.min(1, Math.max(0.25, (d.p.gripDepth || 1.2) / 1.25));
  const angleRad = ((d.p.gripAngle || 52) * Math.PI) / 180;
  const gripDrop = 0.52 + Math.min(1.75, d.p.gripDepth || 1.15) * 0.40;
  const gripCapFrontX = d.trigArchX - 0.36 - Math.cos(angleRad) * gripDrop * 0.56;
  const gripCapFrontY = d.trigArchY - Math.sin(angleRad) * gripDrop;
  const gripCapRearX = gripCapFrontX - 0.78 * Math.max(0.6, gripOn);
  const gripCapRearY = alignGripCapRearY(gripCapFrontX, gripCapFrontY, gripCapRearX, d);
  const coveX = gripCapRearX - 1.12;
  const coveY = Math.max(d.toeY + 1.35, Math.min(d.trigArchY - 0.35, gripCapRearY + 0.72));
  const combNoseY = -(d.p.dropComb || 0.45);
  const tangY = -0.22;
  const saddleY = Math.max(-0.74, Math.min(-0.60, combNoseY - 0.24));
  const combRearX = Math.min(coveX - 2.2, d.xButt + 2.30);
  const combRearY = lerp(combNoseY, d.heelY, 0.72);
  const schnabel = d.p.forendTip === 'schnabel' ? -0.32 : 0;
  return packCurves(d, {
    heelStepX: d.xButt + 1.15, heelStepY: lerp(d.heelY, combRearY, 0.50),
    combRearX, combRearY, combMidY: lerp(combNoseY, d.heelY, 0.36),
    combNoseX: Math.min(coveX - 0.35, -(d.recLen + 2.55)), combNoseY, wristX: Math.min(gripCapRearX - 0.48, -(d.recLen + 1.55)), saddleY,
    tangTailX: Math.min(gripCapFrontX - 0.52, -(d.recLen + 0.82)), tangY: -0.25, bridgeX: d.trigArchX + 0.65, bridgeY: d.recCrestY,
    coveX, coveY, gripCapRearX, gripCapRearY, gripCapFrontX, gripCapFrontY,
    toe1Y: lerp(d.toeY, coveY, 0.25), toe2Y: lerp(d.toeY, coveY, 0.52), toe3Y: lerp(d.toeY, coveY, 0.78),
    forendMidBotY: d.forendMidBotY, forendTipBotY: d.forendTipBotY + schnabel
  });
}

function buildMonteCarloCurves(d) {
  const gripOn = Math.min(1, Math.max(0.4, (d.p.gripDepth || 1.32) / 1.25));
  const angleRad = ((d.p.gripAngle || 52) * Math.PI) / 180;
  const gripDrop = 0.58 + Math.min(1.75, d.p.gripDepth || 1.22) * 0.44;
  const gripCapFrontX = d.trigArchX - 0.34 - Math.cos(angleRad) * gripDrop * 0.54;
  const gripCapFrontY = d.trigArchY - Math.sin(angleRad) * gripDrop;
  const gripCapRearX = gripCapFrontX - 0.78 * gripOn;
  const gripCapRearY = alignGripCapRearY(gripCapFrontX, gripCapFrontY, gripCapRearX, d);
  const coveX = gripCapRearX - 1.10;
  const coveY = Math.max(d.toeY + 1.35, Math.min(d.trigArchY - 0.35, gripCapRearY + 0.74));
  const combNoseY = -(d.p.dropComb || 0.24);
  const tangY = -0.20;
  const saddleY = Math.max(-0.70, Math.min(-0.56, combNoseY - 0.24));
  const combRearX = Math.min(coveX - 2.4, d.xButt + 2.45);
  const combRearY = combNoseY + 0.10;
  return packCurves(d, {
    heelStepX: d.xButt + 1.55, heelStepY: d.heelY + 0.06,
    combRearX, combRearY, combMidY: combNoseY + 0.14,
    combNoseX: Math.min(coveX - 0.35, -(d.recLen + 2.55)), combNoseY, wristX: Math.min(gripCapRearX - 0.48, -(d.recLen + 1.55)), saddleY,
    tangTailX: Math.min(gripCapFrontX - 0.52, -(d.recLen + 0.82)), tangY: -0.25, bridgeX: d.trigArchX + 0.65, bridgeY: d.recCrestY,
    coveX, coveY, gripCapRearX, gripCapRearY, gripCapFrontX, gripCapFrontY,
    toe1Y: lerp(d.toeY, coveY, 0.24), toe2Y: lerp(d.toeY, coveY, 0.50), toe3Y: lerp(d.toeY, coveY, 0.78),
    forendMidBotY: d.forendMidBotY, forendTipBotY: d.forendTipBotY + (d.p.forendTip === 'schnabel' ? -0.34 : 0)
  });
}

function buildBavarianHogbackCurves(d) {
  const angleRad = ((d.p.gripAngle || 50) * Math.PI) / 180;
  const gripDrop = 0.58 + Math.min(1.75, d.p.gripDepth || 1.22) * 0.44;
  const gripCapFrontX = d.trigArchX - 0.34 - Math.cos(angleRad) * gripDrop * 0.52;
  const gripCapFrontY = d.trigArchY - Math.sin(angleRad) * gripDrop;
  const gripCapRearX = gripCapFrontX - 0.78;
  const gripCapRearY = alignGripCapRearY(gripCapFrontX, gripCapFrontY, gripCapRearX, d);
  const coveX = gripCapRearX - 1.12;
  const coveY = Math.max(d.toeY + 1.35, Math.min(d.trigArchY - 0.35, gripCapRearY + 0.74));
  const combNoseY = -(d.p.dropComb || 0.42);
  const tangY = -0.20;
  const saddleY = Math.max(-0.72, Math.min(-0.58, combNoseY - 0.24));
  const combRearX = Math.min(coveX - 2.1, d.xButt + 2.40);
  const combRearY = lerp(combNoseY, d.heelY, 0.48) + 0.18;
  return packCurves(d, {
    heelStepX: d.xButt + 1.10, heelStepY: lerp(d.heelY, combRearY, 0.55),
    combRearX, combRearY, combMidY: combNoseY + 0.36,
    combNoseX: Math.min(coveX - 0.35, -(d.recLen + 2.55)), combNoseY, wristX: Math.min(gripCapRearX - 0.48, -(d.recLen + 1.55)), saddleY,
    tangTailX: Math.min(gripCapFrontX - 0.52, -(d.recLen + 0.82)), tangY: -0.25, bridgeX: d.trigArchX + 0.65, bridgeY: d.recCrestY,
    coveX, coveY, gripCapRearX, gripCapRearY, gripCapFrontX, gripCapFrontY,
    toe1Y: lerp(d.toeY, coveY, 0.26), toe2Y: lerp(d.toeY, coveY, 0.54), toe3Y: lerp(d.toeY, coveY, 0.80),
    forendMidBotY: d.forendMidBotY + 0.08, forendTipBotY: d.forendTipBotY - 0.38
  });
}

function buildMannlicherCurves(d) {
  const fullForend = Math.max(d.xForend, (d.rifle.barrelLength || 22.8) - 1.5);
  const c = buildBavarianHogbackCurves(d);
  c.topPts[10] = [fullForend * 0.55, d.forendMidY * 0.92];
  c.topPts[11] = [fullForend, d.forendTipY * 0.88];
  c.botPts[10] = [fullForend * 0.55, d.forendMidBotY + 0.22];
  c.botPts[11] = [fullForend, d.forendTipBotY + 0.14];
  return c;
}

function buildEnglishStraightCurves(d) {
  const gripCapFrontX = d.trigArchX - 1.05;
  const gripCapRearX = gripCapFrontX - 0.54;
  const coveX = gripCapRearX - 1.15;
  const gripCapFrontY = lerp(d.trigArchY, d.toeY, 0.11);
  const gripCapRearY = lerp(d.trigArchY, d.toeY, 0.22);
  const coveY = lerp(d.trigArchY, d.toeY, 0.33);
  const combNoseY = -(d.p.dropComb || 0.48);
  const tangY = -0.42;
  const saddleY = Math.max(combNoseY - 0.18, Math.min(tangY - 0.10, combNoseY - 0.14));
  const combRearX = Math.min(coveX - 2.2, d.xButt + 2.30);
  const combRearY = lerp(combNoseY, d.heelY, 0.74);
  return packCurves(d, {
    heelStepX: d.xButt + 1.15, heelStepY: lerp(d.heelY, combRearY, 0.50),
    combRearX, combRearY, combMidY: lerp(combNoseY, d.heelY, 0.38),
    combNoseX: Math.min(coveX - 0.35, -(d.recLen + 2.55)), combNoseY, wristX: Math.min(gripCapRearX - 0.48, -(d.recLen + 1.55)), saddleY,
    tangTailX: Math.min(gripCapFrontX - 0.52, -(d.recLen + 0.82)), tangY: -0.25, bridgeX: d.trigArchX + 0.65, bridgeY: d.recCrestY,
    coveX, coveY, gripCapRearX, gripCapRearY, gripCapFrontX, gripCapFrontY,
    toe1Y: lerp(d.toeY, coveY, 0.25), toe2Y: lerp(d.toeY, coveY, 0.50), toe3Y: lerp(d.toeY, coveY, 0.75),
    forendMidBotY: d.forendMidBotY + 0.08, forendTipBotY: d.forendTipBotY + 0.06
  });
}

function buildBenchrestCurves(d) {
  const angleRad = (Math.max(68, d.p.gripAngle || 74) * Math.PI) / 180;
  const gripDrop = 1.02 + Math.min(1.85, d.p.gripDepth || 1.55) * 0.54;
  const gripCapFrontX = d.trigArchX - 0.28 - Math.cos(angleRad) * gripDrop * 0.55;
  const gripCapFrontY = d.trigArchY - Math.sin(angleRad) * gripDrop;
  const gripCapRearX = gripCapFrontX - 0.54;
  const gripCapRearY = gripCapFrontY + 0.08;
  const coveX = gripCapRearX - 1.05;
  const coveY = Math.max(d.toeY + 0.85, gripCapRearY + 0.82);
  const combNoseY = -(d.p.dropComb || 0.28);
  const tangY = -0.36;
  const saddleY = Math.max(combNoseY - 0.26, Math.min(tangY - 0.14, combNoseY - 0.22));
  const combRearX = Math.min(coveX - 2.2, d.xButt + 2.20);
  const combRearY = Math.max(d.heelY + 0.04, combNoseY - 0.08);
  return packCurves(d, {
    heelStepX: d.xButt + 1.10, heelStepY: lerp(d.heelY, combRearY, 0.55),
    combRearX, combRearY, combMidY: combNoseY - 0.02,
    combNoseX: Math.min(coveX - 0.35, -(d.recLen + 2.55)), combNoseY, wristX: Math.min(gripCapRearX - 0.48, -(d.recLen + 1.55)), saddleY,
    tangTailX: Math.min(gripCapFrontX - 0.52, -(d.recLen + 0.82)), tangY: -0.25, bridgeX: d.trigArchX + 0.65, bridgeY: d.recCrestY + 0.04,
    coveX, coveY, gripCapRearX, gripCapRearY, gripCapFrontX, gripCapFrontY,
    toe1Y: d.toeY + 0.24, toe2Y: d.toeY + 0.34, toe3Y: coveY - 0.28,
    forendMidBotY: d.forendMidBotY - 0.42, forendTipBotY: d.forendTipBotY - 0.42
  });
}

function buildMilitaryFullCurves(d) {
  const angleRad = (46 * Math.PI) / 180;
  const gripDrop = 0.95;
  const gripCapFrontX = d.trigArchX - 0.42 - Math.cos(angleRad) * gripDrop * 0.68;
  const gripCapFrontY = d.trigArchY - Math.sin(angleRad) * gripDrop;
  const gripCapRearX = gripCapFrontX - 0.54;
  const gripCapRearY = gripCapFrontY + 0.20;
  const coveX = gripCapRearX - 1.20;
  const coveY = Math.max(d.toeY + 1.25, gripCapRearY + 0.42);
  const combNoseY = -(d.p.dropComb || 0.52);
  const tangY = -0.22;
  const saddleY = Math.max(combNoseY - 0.20, Math.min(tangY - 0.12, combNoseY - 0.16));
  const combRearX = Math.min(coveX - 2.2, d.xButt + 2.25);
  const combRearY = lerp(combNoseY, d.heelY, 0.72);
  return packCurves(d, {
    heelStepX: d.xButt + 1.15, heelStepY: lerp(d.heelY, combRearY, 0.50),
    combRearX, combRearY, combMidY: lerp(combNoseY, d.heelY, 0.36),
    combNoseX: Math.min(coveX - 0.35, -(d.recLen + 2.55)), combNoseY, wristX: Math.min(gripCapRearX - 0.48, -(d.recLen + 1.55)), saddleY,
    tangTailX: Math.min(gripCapFrontX - 0.52, -(d.recLen + 0.82)), tangY: -0.25, bridgeX: d.trigArchX + 0.65, bridgeY: d.recCrestY + 0.04,
    coveX, coveY, gripCapRearX, gripCapRearY, gripCapFrontX, gripCapFrontY,
    toe1Y: lerp(d.toeY, coveY, 0.25), toe2Y: lerp(d.toeY, coveY, 0.52), toe3Y: lerp(d.toeY, coveY, 0.78),
    forendMidY: d.forendMidY + 0.12, forendTipY: d.forendTipY + 0.10,
    forendMidBotY: d.forendMidBotY - 0.14, forendTipBotY: d.forendTipBotY - 0.12
  });
}

function buildTacticalChassisCurves(d) {
  const angleRad = (80 * Math.PI) / 180;
  const gripDrop = 1.65;
  const gripCapFrontX = d.trigArchX - 0.30 - Math.cos(angleRad) * gripDrop * 0.55;
  const gripCapFrontY = d.trigArchY - Math.sin(angleRad) * gripDrop;
  const gripCapRearX = gripCapFrontX - 1.05;
  const gripCapRearY = gripCapFrontY + 0.06;
  const coveX = gripCapRearX - 0.95;
  const coveY = Math.max(d.toeY + 1.65, gripCapRearY + 1.25);
  const combNoseY = -0.18;
  const tangY = -0.20;
  const saddleY = -0.44;
  const combRearX = Math.min(coveX - 2.2, d.xButt + 2.20);
  const combRearY = -0.18;
  return packCurves(d, {
    heelStepX: d.xButt + 1.00, heelStepY: -0.22,
    combRearX, combRearY, combMidY: -0.18,
    combNoseX: Math.min(coveX - 0.35, -(d.recLen + 2.55)), combNoseY, wristX: Math.min(gripCapRearX - 0.48, -(d.recLen + 1.55)), saddleY,
    tangTailX: Math.min(gripCapFrontX - 0.52, -(d.recLen + 0.82)), tangY: -0.25, bridgeX: d.trigArchX + 0.65, bridgeY: -0.12,
    coveX, coveY, gripCapRearX, gripCapRearY, gripCapFrontX, gripCapFrontY,
    toe1Y: d.toeY + 0.25, toe2Y: d.toeY + 0.45, toe3Y: coveY - 0.20,
    forendMidBotY: d.forendMidBotY - 0.22, forendTipBotY: d.forendMidBotY - 0.22
  });
}

const BUILDERS = {
  classic_sporter: buildClassicSporterCurves,
  monte_carlo: buildMonteCarloCurves,
  bavarian_hogback: buildBavarianHogbackCurves,
  mannlicher: buildMannlicherCurves,
  english_straight: buildEnglishStraightCurves,
  benchrest: buildBenchrestCurves,
  military_full: buildMilitaryFullCurves,
  tactical_chassis: buildTacticalChassisCurves
};

export function resolveProfileFamily(presetId, preset, p) {
  if (presetId && /chassis|tactical|bullpup|mdt_hnt26|mdt_acc_elite|krg_whiskey3|cadex_dual_strike|xlr_element4/i.test(presetId)) return 'tactical_chassis';
  if (preset && preset.profileFamily && BUILDERS[preset.profileFamily]) return preset.profileFamily;
  if (p && p.gripDepth < 0.25) return 'english_straight';
  if (presetId === 'mannlicher') return 'mannlicher';
  if (presetId === 'military_m95') return 'military_full';
  if (presetId === 'english_straight' || presetId === 'two_piece_lever') return 'english_straight';
  if (preset && preset.combType === 'monte_carlo') return 'monte_carlo';
  if (preset && preset.combType === 'hogback') return 'bavarian_hogback';
  if (preset && preset.combType === 'benchrest') return 'benchrest';
  return 'classic_sporter';
}

const PRESET_TO_SILHOUETTE = {
  classic_sporter: 'classic_sporter',
  safari_express: 'classic_sporter',
  featherweight_mountain: 'classic_sporter',
  monte_carlo: 'monte_carlo',
  bavarian_hogback: 'bavarian_hogback',
  english_straight: 'english_straight',
  two_piece_lever: 'lever_two_piece',
  military_m95: 'military_m95m',
  mannlicher: 'mannlicher_full',
  barracuda_thumbhole: 'thumbhole_sporter',
  prs_crossover: 'prs_crossover',
  fclass_open_benchrest: 'fclass_benchrest',
  aics_ax_billet: 'billet_chassis_mdt',
  desert_tech_bullpup: 'bullpup_chassis',
  mdt_hnt26: 'mdt_hnt26',
  mdt_acc_elite: 'mdt_acc_elite',
  mdt_xrs: 'mdt_xrs',
  krg_whiskey3: 'krg_whiskey3',
  cadex_dual_strike: 'cadex_dual_strike',
  xlr_element4: 'xlr_element4',
  grs_bifrost_composite: 'prs_crossover',
  walnut_rollover_thumbhole: 'thumbhole_sporter',
  walnut_precision_vertical: 'prs_crossover',
  mdt_crbn_carbon: 'mdt_hnt26',
  boyds_at_one_tactical: 'mdt_xrs',
  sporter_schnabel_euro: 'bavarian_hogback'
};

const FAMILY_TO_SILHOUETTE = {
  classic_sporter: 'classic_sporter',
  monte_carlo: 'monte_carlo',
  bavarian_hogback: 'bavarian_hogback',
  military_full: 'military_m95m',
  english_straight: 'english_straight',
  mannlicher: 'mannlicher_full',
  benchrest: 'fclass_benchrest',
  two_piece_lever: 'lever_two_piece',
  thumbhole: 'thumbhole_sporter',
  tactical_chassis: 'tactical_chassis',
  bullpup_chassis: 'bullpup_chassis'
};

export function buildStockProfileCurves(ctx) {
  const d = sharedDatums(ctx);
  const family = resolveProfileFamily(ctx.presetId, ctx.preset, ctx.p);
  const curves = BUILDERS[family](d);
  const silKey = getPhotoProfile(ctx.presetId) ? ctx.presetId : (PRESET_TO_SILHOUETTE[ctx.presetId] || FAMILY_TO_SILHOUETTE[family] || ctx.presetId);
  const photoProf = getPhotoProfile(silKey);
  const blend = Math.max(0, Math.min(1, ((ctx.p && ctx.p.photoBlend) || 0) / 100));
  const isCal = photoProf && photoProf.datum === 'bore_centerline_in' && photoProf.bareStockValid;
  const effBlend = blend;
  if (photoProf && photoProf.bareStockValid && effBlend > 0) {
    const stockLen = Math.max(12, d.xForend - d.xButt);
    const scale = isCal ? 1.0 : stockLen;
    const baseY = isCal ? 0.0 : (d.heelY + d.toeY) * 0.5;
    const apply = (pts, key) => pts.map(([x, y]) => {
      if (!isCal && x >= -5.8) return [x, y];
      const u = clamp((x - d.xButt) / stockLen, 0, 1);
      const st = samplePhotoStation(silKey, u, scale);
      return st ? [x, lerp(y, baseY + st[key], effBlend)] : [x, y];
    });
    curves.topPts = apply(curves.topPts, 'yTop');
    curves.botPts = apply(curves.botPts, 'yBot');
    for (let i = 0; i < curves.topPts.length; i++) { const minThickFloor = i === 0 ? 2.8 : (i >= curves.topPts.length - 2 ? 0.62 : 1.15); if (curves.topPts[i][1] - curves.botPts[i][1] < minThickFloor) curves.botPts[i][1] = curves.topPts[i][1] - minThickFloor; }
    if (isCal && photoProf.epistemic && (photoProf.epistemic.z === 'measured_top_photo' || photoProf.epistemic.z === 'calibrated_width_profile')) curves.zHalfAtU = (u) => { const st = samplePhotoStation(silKey, clamp(u, 0, 1), 1.0); return (st && typeof st.zHalf === 'number') ? st.zHalf : null; };
  }
  return curves;
}
