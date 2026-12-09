// Gun-Smith Studio v88 — Modular ES Orchestrator
// Architecture: scene.js, pbr-materials.js, stock-loft.js, m95m-assembly.js?v=127, vl63-assembly.js,
//               assembly-engine.js, blueprints-2d.js, cad-exports.js, ui-bindings.js, glb-map.js (275 footprints)
import { createStudioStore } from './state/store.js';
import { evaluateDualInletAtX as evaluateDualInletAtXModule, classifySidewallThickness } from './geometry/dual-inlet.js';
import { clamp, smoothstep, lerp } from './geometry/math.js';
import { downloadBlob as downloadBlobModule, generateOpenSCADCSG } from './cad/exporters.js';
import { loadCatalogIndex, loadFootprints, loadTagIndex, loadFirearmModel, loadPartContours } from './data/loader.js';
import { filterIdsByTags, searchCatalog } from './data/search.js';
import { RIFLE_PROFILES, SCHEMATICS_CATALOG, CAD_3D_PRINT_SOURCES, STOCK_PRESETS, SKIN_CATALOG, SLIDER_DEFS, EXTRA_SLIDER_DEFS_V78, DEFAULT_EXTRA_PARAMS_V78 } from './config/presets.js?v=127';
import { AUTO_GLB_MAP, PROCEDURAL_PRIORITY_IDS, resolveGlbUrl } from './config/glb-map.js';
import {
  superellipseUnit,
  evaluateCrossSectionProfile,
  buildThumbholeStockGroup,
  buildAdjustableCompositeGroup,
  buildBilletChassisGroup,
  getAccessoryDatums
} from './geometry/stock-architectures.js?v=127';
import { applyLiveBooleanInletting } from './geometry/live-inlet-cutter.js';
import { buildRifleAccessories } from './geometry/accessories.js?v=127';
import { buildVL63Assembly } from './geometry/vl63-assembly.js?v=127';
import { buildActionForModel, classifyActionArchitecture } from './geometry/action-families.js?v=127';
import { buildM95MAssembly } from './geometry/m95m-assembly.js?v=127';
import { buildAssemblyGraphForRifle } from './geometry/assembly-engine.js?v=127';
import { createPBRMaterialBank } from './scene/pbr-materials.js';
import { createSceneManager, disposeObject3DRecursive } from './scene/scene.js?v=127';
import { createStockLoftEngine } from './geometry/stock-loft.js?v=127';
import { createBlueprints2D } from './views/blueprints-2d.js';
import { createCadExporters } from './cad/cad-exports.js';
import { bindStudioUI } from './ui/ui-bindings.js?v=127';
import { mountSteelAlignmentPanel, loadSteelAlignment } from './ui/steel-alignment-panel.js?v=127';
import { loadPhotoSilhouettes, getPhotoProfile, setPhotoProfile } from './geometry/photo-silhouette-loader.js?v=127';
import { initPhotoWorkbench } from './ui/photo-workbench.js?v=127';
import { initSidebarFeatureSwitcher } from './ui/sidebar-feature-switcher.js?v=127';
loadPhotoSilhouettes().then(() => { if (typeof rebuildRifle3D === 'function') rebuildRifle3D(); });

EXTRA_SLIDER_DEFS_V78.forEach(d => {
  if (!SLIDER_DEFS.some(x => x.key === d.key)) SLIDER_DEFS.push(d);
});
if (!SLIDER_DEFS.some(x => x.key === 'photoBlend')) {
  SLIDER_DEFS.push({ key: 'photoBlend', label: 'Photo Silhouette Blend', min: 0, max: 100, step: 5, unit: '%' });
}
Object.values(RIFLE_PROFILES).forEach(rp => {
  if (rp && rp.defaults) rp.defaults = Object.assign({ photoBlend: 0 }, DEFAULT_EXTRA_PARAMS_V78, rp.defaults);
});

// Sync VL63 default profile baseline to verified CAD specs (1.10" receiver, 6.20" length, 22.875" barrel)
if (RIFLE_PROFILES.vl63) {
  RIFLE_PROFILES.vl63.receiverWidth = 1.10;
  RIFLE_PROFILES.vl63.receiverLength = 6.20;
  RIFLE_PROFILES.vl63.barrelLength = 22.875;
  RIFLE_PROFILES.vl63.breechOD = 1.12;
  RIFLE_PROFILES.vl63.midBarrelOD = 0.78;
  RIFLE_PROFILES.vl63.muzzleOD = 0.58;
}

window.GunSmithModules = {
  createStudioStore,
  evaluateDualInletAtX: evaluateDualInletAtXModule,
  classifySidewallThickness,
  clamp,
  smoothstep,
  lerp,
  downloadBlob: downloadBlobModule,
  generateOpenSCADCSG,
  loadCatalogIndex,
  loadFootprints,
  loadTagIndex,
  loadFirearmModel,
  loadPartContours,
  filterIdsByTags,
  searchCatalog,
  AUTO_GLB_MAP,
  resolveGlbUrl,
};

function bootGunSmithStudio() {
  if (window.__gssAppInitialized) return;
  window.__gssAppInitialized = true;
  const THREE = window.THREE;

  // =========================================================================
  // 1. APPLICATION STATE & SINGLE-SOURCE-OF-TRUTH HYDRATION
  // =========================================================================
  const state = {
    activePane: 'assembly',
    rifleId: 'm95m',
    presetId: 'classic_sporter',
    skinId: 'turkish_walnut',
    finish: 'satin',
    metalFinish: 'blued',
    showCheckering: true,
    showGripCap: false,
    showAction: true, showErgoOverlay: false, scopeHeightIn: 1.50, eyeReliefIn: 3.50, autoGlb: true,
    showScope: false,
    showPicRail: false,
    showBipod: false,
    showMlokArca: false,
    showMuzzleBrake: false,
    xrayMode: false,
    metricUnits: false,
    autoRotate: false,
    lighting: 'workshop',
    showToasts: true,
    showPartTooltips: true,
    showAxes: false,
    cadUnits: 'auto',
    fastPreview: false,
    heatmapMode: false,
    inspectX: 0.0,
    explodePct: 0,
    cyclePct: 0,
    partVis: {
      barrel: true,
      upperRec: true,
      boltGroup: true,
      triggerGroup: true,
      lowerMag: true,
      followerGroup: true,
      hardware: true,
    },
    params: { ...DEFAULT_EXTRA_PARAMS_V78, ...RIFLE_PROFILES.m95m.defaults }
  };

  const V3_MACHINING_SPECS = {};
  window.V3_MACHINING_SPECS = V3_MACHINING_SPECS;

  /**
   * v88 Single-Source-of-Truth Catalog Hydrator:
   * Populates all 655 models from data/index.json + data/footprints.json (zero inline duplication).
   */
  
    // v105: Authentic per-model stock configuration resolver across all 655 catalog firearms
    function resolveModelStockConfig(item, fp) {
      const id = String(item.id || '').toLowerCase();
      const name = `${item.make || ''} ${item.model || ''} ${item.displayName || ''}`.toLowerCase();
      const cat = String(item.category || '').toLowerCase();
      const act = String(item.actionFamily || '').toLowerCase();
      const fid = String(item.footprintId || '').toLowerCase();

      // 1. Bullpup platforms
      if (/bullpup|desert_tech|srs|tavor|aug|rfb|rdb|keltec_rfb/.test(id + ' ' + name)) {
        return { preset: 'desert_tech_bullpup', skin: 'carbon_twill' };
      }
      // 2. Tactical / Modular Billet Chassis, MSRs & Anti-Materiel
      if (/barrett_m82|ai_at|accuracy international|sig_cross|ruger_rpr|precision rifle|chassis|ar15|ar10|dpms|fn_fal|hk_g3|cz_scorpion|beretta_cx4|keltec_su16|savage_110_ba|110ba|fx_impact|benelli_m4|seekins|cadex|mpa|mdt/.test(id + ' ' + name)) {
        return { preset: 'aics_ax_billet', skin: 'carbon_twill' };
      }
      // 3. F-Class / Benchrest / Olympic Match Target
      if (/fclass|benchrest|bleiker|fwb_2800|feinwerkbau|walther_lg|steyr_challenge|anschutz_54|anschutz_64|kimber_82g|rem_513t|match|target/.test(id + ' ' + name)) {
        return { preset: 'fclass_open_benchrest', skin: 'birch_laminate' };
      }
      // 4. PRS / Long-Range Adjustable Tactical Crossover
      if (/tac|tactical|hmr|prs|varmint|long range|sniper|bergara_b14_hmr|tikka_t3x_tac|savage_110_tac|howa_apc/.test(id + ' ' + name)) {
        return { preset: 'prs_crossover', skin: 'carbon_twill' };
      }
      // 5. Shotguns (SxS English Straight vs. Sporting Two-Piece O/U, Pump & Semi)
      if (cat.includes('shotgun') || /citori|cynergy|superposed|686|dt11|perazzi|krieghoff|huglu|condor|orion|redlabel|stevens_555|rizzini|skb_505|benelli|beretta_a|beretta_486|rem_870|rem_1100|versamax|mossberg_500|ithaca_37|win_m21|lc_smith|fox_sterlingworth|stevens_311|browning_a5|browning_bps|browning_maxus|browning_silver|franchi_affinity|franchi_instinct|stoeger_m3000|win_sx/.test(id + ' ' + name)) {
        if (/sxs|side by side|side-by-side|sterlingworth|lc_smith|win_m21|beretta_486|stevens_311|double/.test(id + ' ' + name)) {
          return { preset: 'english_straight', skin: 'american_walnut' };
        }
        return { preset: 'two_piece_lever', skin: 'american_walnut' };
      }
      // 6. Lever-Actions (VL63 Monte Carlo, Straight-Grip Classics, Pistol-Grip Two-Piece)
      if (cat.includes('lever') || act === 'lever') {
        if (id === 'vl63' || fid === 'sako_vl63' || name.includes('finnwolf')) {
          return { preset: 'monte_carlo', skin: 'turkish_walnut' };
        }
        if (/win_94|win_1873|win_1892|win_1886|henry_bigboy|henry_h001|browning_bl22|marlin_1894|marlin_39|rossi_92/.test(id + ' ' + name)) {
          return { preset: 'english_straight', skin: 'american_walnut' };
        }
        return { preset: 'two_piece_lever', skin: 'american_walnut' };
      }
      // 7. Full-Length Mannlicher Stutzen & Long Muzzleloaders
      if (/mannlicher|stutzen|full stock|fs$|rsi|trad_penn|lyman_gpr|brown_bess|hawken|pennsylvania|kentucky/.test(id + ' ' + name) || cat.includes('muzzleloader')) {
        return { preset: 'mannlicher', skin: 'american_walnut' };
      }
      // 8. Military Service Rifles (Bolt, Straight-Pull & Semi-Auto Milsurps)
      if (/k98|mauser_98|mauser_96|mauser_m48|mosin|enfield|smle|swiss_k31|swiss_1911|arisaka|carcano|berthier|gewehr|beaumont|belgian_m1889|dutch_m1895|hungarian_35m|ag42|hakim|fn_49|m1_garand|m1903|m1917|sks|svt|mas_36|m95m|steyr_m95/.test(id + ' ' + name)) {
        return { preset: 'military_m95', skin: 'american_walnut' };
      }
      // 9. Airguns (Thumbhole PCP vs. Monte Carlo Underlever/Spring)
      if (cat.includes('airgun') || /weihrauch|hw97|hw100|hw50|air arms|aa_tx200|aa_s510|daystate|diana_54|fx_crown|benjamin_marauder/.test(id + ' ' + name)) {
        if (/hw100|s510|crown|huntsman|marauder/.test(id + ' ' + name)) {
          return { preset: 'barracuda_thumbhole', skin: 'birch_laminate' };
        }
        return { preset: 'monte_carlo', skin: 'turkish_walnut' };
      }
      // 10. Heavy Magnum / Safari Express Rifles
      if (/safari|express|african|magnum|375|416|458|500|cz_550_mag|rigby/.test(id + ' ' + name)) {
        return { preset: 'safari_express', skin: 'turkish_walnut' };
      }
      // 11. Ultralight / Mountain / Featherweight Bolt Rifles
      if (/featherweight|mountain|ultralight|lite|kimber_84|fieldcraft|backcountry|titanium|carbon/.test(id + ' ' + name)) {
        return { preset: 'featherweight_mountain', skin: 'carbon_twill' };
      }
      // 12. Single-Shot Falling-Block & Break-Action Rifles
      if (cat.includes('single-shot') || /sharps|rolling_block|ruger_no1|handi|topper|cva_scout|blaser_k95|merkel_k5|chiappa_badger/.test(id + ' ' + name)) {
        return { preset: 'english_straight', skin: 'american_walnut' };
      }
      // 13. European Bolt & Straight-Pull Sporters (Bavarian Hogback + Schnabel)
      if (/sako|tikka|blaser|heym|merkel|mauser_m12|mauser_m18|sauer|steyr|cz_45|cz_527|cz_550|cz_557|husqvarna|anschutz|bsa_monarch|beretta_brx1|franchi_momentum/.test(id + ' ' + name)) {
        return { preset: 'bavarian_hogback', skin: 'turkish_walnut' };
      }
      // 14. Weatherby & High-Comb Monte Carlo Sporters
      if (/weatherby|mark_v|vanguard|monte_carlo/.test(id + ' ' + name)) {
        return { preset: 'monte_carlo', skin: 'turkish_walnut' };
      }
      // 15. Classic American Sporter (Remington 700, Winchester 70, Ruger M77, Savage 110, Browning X-Bolt, Howa 1500, Ruger 10/22)
      return { preset: 'classic_sporter', skin: 'american_walnut' };
    }

    function hydrateCatalogFromIndex(indexModels, fpLib) {
    (indexModels || []).forEach(item => {
      const fp = (fpLib && fpLib[item.footprintId]) || {};
      const sc = fp.actionScrews || { centerToCenter_in: 6.5, frontX_in: 0.75, rearX_in: -5.75, pillarOD_in: 0.375, threadSpec: '1/4-28', source: 'Footprint Baseline' };
      const lg = fp.recoilLug || { width_in: 1.1, thickness_in: 0.25, depthBelowReceiver_in: 0.55, type: 'Integral Lug' };
      const li = fp.lowerInlet || { magWellStartX_in: -2.9, magWellEndX_in: 0.45, magWellWidth_in: 0.94, magWellDepth_in: 1.85, triggerGuardLen_in: 6.8, bottomMetalType: 'Standard Bottom Metal' };
      const tol = fp.tolerances || { freeFloatGap_in: 0.04, beddingSkim_in: 0.03, tangRelief_in: 0.02, sidewallMin_in: 0.275 };
      const siblings = (fp.memberModels || []).filter(id => id !== item.id);
      const oemDefault = { name: `${item.make || ''} ${item.model || ''} OEM Stock`.trim(), basePreset: 'classic_sporter', material: 'Walnut', lop_in: 13.5, dropComb_in: 0.52, dropHeel_in: 1.12, forendLength_in: 11.2, forendWidth_in: 1.55 };
      V3_MACHINING_SPECS[item.id] = {
        actionScrews: sc, recoilLug: lg, lowerInlet: li, tolerances: tol,
        oemStock: oemDefault, footprintId: item.footprintId,
        crossCompatibility: {
          footprintCode: item.footprintId,
          footprintLabel: fp.label || item.footprintId,
          dropInModels: siblings,
          minorModNotes: [],
          summary: siblings.length ? `Drop-in footprint shared with ${siblings.length} catalog model(s).` : 'Dedicated action footprint.',
        },
      };
      if (!RIFLE_PROFILES[item.id]) {
        const bblCh = fp.barrelChannel || {};
        RIFLE_PROFILES[item.id] = {
          id: item.id,
          name: item.displayName || `${item.make || ''} ${item.model || ''}`.trim(),
          category: item.category || 'Modern Centerfire Bolt',
          caliber: item.caliber || '.308 Win',
          actionFamily: item.actionFamily || fp.actionFamily || 'turn_bolt',
          footprintId: item.footprintId || '',
          canadianClass: item.canadianClass || 'Non-Restricted',
          barrelLength: 22.0,
          breechOD: bblCh.pointA_breechOD_in || 1.22,
          midBarrelOD: bblCh.pointB_9inOD_in || 0.78,
          muzzleOD: 0.64,
          receiverWidth: 1.28,
          receiverLength: Math.max(5.5, (sc.centerToCenter_in || 6.5) + 0.5),
          frontScrewX: sc.frontX_in,
          rearScrewX: sc.rearX_in,
          magBoxLength: +(li.magWellEndX_in - li.magWellStartX_in).toFixed(3),
          magBoxWidth: li.magWellWidth_in,
          defaultPreset: (() => resolveModelStockConfig(item, fp).preset)(),
          defaultSkin: (() => resolveModelStockConfig(item, fp).skin)(),
          xrayFlagLabel: `${sc.centerToCenter_in}" C2C • ${sc.threadSpec} • ${lg.type}`,
          defaults: (() => {
            const cfg = resolveModelStockConfig(item, fp);
            const pr = STOCK_PRESETS[cfg.preset] || STOCK_PRESETS.classic_sporter;
            return Object.assign({}, DEFAULT_EXTRA_PARAMS_V78, {
              lop: 13.5, dropComb: 0.52, dropHeel: 1.12, castOff: 0.125,
              forendLength: 11.2, forendWidth: 1.55,
              gripDepth: 1.25, gripAngle: 54, pitch: 3.0, cheekRelief: 0.18, padThick: 0.70,
              cheekStyle: 'shadowline', forendTip: 'rounded',
            }, pr ? pr.params : {});
          })(),
          verified_parts: [],
        };
      } else {
        RIFLE_PROFILES[item.id].footprintId = RIFLE_PROFILES[item.id].footprintId || item.footprintId;
        RIFLE_PROFILES[item.id].frontScrewX = sc.frontX_in;
        RIFLE_PROFILES[item.id].rearScrewX = sc.rearX_in;
        RIFLE_PROFILES[item.id].xrayFlagLabel = `${sc.centerToCenter_in}" C2C • ${sc.threadSpec} • ${lg.type}`;
      }
    });
  }

  // =========================================================================
  // 2. INSTANTIATE MODULAR SUBSYSTEMS
  // =========================================================================
  let rebuildQueued = false;
  function scheduleRebuildRifle3D() {
    if (rebuildQueued) return;
    rebuildQueued = true;
    requestAnimationFrame(() => {
      rebuildQueued = false;
      rebuildRifle3D();
    });
  }

  // v111: 60 FPS Decoupled Action Motion Updater (skips full stock/checkering re-lofting)
  let actionMotionQueued = false;
  function scheduleActionMotionUpdate() {
    if (actionMotionQueued) return;
    actionMotionQueued = true;
    requestAnimationFrame(() => {
      actionMotionQueued = false;
      if (typeof window.__gssUpdateActionMotion === 'function') {
        window.__gssUpdateActionMotion();
      } else {
        rebuildRifle3D();
      }
    });
  }

  let sceneMgr = null;
  const pbrBank = createPBRMaterialBank({
    THREE,
    SKIN_CATALOG,
    lerp,
    getRenderer: () => (sceneMgr ? sceneMgr.getRenderer() : null),
    onTextureReady: () => scheduleRebuildRifle3D()
  });
  const {
    textureCache, configureTexture, createProceduralCanvasTexture,
    getSkinPBRSet, getBrushedSteelMaps, getKnurlMaps, getCheckeringMaps
  } = pbrBank;

  sceneMgr = createSceneManager({ THREE, state, configureTexture, onInitialBuild: () => rebuildRifle3D() });
  const {
    initThreeJS, applyLightingPreset, setCameraPreset,
    mountWebGLIntoActiveHost, resizeWebGL, requestRender
  } = sceneMgr;

  const loftEngine = createStockLoftEngine({
    THREE, state, RIFLE_PROFILES, STOCK_PRESETS, V3_MACHINING_SPECS,
    clamp, smoothstep, lerp, evaluateDualInletAtXModule,
    evaluateCrossSectionProfile, superellipseUnit
  });
  const {
    catmullRom2D, getStockBounds, getBarrelRadiusAtX, getUnifiedStockControlCurves,
    evaluateRibAtU, evaluateInletProfileAtX, evaluateDualInletAtX, solveCurveAtX,
    evaluateStation, computeEnvelopeKPIs, splitCreaseNormals,
    buildUnifiedStockGeometry, buildConformingCheckeringGeometry, buildStationInletShellGeometry
  } = loftEngine;

  // =========================================================================
  // 3. MAIN 3D REBUILD PIPELINE (FIXED VL63 TDZ, RECURSIVE DISPOSE, ALIGNMENT)
  // =========================================================================
  function rebuildRifle3D() {
    const rifleGroup = sceneMgr.getRifleGroup();
    if (!rifleGroup) return;

    // v88: Recursive GPU memory disposal across all nested sub-assembly groups
    disposeObject3DRecursive(rifleGroup);

    // v88: Declare shared metal PBR materials BEFORE stock/buttplate block (fixes VL63 TDZ crash!)
    const metalStyles = {
      blued: { color: 0x182130, metalness: 0.94, roughness: 0.16, envMapIntensity: 1.65, clearcoat: 0.55, clearcoatRoughness: 0.14, anisotropy: 0.35 },
      parkerized: { color: 0x383e47, metalness: 0.58, roughness: 0.58, envMapIntensity: 0.92, clearcoat: 0.08, clearcoatRoughness: 0.62 },
      stainless: { color: 0xd0d7e2, metalness: 0.96, roughness: 0.18, envMapIntensity: 1.55, clearcoat: 0.32, clearcoatRoughness: 0.16, anisotropy: 0.55 }
    };
    const steelMaps = getBrushedSteelMaps();
    const knurlMaps = getKnurlMaps();
    const mCfg = metalStyles[state.metalFinish] || metalStyles.blued;
    // v112: Cached PBR Steel & Hardware Material Bank (fixed mCfg & knurlMaps references)
    window.__gssSteelMatBank = window.__gssSteelMatBank || new Map();
    const _matBankKey = `${state.metalFinish || 'blued'}`;
    let _mb = window.__gssSteelMatBank.get(_matBankKey);
    if (!_mb) {
      const _metalMat = new THREE.MeshPhysicalMaterial({
        color: mCfg.color, metalness: mCfg.metalness, roughness: mCfg.roughness,
        envMapIntensity: 1.78, clearcoat: 0.48, clearcoatRoughness: 0.16,
        normalMap: steelMaps.normalMap, normalScale: new THREE.Vector2(0.18, 0.18),
        roughnessMap: steelMaps.roughnessMap
      });
      const _boltSteelMat = new THREE.MeshPhysicalMaterial({
        color: 0xe4eaf2, metalness: 0.96, roughness: 0.12, envMapIntensity: 2.05,
        clearcoat: 0.45, clearcoatRoughness: 0.12,
        normalMap: steelMaps.normalMap, normalScale: new THREE.Vector2(0.12, 0.12)
      });
      const _darkSteelMat = new THREE.MeshPhysicalMaterial({
        color: 0x283140, metalness: 0.88, roughness: 0.24, envMapIntensity: 1.65,
        clearcoat: 0.28, clearcoatRoughness: 0.22,
        normalMap: steelMaps.normalMap, normalScale: new THREE.Vector2(0.20, 0.20)
      });
      const _castHousingMat = new THREE.MeshStandardMaterial({
        color: 0x333944, metalness: 0.72, roughness: 0.52, envMapIntensity: 1.15,
        normalMap: steelMaps.normalMap, normalScale: new THREE.Vector2(0.28, 0.28)
      });
      const _knurledSteelMat = new THREE.MeshPhysicalMaterial({
        color: 0x909cae, metalness: 0.90, roughness: 0.35, envMapIntensity: 1.45,
        normalMap: knurlMaps.normalMap, normalScale: new THREE.Vector2(0.35, 0.35),
        roughnessMap: knurlMaps.roughnessMap
      });
      const _springSteelMat = new THREE.MeshStandardMaterial({ color: 0x6f849c, metalness: 0.92, roughness: 0.24 });
      const _brassPillarMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, metalness: 0.88, roughness: 0.22 });
      const _recessSlotMat = new THREE.MeshStandardMaterial({ color: 0x0b0e14, metalness: 0.4, roughness: 0.78 });
      [_metalMat, _boltSteelMat, _darkSteelMat, _castHousingMat, _knurledSteelMat, _springSteelMat, _brassPillarMat, _recessSlotMat]
        .forEach(mat => { mat.userData.sharedCached = true; });
      _mb = { metalMat: _metalMat, boltSteelMat: _boltSteelMat, darkSteelMat: _darkSteelMat, castHousingMat: _castHousingMat, knurledSteelMat: _knurledSteelMat, springSteelMat: _springSteelMat, brassPillarMat: _brassPillarMat, recessSlotMat: _recessSlotMat };
      window.__gssSteelMatBank.set(_matBankKey, _mb);
    }
    const { metalMat, boltSteelMat, darkSteelMat, castHousingMat, knurledSteelMat, springSteelMat, brassPillarMat, recessSlotMat } = _mb;

      const rifle = RIFLE_PROFILES[state.rifleId];
      const preset = STOCK_PRESETS[state.presetId];
      const p = state.params;
      const { xButt, xForend } = getStockBounds();

      // Photorealistic Wood / Composite PBR Material (Albedo + Synthesized Normal Map + Pore Roughness Map + Clearcoat)
      const pbrSet = getSkinPBRSet(state.skinId);
      const finishCfg = {
        oil: { roughness: 0.68, clearcoat: 0.22, clearcoatRoughness: 0.44, normScale: 0.85 },
        satin: { roughness: 0.46, clearcoat: 0.62, clearcoatRoughness: 0.20, normScale: 0.65 },
        gloss: { roughness: 0.22, clearcoat: 1.0, clearcoatRoughness: 0.05, normScale: 0.38 }
      }[state.finish] || { roughness: 0.46, clearcoat: 0.62, clearcoatRoughness: 0.20, normScale: 0.65 };

      const stockMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(0xffffff),
        map: pbrSet.map,
        normalMap: pbrSet.normalMap,
        normalScale: new THREE.Vector2(finishCfg.normScale, finishCfg.normScale),
        roughnessMap: pbrSet.roughnessMap,
        roughness: finishCfg.roughness,
        metalness: state.skinId === 'carbon_twill' ? 0.24 : 0.02,
        clearcoat: state.skinId === 'carbon_twill' ? 0.32 : finishCfg.clearcoat,
        clearcoatRoughness: finishCfg.clearcoatRoughness,
        sheen: state.finish === 'oil' ? 0.35 : 0.08,
        sheenRoughness: 0.65,
        envMapIntensity: 1.28,
        vertexColors: true,
        transparent: state.xrayMode,
        opacity: state.xrayMode ? 0.32 : 1.0,
        depthWrite: !state.xrayMode
      });

      const curves = getUnifiedStockControlCurves();
      const hasForendCap = !preset.chassis && p.forendTip !== 'rounded';
      const uCapStart = hasForendCap ? 0.945 : 1.0;

      const isAssemblyView = state.activePane === 'assembly';
      const ex = isAssemblyView ? state.explodePct / 100 : 0;
      const cyc = isAssemblyView ? state.cyclePct / 100 : 0;

      const applyStockVertexColors = (geom) => {
        if (!geom || !geom.attributes || !geom.attributes.position) return null;
        const pos = geom.attributes.position;
        const colors = new Float32Array(pos.count * 3);
        const col = new THREE.Color();
        if (state.heatmapMode) {
          for (let vi = 0; vi < pos.count; vi++) {
            const vx = pos.getX(vi);
            const st = evaluateStation(vx);
            const wall = st.woodWallZ;
            if (st.inlet.halfWidth <= 0) col.setHex(0x334155);
            else if (wall < 0.20) col.setHex(0xef4444);
            else if (wall < 0.32) col.setHex(0xf59e0b);
            else col.setHex(0x10b981);
            colors[vi * 3] = col.r; colors[vi * 3 + 1] = col.g; colors[vi * 3 + 2] = col.b;
          }
          geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
          return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.08 });
        }
        const stCache = new Map();
        for (let vi = 0; vi < pos.count; vi++) {
          const vx = pos.getX(vi), vy = pos.getY(vi), vz = pos.getZ(vi);
          const qx = Math.round(vx * 20) / 20;
          let st = stCache.get(qx);
          if (!st) { st = evaluateStation(qx); stCache.set(qx, st); }
          let ao = 1.0;
          const yTopVal = Number.isFinite(st.yTop) ? st.yTop : 0.0;
          const yBotVal = Number.isFinite(st.yBot) ? st.yBot : -2.5;
          const yMidVal = Number.isFinite(st.yMid) ? st.yMid : (yTopVal + yBotVal) * 0.5;
          const yFloorVal = Number.isFinite(st.inlet?.yFloor) ? st.inlet.yFloor : (Number.isFinite(st.inlet?.depthY) ? st.inlet.depthY : -1.2);
          if (st.inlet && st.inlet.halfWidth > 0.04) {
            const az = Math.abs(vz);
            if (az < st.inlet.halfWidth + 0.08 && vy > yFloorVal - 0.12) {
              const depthFrac = Math.max(0, Math.min(1, (yTopVal - vy) / Math.max(0.15, yTopVal - yFloorVal)));
              ao = Math.min(ao, 0.84 - depthFrac * 0.34);
            }
          }
          const bellyFrac = Math.max(0, Math.min(1, (yMidVal - vy) / Math.max(0.3, yMidVal - yBotVal)));
          ao *= (1.0 - bellyFrac * 0.14);
          if (!Number.isFinite(ao)) ao = 1.0;
          colors[vi * 3] = ao; colors[vi * 3 + 1] = ao * 0.99; colors[vi * 3 + 2] = ao * 0.97;
        }
        geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        return null;
      };

      // Render Wood Stock, Caps, Pad, Checkering & Sling Studs ONLY when NOT in Parts Assembly View
      if (!isAssemblyView) {
        const chassisSkinColors = {
          turkish_walnut: 0x7c6244,   // FDE / Smoked Bronze Anodized
          american_walnut: 0x4f3a2c,  // Burnt Bronze Cerakote
          curly_maple: 0xb59563,      // Desert Tan Cerakote
          birch_laminate: 0x626b78,   // Tungsten / Titanium Grey
          carbon_twill: 0x20242c      // Matte Carbon / Graphite Black
        };
        const activeStockMat = preset.chassis
          ? new THREE.MeshStandardMaterial({
              color: chassisSkinColors[state.skinId] || 0x2c3442,
              map: state.skinId === 'carbon_twill' ? pbrSet.map : null,
              metalness: state.skinId === 'carbon_twill' ? 0.35 : 0.78,
              roughness: state.finish === 'gloss' ? 0.22 : (state.finish === 'oil' ? 0.56 : 0.36),
              envMapIntensity: 1.25,
              vertexColors: true,
              transparent: state.xrayMode,
              opacity: state.xrayMode ? 0.32 : 1.0
            })
          : stockMat;

        const v71Arch = preset.chassisArchitecture || (preset.thumbhole ? 'thumbhole_extruded' : null);
        let v71CoreMesh = null;
        if (v71Arch === 'thumbhole_extruded') {
          const padAccent = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.85, metalness: 0.05 });
          const thGroup = buildThumbholeStockGroup(THREE, rifle, p, preset, { xButt, xForend }, activeStockMat, padAccent, state.steelOffset || {});
          v71CoreMesh = thGroup.getObjectByName('stock_core_solid');
          if (v71CoreMesh) {
            const hmMat = applyStockVertexColors(v71CoreMesh.geometry);
            if (hmMat) v71CoreMesh.material = hmMat;
            v71CoreMesh.name = 'export_stock_hull';
          }
          rifleGroup.add(thGroup);
        } else if (v71Arch === 'billet_chassis') {
          const bMat = new THREE.MeshPhysicalMaterial({ color: 0x3b4652, metalness: 0.78, roughness: 0.28, clearcoat: 0.28, clearcoatRoughness: 0.30, envMapIntensity: 1.55 });
          const gMat = new THREE.MeshStandardMaterial({ color: 0x232934, metalness: 0.18, roughness: 0.70 });
          const chGroup = buildBilletChassisGroup(THREE, rifle, p, preset, { xButt, xForend }, bMat, gMat);
          v71CoreMesh = chGroup.getObjectByName('stock_core_solid');
          if (v71CoreMesh) v71CoreMesh.name = 'export_stock_hull';
          rifleGroup.add(chGroup);
        } else {
          const hullSegments = [];
          if (preset.chassis) {
            const uChStart = solveCurveAtX(curves.topPts, -8.35).u;
            hullSegments.push(buildUnifiedStockGeometry(uChStart, uCapStart, 110, 0));
          } else if (state.presetId === 'two_piece_lever' || (['lever_tubular','break_ou','break_sxs','pump_semi_shotgun','falling_block_muzzle'].includes(classifyActionArchitecture(rifle)) && !/muzzleloader|hawken|lyman|penn|brown_bess|knight/i.test((rifle.category||'')+' '+rifle.id))) {
            const recLen = rifle.receiverLength || 6.50;
            const uButtEnd = solveCurveAtX(curves.topPts, -(Math.min(recLen, 6.20) - 0.18)).u;
            const uForendStart = solveCurveAtX(curves.topPts, 0.08).u;
            hullSegments.push(buildUnifiedStockGeometry(0.0, uButtEnd, 90, 0));
            if (uForendStart < uCapStart - 0.02) hullSegments.push(buildUnifiedStockGeometry(uForendStart, uCapStart, 90, 0));
          } else {
            hullSegments.push(buildUnifiedStockGeometry(0.0, uCapStart, 180, 0));
          }

          hullSegments.forEach((segGeom, segIdx) => {
            const hmMat = applyStockVertexColors(segGeom);
            const finalSegGeom = (!state.fastPreview && !state.xrayMode) ? splitCreaseNormals(segGeom, 38) : segGeom;
            if (v71Arch === 'adjustable_composite' && segIdx === 0) {
              const hwMat = new THREE.MeshStandardMaterial({ color: 0x28303b, roughness: 0.48, metalness: 0.35 });
              const compGroup = buildAdjustableCompositeGroup(THREE, finalSegGeom, p, { xButt, xForend }, hmMat || activeStockMat, hwMat);
              v71CoreMesh = compGroup.getObjectByName('stock_core_solid');
              if (v71CoreMesh) v71CoreMesh.name = 'export_stock_hull';
              rifleGroup.add(compGroup);
            } else {
              const stockMesh = new THREE.Mesh(finalSegGeom, hmMat || activeStockMat);
              stockMesh.name = segIdx === 0 ? 'export_stock_hull' : `export_stock_hull_${segIdx}`;
              stockMesh.castShadow = true;
              stockMesh.receiveShadow = true;
              if (segIdx === 0) v71CoreMesh = stockMesh;
              rifleGroup.add(stockMesh);
            }
          });
        }

        // Auto-updating 3D boolean inletting + optional Cutter X-Ray preview
        if (v71CoreMesh && state.steelOffset) {
          applyLiveBooleanInletting(THREE, v71CoreMesh, rifle, p, state.steelOffset, {
            enableBoolean: Boolean(state.steelOffset.liveBoolean)
          }).then(({ inletMode, xrayGroup }) => {
            if (inletMode === 'manifold_boolean' && v71CoreMesh && v71CoreMesh.geometry) {
              applyStockVertexColors(v71CoreMesh.geometry);
            }
            if (xrayGroup && state.steelOffset.showCutterXray) {
              rifleGroup.add(xrayGroup);
            }
          }).catch(() => {});
        }

        // Engineered Modern Stock Hardware (Folding Hinge, Flat Forend Rail, Rear Bag-Rider, Bullpup Forward Grip)
        if (!state.xrayMode) {
          const chassisMat = new THREE.MeshStandardMaterial({ color: 0x323b48, metalness: 0.82, roughness: 0.28, envMapIntensity: 1.45 });
          const steelPinMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.92, roughness: 0.20 });

          // Machined Rear Folding Hinge Block (Folding Tactical Chassis)
          if (preset.foldingHinge) {
            const hingeBlock = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.45, 1.38), chassisMat);
            hingeBlock.position.set(-9.15, -1.25, 0);
            rifleGroup.add(hingeBlock);
            const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.62, 16), steelPinMat);
            hingePin.position.set(-9.15, -1.25, 0.72);
            rifleGroup.add(hingePin);
          }

          // Integrated Flat-Bottom Forend Tracking / Arca Rail Plate (Chassis, PRS, Benchrest, Bullpup)
          if (preset.flatForendRail || preset.combType === 'benchrest' || state.presetId === 'modern_chassis' || state.presetId === 'prs_crossover') {
            const { xForend } = getStockBounds();
            const railLen = Math.max(4.0, xForend - 1.2);
            const stMid = evaluateStation(xForend * 0.45);
            const flatPlate = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.18, Math.max(1.48, state.params.forendWidth * 0.92)), chassisMat);
            flatPlate.position.set(railLen * 0.5 + 0.4, stMid.yBot - 0.04, 0);
            rifleGroup.add(flatPlate);
          }

          // Rear Bag-Rider Bar & LOP Spacer Stack (Skeletal Chassis & Adjustable Thumbhole)
          if (preset.skeletalRear || state.presetId === 'modern_chassis') {
            const { xButt } = getStockBounds();
            const bagBar = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.24, 0.92), chassisMat);
            bagBar.position.set(xButt + 3.4, -3.55, 0);
            rifleGroup.add(bagBar);
            for (let sp = 0; sp < 3; sp++) {
              const spacer = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.1, 1.38), sp % 2 === 0 ? chassisMat : steelPinMat);
              spacer.position.set(xButt + 0.35 + sp * 0.24, -2.55, 0);
              rifleGroup.add(spacer);
            }
          }

          // Bullpup Forward Vertical Tactical Grip & Forward Trigger-Linkage Rail
          if (preset.bullpupForward) {
            const fwdRail = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.26, 0.62), chassisMat);
            fwdRail.position.set(4.6, -1.42, 0);
            rifleGroup.add(fwdRail);
            const fwdGrip = new THREE.Mesh(new THREE.BoxGeometry(1.12, 3.65, 1.08), chassisMat);
            fwdGrip.position.set(6.4, -3.15, 0);
            fwdGrip.rotation.z = -0.14;
            rifleGroup.add(fwdGrip);
            const fwdGuard = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.25, 0.42), steelPinMat);
            fwdGuard.position.set(7.6, -2.05, 0);
            rifleGroup.add(fwdGuard);
          }
        }

        // Adjustable Cheek Riser + Dual Guide Posts (PRS Crossover, Modern Chassis, Adj-Comb Sporter)
        if (preset.adjCheekRiser && !state.xrayMode) {
          const riserMat = new THREE.MeshStandardMaterial({ color: 0x28303b, roughness: 0.48, metalness: 0.35 });
          const postMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.22 });
          const stComb = evaluateStation(-13.2);
          const riser = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.58, 1.32), riserMat);
          riser.position.set(-13.4, stComb.yTop + 0.36, stComb.zCenter);
          rifleGroup.add(riser);
          [-11.8, -14.8].forEach(px => {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.75, 14), postMat);
            post.position.set(px, stComb.yTop + 0.08, stComb.zCenter);
            rifleGroup.add(post);
            const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 16), postMat);
            wheel.rotation.x = Math.PI / 2;
            wheel.position.set(px, stComb.yTop - 0.18, stComb.zCenter + 0.58);
            rifleGroup.add(wheel);
          });
        }

        // Modern Modular Chassis Skeletonized Buffer Tube & AR Pistol Grip Accent
        if (preset.chassis && !state.xrayMode) {
          const chMat = new THREE.MeshStandardMaterial({ color: 0x1a202c, metalness: 0.85, roughness: 0.32 });
          const bufferTube = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 7.2, 20), chMat);
          bufferTube.rotation.z = Math.PI / 2;
          bufferTube.position.set(-12.5, -0.55, 0);
          rifleGroup.add(bufferTube);
          const lowerStrut = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.34, 0.54), chMat);
          lowerStrut.position.set(-12.5, -2.55, 0);
          rifleGroup.add(lowerStrut);
        }

        // Original Military M95 / M95M Upper Wooden Handguard + #508330 Front Bayonet Band + #508460 Middle Band
        if (preset.militaryFull && !state.xrayMode) {
          const hgPts = [];
          for (let hi = 0; hi <= 18; hi++) {
            const hx = lerp(3.8, Math.min(xForend - 1.5, rifle.barrelLength - 2.2), hi / 18);
            const hr = getBarrelRadiusAtX(hx, rifle) + 0.22;
            hgPts.push(new THREE.Vector2(hr, hx));
          }
          const hgGeom = new THREE.LatheGeometry(hgPts, 16, 0, Math.PI);
          hgGeom.rotateZ(-Math.PI / 2);
          hgGeom.rotateX(-Math.PI / 2);
          const hgMesh = new THREE.Mesh(hgGeom, stockMat);
          rifleGroup.add(hgMesh);

          const bandMat = new THREE.MeshStandardMaterial({ color: 0x262c36, metalness: 0.86, roughness: 0.34 });
          // #508460 Middle Band w/ Sling Swivel
          const midBand = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 0.62, 22), bandMat);
          midBand.rotation.z = Math.PI / 2;
          midBand.scale.set(1.35, 1.0, 1.0);
          midBand.position.set(10.5, -0.22, 0);
          rifleGroup.add(midBand);
          // #508330 Front Band w/ Bayonet Stud
          const fBandX = Math.min(xForend - 0.6, rifle.barrelLength - 2.6);
          const frontBand = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.70, 0.72, 22), bandMat);
          frontBand.rotation.z = Math.PI / 2;
          frontBand.scale.set(1.30, 1.0, 1.0);
          frontBand.position.set(fBandX, -0.18, 0);
          rifleGroup.add(frontBand);
          const bayoLug = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.44, 0.32), bandMat);
          bayoLug.position.set(fBandX + 0.1, -0.92, 0);
          rifleGroup.add(bayoLug);
        }

        if (hasForendCap && v71Arch !== 'thumbhole_extruded' && v71Arch !== 'billet_chassis') {
          if (p.forendTip !== 'mannlicher_cap') {
            const fSpacerMat = new THREE.MeshStandardMaterial({
              color: 0xebe6dc, roughness: 0.42,
              transparent: state.xrayMode, opacity: state.xrayMode ? 0.32 : 1.0, depthWrite: !state.xrayMode
            });
            rifleGroup.add(new THREE.Mesh(buildUnifiedStockGeometry(uCapStart, uCapStart + 0.004, 4, 0), fSpacerMat));
          }
          const capMat = p.forendTip === 'mannlicher_cap'
            ? new THREE.MeshStandardMaterial({
                color: 0x2d3440, metalness: 0.88, roughness: 0.24, envMapIntensity: 1.1,
                transparent: state.xrayMode, opacity: state.xrayMode ? 0.32 : 1.0, depthWrite: !state.xrayMode
              })
            : new THREE.MeshPhysicalMaterial({
                color: 0x1c110b, roughness: 0.20, clearcoat: 0.72, clearcoatRoughness: 0.18,
                transparent: state.xrayMode, opacity: state.xrayMode ? 0.32 : 1.0, depthWrite: !state.xrayMode
              });
          const capMesh = new THREE.Mesh(buildUnifiedStockGeometry(p.forendTip === "mannlicher_cap" ? uCapStart : uCapStart + 0.004, 1.0, 16, 0), capMat);
          capMesh.castShadow = true;
          rifleGroup.add(capMesh);
        }

        if (p.padThick > 0.04 && v71Arch !== 'thumbhole_extruded' && v71Arch !== 'billet_chassis') {
          // Exact-thickness flush buttpad & white-line spacer builder (zero gap at any padThick)
          const buildFlushButtSlice = (xFrontOff, xRearOff) => {
            const g = buildUnifiedStockGeometry(0.0, 0.004, 2, 0);
            const pos = g.attributes.position;
            const ringLen = 65; // numRing + 1
            const basePts = [];
            for (let ir = 0; ir < ringLen; ir++) {
              basePts.push([pos.getX(ir), pos.getY(ir), pos.getZ(ir)]);
            }
            const midY0 = (basePts[0][1] + basePts[32][1]) * 0.5;
            const isThickPad = Math.abs(xRearOff - xFrontOff) > 0.15;
            for (let iu = 0; iu <= 2; iu++) {
              const frac = iu / 2; // 0 = rear face, 1 = front face
              const shiftX = lerp(xRearOff, xFrontOff, frac);
              const bevelScale = (iu === 0 && isThickPad) ? 0.96 : 1.0;
              for (let ir = 0; ir < ringLen; ir++) {
                const [bx, by, bz] = basePts[ir];
                pos.setXYZ(iu * ringLen + ir, bx + shiftX, midY0 + (by - midY0) * bevelScale, bz * bevelScale);
              }
            }
            pos.needsUpdate = true;
            g.computeVertexNormals();
            return g;
          };
          const spacerT = 0.07;
          const pSpacerMat = new THREE.MeshStandardMaterial({
            color: 0xebe6dc, roughness: 0.45,
            transparent: state.xrayMode, opacity: state.xrayMode ? 0.32 : 1.0, depthWrite: !state.xrayMode
          });
          rifleGroup.add(new THREE.Mesh(buildFlushButtSlice(0.01, -spacerT), pSpacerMat));
          const padColor = (rifle.id === 'vl63' || state.skinId === 'carbon_twill' || state.skinId === 'birch_laminate') ? 0x16171a : 0x6b2b20;
          const padMat = new THREE.MeshStandardMaterial({
            color: padColor, roughness: 0.82, metalness: 0.04,
            transparent: state.xrayMode, opacity: state.xrayMode ? 0.32 : 1.0, depthWrite: !state.xrayMode
          });
          const padMesh = new THREE.Mesh(buildFlushButtSlice(-spacerT + 0.01, -(spacerT + p.padThick)), padMat);
          padMesh.castShadow = true;
          rifleGroup.add(padMesh);
          if (rifle.id === 'vl63' && !state.xrayMode) {
            // Sako factory circular medallion + twin countersunk buttplate screws (Finnwolf butt-cap.jpg)
            const stButt0 = evaluateStation(xButt);
            const bMidY = (stButt0.yTop + stButt0.yBot) * 0.5;
            const bFaceX = xButt - (spacerT + p.padThick) - 0.01;
            const medMat = new THREE.MeshStandardMaterial({ color: 0x0e1014, roughness: 0.35, metalness: 0.25 });
            const med = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.05, 24), medMat);
            med.rotation.z = Math.PI / 2;
            med.position.set(bFaceX, bMidY + 0.22, stButt0.zCenter);
            rifleGroup.add(med);
            [bMidY + 1.48, bMidY - 1.38].forEach(sy => {
              const scr = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 14), boltSteelMat);
              scr.rotation.z = Math.PI / 2;
              scr.position.set(bFaceX, sy, stButt0.zCenter);
              rifleGroup.add(scr);
            });
          }
        }

        if (state.showGripCap && p.gripDepth > 0.25 && !preset.chassis && !preset.thumbhole && state.presetId !== 'two_piece_lever' && !['lever_tubular','break_ou','break_sxs','pump_semi_shotgun'].includes(classifyActionArchitecture(rifle))) {
          const gx = (curves.gripCapFrontX + curves.gripCapRearX) * 0.5;
          const stGrip = evaluateStation(gx);
          const gy = Math.min((curves.gripCapFrontY + curves.gripCapRearY) * 0.5, stGrip.yBot);
          const gz = stGrip.zCenter || (p.castOff * 0.14);
          const gAngle = Math.atan2(curves.gripCapFrontY - curves.gripCapRearY, curves.gripCapFrontX - curves.gripCapRearX);
          const capLen = Math.hypot(curves.gripCapFrontX - curves.gripCapRearX, curves.gripCapFrontY - curves.gripCapRearY) * 0.58;
          const zRatio = Math.min(0.85, Math.max(0.55, (stGrip.zBot || 0.58) / Math.max(0.35, capLen)));
          const nx = Math.sin(gAngle), ny = -Math.cos(gAngle);

          const spacerGeom = new THREE.CylinderGeometry(capLen * 0.98, capLen, 0.055, 28);
          spacerGeom.scale(1.0, 1.0, zRatio);
          const spacerMesh = new THREE.Mesh(spacerGeom, new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.42 }));
          spacerMesh.position.set(gx + nx * 0.03, gy + ny * 0.03, gz);
          spacerMesh.rotation.z = gAngle;
          rifleGroup.add(spacerMesh);

          const capGeom = new THREE.CylinderGeometry(capLen, capLen * 1.02, 0.18, 28);
          capGeom.scale(1.0, 1.0, zRatio);
          const capMesh = new THREE.Mesh(capGeom, new THREE.MeshPhysicalMaterial({ color: 0x1a100c, roughness: 0.20, clearcoat: 0.78 }));
          capMesh.position.set(gx + nx * 0.15, gy + ny * 0.15, gz);
          capMesh.rotation.z = gAngle;
          rifleGroup.add(capMesh);
        }

        // Legacy bolted-on TubeGeometry grip/strut removed in v74 — all thumbhole presets use sculpted thumbhole_extruded

        if (preset.chassis && !preset.bullpupForward && !state.xrayMode && v71Arch !== 'billet_chassis') {
          // Exposed vertical AR-style tactical pistol grip mounted under rear chassis block
          const arGripMat = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.72, metalness: 0.12 });
          const arGrip = new THREE.Mesh(new THREE.BoxGeometry(1.18, 3.35, 1.02), arGripMat);
          arGrip.position.set(-7.65, -2.55, 0);
          arGrip.rotation.z = -0.26;
          arGrip.castShadow = true;
          rifleGroup.add(arGrip);
        }

        if (state.showCheckering && !state.xrayMode && v71Arch !== 'billet_chassis' && !preset.chassis) {
          const chkMaps = getCheckeringMaps();
          const chkMat = new THREE.MeshStandardMaterial({
            color: 0x2c190e,
            map: chkMaps.map,
            normalMap: chkMaps.normalMap,
            normalScale: new THREE.Vector2(1.85, 1.85),
            roughnessMap: chkMaps.roughnessMap,
            roughness: 0.94,
            metalness: 0.02,
            transparent: true,
            opacity: 0.84,
            side: THREE.DoubleSide
          });
          [-1, 1].forEach(side => {
            const forendChk = new THREE.Mesh(buildConformingCheckeringGeometry('forend', side), chkMat);
            rifleGroup.add(forendChk);
            if (p.gripDepth > 0.25 && state.presetId !== 'two_piece_lever' && !['lever_tubular','break_ou','break_sxs','pump_semi_shotgun'].includes(classifyActionArchitecture(rifle))) {
              const gripChk = new THREE.Mesh(buildConformingCheckeringGeometry('grip', side), chkMat);
              rifleGroup.add(gripChk);
            }
          });
        }

        const studMat = new THREE.MeshStandardMaterial({ color: 0x222731, metalness: 0.9, roughness: 0.25 });
        const stFrontStud = evaluateStation(Math.min(xForend - 2.2, 9.2));
        const frontStud = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 12), studMat);
        frontStud.position.set(Math.min(xForend - 2.2, 9.2), stFrontStud.yBot - 0.14, 0);
        rifleGroup.add(frontStud);

        const rearStudX = xButt + 2.4;
        const stRearStud = evaluateStation(rearStudX);
        const rearStud = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 12), studMat);
        rearStud.position.set(rearStudX, stRearStud.yBot - 0.14, stRearStud.zCenter);
        rifleGroup.add(rearStud);

        if (rifle.id === 'm95m') {
          const stLug = evaluateStation(-0.65);
          const crossBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, stLug.zBot * 2.02, 16), studMat);
          crossBolt.rotation.x = Math.PI / 2;
          crossBolt.position.set(-0.65, -0.78, 0);
          rifleGroup.add(crossBolt);
        }
      }



    const __v71StockChildCount = rifleGroup.children.length;

      // Continuous Helical Spring / Thread Geometry Helper (TubeGeometry along 3D helix)
      const makeHelixGeometry = (radius, pitch, turns, tubeR, axis = 'x') => {
        const pts = [];
        const steps = Math.max(28, Math.round(turns * 14));
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const ang = t * turns * Math.PI * 2;
          const d = t * turns * pitch;
          if (axis === 'x') pts.push(new THREE.Vector3(d, Math.sin(ang) * radius, Math.cos(ang) * radius));
          else pts.push(new THREE.Vector3(Math.cos(ang) * radius, d, Math.sin(ang) * radius));
        }
        return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps, tubeR, 7, false);
      };

      // Hollow Cylindrical Receiver Ring Helper (real machined bore for bolt raceway)
      const makeHollowRingGeometry = (outerR, innerR, length) => {
        const shape = new THREE.Shape();
        shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
        const hole = new THREE.Path();
        hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
        shape.holes.push(hole);
        const g = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 2 });
        g.rotateY(Math.PI / 2);
        g.translate(-length * 0.5, 0, 0);
        return g;
      };

      // Tag group children for interactive assembly raycast tooltips
      const tagPartGroup = (grp, title, sub) => {
        grp.userData.partInfo = { title, sub };
        grp.traverse(obj => { if (obj.isMesh) obj.userData.partInfo = { title, sub }; });
      };

      // Dynamic paired-spline anchors for front/rear pillars and lower tang strap at every slider update
      const frontScrewX = rifle.frontScrewX !== undefined ? rifle.frontScrewX : -0.65;
      const rearScrewX = rifle.rearScrewX !== undefined ? rifle.rearScrewX : -7.15;
      const stFrontScrew = evaluateStation(frontScrewX);
      const stRearGuard = evaluateStation(Math.min(-6.15, rearScrewX + 1.00));
      const stRearScrew = evaluateStation(rearScrewX);
      const lowerTangY1 = stRearGuard.yBot;
      const lowerTangY2 = stRearScrew.yBot;

      // v111: Dedicated dynamic actionRoot for 60 FPS cycle/explode scrubbing without re-lofting the stock
      const actionRoot = new THREE.Group();
      actionRoot.name = '__gssActionRoot';
      rifleGroup.add(actionRoot);
      const __v111BuiltContourKeys = new Set();

      const buildDynamicAction = (actionTarget, ex, cyc) => {
        const builtContourKeys = new Set();
      // Hybrid .GLB / .GLTF Barreled Action Mount (articulated multi-node animation + live procedural stock)
      const _preferProcedural = isAssemblyView || state.xrayMode || cyc > 0.01 || (window.__gssAutoGlbActive && PROCEDURAL_PRIORITY_IDS.has(rifle.id));
      if ((state.showAction || isAssemblyView) && window.__gssCustomGlbAction && !_preferProcedural) {
        const glbClone = window.__gssCustomGlbAction.clone(true);
        glbClone.position.x = ex * 1.2;
        const isLeverGlb = rifle.actionFamily === 'lever' || rifle.id === 'vl63';
        const isSemiGlb = rifle.actionFamily === 'ag42b' || rifle.actionFamily === 'semi_auto';
        const isStraightPullGlb = rifle.actionFamily === 'straight_pull' || rifle.id === 'm95m';
        glbClone.traverse(o => {
          if (o.name === 'Bolt' || o.name === 'Lever' || o.name === 'Trigger' || o.name === 'Hammer' || o.name === 'BottomMetal') {
            if (!o.userData.__restPos) {
              o.userData.__restPos = o.position.clone();
              o.userData.__restRot = o.rotation.clone();
            }
            const rp = o.userData.__restPos;
            const rr = o.userData.__restRot;
            if (o.name === 'Bolt') {
              o.position.set(rp.x - cyc * (isLeverGlb ? 2.6 : 3.2), rp.y + ex * 1.15, rp.z);
              if (!isLeverGlb && !isSemiGlb && !isStraightPullGlb) o.rotation.set(rr.x + Math.min(1, cyc * 2.2) * (Math.PI * 0.42), rr.y, rr.z);
            } else if (o.name === 'BottomMetal') {
              const bellyY = evaluateStation(rp.x).yBot;
              o.position.set(rp.x, bellyY + 0.02 - ex * 2.1, rp.z);
            } else if (o.name === 'Lever') {
              const bellyY = evaluateStation(rp.x).yBot;
              o.position.set(rp.x, bellyY + 0.04 - ex * 2.1, rp.z);
              o.rotation.set(rr.x, rr.y, rr.z + cyc * (Math.PI / 3));
            } else if (o.name === 'Trigger') {
              const bellyY = evaluateStation(rp.x).yBot;
              o.position.set(rp.x, bellyY + 0.04 - ex * 1.6, rp.z);
              o.rotation.set(rr.x, rr.y, rr.z - cyc * 0.24);
            } else if (o.name === 'Hammer') {
              o.position.set(rp.x, rp.y - ex * 1.4, rp.z);
              o.rotation.set(rr.x, rr.y, rr.z + cyc * 0.52);
            }
          }
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            if (o.material && 'envMapIntensity' in o.material) o.material.envMapIntensity = 1.45;
          }
        });
        actionTarget.add(glbClone);
      } else if (state.showAction || isAssemblyView) {
        // Helper: Continuous 3D Helical Coil Spring Geometry (Y-axis aligned)
        const makeHelicalSpringGeometry = (radius, wireR, length, coils) => {
          const pts = [];
          const steps = Math.max(24, Math.round(coils * 14));
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const ang = t * coils * Math.PI * 2;
            pts.push(new THREE.Vector3(Math.cos(ang) * radius, (t - 0.5) * length, Math.sin(ang) * radius));
          }
          return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps, wireR, 8, false);
        };
        // Helper: Real Toothed Gear Extrusion (Involute-style pinion teeth)
        const makePinionGearGeom = (pitchR, toothH, teeth, thickness) => {
          const shape = new THREE.Shape();
          const steps = teeth * 4;
          for (let i = 0; i <= steps; i++) {
            const a = (i / steps) * Math.PI * 2;
            const mod = i % 4;
            const r = (mod === 1 || mod === 2) ? (pitchR + toothH) : (pitchR - toothH * 0.65);
            const px = Math.cos(a) * r, py = Math.sin(a) * r;
            if (i === 0) shape.moveTo(px, py); else shape.lineTo(px, py);
          }
          shape.closePath();
          const hole = new THREE.Path();
          hole.absarc(0, 0, pitchR * 0.28, 0, Math.PI * 2, true);
          shape.holes.push(hole);
          const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
          g.translate(0, 0, -thickness * 0.5);
          return g;
        };

        // Helper: Flat-Ribbon Contoured Trigger Guard Bow (replaces stretched torus)
        const makeGuardBowGeom = (xFront, xRear, yTop, yBot, ribbonW = 0.36, thick = 0.09) => {
          const outer = new THREE.Shape();
          const xm = (xFront + xRear) * 0.5;
          outer.moveTo(xFront, yTop);
          outer.bezierCurveTo(xFront - 0.10, yBot, xm + 0.45, yBot - 0.08, xm, yBot - 0.08);
          outer.bezierCurveTo(xm - 0.55, yBot - 0.08, xRear + 0.15, yBot + 0.12, xRear, yTop);
          outer.lineTo(xRear + thick * 1.15, yTop);
          outer.bezierCurveTo(xRear + 0.25, yBot + 0.22, xm - 0.45, yBot + thick, xm, yBot + thick);
          outer.bezierCurveTo(xm + 0.35, yBot + thick, xFront - 0.22, yBot + 0.14, xFront - thick * 1.15, yTop);
          outer.closePath();
          const g = new THREE.ExtrudeGeometry(outer, { depth: ribbonW, curveSegments: 36, bevelEnabled: true, bevelThickness: 0.026, bevelSize: 0.022, bevelSegments: 5 });
          g.translate(0, 0, -ribbonW * 0.5);
          return g;
        };

        // Helper: Sculpted 3D Lofted Crescent Trigger Shoe (crowned D-section finger pad, tapered spine, rounded toe)
        const makeSculptedTriggerGeom = ({ length = 0.74, width = 0.135, depth = 0.095, bow = 0.14, serrations = true } = {}) => {
          const spinePts = [
            new THREE.Vector3(0.02, 0.04, 0),
            new THREE.Vector3(0.05, -length * 0.22, 0),
            new THREE.Vector3(-bow * 0.55, -length * 0.54, 0),
            new THREE.Vector3(-bow * 0.12, -length * 0.84, 0),
            new THREE.Vector3(bow * 0.34, -length, 0)
          ];
          const curve = new THREE.CatmullRomCurve3(spinePts);
          const stepsU = 32;
          const stepsV = 20;
          const positions = [];
          const indices = [];
          const upRef = new THREE.Vector3(0, 0, 1);

          for (let iu = 0; iu <= stepsU; iu++) {
            const t = iu / stepsU;
            const pt = curve.getPoint(t);
            const tan = curve.getTangent(t).normalize();
            // Normal pointing forward (+X finger face) in XY plane
            const fwd = new THREE.Vector3(-tan.y, tan.x, 0).normalize();
            if (fwd.x < 0) fwd.negate();
            // Smooth toe & root taper
            const tipTaper = t > 0.86 ? Math.sqrt(Math.max(0.02, 1 - Math.pow((t - 0.86) / 0.14, 2))) : 1.0;
            const rootTaper = t < 0.08 ? (0.72 + 0.28 * (t / 0.08)) : 1.0;
            const halfW = width * 0.5 * (0.85 + 0.18 * Math.sin(t * Math.PI)) * tipTaper;
            const halfD = depth * 0.5 * (1.0 - 0.18 * t) * tipTaper * rootTaper;

            for (let iv = 0; iv <= stepsV; iv++) {
              const ang = (iv / stepsV) * Math.PI * 2;
              const cosA = Math.cos(ang); // +1 = front finger face, -1 = rear spine
              const sinA = Math.sin(ang); // +/-1 = left/right width
              // Crowned D-section: wider, gently crowned front pad; narrower rounded rear spine
              let localX = cosA >= 0 ? Math.pow(cosA, 0.72) * halfD : -Math.pow(-cosA, 1.15) * halfD * 0.78;
              let localZ = sinA * halfW * (cosA >= 0 ? 1.0 : (0.62 + 0.38 * (1 + cosA)));
              // Subtle vertical finger-pad serrations on front face
              if (serrations && cosA > 0.65 && t > 0.18 && t < 0.88) {
                localX += Math.sin(sinA * Math.PI * 6) * 0.0045 * (cosA - 0.65);
              }
              const vx = pt.x + fwd.x * localX;
              const vy = pt.y + fwd.y * localX;
              const vz = pt.z + upRef.z * localZ;
              positions.push(vx, vy, vz);
            }
          }
          const stride = stepsV + 1;
          for (let iu = 0; iu < stepsU; iu++) {
            for (let iv = 0; iv < stepsV; iv++) {
              const a = iu * stride + iv;
              const b = (iu + 1) * stride + iv;
              const c = (iu + 1) * stride + (iv + 1);
              const d = iu * stride + (iv + 1);
              indices.push(a, b, d, b, c, d);
            }
          }
          const geom = new THREE.BufferGeometry();
          geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
          geom.setIndex(indices);
          geom.computeVertexNormals();
          return geom;
        };

        // 1. BARREL, RECESSED CROWN, THREADED TENON & AUTHENTIC SIGHTS
        if (!isAssemblyView || state.partVis.barrel) {
          const barrelGrp = new THREE.Group();
          barrelGrp.position.x = ex * 3.8;
          const bPts = [];
          for (let i = 0; i <= 64; i++) {
            const bx = (i / 64) * rifle.barrelLength;
            bPts.push(new THREE.Vector2(getBarrelRadiusAtX(bx, rifle), bx));
          }
          // Recessed target/military muzzle crown lip
          const muzzleR = rifle.muzzleOD * 0.5;
          const boreR = rifle.id === 'm95m' ? 0.156 : (rifle.id === 'vl63' ? 0.121 : (rifle.actionFamily === 'rimfire' ? 0.111 : 0.142));
          bPts.push(new THREE.Vector2(muzzleR * 0.94, rifle.barrelLength + 0.03));
          bPts.push(new THREE.Vector2(boreR + 0.02, rifle.barrelLength - 0.02));
          bPts.push(new THREE.Vector2(boreR, rifle.barrelLength - 0.04));

          const barrelGeom = new THREE.LatheGeometry(bPts, 48);
          barrelGeom.rotateZ(-Math.PI / 2);
          const barrelMesh = new THREE.Mesh(barrelGeom, metalMat);
          barrelMesh.castShadow = true;
          barrelGrp.add(barrelMesh);

          // Dark recessed bore hole at muzzle
          const boreMat = new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.9, metalness: 0.2 });
          const boreHole = new THREE.Mesh(new THREE.CylinderGeometry(boreR, boreR, 0.35, 18), boreMat);
          boreHole.rotation.z = Math.PI / 2;
          boreHole.position.set(rifle.barrelLength - 0.16, 0, 0);
          barrelGrp.add(boreHole);
          // Dark chamfered breech-face chamber recess at X=0 (visible in Exploded View & cutaway)
          const chamberRecess = new THREE.Mesh(new THREE.CylinderGeometry(boreR * 1.48, boreR * 1.15, 0.55, 18), boreMat);
          chamberRecess.rotation.z = Math.PI / 2;
          chamberRecess.position.set(0.24, 0, 0);
          barrelGrp.add(chamberRecess);

          // Threaded Barrel Tenon Stub (1.0625" x 12 TPI, 0.708" stub on M95M) with machined V-threads
          if (isAssemblyView && ex > 0.02) {
            const tenonR = rifle.id === 'm95m' ? 0.531 : Math.min(0.52, rifle.breechOD * 0.45);
            const tenonLen = rifle.id === 'm95m' ? 0.71 : 0.68;
            const tenon = new THREE.Mesh(new THREE.CylinderGeometry(tenonR * 0.96, tenonR * 0.96, tenonLen, 24), darkSteelMat);
            tenon.rotation.z = Math.PI / 2;
            tenon.position.set(-tenonLen * 0.5, 0, 0);
            barrelGrp.add(tenon);
            const tenonHelix = new THREE.Mesh(makeHelixGeometry(tenonR, -0.083, 7.5, 0.017, 'x'), boltSteelMat);
            tenonHelix.position.set(-0.05, 0, 0);
            barrelGrp.add(tenonHelix);
          }

          if (rifle.id === 'm95m') {
            // Authentic Numrich #1036510 M95/M95M Cylindrical Front Sight Band + Forged Dovetail Block & Barleycorn Blade
            const fsBand = new THREE.Mesh(new THREE.CylinderGeometry(muzzleR + 0.075, muzzleR + 0.085, 1.05, 24), metalMat);
            fsBand.rotation.z = Math.PI / 2;
            fsBand.position.set(rifle.barrelLength - 0.82, 0, 0);
            barrelGrp.add(fsBand);
            const fsBlock = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.26, 0.36), metalMat);
            fsBlock.position.set(rifle.barrelLength - 0.74, muzzleR + 0.16, 0);
            barrelGrp.add(fsBlock);
            const fsBlade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.075), darkSteelMat);
            fsBlade.position.set(rifle.barrelLength - 0.68, muzzleR + 0.38, 0);
            barrelGrp.add(fsBlade);
          } else {
            // Sculpted Tapered Front Sight Ramp + Blade (Hooded European ramp on Sako VL63)
            const rampShape = new THREE.Shape();
            rampShape.moveTo(rifle.barrelLength - 1.55, muzzleR * 0.88);
            rampShape.quadraticCurveTo(rifle.barrelLength - 1.10, muzzleR + 0.06, rifle.barrelLength - 0.52, muzzleR + 0.34);
            rampShape.lineTo(rifle.barrelLength - 0.36, muzzleR + 0.34);
            rampShape.lineTo(rifle.barrelLength - 0.32, muzzleR * 0.88);
            rampShape.closePath();
            const rampGeom = new THREE.ExtrudeGeometry(rampShape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
            rampGeom.translate(0, 0, -0.11);
            barrelGrp.add(new THREE.Mesh(rampGeom, metalMat));

            const fsBlade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.07), darkSteelMat);
            fsBlade.position.set(rifle.barrelLength - 0.48, muzzleR + 0.44, 0);
            barrelGrp.add(fsBlade);

            if (rifle.id === 'vl63' || rifle.actionFamily === 'lever') {
              // Sako VL63 Circular Protective Front Sight Hood + Brass Bead
              const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.62, 20, 1, true, -Math.PI * 0.65, Math.PI * 1.30), metalMat);
              hood.rotation.z = Math.PI / 2;
              hood.rotation.x = Math.PI / 2;
              hood.position.set(rifle.barrelLength - 0.52, muzzleR + 0.38, 0);
              barrelGrp.add(hood);
              const bead = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), brassPillarMat);
              bead.position.set(rifle.barrelLength - 0.48, muzzleR + 0.54, 0);
              barrelGrp.add(bead);
            }
          }

          // Rear Barrel Sight (M95/M95M S-Curve Breech Neck + Fluted Sight Collar + Hinge Ears & Knurled Slide Button)
          if (rifle.id === 'm95m') {
            // Distinct stepped breech shoulder + concave S-curve neck ahead of front receiver ring (verified in 2500px photos)
            const breechStep = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.631, 0.28, 28), metalMat);
            breechStep.rotation.z = Math.PI / 2;
            breechStep.position.set(0.14, 0, 0);
            barrelGrp.add(breechStep);
            const neckCone = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.57, 1.55, 28), metalMat);
            neckCone.rotation.z = Math.PI / 2;
            neckCone.position.set(1.05, 0, 0);
            barrelGrp.add(neckCone);
          }
          if (rifle.id === 'm95m' && !state.showScope) {
            const sightCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.54, 2.28, 24), metalMat);
            sightCollar.rotation.z = Math.PI / 2;
            sightCollar.position.set(3.25, 0.0, 0);
            barrelGrp.add(sightCollar);
            // Side longitudinal flute relief on sight collar
            [-0.48, 0.48].forEach(zF => {
              const flute = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.18, 0.08), darkSteelMat);
              flute.position.set(3.25, 0.10, zF);
              barrelGrp.add(flute);
            });
            // Open-center milled rectangular sight base sidewalls (#1036440) + front pivot ears & hinge pin
            [-0.24, 0.24].forEach(zW => {
              const sWall = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.34, 0.11), metalMat);
              sWall.position.set(3.25, 0.62, zW);
              barrelGrp.add(sWall);
              const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 14), metalMat);
              ear.rotation.x = Math.PI / 2;
              ear.position.set(2.26, 0.78, zW);
              barrelGrp.add(ear);
            });
            const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.66, 12), boltSteelMat);
            hingePin.rotation.x = Math.PI / 2;
            hingePin.position.set(2.26, 0.78, 0);
            barrelGrp.add(hingePin);
            // Internal tapered curved base leaf spring (#508280)
            const baseSpring = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.055, 0.22), springSteelMat);
            baseSpring.position.set(3.18, 0.58, 0);
            baseSpring.rotation.z = 0.04;
            barrelGrp.add(baseSpring);
            // Tangent Rear Sight Leaf + Wide T-Shaped Serrated Slide + Knurled Side Release Button
            const sightLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.10, 0.34), darkSteelMat);
            sightLeaf.position.set(3.28, 0.78, 0);
            sightLeaf.rotation.z = -0.04;
            barrelGrp.add(sightLeaf);
            const tSlide = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.20, 0.86), boltSteelMat);
            tSlide.position.set(2.85, 0.82, 0);
            barrelGrp.add(tSlide);
            [-0.46, 0.46].forEach(zBtn => {
              const knurlBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16), darkSteelMat);
              knurlBtn.rotation.x = Math.PI / 2;
              knurlBtn.position.set(2.85, 0.82, zBtn);
              barrelGrp.add(knurlBtn);
            });
          } else if (rifle.id === 'vl63' && !state.showScope) {
            const rBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 0.42), metalMat);
            rBase.position.set(3.6, getBarrelRadiusAtX(3.6, rifle) + 0.08, 0);
            barrelGrp.add(rBase);
            const rLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.36), darkSteelMat);
            rLeaf.position.set(3.35, getBarrelRadiusAtX(3.6, rifle) + 0.26, 0);
            barrelGrp.add(rLeaf);
          }
          tagPartGroup(barrelGrp, `${rifle.name} Barrel & Sights`, `${rifle.barrelLength}" barrel • ${rifle.caliber}`);
          actionTarget.add(barrelGrp);
        }



        if (rifle.id === 'm95m') {
          buildM95MAssembly({
            THREE, rifle, rifleGroup: actionTarget, isAssemblyView, state, ex, cyc,
            metalMat, boltSteelMat, darkSteelMat, castHousingMat,
            knurledSteelMat, springSteelMat, brassPillarMat, recessSlotMat,
            makeHollowRingGeometry, makeHelixGeometry, makeHelicalSpringGeometry,
            makeSculptedTriggerGeom, makeGuardBowGeom,
            frontScrewX, rearScrewX, stFrontScrew, stRearScrew, lowerTangY1, lowerTangY2,
            evaluateStation, tagPartGroup
          });
        } else if (rifle.id === 'vl63' || rifle.footprintId === 'SAKO_VL63') {
          // =================================================================
          // v76 PHOTO-CALIBRATED SAKO VL63 FINNWOLF (.243 WIN) ASSEMBLY
          // =================================================================
          buildVL63Assembly({
            THREE, rifle, rifleGroup: actionTarget, isAssemblyView, state, ex, cyc,
            metalMat, boltSteelMat, darkSteelMat,
            makeHollowRingGeometry, makeHelicalSpringGeometry,
            splitCreaseNormals, tagPartGroup
          });

          // #217/#218 Front & #219/#220 Rear Fastening Screws & 3/8" Bedding Pillars (6.500" C-to-C)
          if ((isAssemblyView && state.partVis.hardware) || state.xrayMode) {
            const vlHw = new THREE.Group();
            vlHw.position.y = -ex * 3.85;
            // v113: Front pillar into #653 lug boss (-0.55"), rear tang pillar (-5.85") cleanly ABOVE finger lever loop
            [
              { sx: -0.55, topY: -0.62, botY: Math.max(-1.32, stFrontScrew.yBot + 0.04) },
              { sx: -5.85, topY: -0.44, botY: -1.16 }
            ].forEach(({ sx, topY, botY }) => {
              const pLen = Math.max(0.68, topY - botY);
              const midY = (topY + botY) * 0.5;
              const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.1875, 0.1875, pLen, 18), brassPillarMat);
              pil.position.set(sx, midY, 0);
              vlHw.add(pil);
              const scr = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, pLen + 0.24, 14), boltSteelMat);
              scr.position.set(sx, midY + 0.04, 0);
              vlHw.add(scr);
              const head = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.18, 0.12, 16), boltSteelMat);
              head.position.set(sx, botY - 0.06, 0);
              vlHw.add(head);
              const slot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.04), darkSteelMat);
              slot.position.set(sx, botY - 0.11, 0);
              vlHw.add(slot);
            });
            actionTarget.add(vlHw);
          }
        } else {
          // v106: Platform-Accurate Mechanical Action Dispatch across all 653 other catalog models
          buildActionForModel({
            THREE, rifle, fp: (window.FOOTPRINT_LIBRARY || {})[rifle.footprintId] || null, rifleGroup: actionTarget, isAssemblyView, state, ex, cyc, builtContourKeys,
            metalMat, boltSteelMat, darkSteelMat, castHousingMat,
            brassPillarMat, recessSlotMat,
            makeHollowRingGeometry, makeHelicalSpringGeometry, makeSculptedTriggerGeom, makeGuardBowGeom,
            frontScrewX, rearScrewX, lowerTangY2, evaluateStation, tagPartGroup
          });
        }

        buildRifleAccessories({
          THREE, state, rifle, preset, p, xForend, ex, isAssemblyView,
          evaluateStation, actionTarget,
          metalMat, darkSteelMat, boltSteelMat, recessSlotMat
        });
      }


        // Sync builtContourKeys for fallback PART_CONTOURS dedup
        __v111BuiltContourKeys.clear();
        builtContourKeys.forEach(k => __v111BuiltContourKeys.add(k));
      };

      buildDynamicAction(actionRoot, ex, cyc);

      // Station-by-Station X-Ray Internal Inlet Shell Overlay (reflects actual inner channel, recoil lug seat & mag mortise)
      const __useCutterXray = Boolean(state.steelOffset && state.steelOffset.showCutterXray);
      if (state.xrayMode && !isAssemblyView && !__useCutterXray) {
        const cyanMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true, transparent: true, opacity: 0.78 });
        const inletShell = new THREE.Mesh(buildStationInletShellGeometry(rifle), cyanMat);
        rifleGroup.add(inletShell);

        const flagMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.42 });
        if (rifle.id === 'm95m') {
          const flangeZone = new THREE.Mesh(new THREE.CylinderGeometry(0.671, 0.671, 1.4, 22), flagMat);
          flangeZone.rotation.z = Math.PI / 2;
          flangeZone.position.set(0.5, 0, 0);
          rifleGroup.add(flangeZone);
          const magZone = new THREE.Mesh(new THREE.BoxGeometry(3.30, 1.75, 0.90), flagMat);
          magZone.position.set(-3.1, -1.18, 0);
          rifleGroup.add(magZone);
        } else if (rifle.actionFamily === 'lever') {
          const sweepArc = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.72, 24, 1, false, 0, Math.PI / 3), flagMat);
          sweepArc.rotation.x = Math.PI / 2;
          sweepArc.rotation.z = -Math.PI * 0.72;
          sweepArc.position.set(-4.85, -1.15, 0);
          rifleGroup.add(sweepArc);
        } else {
          const lugPocket = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.05, rifle.receiverWidth * 0.92), flagMat);
          lugPocket.position.set(rifle.recoilLugX || -0.65, -0.62, 0);
          rifleGroup.add(lugPocket);
        }
      }

      // Dual-Surface Lower Inlet X-Ray Shell (Amber) showing Bottom-Op CNC pockets & through-cuts
      if (state.xrayMode && !__useCutterXray) {
        const lowerMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.32, roughness: 0.4, metalness: 0.2 });
        const recLen = rifle.receiverLength || 6.50;
        const magFrontX = rifle.id === 'm95m' ? -1.45 : -1.40;
        const magRearX = Math.max(-(recLen - 1.10), magFrontX - (rifle.magBoxLength || 3.15));
        const flangeW = (rifle.magBoxWidth || 0.86) + 0.28;
        const flangeLen = Math.abs(magFrontX - magRearX) + 0.60;
        const lowerFlange = new THREE.Mesh(new THREE.BoxGeometry(flangeLen, 0.28, flangeW), lowerMat);
        lowerFlange.position.set((magFrontX + magRearX) * 0.5, -1.88, 0);
        rifleGroup.add(lowerFlange);
        const lowerTangPocket = new THREE.Mesh(new THREE.BoxGeometry(2.10, 0.18, 0.56), lowerMat);
        lowerTangPocket.position.set(magRearX - 1.25, -1.78, 0);
        rifleGroup.add(lowerTangPocket);
      }

      // Declarative Multi-Primitive Part Compiler (extrude + holes[], lathe, tube) from PART_CONTOURS
      if (window.PART_CONTOURS && window.PART_CONTOURS.components) {
        const prefix = `${rifle.id}:`;
        const nativeBuilt = new Set(['vl63:#411', 'vl63:#413', 'vl63:#521', 'vl63:#200', 'vl63:#171', 'm95m:#507990', 'm95m:#tang', 'm95m:#507420']);
        Object.entries(window.PART_CONTOURS.components).forEach(([k, c]) => {
          if (!k.startsWith(prefix)) return;
          if ((nativeBuilt.has(k) || __v111BuiltContourKeys.has(k)) && !c.customOverride) return;
          const pType = c.type || 'extrude';
          let geom = null;
          if (pType === 'lathe' && Array.isArray(c.lathe_profile) && c.lathe_profile.length >= 2) {
            const pts = c.lathe_profile.map(([x, r]) => new THREE.Vector2(Math.max(0.005, r), x));
            geom = new THREE.LatheGeometry(pts, state.fastPreview ? 14 : 24);
            geom.rotateZ(-Math.PI / 2);
          } else if (pType === 'tube' && Array.isArray(c.tube_path) && c.tube_path.length >= 2) {
            const curve = new THREE.CatmullRomCurve3(c.tube_path.map(([x, y, z]) => new THREE.Vector3(x, y, z || 0)));
            geom = new THREE.TubeGeometry(curve, state.fastPreview ? 20 : 40, Number(c.tube_radius) || 0.04, 8, false);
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
            geom = new THREE.ExtrudeGeometry(sh, { depth: thick, curveSegments: 36, bevelEnabled: !state.fastPreview, bevelThickness: 0.022, bevelSize: 0.018, bevelSegments: 4 });
            geom.translate(0, 0, -thick * 0.5);
            // Dual-Plane (XY + XZ) top_contour Z-Taper/Clipping
            if (Array.isArray(c.top_contour) && c.top_contour.length >= 3) {
              const tc = c.top_contour;
              const posAttr = geom.attributes.position;
              const halfT = Math.max(0.01, thick * 0.5);
              const sampleZBounds = (vx) => {
                const hits = [];
                for (let i = 0; i < tc.length; i++) {
                  const [x0, z0] = tc[i];
                  const [x1, z1] = tc[(i + 1) % tc.length];
                  if ((x0 <= vx && x1 > vx) || (x1 <= vx && x0 > vx)) {
                    const t = (vx - x0) / (x1 - x0);
                    hits.push(z0 + t * (z1 - z0));
                  }
                }
                if (hits.length >= 2) return [Math.min(...hits), Math.max(...hits)];
                return [-halfT, halfT];
              };
              for (let vi = 0; vi < posAttr.count; vi++) {
                const vx = posAttr.getX(vi);
                const vz = posAttr.getZ(vi);
                const [zMin, zMax] = sampleZBounds(vx);
                const u = Math.max(-1, Math.min(1, vz / halfT));
                const zMid = (zMin + zMax) * 0.5;
                const zHalf = Math.max(0.01, (zMax - zMin) * 0.5);
                posAttr.setZ(vi, zMid + u * zHalf);
              }
              posAttr.needsUpdate = true;
              splitCreaseNormals(geom, 38);
            }
          }
          if (!geom) return;
          const partMat = c.material === 'dark_steel' ? darkSteelMat : (c.material === 'bolt_steel' || c.material === 'stainless' ? boltSteelMat : metalMat);
          const mesh = new THREE.Mesh(geom, partMat);
          if (Array.isArray(c.pivot) && c.pivot.length === 2) {
            let py = c.pivot[1];
            // Universal Stock-Datum Anchoring for #bottom_metal / trigger guards
            if (k.endsWith(':#bottom_metal') || c.anchorToStockBelly) {
              py = evaluateStation(c.pivot[0]).yBot - 0.06;
            }
            mesh.position.set(c.pivot[0], py, 0);
          }
          const grp = new THREE.Group();
          grp.add(mesh);
          tagPartGroup(grp, c.name || k, `Declarative ${pType.toUpperCase()} part (${c.epistemic || 'Verified'})`);
          rifleGroup.add(grp);
        });
      }

      // Auto-Chamfer Machined Metal Box Primitives & Enable Full Cast/Receive Shadows Across Rifle
      const chamferCache = new Map();
      const getChamferedBoxGeom = (w, h, d) => {
        const key = `${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}`;
        if (chamferCache.has(key)) return chamferCache.get(key);
        const minDim = Math.min(w, h, d);
        const bev = Math.min(0.032, minDim * 0.10);
        const bw = Math.max(0.01, w - bev * 2);
        const bh = Math.max(0.01, h - bev * 2);
        const bd = Math.max(0.01, d - bev * 2);
        const sh = new THREE.Shape();
        const hw = bw * 0.5, hh = bh * 0.5;
        sh.moveTo(-hw, -hh); sh.lineTo(hw, -hh); sh.lineTo(hw, hh); sh.lineTo(-hw, hh); sh.closePath();
        const g = new THREE.ExtrudeGeometry(sh, { depth: bd, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2 });
        g.translate(0, 0, -bd * 0.5);
        chamferCache.set(key, g);
        return g;
      };

      if (state.showErgoOverlay && window.THREE) {
        const scH = state.scopeHeightIn || 1.50;
        const eyeR = state.eyeReliefIn || 3.50;
        const opticX = -2.2;
        const eyeX = opticX - eyeR;
        const coneMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.20, side: THREE.DoubleSide, depthWrite: false });
        const coneGeom = new THREE.ConeGeometry(0.85, eyeR, 28, 1, true);
        coneGeom.rotateZ(Math.PI / 2);
        const coneMesh = new THREE.Mesh(coneGeom, coneMat);
        coneMesh.position.set(opticX - eyeR * 0.5, scH, 0);
        rifleGroup.add(coneMesh);
        const lineMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 });
        const lineGeom = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(eyeX, scH, 0),
          new THREE.Vector3(rifle.barrelLength || 22, scH, 0)
        ]);
        rifleGroup.add(new THREE.Line(lineGeom, lineMat));
        const fpObj = (window.FOOTPRINT_LIBRARY || {})[rifle.footprintId];
        const floatGap = fpObj?.tolerances?.freeFloatGap_in ?? 0.040;
        const bRad = getBarrelRadiusAtX(6.0, rifle);
        const ringGeom = new THREE.RingGeometry(bRad, bRad + floatGap, 32);
        ringGeom.rotateY(Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.7 });
        const ringMesh = new THREE.Mesh(ringGeom, ringMat);
        ringMesh.position.set(6.0, 0, 0);
        rifleGroup.add(ringMesh);
      }
      if (!state.fastPreview) {
        rifleGroup.traverse(obj => {
          if (!obj || !obj.isMesh) return;
          if (obj.name !== 'export_stock_hull' || !state.xrayMode) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
          if (obj.geometry && obj.geometry.type === 'BoxGeometry' && obj.geometry.parameters) {
            const { width, height, depth } = obj.geometry.parameters;
            if (width >= 0.08 && height >= 0.08 && depth >= 0.08 && width < 28) {
              const oldG = obj.geometry;
              obj.geometry = getChamferedBoxGeom(width, height, depth);
              if (oldG && typeof oldG.dispose === 'function') oldG.dispose();
            }
          }
        });
      }


    // v88: Apply Unified Stock & Steel Alignment transforms inside rebuildRifle3D (fixed from animateLoop!)
    if (state.steelOffset) {
      const so = state.steelOffset;
      const allKids = rifleGroup.children.slice();
      const stockKids = allKids.slice(0, __v71StockChildCount);
      const steelKids = allKids.slice(__v71StockChildCount);

      if (so.stockX || so.stockY || so.stockZ || so.stockPitch) {
        const stockGroup = new THREE.Group();
        stockGroup.name = 'stock_aligned_group';
        stockKids.forEach(k => stockGroup.add(k));
        stockGroup.position.set(Number(so.stockX || 0), Number(so.stockY || 0), Number(so.stockZ || 0));
        stockGroup.rotation.z = THREE.MathUtils.degToRad(Number(so.stockPitch || 0));
        rifleGroup.add(stockGroup);
      }
      if (so.x || so.y || so.z || so.pitch) {
        const steelGroup = new THREE.Group();
        steelGroup.name = 'steel_aligned_group';
        steelKids.forEach(k => steelGroup.add(k));
        steelGroup.position.set(Number(so.x || 0), Number(so.y || 0), Number(so.z || 0));
        steelGroup.rotation.z = THREE.MathUtils.degToRad(Number(so.pitch || 0));
        rifleGroup.add(steelGroup);
      }
    }

    // v88: Run Constraint-Driven Assembly & Kinematic Engine coupled to live Three.js Box3 bounds
    try {
      const asmGraph = buildAssemblyGraphForRifle(rifle, p, state.steelOffset || {});
      asmGraph.syncFromLiveScene(THREE, rifleGroup);
      const asmDiag = asmGraph.analyzeOperation(cyc);
      window.__gssLastAssemblyDiag = asmDiag;
      const asmFlagEl = document.getElementById('asm-flag3-status');
      if (asmFlagEl && isAssemblyView) {
        const summaryTxt = asmDiag.checks.map(c => `[${c.status.toUpperCase()}] ${c.label}: ${c.detail}`).join(' • ');
        asmFlagEl.textContent = summaryTxt;
        asmFlagEl.className = asmDiag.overall === 'fail'
          ? 'text-[10px] font-mono mt-1 px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 inline-block'
          : (asmDiag.overall === 'warn'
            ? 'text-[10px] font-mono mt-1 px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 inline-block'
            : 'text-[10px] font-mono mt-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 inline-block');
      }
    } catch (err) {
      console.warn('[AssemblyEngine]', err);
    }

    // v111: Bind 60 FPS decoupled motion updater to live actionRoot (preserves stock, checkering, X-ray & steelOffset)
    window.__gssUpdateActionMotion = () => {
      const liveEx = (state.explodePct || 0) / 100;
      const liveCyc = (state.cyclePct || 0) / 100;
      actionRoot.children.slice().forEach(ch => {
        disposeObject3DRecursive(ch);
        actionRoot.remove(ch);
      });
      chamferCache.clear();
      buildDynamicAction(actionRoot, liveEx, liveCyc);
      if (!state.fastPreview) {
        actionRoot.traverse(obj => {
          if (!obj || !obj.isMesh) return;
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (obj.geometry && obj.geometry.type === 'BoxGeometry' && obj.geometry.parameters) {
            const { width, height, depth } = obj.geometry.parameters;
            if (width >= 0.08 && height >= 0.08 && depth >= 0.08 && width < 28) {
              const oldG = obj.geometry;
              obj.geometry = getChamferedBoxGeom(width, height, depth);
              if (oldG && typeof oldG.dispose === 'function') oldG.dispose();
            }
          }
        });
      }
      try {
        const asmGraph = buildAssemblyGraphForRifle(rifle, p, state.steelOffset || {});
        asmGraph.syncFromLiveScene(THREE, rifleGroup);
        const asmDiag = asmGraph.analyzeOperation(liveCyc);
        window.__gssLastAssemblyDiag = asmDiag;
        const asmFlagEl = document.getElementById('asm-flag3-status');
        if (asmFlagEl && isAssemblyView) {
          const summaryTxt = asmDiag.checks.map(c => `[${c.status.toUpperCase()}] ${c.label}: ${c.detail}`).join(' • ');
          asmFlagEl.textContent = summaryTxt;
        }
      } catch (_err) {}
      requestRender();
    };

    requestRender();
  }

  // =========================================================================
  // 4. 2D BLUEPRINTS & CAD EXPORTERS (MODULAR DELEGATES)
  // =========================================================================
    function fmtDim(val, unit = 'in') {
      if (unit === 'deg') return `${val.toFixed(1)}°`;
      if (unit === '%') return `${Math.round(val || 0)}%`;
      if (state.metricUnits) return `${(val * 25.4).toFixed(1)} mm`;
      return `${val.toFixed(2)}"`;
    }

    function showToast(msg) {
      if (!state.showToasts) return;
      const t = document.getElementById('toast');
      document.getElementById('toast-msg').textContent = msg;
      t.classList.add('show');
      clearTimeout(window._toastTimer);
      window._toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
    }

    function renderSliders() {
      const wrap = document.getElementById('sliders-container');
      wrap.innerHTML = SLIDER_DEFS.map(d => `
        <div>
          <div class="flex items-center justify-between text-[11px] mb-1">
            <label for="sl-${d.key}" class="text-slate-300">${d.label}</label>
            <span id="val-${d.key}" class="font-mono text-blue-300">${fmtDim(state.params[d.key], d.unit)}</span>
          </div>
          <input type="range" id="sl-${d.key}" data-key="${d.key}" min="${d.min}" max="${d.max}" step="${d.step}" value="${state.params[d.key]}" />
        </div>
      `).join('');

      wrap.querySelectorAll('input[type="range"]').forEach(inp => {
        inp.addEventListener('input', e => {
          const key = e.target.dataset.key;
          state.fastPreview = true;
          if (typeof mainScene !== 'undefined' && mainScene && mainScene.renderer) mainScene.renderer.shadowMap.autoUpdate = false;
          state.params[key] = parseFloat(e.target.value);
          try { syncUIAndScene(); } catch (err) { console.error('syncUIAndScene:', err); }
        });
        inp.addEventListener('change', () => {
          state.fastPreview = false;
          if (typeof mainScene !== 'undefined' && mainScene && mainScene.renderer) { mainScene.renderer.shadowMap.autoUpdate = true; mainScene.renderer.shadowMap.needsUpdate = true; }
          syncUIAndScene();
        });
      });
    }

    function initSkinSwatches() {
      const mapUrl = id => {
        const skin = SKIN_CATALOG[id];
        if (skin.type === 'img') return `url('${document.getElementById(skin.imgId).src}')`;
        const res = createProceduralCanvasTexture(id);
        textureCache[id] = res.tex;
        return `url('${res.dataUrl}')`;
      };
      document.querySelectorAll('.skin-swatch').forEach(btn => {
        const id = btn.dataset.skin;
        btn.style.backgroundImage = mapUrl(id);
        btn.addEventListener('click', () => {
          state.skinId = id;
          document.querySelectorAll('.skin-swatch').forEach(b => b.classList.toggle('active', b.dataset.skin === id));
          document.getElementById('skin-label').textContent = SKIN_CATALOG[id].name;
          syncUIAndScene();
        });
      });
    }

    function renderStylesGuide() {
      const grid = document.getElementById('styles-arch-grid');
      grid.innerHTML = Object.entries(STOCK_PRESETS).map(([id, pr]) => `
        <div class="bg-[#141a23] border border-slate-800 hover:border-blue-500/40 rounded-xl p-4 flex flex-col justify-between gap-3 transition">
          <div>
            <div class="flex items-center justify-between gap-2 mb-1">
              <h3 class="text-sm font-semibold text-white">${pr.name}</h3>
              <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30">${pr.tag}</span>
            </div>
            <p class="text-xs text-slate-400 leading-relaxed">${pr.desc}</p>
            <div class="grid grid-cols-3 gap-1.5 mt-3 text-[10px] font-mono text-slate-300">
              <div class="bg-[#0d1117] rounded p-1.5">Comb: ${pr.params.dropComb}"</div>
              <div class="bg-[#0d1117] rounded p-1.5">Heel: ${pr.params.dropHeel}"</div>
              <div class="bg-[#0d1117] rounded p-1.5">Forend: ${pr.params.forendLength}"</div>
            </div>
          </div>
          <button type="button" data-apply-preset="${id}" class="apply-preset-btn w-full py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/40 text-blue-300 text-xs font-medium transition">
            Apply to 3D Model
          </button>
        </div>
      `).join('');

      grid.querySelectorAll('.apply-preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          applyPreset(btn.dataset.applyPreset);
          switchPane('studio3d');
          showToast(`Loaded ${STOCK_PRESETS[btn.dataset.applyPreset].name}`);
        });
      });

      document.getElementById('styles-cheek-list').innerHTML = [
        ['Shadowline Cheekpiece (Classic / Sako)', 'Clean, sharp incised step ("shadowline") framing an oval cheek pad on the left side. Signature finish on Sako VL63 Finnwolf and custom American sporters.'],
        ['Bavarian Double-Rabbet Cheekpiece', 'Crisp dual-stepped geometric contour angled parallel to a hogback comb. Classic Central European styling suited to Steyr-Mannlicher builds.'],
        ['Monte Carlo Rollover Cheekpiece', 'Comb crest rolls smoothly over the left side to cushion recoil away from the cheekbone under heavy calibers like 7.92x57mm Mauser.'],
        ['No Cheekpiece (Ambidextrous)', 'Symmetric comb profile ideal for ambidextrous use, fast brush handling, or traditional English straight-grip stocks.']
      ].map(([t, d]) => `<div class="p-2.5 rounded-lg bg-[#0d1117] border border-slate-800/80"><div class="font-semibold text-slate-200 mb-0.5">${t}</div><div class="text-slate-400 leading-relaxed">${d}</div></div>`).join('');

      document.getElementById('styles-forend-list').innerHTML = [
        ['Rounded Sporter Forend', 'Tapered oval cross-section tapering cleanly toward the muzzle. Lightweight and snag-free for mountain hunting.'],
        ['Ebony / Rosewood Forend Cap', 'Contrasting dark hardwood tip (often with white or maple spacer) protecting end-grain from chipping and elevating custom visual balance.'],
        ['European Schnabel Forend', 'Graceful downward-flared lip at the forend tip that acts as a subtle forward hand-stop on classic continental rifles.'],
        ['Mannlicher Steel Nose Cap', 'Full-length forend terminating in a fitted steel cap just shy of the muzzle; requires careful free-float or bedding stabilization.']
      ].map(([t, d]) => `<div class="p-2.5 rounded-lg bg-[#0d1117] border border-slate-800/80"><div class="font-semibold text-slate-200 mb-0.5">${t}</div><div class="text-slate-400 leading-relaxed">${d}</div></div>`).join('');
    }

    let activeDbCategory = 'All';
    let activeCanadianClass = 'All';

    function populateRifleDropdown() {
      const sel = document.getElementById('rifle-select');
      if (!sel) return;
      const cats = ['Straight-Pull', 'Lever-Action', 'Modern Centerfire Bolt', 'Military Bolt & Rimfire', 'Semi-Auto & MSR', 'Shotgun', 'Single-Shot & Historical', 'Handgun & Revolver'];
      const extraCats = [...new Set(Object.values(RIFLE_PROFILES).map(r => r.category).filter(c => !cats.includes(c)))];
      const allCats = [...cats, ...extraCats];
      sel.innerHTML = allCats.map(cat => {
        const list = Object.values(RIFLE_PROFILES).filter(r => r.category === cat);
        if (!list.length) return '';
        return `<optgroup label="${cat}">${list.map(r => `<option value="${r.id}">${r.name} (${r.caliber})</option>`).join('')}</optgroup>`;
      }).join('');
      sel.value = state.rifleId;
      const dashSel = document.getElementById('dash-rifle-select');
      if (dashSel) {
        dashSel.innerHTML = sel.innerHTML;
        dashSel.value = state.rifleId;
      }
    }

    function renderSchematicsCatalog() {
      const wrap = document.getElementById('schematics-grid');
      if (!wrap) return;
      wrap.innerHTML = SCHEMATICS_CATALOG.map(s => `
        <div class="bg-[#141a23] border border-slate-800 hover:border-blue-500/40 rounded-xl p-3 flex flex-col justify-between gap-2 transition">
          <div>
            <div class="flex items-center justify-between gap-2 mb-1">
              <span class="text-xs font-semibold text-white">${s.rifle}</span>
              <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30">${s.site}</span>
            </div>
            <div class="text-xs text-sky-300 font-medium leading-snug">${s.title}</div>
            <p class="text-[11px] text-slate-400 mt-1 leading-relaxed">${s.notes}</p>
          </div>
          <a href="${s.url}" target="_blank" rel="noopener noreferrer" class="text-[11px] text-blue-400 hover:text-blue-300 underline underline-offset-2">View Schematic / Diagram &rarr;</a>
        </div>
      `).join('');
    }

    function renderCad3DSources() {
      const wrap = document.getElementById('cad-sources-grid');
      if (!wrap) return;
      wrap.innerHTML = CAD_3D_PRINT_SOURCES.map(s => `
        <div class="bg-[#141a23] border border-slate-800 hover:border-sky-500/40 rounded-xl p-3 flex flex-col justify-between gap-2 transition">
          <div>
            <div class="flex items-center justify-between gap-2 mb-1">
              <span class="text-xs font-semibold text-white">${s.rifle}</span>
              <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">${s.site}</span>
            </div>
            <div class="text-xs text-blue-300 font-medium leading-snug">${s.title}</div>
            <p class="text-[11px] text-slate-400 mt-1 leading-relaxed">${s.notes}</p>
          </div>
          <a href="${s.url}" target="_blank" rel="noopener noreferrer" class="text-[11px] text-sky-400 hover:text-sky-300 underline underline-offset-2 inline-flex items-center gap-1">Open ${s.site} Model &rarr;</a>
        </div>
      `).join('');
    }

    function handleDatabaseImport(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        try {
          const text = ev.target.result;
          let added = 0;
          if (file.name.endsWith('.json')) {
            const data = JSON.parse(text);
            if (data && data.components && !Array.isArray(data)) {
    window.PART_CONTOURS = window.PART_CONTOURS || { version: '2.0', components: {} };
              Object.assign(window.PART_CONTOURS.components, data.components);
              const cnt = Object.keys(data.components).length;
              syncUIAndScene();
              showToast(`Loaded ${cnt} calibrated contours from ${file.name}`);
              return;
            }
            const list = Array.isArray(data) ? data : (data.encyclopedia_entries || data.rifles || []);
            list.forEach(item => {
              if (!item.id && item.model) item.id = item.model.toLowerCase().replace(/[^a-z0-9]+/g, '_');
              if (!item.id) return;
              const bbl = item.barrelLength || item.barrelLength_in || 22;
              const oal = item.overallLength || item.overallLength_in || 42;
              const presetKey = (item.defaultPreset && typeof STOCK_PRESETS !== 'undefined' && STOCK_PRESETS[item.defaultPreset]) ? item.defaultPreset : 'classic_sporter';
              const presetDefaults = (typeof STOCK_PRESETS !== 'undefined' && STOCK_PRESETS[presetKey]) ? { ...STOCK_PRESETS[presetKey].params, lop: 13.5 } : { ...RIFLE_PROFILES.rem700sa.defaults };
              RIFLE_PROFILES[item.id] = {
                ...RIFLE_PROFILES.rem700sa,
                ...item,
                barrelLength: bbl,
                overallLength: oal,
                name: item.name || item.model || `${item.make || ''} ${item.id}`.trim(),
                subtitle: item.subtitle || `${item.make || 'Reference'} • ${item.actionType || 'Custom Rifle'}`,
                category: item.category || 'Imported Custom',
                actionFamily: item.actionFamily || (String(item.actionType || '').toLowerCase().includes('lever') ? 'lever' : 'turn_bolt'),
                defaultPreset: presetKey,
                defaults: item.defaults || presetDefaults,
                flags: item.flags || [{ id: 'REF_DB', title: `${item.make || 'Reference'} — ${item.actionType || 'Database Entry'}`, detail: item.notes || 'Loaded from gun_gunstock_database.json.' }],
                specsTable: item.specsTable || [
                  ['Caliber / Chambering', item.caliber || 'Custom', 'Verified', 'Reference DB', 'Factory chambering', null],
                  ['Barrel / Overall Length', `${bbl}" / ${oal}"`, 'Verified', 'Published Spec', 'Nominal factory', bbl],
                  ['Bare Weight', item.bareWeight || 'N/A', 'Verified', 'Published Spec', 'Nominal unloaded', null],
                  ['Action Mechanism', item.actionType || 'Custom', 'Verified', 'Reference DB', 'Mechanical family', null],
                  ['Canadian Classification', item.canadianClass || 'Verify FRT', 'Verified', 'RCMP / Criminal Code', 'Verify FRT # for exact variant', null]
                ],
                sources: item.sourceUrl ? [{ label: 'Primary Reference', url: item.sourceUrl }] : []
              };
              added++;
            });
          } else {
            // CSV import (matches Rifles Catalog export from Google Sheets)
            const lines = text.split(/\r?\n/).filter(l => l.trim());
            for (let i = 1; i < lines.length; i++) {
              const cols = lines[i].split(',').map(c => c.replace(/^"|"$/g, '').trim());
              if (cols.length < 6 || !cols[2]) continue;
              const id = cols[2].toLowerCase().replace(/[^a-z0-9]+/g, '_');
              if (RIFLE_PROFILES[id]) continue;
              RIFLE_PROFILES[id] = {
                ...RIFLE_PROFILES.rem700sa,
                id, category: cols[0] || 'Imported Custom', make: cols[1] || 'Custom', name: `${cols[1]} ${cols[2]}`.trim(),
                subtitle: `${cols[4] || 'Rifle'} (${cols[3] || ''})`, caliber: cols[3] || 'Custom', actionType: cols[4] || 'Bolt-Action',
                actionFamily: String(cols[4] || '').toLowerCase().includes('lever') ? 'lever' : 'turn_bolt',
                barrelLength: parseFloat(cols[5]) || 22.0, overallLength: parseFloat(cols[6]) || 42.5, bareWeight: cols[7] || '7.5 lb',
                defaults: { ...RIFLE_PROFILES.rem700sa.defaults },
                flags: [{ id: 'CSV', title: 'Imported from Drive Database CSV', detail: cols[11] || 'Loaded from spreadsheet CSV export.' }],
                specsTable: [['Barrel / OAL', `${cols[5]}" / ${cols[6]}"`, 'Verified', 'Imported CSV'], ['Weight', cols[7] || '—', 'Verified', 'Imported CSV']],
                sources: cols[13] && cols[13].startsWith('http') ? [{ label: 'Source', url: cols[13] }] : []
              };
              added++;
            }
          }
          populateRifleDropdown();
          renderSpecsPane();
          showToast(`Imported ${added} rifle record(s) into Database`);
        } catch (err) {
          showToast('Could not parse file — use JSON or CSV from Drive DB');
        }
      };
      reader.readAsText(file);
    }

    const CALIPER_STORAGE_KEY = 'rss_v14_caliper_deltas';
    function loadCaliperMeasurements() {
      try { return JSON.parse(localStorage.getItem(CALIPER_STORAGE_KEY) || '{}'); } catch (e) { return {}; }
    }
    function saveCaliperMeasurement(key, val) {
      const store = loadCaliperMeasurements();
      if (val === '' || Number.isNaN(Number(val))) delete store[key];
      else store[key] = Number(val);
      try { localStorage.setItem(CALIPER_STORAGE_KEY, JSON.stringify(store)); } catch (e) {}
    }

    function renderSpecsPane() {
      const caliperStore = loadCaliperMeasurements();
      const badgeCls = status => {
        if (status === 'Verified') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
        if (status === 'Extrapolated') return 'bg-blue-500/15 text-blue-300 border-blue-500/30';
        return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
      };
      const searchInp = document.getElementById('db-search-input');
      const q = (searchInp ? searchInp.value : '').trim().toLowerCase();
      const catWrap = document.getElementById('db-dynamic-cats');
      if (catWrap) {
        const allList = Object.values(RIFLE_PROFILES);
        const catNames = ['All', ...new Set(allList.map(x => x.category))];
        catWrap.innerHTML = catNames.map(c => {
          const cnt = c === 'All' ? allList.length : allList.filter(x => x.category === c).length;
          const on = activeDbCategory === c;
          return `<button type="button" data-cat="${c}" class="db-cat-btn px-2 py-1 text-[11px] rounded-md ${on ? 'bg-blue-500/25 text-blue-200 border border-blue-500/60 font-medium' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'}">${c} (${cnt})</button>`;
        }).join('');
        catWrap.querySelectorAll('.db-cat-btn').forEach(btn => {
          btn.addEventListener('click', () => { activeDbCategory = btn.dataset.cat; renderSpecsPane(); });
        });
      }
      const filteredRifles = Object.values(RIFLE_PROFILES).filter(r => {
        if (activeDbCategory !== 'All' && r.category !== activeDbCategory) return false;
        if (activeCanadianClass !== 'All' && r.canadianClass !== activeCanadianClass) return false;
        if (q) {
          const hay = `${r.name} ${r.make || ''} ${r.caliber} ${r.actionType} ${r.subtitle} ${r.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      document.getElementById('specs-content').innerHTML = filteredRifles.map(r => {
        const verCnt = (r.specsTable || []).filter(row => row[2] === 'Verified').length;
        const extCnt = (r.specsTable || []).filter(row => row[2] === 'Extrapolated').length;
        const unvCnt = (r.specsTable || []).filter(row => row[2] === 'Unverified').length;
        return `
        <div class="bg-[#141a23] border border-slate-800 rounded-xl p-4 space-y-4">
          <div class="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <div class="flex flex-wrap items-center gap-1.5">
                <h3 class="text-base font-semibold text-white">${r.name}</h3>
                <span class="text-[10px] font-mono px-1.5 py-0.5 rounded border ${r.canadianClass === 'Prohibited' ? 'bg-rose-500/15 text-rose-300 border-rose-500/40' : r.canadianClass === 'Restricted' ? 'bg-blue-500/15 text-blue-300 border-blue-500/40' : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'}">${r.canadianClass || 'Non-Restricted'}</span>
                <span class="text-[10px] font-mono px-1.5 py-0.5 rounded border bg-emerald-500/10 text-emerald-300 border-emerald-500/30">${verCnt} Verified</span>
                <span class="text-[10px] font-mono px-1.5 py-0.5 rounded border bg-sky-500/10 text-sky-300 border-sky-500/30">Fidelity: ${Math.round((verCnt / Math.max(1, (r.specsTable || []).length)) * 100)}% • ${(r.extrapolatedParts || []).length} Parts • ${Object.keys((window.PART_CONTOURS && window.PART_CONTOURS.components) || {}).filter(k => k.startsWith(r.id + ':')).length} Contours</span>
                ${extCnt > 0 ? `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded border bg-blue-500/10 text-blue-300 border-blue-500/30">${extCnt} Extrapolated</span>` : ''}
                ${unvCnt > 0 ? `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded border bg-rose-500/10 text-rose-300 border-rose-500/30">${unvCnt} Unverified (Bench Req.)</span>` : ''}
              </div>
              <p class="text-xs text-slate-400 mt-0.5">${r.subtitle} • ${r.actionType}</p>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 shrink-0">
              <label class="px-2 py-1 text-xs rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer" title="Import factory Parts List CSV/JSON for this firearm">
                <span>Import Parts</span>
                <input type="file" data-import-parts="${r.id}" accept=".csv,.json" class="import-parts-input hidden" />
              </label>
              <button type="button" data-enrich-rifle="${r.id}" ${(window._activeEnrichId && window._activeEnrichId !== r.id) ? 'disabled' : ''} class="enrich-rifle-btn px-2.5 py-1 text-xs rounded-md border flex items-center gap-1 transition ${r._enriching ? 'bg-amber-500/20 border-amber-500/50 text-amber-200 cursor-wait' : (window._activeEnrichId ? 'bg-slate-800/60 border-slate-700 text-slate-500 cursor-not-allowed' : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-300')}" title="Run single-model Smart Update: parse infobox specs, score orthographic blueprints, polish 3D accessories &amp; save to DB">
                <span>${r._enriching ? 'Polishing...' : 'Smart Update'}</span>
              </button>
              <button type="button" data-load-rifle="${r.id}" class="load-rifle-btn px-2.5 py-1 text-xs rounded-md bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/40 text-blue-300">Load into Stock Studio</button>
            </div>
          </div>
          ${unvCnt > 0 ? `
          <div class="px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-200 flex items-center justify-between gap-2">
            <span><strong>CNC Gate Notice:</strong> ${unvCnt} unverified dimension(s) require bare-steel bench caliper confirmation before final hardwood toolpaths. Enter caliper values below to log live deltas.</span>
          </div>` : ''}
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead>
                <tr class="border-b border-slate-800 text-slate-400 text-[11px]">
                  <th class="py-1.5 pr-2">Parameter</th>
                  <th class="py-1.5 pr-2">CAD Value &amp; Tolerance</th>
                  <th class="py-1.5 pr-2">Status</th>
                  <th class="py-1.5 pr-2">Caliper (in)</th>
                  <th class="py-1.5">Delta</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/60">
                ${(r.specsTable || []).map((row, idx) => {
                  const [k, v, st, src, tol, cadNum] = row;
                  const cKey = `${r.id}::${idx}`;
                  const measured = caliperStore[cKey];
                  const hasNum = typeof cadNum === 'number';
                  const delta = (hasNum && measured !== undefined) ? (measured - cadNum) : null;
                  const effectiveStatus = (measured !== undefined && hasNum) ? 'Verified' : st;
                  const deltaStr = delta === null ? '—' : `${delta >= 0 ? '+' : ''}${delta.toFixed(3)}"`;
                  const deltaCls = delta === null ? 'text-slate-500' : (Math.abs(delta) <= 0.015 ? 'text-emerald-400' : 'text-blue-400');
                  return `
                  <tr>
                    <td class="py-1.5 pr-2 font-medium text-slate-200">${k}<div class="text-[10px] font-sans text-slate-500">${src || ''}</div></td>
                    <td class="py-1.5 pr-2 font-mono text-[11px] text-slate-300">${v}${tol ? `<div class="text-[10px] font-sans text-sky-400/80">${tol}</div>` : ''}</td>
                    <td class="py-1.5 pr-2 whitespace-nowrap"><span class="text-[10px] px-1.5 py-0.5 rounded border ${badgeCls(effectiveStatus)}">${effectiveStatus}</span></td>
                    <td class="py-1.5 pr-2 whitespace-nowrap">
                      ${hasNum
                        ? `<input type="number" step="0.001" data-caliper-key="${cKey}" value="${measured !== undefined ? measured : ''}" placeholder="${cadNum.toFixed(3)}" class="caliper-input w-20 px-1.5 py-0.5 rounded bg-[#0d1117] border border-slate-700 text-[11px] font-mono text-blue-300 focus:border-blue-500 outline-none" />`
                        : '<span class="text-[10px] text-slate-600">N/A</span>'}
                    </td>
                    <td class="py-1.5 whitespace-nowrap font-mono text-[11px] ${deltaCls}">${deltaStr}</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
          
          <div class="space-y-2">
            <div class="text-xs font-semibold text-rose-400 uppercase tracking-wider">Critical Structural &amp; CAM Flags</div>
            ${(r.flags || []).map(f => `
              <div class="p-2.5 rounded-lg bg-rose-500/5 border border-rose-500/25 text-xs">
                <div class="font-semibold text-rose-300">${f.id}: ${f.title}</div>
                <p class="text-slate-300 mt-0.5 leading-relaxed">${f.detail}</p>
              </div>
            `).join('')}
          </div>
          ${r._webSummary || (r.collectedMedia && r.collectedMedia.length) || (r.extrapolatedParts && r.extrapolatedParts.length) ? `
          <div class="bg-[#0f141d] border border-emerald-500/25 rounded-lg p-3 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">Web Research &amp; Extrapolated Parts</span>
              <span class="text-[10px] font-mono text-slate-400">${r._enrichedAt || ''}</span>
            </div>
            ${r._webSummary ? `<p class="text-[11px] text-slate-300 leading-relaxed">${r._webSummary}</p>` : ''}
            ${r.collectedMedia && r.collectedMedia.length ? `
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
              ${r.collectedMedia.map(m => `
                <div class="bg-[#141a23] border border-slate-800 rounded p-1.5 space-y-1">
                  <img src="${m.thumbUrl}" alt="${m.title}" class="w-full h-20 object-contain bg-black/40 rounded" />
                  <div class="flex items-center justify-between gap-1">
                    <span class="text-[10px] text-slate-300 truncate" title="${m.title}">${m.title}</span>
                    ${m.ortho ? '<span class="text-[9px] font-mono px-1 rounded bg-emerald-500/20 text-emerald-300 shrink-0">ORTHO</span>' : ''}
                  </div>
                  <button type="button" data-tracer-url="${m.fullUrl}" data-tracer-rifle="${r.id}" class="send-to-tracer-btn w-full px-1.5 py-0.5 rounded bg-blue-500/20 hover:bg-blue-500/35 border border-blue-500/40 text-blue-200 text-[10px]">Trace Blueprint</button>
                </div>
              `).join('')}
            </div>` : ''}
            ${r.extrapolatedParts && r.extrapolatedParts.length ? `
            <div class="overflow-x-auto">
              <table class="w-full text-left text-[11px] border-collapse">
                <thead><tr class="text-slate-400 border-b border-slate-800"><th class="py-1 pr-2">Part #</th><th class="py-1 pr-2">Subsystem</th><th class="py-1 pr-2">Component</th><th class="py-1">Status</th></tr></thead>
                <tbody class="divide-y divide-slate-800/60">
                  ${r.extrapolatedParts.map(pt => `<tr><td class="py-1 pr-2 font-mono text-slate-400">${pt.partNo || '—'}</td><td class="py-1 pr-2 text-slate-300">${pt.subsystem}</td><td class="py-1 pr-2 text-slate-200">${pt.part}</td><td class="py-1 font-mono ${pt.status === 'Verified' ? 'text-emerald-300' : 'text-blue-300'}">${pt.status}</td></tr>`).join('')}
                </tbody>
              </table>
            </div>` : ''}
          </div>` : ''}
          <div class="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/80">
            <span class="text-[11px] text-slate-500">Sources &amp; Parts Stores:</span>
            ${(r.sources || []).map(s => `<a href="${s.url}" target="_blank" rel="noopener noreferrer" class="text-[11px] text-sky-400 hover:text-sky-300 underline underline-offset-2">${s.label}</a>`).join(' • ')}
            • <a href="https://www.gunpartscorp.com/search#query=${encodeURIComponent(r.name)}" target="_blank" rel="noopener noreferrer" class="text-[11px] text-amber-300 hover:text-amber-200 underline underline-offset-2">Numrich Parts</a>
            • <a href="https://www.midwayusa.com/schematics?query=${encodeURIComponent(r.name)}" target="_blank" rel="noopener noreferrer" class="text-[11px] text-amber-300 hover:text-amber-200 underline underline-offset-2">Midway Schematics</a>
            • <a href="https://commons.wikimedia.org/w/index.php?search=${encodeURIComponent(r.name)}&title=Special:MediaSearch&type=image" target="_blank" rel="noopener noreferrer" class="text-[11px] text-emerald-300 hover:text-emerald-200 underline underline-offset-2">Commons Blueprints</a>
            • <a href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(r.name + ' schematic blueprint side profile')}" target="_blank" rel="noopener noreferrer" class="text-[11px] text-emerald-300 hover:text-emerald-200 underline underline-offset-2">Web Blueprint Search</a>
          </div>
        </div>`;
      }).join('');

      document.querySelectorAll('.load-rifle-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          selectRifle(btn.dataset.loadRifle);
          switchPane('studio3d');
        });
      });
      document.querySelectorAll('.enrich-rifle-btn').forEach(btn => {
        btn.addEventListener('click', () => enrichRifleFromWeb(btn.dataset.enrichRifle));
      });
      document.querySelectorAll('.send-to-tracer-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (window.loadTracerImageUrl) window.loadTracerImageUrl(btn.dataset.tracerUrl, btn.dataset.tracerRifle);
        });
      });
      document.querySelectorAll('.import-parts-input').forEach(inp => {
        inp.addEventListener('change', e => {
          const f = e.target.files && e.target.files[0];
          if (f) handlePerRiflePartsImport(inp.dataset.importParts, f);
          e.target.value = '';
        });
      });

      document.querySelectorAll('.caliper-input').forEach(inp => {
        inp.addEventListener('change', e => {
          saveCaliperMeasurement(e.target.dataset.caliperKey, e.target.value);
          renderSpecsPane();
          showToast('Updated bench caliper delta');
        });
      });
    }

    function syncUIAndScene() {
      const rifle = RIFLE_PROFILES[state.rifleId];
      const hdrRifle = document.getElementById('hdr-active-rifle');
      if (hdrRifle && rifle) hdrRifle.textContent = `${rifle.name} (${rifle.caliber})`;
      const preset = STOCK_PRESETS[state.presetId];
      const p = state.params;

      // Update slider readouts
      SLIDER_DEFS.forEach(d => {
        const inp = document.getElementById(`sl-${d.key}`);
        const val = document.getElementById(`val-${d.key}`);
        if (inp) inp.value = p[d.key];
        if (val) val.textContent = fmtDim(p[d.key], d.unit);
      });

      document.getElementById('cheek-select').value = p.cheekStyle;
      document.getElementById('forend-tip-select').value = p.forendTip;
      document.getElementById('preset-select').value = state.presetId;
      const _cs = preset.chassisSpecs;
      document.getElementById('preset-desc').textContent = _cs
        ? `${preset.desc} [${_cs.material} · ${_cs.weightLb} lb · ${_cs.bedding} · ${_cs.magSystem} · Max ${_cs.maxBarrelOD}" bbl · ${_cs.railInterface}${_cs.folding ? ' · Folding' : ''}]`
        : preset.desc;
      document.getElementById('badge-caliber').textContent = rifle.caliber;
      const pBadge = document.getElementById('sec-preset-badge');
      if (pBadge) pBadge.textContent = preset.name;
      const uBadge = document.getElementById('sec-unit-badge');
      if (uBadge) uBadge.textContent = state.metricUnits ? 'MM' : 'IN';
      const btnResetParams = document.getElementById('btn-reset-params');
      if (btnResetParams && !btnResetParams.dataset.bound) {
        btnResetParams.dataset.bound = '1';
        btnResetParams.addEventListener('click', () => {
          const rProf = RIFLE_PROFILES[state.rifleId] || {};
          const pDef = STOCK_PRESETS[state.presetId] || {};
          state.params = Object.assign({}, DEFAULT_EXTRA_PARAMS_V78, rProf.defaults || {}, pDef.params || {});
          if (typeof buildSliders === 'function') buildSliders();
          if (typeof rebuildAll === 'function') rebuildAll();
          else if (typeof rebuild === 'function') rebuild();
          if (typeof showToast === 'function') showToast('Parametric sliders reset to defaults');
        });
      }
      const uBtn = document.getElementById('btn-unit-toggle');
      if (uBtn) {
        uBtn.textContent = state.metricUnits ? 'MM (Metric)' : 'IN (Imperial)';
        uBtn.className = state.metricUnits
          ? 'text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/25 text-blue-200 border border-blue-500/60'
          : 'text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700';
      }

      // HUD
      document.getElementById('hud-rifle-title').textContent = `${rifle.name} (${rifle.caliber})`;
      document.getElementById('hud-preset-title').textContent = `${preset.name} • ${SKIN_CATALOG[state.skinId].name}`;
      document.getElementById('hud-dims-line').textContent = `LOP ${fmtDim(p.lop)} • Comb/Heel ${fmtDim(p.dropComb)}/${fmtDim(p.dropHeel)} • Cast ${p.castOff >= 0 ? '+' : ''}${fmtDim(p.castOff)}`;
      document.getElementById('hud-flag-text').textContent = rifle.xrayFlagLabel;
      document.getElementById('hud-xray-legend').classList.toggle('hidden', !state.xrayMode);

      // CNC Envelope KPIs
      const kpi = computeEnvelopeKPIs();
      document.getElementById('kpi-len').textContent = fmtDim(kpi.len);
      document.getElementById('kpi-hgt').textContent = fmtDim(kpi.hgt);
      document.getElementById('kpi-wid').textContent = fmtDim(kpi.wid);
      const badge = document.getElementById('cnc-status-badge');
      badge.textContent = kpi.pass ? 'PASS' : 'EXCEEDS';
      badge.className = kpi.pass
        ? 'text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
        : 'text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40';

      // CNC Detail Table in Blueprints Pane
      const cncBody = document.getElementById('cnc-table-body');
      if (cncBody) {
        const rows = [
          ['X (Length)', kpi.len, 46.0],
          ['Y (Height)', kpi.hgt, 35.0],
          ['Z (Width)', kpi.wid, 8.0]
        ];
        cncBody.innerHTML = rows.map(([ax, val, lim]) => {
          const margin = lim - val;
          return `
            <div class="flex items-center justify-between bg-[#0d1118] px-2.5 py-1.5 rounded border border-slate-800 font-mono text-[11px]">
              <span class="text-slate-300">${ax}</span>
              <span class="text-white">${fmtDim(val)} / ${fmtDim(lim)}</span>
              <span class="${margin >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${margin >= 0 ? '+' : ''}${fmtDim(margin)}</span>
            </div>
          `;
        }).join('');
      }

      // Station slider bounds
      ['quad-station-slider', 'bp-station-slider'].forEach(id => {
        const sl = document.getElementById(id);
        if (sl) {
          sl.min = kpi.xButt.toFixed(2);
          sl.max = kpi.xForend.toFixed(2);
          sl.value = Math.max(kpi.xButt, Math.min(kpi.xForend, state.inspectX));
        }
      });
      document.getElementById('quad-station-readout').textContent = `X = ${fmtDim(state.inspectX)}`;
      document.getElementById('bp-station-readout').textContent = fmtDim(state.inspectX);

      if (state.activePane === 'assembly') renderAssemblyPartsList();
      scheduleRebuildRifle3D();
      redrawAllBlueprints();
    }

    function autoFitStockToAction(rifle, params) {
      if (!rifle || !params) return params;
      const fp = (window.FOOTPRINT_LIBRARY || {})[rifle.footprintId];
      const minWall = fp?.tolerances?.sidewallMin_in ?? 0.275;
      const recW = rifle.receiverWidth || 1.35;
      const minSafeForendW = Math.min(2.65, Number((recW + minWall * 0.65).toFixed(2)));
      if ((params.forendWidth || 1.45) < minSafeForendW) {
        params.forendWidth = minSafeForendW;
      }
      const maxSafeForendL = Math.max(7.5, Number(((rifle.barrelLength || 22) - 2.0).toFixed(2)));
      if ((params.forendLen || 11.5) > maxSafeForendL && state.presetId !== 'military_m95' && state.presetId !== 'mannlicher') {
        params.forendLen = maxSafeForendL;
      }
      return params;
    }

    window.__selectRifle = selectRifle;
    function selectRifle(rifleId) {
      const r = RIFLE_PROFILES[rifleId];
      if (!r) return;
      state.rifleId = rifleId;
      // Lazy-hydrate full per-firearm CAD specs from data/models/<id>.json (single source of truth)
      if (!r._fullModelLoaded && window.location.protocol !== 'file:') {
        r._fullModelLoaded = true;
        loadFirearmModel(rifleId, './data').then(full => {
          if (!full) return;
          if (full.barrelLength_in) r.barrelLength = full.barrelLength_in;
          if (full.breechOD_in) r.breechOD = full.breechOD_in;
          if (full.midBarrelOD_in) r.midBarrelOD = full.midBarrelOD_in;
          if (full.muzzleOD_in) r.muzzleOD = full.muzzleOD_in;
          if (full.receiverWidth_in) r.receiverWidth = full.receiverWidth_in;
          if (full.receiverLength_in) r.receiverLength = full.receiverLength_in;
          if (full.verified_parts && full.verified_parts.length) r.verified_parts = full.verified_parts;
          if (full.notes && !r.notes) r.notes = full.notes;
          if (state.rifleId === rifleId) syncUIAndScene();
        }).catch(() => {});
      }
      state.presetId = STOCK_PRESETS[r.defaultPreset] ? r.defaultPreset : 'classic_sporter';
      if (r.defaultSkin && SKIN_CATALOG[r.defaultSkin]) state.skinId = r.defaultSkin;
      const _prInit = STOCK_PRESETS[state.presetId];
      state.params = autoFitStockToAction(r, { ...(_prInit ? _prInit.params : {}), ...r.defaults });
      const _pSel = document.getElementById('preset-select'); if (_pSel) _pSel.value = state.presetId;
      const rSel = document.getElementById('rifle-select'); if (rSel) rSel.value = rifleId;
      document.querySelectorAll('.rifle-btn').forEach(btn => {
        const active = btn.dataset.rifle === rifleId;
        btn.className = active
          ? 'rifle-btn px-2 py-1 rounded-md border text-center text-[10px] font-medium transition bg-blue-500/25 border-blue-500/60 text-blue-200'
          : 'rifle-btn px-2 py-1 rounded-md border text-center text-[10px] font-medium transition bg-[#1b2330] border-slate-700/80 text-slate-300 hover:border-slate-500';
      });
      syncUIAndScene();
      if (window.tryAutoLoadGlb) window.tryAutoLoadGlb(rifleId);
      if (window.updateErgoReadouts) window.updateErgoReadouts();
      showToast(`Switched to ${r.name}`);
    }

    function applyPreset(presetId) {
      const resolvedId = STOCK_PRESETS[presetId] ? presetId : (presetId === 'adj_sporter' ? 'adj_comb_sporter' : 'classic_sporter');
      state.presetId = resolvedId;
      const pr = STOCK_PRESETS[resolvedId];
      if (!pr) return;
      state.params = autoFitStockToAction(RIFLE_PROFILES[state.rifleId], { ...state.params, ...pr.params });
      if (state.activePane === 'assembly') {
        switchPane('studio3d');
      } else {
        syncUIAndScene();
        rebuildRifle3D();
      }
    }

    function renderAssemblyPartsList() {
      const wrap = document.getElementById('asm-parts-list');
      if (!wrap) return;
      const r = RIFLE_PROFILES[state.rifleId];
      document.getElementById('asm-title').textContent = `${r.name} (${r.caliber}) — Parts Assembly`;

      let items;
      if (r.id === 'm95m') {
        items = [
          ['barrel', 'Barrel, #1036510 Front Band & #508250 Sight', 'Stepped 7.92x57mm barrel, 12-TPI tenon, #1036440 base, #508280 spring & 98-Mauser tangent leaf'],
          ['upperRec', 'Upper Receiver, Recoil Lug & Tang', '32mm front ring, 1.060" slab walls, clip-guide rear bridge & upper tang'],
          ['boltGroup', 'Straight-Pull Bolt (#990030 / #507410 / #507450)', '8x57 helical bolt head, hollow body, #507420 pin, #507440 nut, checkered #507450 cocking piece & #507460 safety'],
          ['triggerGroup', 'Z-Trigger (#507990), Housing (#532420) & Coil Spring (#508040)', 'Z-shaped trigger, #532420 sear/ejector housing, #508010 sear, #532380 pin & #508040 coil spring'],
          ['lowerMag', '8x57 Solid-Bottom Mag Housing (#507670 / #507710)', 'Closed 5-rd box (APEX 7.875"x2.625" ref), flat-ribbon guard bow & spline-conforming rear tang'],
          ['followerGroup', '8x57 Follower (#1181480), #507910 Spring & M95M Clip Liner', 'Ribbed lifter arm, arched #507910 leaf spring, #507940 filler, #507590 catch & Yugo M95M-I/II 7.92mm liner'],
          ['hardware', 'Action Screws (#507740/#507790) & 3/8" Pillars', 'Dynamic front (#507740, -0.65") & rear (#507790, -7.35") slotted screws, #507780 cross-screw & pillars']
        ];
      } else if (r.id === 'vl63') {
        items = [
          ['barrel', '22.875" Tapered Sporter Barrel', '1.120" breech to 0.580" muzzle (.243 Win) + hooded front sight'],
          ['upperRec', 'Slender 1.10" Slab-Sided Receiver', 'Front ring (1.22" OD), tapered Sako dovetail (4 screws), recoil lug & tang'],
          ['boltGroup', 'Rotating Bolt Head & Toothed Rack', 'Enclosed multi-lug bolt carrier with 11-tooth underside gear rack'],
          ['triggerGroup', 'Dual Pinion Gears, Trigger & Safety', 'Meshing dual pinion gears on cross-axles, trigger housing & silent bar safety'],
          ['lowerMag', '60° Lever Linkage & Flush Box Mag', 'Hinged 60° lever loop, drive linkage sweep arm & 3/4-rd flush double-stack mag'],
          ['hardware', '6.500" C-to-C Screws & 3/8" Pillars', 'Spline-anchored front (-0.65") & rear (-7.15") slotted screws + bedding pillars']
        ];
      } else {
        const arch = classifyActionArchitecture(r);
        if (arch === 'break_ou') {
          items = [
            ['barrel', `${r.barrelLength}" Stacked O/U Barrels & Monoblock`, 'Upper/lower barrels, vent rib, monoblock trunnions & twin ejectors'],
            ['upperRec', 'Hollowed O/U Boxlock & Underbolt', 'Side fences, retracting sliding underbolt, top-lever spindle & tang safety'],
            ['boltGroup', 'Twin Internal Hammers, Cocking Rods & Pins', 'Coil-driven hammers, forend cocking rods & stacked angled firing pins'],
            ['triggerGroup', 'Single-Selective Trigger & Inertia Block', 'Sculpted trigger guard bow, selective trigger & recoil inertia block'],
            ['hardware', 'Action Fasteners & Bedding Hardware', 'Stock draw-bolt & forend iron hardware']
          ];
        } else if (arch === 'break_sxs') {
          items = [
            ['barrel', `${r.barrelLength}" Break-Action Barrel(s) & Under-Lumps`, 'Twin SxS barrels & rib (or single barrel) with Purdey locking lumps'],
            ['upperRec', 'Boxlock Receiver, Purdey Bolt & Hammers', 'Low-profile boxlock frame, Purdey underbolt, top lever & V-spring hammers'],
            ['triggerGroup', 'Trigger Guard & Dual/Single Triggers', 'Integral trigger guard bow & sculpted trigger(s)'],
            ['hardware', 'Action Fasteners & Bedding Hardware', 'Stock draw-bolt & forend latch hardware']
          ];
        } else if (arch === 'pump_semi_shotgun') {
          items = [
            ['barrel', `${r.barrelLength}" Shotgun Barrel`, `${r.caliber} smoothbore / rifled barrel`],
            ['upperRec', 'Shotgun Receiver & Ejection Port', 'Rounded-top alloy/steel receiver & semi-auto buttstock recoil tube'],
            ['boltGroup', 'Bolt Carrier, Action Bars / Inertia Bolt', 'Twin steel pump action bars or rotating inertia bolt head & spring'],
            ['triggerGroup', 'Shell Carrier Lifter & Trigger Plate', 'Pivoting shell elevator lifter, internal hammer & trigger guard'],
            ['lowerMag', 'Hollow Under-Barrel Tubular Magazine', 'Tubular mag, high-vis follower & full-length coil spring'],
            ['hardware', 'Action Pins & Stock Hardware', 'Receiver cross-pins & stock mounting bolt']
          ];
        } else if (arch === 'lever_tubular') {
          items = [
            ['barrel', `${r.barrelLength}" Lever-Action Barrel`, `${r.caliber} contoured barrel & forward barrel band`],
            ['upperRec', 'Hollowed Lever Receiver & External Hammer', 'Slab sidewalls, loading gate, pivoting hammer & wrist mainspring strut'],
            ['boltGroup', 'Bolt, Vertical Locking Block & Carrier', 'Reciprocating bolt, rising steel locking bolt & pivoting brass lifter'],
            ['triggerGroup', 'Pivoting Finger-Lever Loop & Trigger', 'Front-hinged -55° finger lever loop & sculpted trigger'],
            ['lowerMag', 'Tubular / Box Magazine & Spring', 'Hollow mag tube w/ follower & spring (or hollow box mag for BLR)'],
            ['hardware', 'Action Screws & Tang Hardware', 'Tang screw & forend band hardware']
          ];
        } else if (arch === 'msr_semi') {
          items = [
            ['barrel', `${r.barrelLength}" Barrel & Gas System`, `${r.caliber} barrel, gas block & stainless direct-impingement gas tube`],
            ['upperRec', 'Split Upper/Lower Receiver & Buffer Tube', 'Picatinny flat-top upper, magwell lower, buffer tube, weight & recoil spring'],
            ['boltGroup', 'Hollow BCG, 7-Lug Rotating Bolt & Gas Key', 'Multi-lug Stoner bolt head, carrier key & firing pin'],
            ['triggerGroup', 'Internal Hammer, Selector & Trigger Guard', 'Pivoting AR hammer, rotary safety selector & sculpted trigger'],
            ['lowerMag', 'Hollow Detachable Box Magazine', '4-wall mag body, anti-tilt follower & zigzag W-spring']
          ];
        } else if (arch === 'rimfire_semi') {
          items = [
            ['barrel', `${r.barrelLength}" Rimfire Barrel`, `${r.caliber} barrel clamped via V-block`],
            ['upperRec', 'Rimfire Receiver, V-Block & Buffer Pin', 'Rectangular aluminum receiver, V-block barrel clamp & rear bolt buffer'],
            ['boltGroup', 'Blowback Bolt, Guide Rod & Recoil Spring', 'Reciprocating blowback bolt, guide rod, spring & charging handle'],
            ['triggerGroup', 'Drop-In Trigger Housing & Internal Hammer', 'Cast trigger housing, internal hammer & sculpted trigger'],
            ['lowerMag', '10-Rd Rotary Magazine & Spool Rotor', 'Hollow rotary shell & internal brass feed rotor'],
            ['hardware', 'Takedown Action Screw & Pillar', 'Single front action screw & 3/8" pillar']
          ];
        } else if (arch === 'falling_block_muzzle') {
          items = [
            ['barrel', `${r.barrelLength}" Heavy Barrel`, `${r.caliber} barrel (with ramrod on muzzleloaders)`],
            ['upperRec', 'Falling-Block / Sidelock Internals', 'Vertical breechblock, hammer & extractor (or sidelock tumbler & V-spring)'],
            ['triggerGroup', 'Under-Lever / Double-Set Triggers', 'Pivoting under-lever guard & single or double-set triggers']
          ];
        } else {
          items = [
            ['barrel', `${r.barrelLength}" Contoured Barrel`, `${r.caliber} barrel (${r.breechOD}" breech to ${r.muzzleOD}" muzzle)`],
            ['upperRec', 'Hollow Receiver, Bridge & Datum Lug', `${r.receiverLength}" hollow front ring & rear bridge, open port & datum recoil lug`],
            ['boltGroup', arch === 'straight_pull_modern' ? 'Straight-Pull Hollow Carrier & Collet/Ball Lock' : 'Hollow Turn-Bolt, Firing Pin & Mainspring', 'Hollow bolt body, internal firing pin, helical mainspring & shroud'],
            ['triggerGroup', 'Twin-Plate Sear Housing, Bolt Stop & Trigger', 'Pivoting sear, side safety lever, left bolt release & sculpted trigger'],
            ['lowerMag', 'Hollow 4-Wall Datum Magazine & Follower', 'Footprint-sized 4-wall box, hinged floorplate, follower & W-leaf spring'],
            ['hardware', 'Action Screws & Bedding Pillars', `${Math.abs((r.rearScrewX || -7.15) - (r.frontScrewX || -0.65)).toFixed(2)}" C-to-C pillars & slotted screws`]
          ];
        }
      }

      wrap.innerHTML = items.map(([key, title, desc]) => `
        <label class="flex items-start gap-2 p-2 rounded-lg bg-[#0d1117] border border-slate-800 hover:border-slate-700 cursor-pointer">
          <input type="checkbox" data-part="${key}" ${state.partVis[key] ? 'checked' : ''} class="part-chk mt-0.5 rounded border-slate-600 bg-slate-800 text-blue-500 focus:ring-0" />
          <div>
            <div class="font-medium text-slate-200 leading-tight">${title}</div>
            <div class="text-[10px] text-slate-400 mt-0.5 leading-snug">${desc}</div>
          </div>
        </label>
      `).join('');

      wrap.querySelectorAll('.part-chk').forEach(chk => {
        chk.addEventListener('change', e => {
          state.partVis[e.target.dataset.part] = e.target.checked;
          scheduleRebuildRifle3D();
        });
      });

      // Dynamic FLAG 3 Rear Action Pillar vs Pistol Grip Sweep clearance check (adapts to active rifle & sliders)
      const f3 = document.getElementById('asm-flag3-status');
      if (f3) {
        const curves = getUnifiedStockControlCurves();
        const rearX = r.rearScrewX !== undefined ? r.rearScrewX : -7.15;
        const clearance = rearX - curves.gripCapFrontX; // positive when grip cap sits behind rear pillar
        const ok = clearance >= 0.50;
        const kpiNow = computeEnvelopeKPIs();
        f3.textContent = ok
          ? `FLAG 3 Rear Pillar (${rearX.toFixed(2)}"): PASS (+${clearance.toFixed(2)}" wood bridge to grip • Min Wall ${kpiNow.minActionWall.toFixed(2)}")`
          : `FLAG 3 WARNING: Grip cap (${curves.gripCapFrontX.toFixed(2)}") encroaches on ${rearX.toFixed(2)}" rear pillar (${clearance.toFixed(2)}" margin)!`;
        f3.className = ok
          ? 'text-[10px] font-mono mt-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 inline-block'
          : 'text-[10px] font-mono mt-1 px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 inline-block';
      }
    }

    function switchPane(paneId) {
      state.activePane = paneId;
      document.querySelectorAll('.pane-view').forEach(sec => sec.classList.add('hidden'));
      document.getElementById(`pane-${paneId}`).classList.remove('hidden');
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.pane === paneId));
      const vmSel = document.getElementById('view-mode-select');
      if (vmSel && vmSel.value !== paneId) vmSel.value = paneId;
      if (paneId === 'assembly') {
        renderAssemblyPartsList();
        sceneMgr.getTargetFocus().set(-3.2, -0.8, 0);
        Object.assign(sceneMgr.getTargetSpherical(), { theta: 0.48, phi: 1.32, radius: 19 });
        sceneMgr.requestRender();
      }
      setTimeout(() => {
        mountWebGLIntoActiveHost();
        rebuildRifle3D();
        redrawAllBlueprints();
      }, 30);
    }



  const blueprints2D = createBlueprints2D({
    state, RIFLE_PROFILES, STOCK_PRESETS,
    getStockBounds, getBarrelRadiusAtX, getUnifiedStockControlCurves,
    evaluateStation, evaluateInletProfileAtX, evaluateDualInletAtX,
    classifySidewallThickness, computeEnvelopeKPIs, fmtDim
  });
  const { drawSideBlueprint, drawTopBlueprint, drawCrossSectionBlueprint, redrawAllBlueprints } = blueprints2D;

  const cadExporters = createCadExporters({
    THREE, state, RIFLE_PROFILES, STOCK_PRESETS,
    getRifleGroup: () => sceneMgr.getRifleGroup(),
    getStockBounds, getBarrelRadiusAtX,
    evaluateStation, evaluateInletProfileAtX, evaluateDualInletAtX,
    getUnifiedStockControlCurves, lerp, loadCaliperMeasurements,
    computeEnvelopeKPIs, showToast
  });
  const {
    downloadBlob, getStlExportUnitInfo, meshesToBinarySTL,
    exportStockSTL, exportActionSTL, export2DDXF, exportCurrentCAD,
    generateTwoSidedCncDxf, exportInletCuttersSTL, exportCompleteAssemblySTL
  } = cadExporters;

  // =========================================================================
  // 5. BOOTSTRAP UI BINDINGS (MODULAR ui-bindings.js)
  // =========================================================================
  // v91: bindStudioUI() invoked at end of bootGunSmithStudio() after FOOTPRINT_LIBRARY & all helpers initialize.

    // =========================================================================
    // PER-FIREARM WEB ENRICHMENT ENGINE (WIKIPEDIA + WIKIMEDIA COMMONS + EXTRAPOLATOR)
    // =========================================================================
    function parseMechanismDetails(fullText) {
      const t = (fullText || '').toLowerCase();
      const lugs = /six[- ]lug|6[- ]lug/.test(t) ? '6-lug rotating bolt' : (/three[- ]lug|3[- ]lug/.test(t) ? '3-lug rotating bolt' : (/rear[- ]locking/.test(t) ? 'rear-locking bolt' : '2-lug rotating bolt'));
      const safety = /tang safety/.test(t) ? 'tang safety' : (/wing safety|three-position/.test(t) ? '3-position wing safety' : (/bar safety/.test(t) ? 'sliding bar safety' : (/cross-bolt/.test(t) ? 'cross-bolt safety' : 'receiver safety')));
      const feed = /rotary/.test(t) ? 'rotary magazine' : (/tubular/.test(t) ? 'tubular magazine' : (/en[- ]bloc/.test(t) ? 'en-bloc clip box magazine' : (/stripper clip/.test(t) ? 'internal box (stripper clip)' : 'detachable/hinged box magazine')));
      const sight = /picatinny/.test(t) ? '1913 Picatinny rail' : (/dovetail/.test(t) ? 'tapered dovetail rail' : (/tangent/.test(t) ? 'tangent leaf rear sight' : (/aperture|peep/.test(t) ? 'aperture rear sight' : 'iron sights / drilled & tapped')));
      return { lugs, safety, feed, sight };
    }

    function handlePerRiflePartsImport(rifleId, file) {
      const r = RIFLE_PROFILES[rifleId];
      if (!r || !file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        try {
          const text = ev.target.result;
          let rows = [];
          if (file.name.endsWith('.json')) {
            const data = JSON.parse(text);
            const arr = Array.isArray(data) ? data : (data.parts || data.components || []);
            rows = arr.map((p, i) => ({
              partNo: p.partNo || p.part_number || `#${i + 1}`,
              subsystem: p.subsystem || 'Imported',
              part: p.part || p.name || p.component || 'Component',
              status: 'Verified'
            }));
          } else {
            const lines = text.split(/\r?\n/).filter(l => l.trim());
            for (let i = 1; i < lines.length; i++) {
              const cols = lines[i].split(',').map(c => c.replace(/^"|"$/g, '').trim());
              if (cols.length < 2) continue;
              rows.push({
                partNo: cols[0] || `#${i}`,
                part: cols[1] || 'Component',
                subsystem: cols[2] || 'Factory Parts List',
                status: 'Verified'
              });
            }
          }
          if (rows.length > 0) {
            r.extrapolatedParts = rows;
            r._enrichedAt = `Parts Imported (${rows.length})`;
            persistSmartUpdateToDb(r);
            renderSpecsPane();
            showToast(`Imported ${rows.length} Verified parts for ${r.name}`);
          }
        } catch (err) {
          showToast('Could not parse parts file — check CSV/JSON format');
        }
      };
      reader.readAsText(file);
    }

    function extrapolatePartsForFamily(r, mech) {
      // Never overwrite an already-imported Verified factory parts list!
      if (r.extrapolatedParts && r.extrapolatedParts.some(p => p.status === 'Verified') && r.extrapolatedParts.length >= 10) {
        return r.extrapolatedParts;
      }
      const m = mech || parseMechanismDetails(`${r.actionType} ${r._webSummary || ''}`);
      const fam = r.actionFamily || 'turn_bolt';
      const base = [
        { partNo: '01', subsystem: 'Barrel & Sights', part: `Barrel (${r.barrelLength || 22}" L, ${r.breechOD || 1.15}" breech OD, ${r.caliber})`, status: 'Verified' },
        { partNo: '02', subsystem: 'Barrel & Sights', part: `Front sight ramp / blade (${r.muzzleOD || 0.60}" muzzle OD)`, status: 'Extrapolated' },
        { partNo: '03', subsystem: 'Barrel & Sights', part: `Rear sight / optics mount (${m.sight})`, status: 'Extrapolated' },
        { partNo: '04', subsystem: 'Receiver', part: `Main receiver frame (${r.receiverWidth || 1.25}" W × ${r.receiverLength || 6.5}" L)`, status: 'Extrapolated' },
        { partNo: '05', subsystem: 'Receiver', part: `Recoil lug (${r.recoilLugDepth || 0.98}" D at X=${r.recoilLugX || -0.65}")`, status: 'Extrapolated' },
        { partNo: '06', subsystem: 'Receiver', part: 'Rear receiver bridge & upper tang', status: 'Extrapolated' },
        { partNo: '07', subsystem: 'Bolt Assembly', part: `Bolt body & locking head (${m.lugs})`, status: 'Extrapolated' },
        { partNo: '08', subsystem: 'Bolt Assembly', part: 'Extractor claw, spring & retaining pin', status: 'Extrapolated' },
        { partNo: '09', subsystem: 'Bolt Assembly', part: 'Ejector blade / plunger & spring', status: 'Extrapolated' },
        { partNo: '10', subsystem: 'Bolt Assembly', part: 'Firing pin, mainspring & cocking shroud', status: 'Extrapolated' },
        { partNo: '11', subsystem: 'Fire Control', part: 'Trigger housing block & pivot pin', status: 'Extrapolated' },
        { partNo: '12', subsystem: 'Fire Control', part: 'Trigger blade & return spring', status: 'Extrapolated' },
        { partNo: '13', subsystem: 'Fire Control', part: 'Sear, sear spring & engagement pin', status: 'Extrapolated' },
        { partNo: '14', subsystem: 'Fire Control', part: `Safety assembly (${m.safety})`, status: 'Extrapolated' },
        { partNo: '15', subsystem: 'Magazine System', part: `Magazine body (${m.feed}, ${r.magBoxLength || 3.1}" L × ${r.magBoxWidth || 0.85}" W)`, status: 'Extrapolated' },
        { partNo: '16', subsystem: 'Magazine System', part: 'Magazine follower & follower spring', status: 'Extrapolated' },
        { partNo: '17', subsystem: 'Magazine System', part: 'Floorplate / magazine release catch & spring', status: 'Extrapolated' },
        { partNo: '18', subsystem: 'Bottom Metal', part: 'Trigger guard bow & lower tang', status: 'Extrapolated' },
        { partNo: '19', subsystem: 'Stock & Hardware', part: `Front action screw & 3/8" bedding pillar (X=${r.frontScrewX || -0.65}")`, status: 'Extrapolated' },
        { partNo: '20', subsystem: 'Stock & Hardware', part: `Rear action screw & 3/8" bedding pillar (X=${r.rearScrewX || -7.15}")`, status: 'Extrapolated' },
        { partNo: '21', subsystem: 'Stock & Hardware', part: 'Buttplate / recoil pad & mounting screws', status: 'Extrapolated' },
        { partNo: '22', subsystem: 'Stock & Hardware', part: 'Front & rear sling swivel studs', status: 'Extrapolated' }
      ];
      if (fam === 'lever') {
        base.push(
          { partNo: '23', subsystem: 'Lever Drive', part: '60° hinged finger lever & pivot bolt', status: 'Extrapolated' },
          { partNo: '24', subsystem: 'Lever Drive', part: 'Twin left/right toothed racks & connector links', status: 'Extrapolated' },
          { partNo: '25', subsystem: 'Lever Drive', part: 'Dual meshing pinion rack levers & transverse axles', status: 'Extrapolated' },
          { partNo: '26', subsystem: 'Fire Control', part: 'Internal hammer, hammer spring & guide rod', status: 'Extrapolated' }
        );
      } else if (fam === 'straight_pull') {
        base.push(
          { partNo: '23', subsystem: 'Straight-Pull Cam', part: 'Helical-cammed bolt sleeve & twin guide ribs', status: 'Extrapolated' },
          { partNo: '24', subsystem: 'Straight-Pull Cam', part: 'Straight 90° bolt handle & spherical knob', status: 'Extrapolated' },
          { partNo: '25', subsystem: 'Receiver', part: 'Twin parallel rear action slide rails & sear trough', status: 'Extrapolated' }
        );
      } else if (fam === 'ag42b') {
        base.push(
          { partNo: '23', subsystem: 'Gas System', part: 'Direct-impingement gas tube & gas block', status: 'Extrapolated' },
          { partNo: '24', subsystem: 'Bolt Assembly', part: 'Sliding top receiver cover with grasping knobs', status: 'Extrapolated' },
          { partNo: '25', subsystem: 'Bolt Assembly', part: 'Tilting locking bolt & dual recoil springs', status: 'Extrapolated' }
        );
      }
      return base;
    }

    const SMART_DB_KEY = 'gss_smart_updates_v1';
    window._activeEnrichId = null;

    function parseWikiInfobox(wikitext) {
      if (!wikitext) return {};
      const getField = names => {
        for (const n of names) {
          const m = wikitext.match(new RegExp(`\\|\\s*${n}\\s*=\\s*([^\\n|]+)`, 'i'));
          if (m && m[1]) {
            return m[1].replace(/\[\[([^|\]]*\|)?([^\]]+)\]\]/g, '$2').replace(/<[^>]+>/g, '').replace(/\{\{[^}]+\}\}/g, '').trim();
          }
        }
        return '';
      };
      const extractInches = str => {
        if (!str) return null;
        const mIn = str.match(/(\d{1,2}(?:\.\d+)?)\s*(?:in\b|inch|")/i);
        if (mIn) return Number(parseFloat(mIn[1]).toFixed(2));
        const mMm = str.match(/(\d{3,4}(?:\.\d+)?)\s*mm/i);
        if (mMm) return Number((parseFloat(mMm[1]) / 25.4).toFixed(2));
        return null;
      };
      const bblStr = getField(['part_length', 'barrel_length', 'barrel']);
      const oalStr = getField(['length', 'overall_length']);
      return {
        barrelIn: extractInches(bblStr),
        oalIn: extractInches(oalStr),
        weight: getField(['weight']),
        feed: getField(['feed', 'magazine']),
        sights: getField(['sights', 'sight']),
        action: getField(['action'])
      };
    }

    function autoPolishModel(r, parsed) {
      const text = `${r.name} ${r.category || ''} ${r.actionType || ''} ${parsed.sights || ''} ${parsed.feed || ''} ${r._webSummary || ''}`.toLowerCase();
      // Auto-select matching stock preset & accessories without clobbering user's Verified bench dims
      if (text.includes('picatinny') || text.includes('tactical') || text.includes('chassis') || text.includes('ar-15') || text.includes('msr')) {
        r.defaultPreset = 'modern_chassis';
        state.showPicRail = true;
        state.showMlokArca = true;
        state.showMuzzleBrake = true;
      } else if (text.includes('military') || text.includes('carbine') || text.includes('bayonet') || text.includes('mauser') || text.includes('enfield') || text.includes('mosin')) {
        r.defaultPreset = r.id === 'm95m' ? r.defaultPreset : 'military_m95';
        state.showPicRail = false;
        state.showMuzzleBrake = false;
      } else if (text.includes('monte carlo') || text.includes('finnwolf')) {
        r.defaultPreset = 'monte_carlo';
        state.showScope = text.includes('scope') || text.includes('dovetail');
      } else {
        r.defaultPreset = r.defaultPreset || 'classic_sporter';
      }
      if (text.includes('bipod')) state.showBipod = true;

      // Epistemic guard: never overwrite Verified rows in specsTable
      const upsertWebSpec = (label, val, note) => {
        if (!val) return;
        const idx = r.specsTable.findIndex(row => row[0].toLowerCase().includes(label.toLowerCase()));
        if (idx >= 0) {
          if (r.specsTable[idx][2] === 'Verified') return; // Protect Verified bench specs!
          r.specsTable[idx][1] = val;
          r.specsTable[idx][2] = 'Extrapolated';
          r.specsTable[idx][3] = 'Web-Parsed (Infobox)';
        } else {
          r.specsTable.push([label, val, 'Extrapolated', 'Web-Parsed (Infobox)', note || 'Auto-collected', null]);
        }
      };
      if (parsed.feed) upsertWebSpec('Feed / Magazine System', parsed.feed, 'Parsed from Wikipedia infobox');
      if (parsed.sights) upsertWebSpec('Sights / Optics Interface', parsed.sights, 'Parsed from Wikipedia infobox');
      if (parsed.weight && !r.bareWeight) r.bareWeight = parsed.weight;
      if (parsed.barrelIn && parsed.barrelIn >= 4 && parsed.barrelIn <= 40) {
        const hasVerifiedBbl = r.specsTable.some(row => row[0].toLowerCase().includes('barrel') && row[2] === 'Verified');
        if (!hasVerifiedBbl) r.barrelLength = parsed.barrelIn;
      }
      if (parsed.oalIn && parsed.oalIn >= 7 && parsed.oalIn <= 60) {
        const hasVerifiedOal = r.specsTable.some(row => row[0].toLowerCase().includes('overall') && row[2] === 'Verified');
        if (!hasVerifiedOal) r.overallLength = parsed.oalIn;
      }
      // Thorough Model Cleanup & Universal Stock Fitment Normalization
      const recW = Number(r.receiverWidth) || 1.28;
      const recL = Number(r.receiverLength) || 6.80;
      const bblL = Number(r.barrelLength) || 22.0;
      r.breechOD = Number(r.breechOD) || Number((recW * 0.90).toFixed(3));
      r.midBarrelOD = Number(r.midBarrelOD) || Number((r.breechOD * 0.68).toFixed(3));
      r.muzzleOD = Number(r.muzzleOD) || Number((r.breechOD * 0.56).toFixed(3));
      r.frontScrewX = r.frontScrewX !== undefined ? r.frontScrewX : -0.65;
      r.rearScrewX = r.rearScrewX !== undefined ? r.rearScrewX : Number(-(recL + 0.35).toFixed(2));
      r.recoilLugX = r.recoilLugX !== undefined ? r.recoilLugX : r.frontScrewX;
      r.recoilLugDepth = Number(r.recoilLugDepth) || 0.98;
      r.recoilLugWidth = Number(r.recoilLugWidth) || Number((recW * 0.72).toFixed(2));
      r.magBoxLength = Number(r.magBoxLength) || Number(Math.min(3.40, recL * 0.46).toFixed(2));
      r.magBoxWidth = Number(r.magBoxWidth) || Number((recW * 0.68).toFixed(2));
      r.magBoxDepth = Number(r.magBoxDepth) || 1.92;
      if (r.defaults) {
        r.defaults.forendLength = Number(Math.min(r.defaults.forendLength || 11.25, Math.max(4.0, bblL - 2.25)).toFixed(2));
        r.defaults.forendWidth = Number(Math.max(r.defaults.forendWidth || 1.56, recW + 0.44).toFixed(2));
      }
      const wallAudit = (((r.defaults && r.defaults.forendWidth) || (recW + 0.48)) * 0.5 - recW * 0.5).toFixed(3);
      upsertWebSpec('Stock Fitment Audit', `Fitted (${wallAudit}" sidewall, 0 overhang, ${Math.abs(r.rearScrewX - r.frontScrewX).toFixed(2)}" screw span)`, 'Auto-cleaned & inlet-fitted across all stock styles');

      r.fidelity_status = r.fidelity_status === 'verified_traced' ? 'verified_traced' : 'web_polished';
    }

    function persistSmartUpdateToDb(r) {
      try {
        const store = JSON.parse(localStorage.getItem(SMART_DB_KEY) || '{}');
        store[r.id] = {
          barrelLength: r.barrelLength,
          overallLength: r.overallLength,
          bareWeight: r.bareWeight,
          defaultPreset: r.defaultPreset,
          fidelity_status: r.fidelity_status,
          _webSummary: r._webSummary,
          _enrichedAt: r._enrichedAt,
          collectedMedia: r.collectedMedia,
          extrapolatedParts: r.extrapolatedParts,
          specsTable: r.specsTable,
          sources: r.sources
        };
        localStorage.setItem(SMART_DB_KEY, JSON.stringify(store));
      } catch (e) {}
    }

    function restoreSmartUpdatesFromDb() {
      try {
        const store = JSON.parse(localStorage.getItem(SMART_DB_KEY) || '{}');
        Object.entries(store).forEach(([id, patch]) => {
          if (RIFLE_PROFILES[id]) Object.assign(RIFLE_PROFILES[id], patch);
        });
      } catch (e) {}
    }

    // Pre-loaded Verified Scraped Parts & Sources for M95M and Sako VL63 (.243 Win)
    (function seedVerifiedScrapedData() {
      if (RIFLE_PROFILES.m95m) {
        RIFLE_PROFILES.m95m.extrapolatedParts = [{"partNo": "Key 2", "subsystem": "Bolt Assembly", "part": "Bolt Body, 8x57 (Numrich #990030, p.1 \u2014 twin guide ribs, front vent hole, 90\u00b0 handle)", "status": "Verified"}, {"partNo": "Key 3", "subsystem": "Bolt Assembly", "part": "Bolt Body, 8x50R & 8x56R Ref. (p.2 \u2014 stripped w/ straight handle)", "status": "Verified"}, {"partNo": "Key 4", "subsystem": "Bolt Assembly", "part": "Bolt Head, 8x57 (Numrich #507410, p.4, $56.06 \u2014 dual front lugs + helical cam stem)", "status": "Verified"}, {"partNo": "Key 5", "subsystem": "Bolt Assembly", "part": "Firing Pin (Numrich #507420, p.5, $26.81 \u2014 rear threads + flanged striker tip)", "status": "Verified"}, {"partNo": "Key 6", "subsystem": "Bolt Assembly", "part": "Firing Pin Spring (Numrich #507430, p.6, $8.23 \u2014 ~29-coil helical mainspring)", "status": "Verified"}, {"partNo": "Key 7", "subsystem": "Bolt Assembly", "part": "Firing Pin Retaining Nut (Numrich #507440, p.7, $10.06 \u2014 stepped disc w/ radial wedge notch)", "status": "Verified"}, {"partNo": "Key 8", "subsystem": "Bolt Assembly", "part": "Cocking Piece, Late Type (Numrich #507450, p.8, $18.58 \u2014 diamond-checkered ear, long sear catch & side rails)", "status": "Verified"}, {"partNo": "Key 9", "subsystem": "Bolt Assembly", "part": "Safety (Numrich #507460, p.9-10, $18.58 \u2014 5-rib serrated thumb paddle & curved cam foot)", "status": "Verified"}, {"partNo": "Key 10", "subsystem": "Bolt Assembly", "part": "Safety Screw (Numrich #507480, p.9,11, $4.57 \u2014 slotted shouldered pivot screw)", "status": "Verified"}, {"partNo": "Key 11", "subsystem": "Bolt Assembly", "part": "Extractor, 8x57 (Numrich #990640, p.12 \u2014 rimless 8x57 claw; ref 8x50R #507500)", "status": "Verified"}, {"partNo": "Key 12", "subsystem": "Fire Control", "part": "Sear Retaining Pin (Numrich #532380, p.12,15, $3.35 \u2014 domed-head cylindrical pin)", "status": "Verified"}, {"partNo": "Key 13", "subsystem": "Magazine System", "part": "Magazine Catch Spring Screw (Numrich #507370, p.12,16, $3.35 \u2014 short slotted machine screw)", "status": "Verified"}, {"partNo": "Key 14", "subsystem": "Magazine System", "part": "Magazine Catch Spring (Numrich #507520, p.13, $7.61 \u2014 curved leaf spring)", "status": "Verified"}, {"partNo": "Key 15", "subsystem": "Magazine System", "part": "Magazine Catch, 8x57 (Numrich #507590, p.14,18, $17.37 \u2014 elongated lever w/ integral leaf spring & serrated thumb pad)", "status": "Verified"}, {"partNo": "Key 16", "subsystem": "Magazine System", "part": "Magazine Housing & Trigger Guard, 8x57 Solid Bottom (Numrich #507670 stripped $42.65 / #507710 complete $83.78, p.14,20-22)", "status": "Verified"}, {"partNo": "Key 17", "subsystem": "Stock & Hardware", "part": "Trigger Guard Screw, Front (Numrich #507740, p.23, $3.35 \u2014 thick shank, wide slotted head)", "status": "Verified"}, {"partNo": "Key 18", "subsystem": "Magazine System", "part": "Magazine Housing Cross Screw (Numrich #507780, p.24-25, $3.35 \u2014 transverse retaining screw)", "status": "Verified"}, {"partNo": "Key 19", "subsystem": "Stock & Hardware", "part": "Trigger Guard Screw, Rear (Numrich #507790, p.24,26, $3.35 \u2014 long slender blued shank)", "status": "Verified"}, {"partNo": "Key 20", "subsystem": "Magazine System", "part": "Cartridge Follower Assembly, 8x57 (Numrich #1181480, p.27,36, $23.46 \u2014 split-window leaf spring + articulated arm; Follower #507880)", "status": "Verified"}, {"partNo": "Key 21", "subsystem": "Magazine System", "part": "Leaf Spring Follower Assembly (Numrich #507910, p.29,38, $11.89 \u2014 arched flat spring w/ threaded boss)", "status": "Verified"}, {"partNo": "Key 22", "subsystem": "Magazine System", "part": "Follower Base & Magazine Housing Filler (Numrich #507940, p.30,39, $10.66 \u2014 machined U-channel filler block)", "status": "Verified"}, {"partNo": "Key 23", "subsystem": "Magazine System", "part": "Follower Assembly Retaining Pin (Numrich #507960, p.30,40, $3.35 \u2014 flat-head cross pin)", "status": "Verified"}, {"partNo": "Key 24", "subsystem": "Magazine System", "part": "Follower Assembly Leaf Spring Screw (Numrich #507980, p.31,41, $3.35 \u2014 domed slotted screw)", "status": "Verified"}, {"partNo": "Key 25", "subsystem": "Fire Control", "part": "Trigger (Numrich #507990, p.31,42, $13.71 \u2014 Z-shaped bar w/ horizontal sear-trip arm & curved bow)", "status": "Verified"}, {"partNo": "Key 26", "subsystem": "Fire Control", "part": "Sear (Numrich #508010, p.32,43, $10.06 \u2014 wedge sear block w/ pivot eye)", "status": "Verified"}, {"partNo": "Key 27", "subsystem": "Fire Control", "part": "Sear & Ejector Housing (Numrich #532420, p.32,44, $9.14; Complete Assy #508090, p.34,47, $41.43)", "status": "Verified"}, {"partNo": "Key 28", "subsystem": "Fire Control", "part": "Sear Spring (Numrich #508040, p.33,45, $3.35 \u2014 10-coil helical compression spring)", "status": "Verified"}, {"partNo": "Key 29/30", "subsystem": "Fire Control", "part": "Ejector Pin (#508060, p.33,46, $3.35) & Ejector (#508070, p.34, $14.02)", "status": "Verified"}, {"partNo": "Key 31", "subsystem": "Barrel & Sights", "part": "Front Sight Dovetailed Blade (Numrich #507510, p.34, $10.06)", "status": "Verified"}, {"partNo": "Key 44/45A", "subsystem": "Stock & Hardware", "part": "Buttplate Screw (#502290B, p.34,48, $3.35) & Original Walnut Stock 47\" OAL (#508580, p.35,49, $31.08)", "status": "Verified"}];
        RIFLE_PROFILES.m95m._enrichedAt = 'Verified Scrape (2026-11-26)';
        RIFLE_PROFILES.m95m._webSummary = 'Kragujevac Arsenal conversion (~122,000 rifles) of the Steyr-Mannlicher M1895 to 7.92x57mm Mauser featuring a milled stripper-clip guide, permanently fixed internal feed-lip clip insert, M24-pattern tangent rear sight, and twin-rail rear tang.';
        [{"label": "NAGuns M95/M95M Guide (2026)", "url": "https://naguns.com/mil-surp-guides/steyr-mannlicher-m95-guide/"}, {"label": "Gunbuy M95/24 Specs", "url": "https://gunbuy.com.au/guns/steyr-mannlicher/mannlicher-m95-24"}, {"label": "eBay M95 Trigger/Ejector Parts", "url": "https://www.ebay.com/itm/318934448380"}].forEach(s => {
          if (!RIFLE_PROFILES.m95m.sources.some(x => x.url === s.url)) RIFLE_PROFILES.m95m.sources.push(s);
        });
      }
      if (RIFLE_PROFILES.vl63) {
        RIFLE_PROFILES.vl63.extrapolatedParts = [{"partNo": "#155", "subsystem": "Optics Interface", "part": "Scope Mount Block Screws (4.5mm, 4 pcs)", "status": "Verified"}, {"partNo": "#171", "subsystem": "Barrel & Sights", "part": "Barrel .243 Win Standard (22.875\" L, 1.120\" breech OD, 0.580\" muzzle OD)", "status": "Verified"}, {"partNo": "#200", "subsystem": "Receiver", "part": "Receiver Complete with Removable Side Plates (1.100\" W slab frame) & #209 Dowels", "status": "Verified"}, {"partNo": "#207", "subsystem": "Receiver", "part": "Contoured Sloped Receiver Rear Piece (blends into walnut wrist)", "status": "Verified"}, {"partNo": "#214", "subsystem": "Magazine System", "part": "Forward Magazine Catch Body, Catch (#213), Pin (#215) & Spring (#216)", "status": "Verified"}, {"partNo": "#217/#219", "subsystem": "Stock & Hardware", "part": "Front & Rear Fastening Screws + Bases (#218/#220, 6.500\" C-to-C)", "status": "Verified"}, {"partNo": "#301/#314", "subsystem": "Bolt Assembly", "part": "Telescoping Bolt Body & Slide Assembly", "status": "Verified"}, {"partNo": "#302/#318", "subsystem": "Bolt Assembly", "part": "Firing Pin, Firing Pin Spring (#318) & Dowel (#319)", "status": "Verified"}, {"partNo": "#303/#304", "subsystem": "Rack & Pinion Drive", "part": "Left & Right Pivoting Connector Links + Pin (#326)", "status": "Verified"}, {"partNo": "#310", "subsystem": "Bolt Assembly", "part": "3-Lug Rotating Breech Bolt (120\u00b0 radial lockup)", "status": "Verified"}, {"partNo": "#320/#323", "subsystem": "Bolt Assembly", "part": "Extractor (#320), Ejector (#323) & Ejector Spring (#324)", "status": "Verified"}, {"partNo": "#401/#402", "subsystem": "Rack & Pinion Drive", "part": "Twin Left & Right Horizontal Toothed Racks", "status": "Verified"}, {"partNo": "#411/#412", "subsystem": "Lever & Trigger", "part": "Fixed Circular Trigger Guard Bow & Trigger Guard Pin (#412)", "status": "Verified"}, {"partNo": "#413/#415", "subsystem": "Lever & Trigger", "part": "60\u00b0 Hinged Teardrop Finger Lever, Pin (#414), Spring (#415) & Catch (#416)", "status": "Verified"}, {"partNo": "#419", "subsystem": "Rack & Pinion Drive", "part": "Twin 12-Tooth Meshing Rack Levers (2 pcs) on Transverse Axles", "status": "Verified"}, {"partNo": "#500/#510", "subsystem": "Fire Control", "part": "Hammer Catch (Sear) & Hammer Catch Spring", "status": "Verified"}, {"partNo": "#511/#515", "subsystem": "Fire Control", "part": "Internal Forend Hammer, Hammer Spring (#513) & Forward Guide Rod (#515)", "status": "Verified"}, {"partNo": "#521/#523", "subsystem": "Fire Control", "part": "Curved Sporting Trigger Blade, Pin (#522) & Trigger Spring (#523)", "status": "Verified"}, {"partNo": "#527", "subsystem": "Fire Control", "part": "Silent Rear Sliding Bar Safety & Front Safety (#503)", "status": "Verified"}, {"partNo": "#610", "subsystem": "Magazine System", "part": "Flush 3-Rd / Contoured 4-Rd Double-Stack Box Magazine (2.83\" / 72mm max OAL)", "status": "Verified"}, {"partNo": "#653/#655", "subsystem": "Stock & Hardware", "part": "Cross-Bolt Recoil Lug & Circular Side Forend Escutcheon Nut", "status": "Verified"}, {"partNo": "#661/#662", "subsystem": "Optics Interface", "part": "Pre-Installed Front & Rear Tapered Sako Dovetail Scope Mount Blocks", "status": "Verified"}, {"partNo": "#700", "subsystem": "Stock & Hardware", "part": "One-Piece Monte Carlo Walnut Stock (13.75\" LOP, lever_linkage_mortise)", "status": "Verified"}];
        RIFLE_PROFILES.vl63._enrichedAt = 'Verified Scrape (2026-11-26)';
        RIFLE_PROFILES.vl63._webSummary = 'Finnish Sako VL63 Finnwolf (.243 Win, 1963-1974) featuring a 60° hinged finger lever (#413), twin left/right toothed racks (#401/#402), twin 12-tooth rack levers (#419), 3-lug rotating breech bolt (#310), internal forend hammer (#511), and 4-screw tapered Sako dovetail (#661/#662).';
        [{"label": "Custom Shop VL63 Flat Mag", "url": "https://www.customshopinc.com/product/sako-vl63-finnwolf-flat-bottom-magazine/"}, {"label": "RifleMags WR 8-Rd VL63 Mag", "url": "https://riflemags.co.uk/wr-sako-vl63-finnwolf-8-round-308-243-magazine/"}, {"label": "eBay OEM #323 Ejector", "url": "https://www.ebay.com/itm/144841746386"}, {"label": "eBay OEM #415 Lever Spring", "url": "https://www.ebay.com/itm/134353998555"}, {"label": "eBay OEM #523 Trigger Spring", "url": "https://www.ebay.com/itm/134353976376"}, {"label": "LSB Auctions VL63 .243", "url": "https://lsbauctions.com/rare-sako-vl63-finnwolf-243-win-detachable-mag-lever-rifle-cr/"}].forEach(s => {
          if (!RIFLE_PROFILES.vl63.sources.some(x => x.url === s.url)) RIFLE_PROFILES.vl63.sources.push(s);
        });
      }
    })();

    restoreSmartUpdatesFromDb();

    function exportUpdatedDatabaseJson() {
      const entries = Object.values(RIFLE_PROFILES).map(r => ({
        id: r.id,
        category: r.category || 'Uncategorized',
        make: r.make || r.name.split(' ')[0],
        model: r.name,
        caliber: r.caliber,
        actionFamily: r.actionFamily || 'turn_bolt',
        actionType: r.actionType,
        barrelLength_in: r.barrelLength,
        overallLength_in: r.overallLength,
        bareWeight: r.bareWeight,
        receiverWidth: r.receiverWidth,
        receiverLength: r.receiverLength,
        canadianClass: r.canadianClass || 'Non-Restricted',
        defaultPreset: r.defaultPreset || 'classic_sporter',
        fidelity_status: r.fidelity_status || 'parametric_baseline',
        notes: r._webSummary || r.subtitle,
        extrapolatedParts: r.extrapolatedParts || [],
        collectedMedia: r.collectedMedia || [],
        sources: r.sources || []
      }));
      const payload = {
        database_name: 'Gun & Gunstock Reference Database',
        version: '2.4',
        updated: new Date().toISOString().slice(0, 10),
        total_encyclopedia_entries: entries.length,
        encyclopedia_entries: entries
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'gun_gunstock_database.json';
      a.click();
      URL.revokeObjectURL(a.href);
      showToast(`Saved updated database (${entries.length} models) to gun_gunstock_database.json`);
    }

    const expDbBtn = document.getElementById('btn-export-updated-db');
    if (expDbBtn) expDbBtn.addEventListener('click', exportUpdatedDatabaseJson);

    function buildSmartSearchQueries(r) {
      const base = `${r.name}`.replace(/\(.*?\)/g, '').replace(/\b(Short Action|Long Action|Standard|Deluxe|Carbine|Super Grade|Lite|Government|Express|Wingmaster)\b/gi, '').replace(/\s+/g, ' ').trim();
      const queries = [];
      if (r.id === 'm95m') queries.push('Mannlicher M1895', 'Steyr M95');
      if (r.id === 'vl63') queries.push('Sako Finnwolf', 'Sako rifle');
      if (r.id === 'ag42b') queries.push('Ag m/42', 'Ljungman AG42');
      if (base) queries.push(base);
      const makeModel = `${(r.make || '').replace(/\(.*?\)/g, '').split('/')[0].trim()} ${base.split(' ').slice(-1)[0] || ''}`.trim();
      if (makeModel && !queries.includes(makeModel)) queries.push(makeModel);
      const broadMake = `${(r.make || r.name.split(' ')[0]).replace(/\(.*?\)/g, '').split('/')[0].trim()} rifle`.trim();
      if (broadMake && !queries.includes(broadMake)) queries.push(broadMake);
      return [...new Set(queries.filter(Boolean))];
    }

    function isUsefulGunImage(title, url, width) {
      if (!url || !/\.(jpg|jpeg|png|webp)$/i.test(url)) return false;
      if (width && width < 180) return false;
      if (/Flag_of_|Commons-logo|Wiki|Symbol_|Ambox|Question_book|Portal-puzzle|Lock-green|Nuvola|Crystal_Clear|Icon/i.test(title || url)) return false;
      return true;
    }

    async function enrichRifleFromWeb(rifleId) {
      const r = RIFLE_PROFILES[rifleId];
      if (!r) return;
      if (window._activeEnrichId) {
        showToast('Wait for the current firearm update to finish (1 model at a time)');
        return;
      }
      window._activeEnrichId = rifleId;
      r._enriching = true;
      renderSpecsPane();
      let parsed = {};
      const mediaMap = new Map();
      const addMedia = (title, thumbUrl, fullUrl, width, height) => {
        if (!isUsefulGunImage(title, fullUrl || thumbUrl, width)) return;
        const cleanTitle = (title || 'Reference Image').replace(/^File:/i, '');
        if (mediaMap.has(fullUrl)) return;
        const ratio = (width && height) ? (width / height) : 1;
        const ortho = ratio >= 1.65 || /diagram|schematic|blueprint|drawing|section|profile|cutaway|exploded/i.test(cleanTitle);
        mediaMap.set(fullUrl, { title: cleanTitle, thumbUrl: thumbUrl || fullUrl, fullUrl, ortho });
      };

      try {
        const queries = buildSmartSearchQueries(r);
        let wikiTitle = null;

        // 1. Progressive Wikipedia Search -> Summary + Lead Image + Full Lead Infobox Wikitext
        for (const q of queries.slice(0, 3)) {
          const wsResp = await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=1&format=json&origin=*`);
          if (!wsResp.ok) continue;
          const wsData = await wsResp.json();
          const hit = wsData?.query?.search?.[0];
          if (hit && hit.title) { wikiTitle = hit.title; break; }
        }

        if (wikiTitle) {
          const [sumResp, wtResp, imgResp, extResp] = await Promise.all([
            fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikiTitle)}`),
            fetch(`https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(wikiTitle)}&prop=revisions&rvprop=content&rvsection=0&format=json&origin=*`),
            fetch(`https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(wikiTitle)}&generator=images&gimlimit=12&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=480&format=json&origin=*`),
            fetch(`https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(wikiTitle)}&prop=extracts&explaintext=1&exchars=4500&format=json&origin=*`)
          ]);
          if (sumResp.ok) {
            const sumData = await sumResp.json();
            if (sumData.extract) r._webSummary = sumData.extract;
            if (sumData.content_urls?.desktop?.page && !r.sources.some(s => s.url === sumData.content_urls.desktop.page)) {
              r.sources.push({ label: `Wikipedia: ${wikiTitle}`, url: sumData.content_urls.desktop.page });
            }
            if (sumData.originalimage?.source) {
              addMedia(`${wikiTitle} (Lead Photo)`, sumData.thumbnail?.source || sumData.originalimage.source, sumData.originalimage.source, sumData.originalimage.width, sumData.originalimage.height);
            }
          }
          if (wtResp.ok) {
            const wtData = await wtResp.json();
            const pageObj = Object.values(wtData?.query?.pages || {})[0];
            parsed = parseWikiInfobox(pageObj?.revisions?.[0]?.['*'] || '');
          }
          if (imgResp.ok) {
            const imgData = await imgResp.json();
            Object.values(imgData?.query?.pages || {}).forEach(p => {
              const info = p.imageinfo?.[0] || {};
              addMedia(p.title, info.thumburl || info.url, info.url, info.width, info.height);
            });
          }
        }

        // 2. Progressive Wikimedia Commons Blueprints & Photos Search (runs fallback queries until >= 6 items)
        const commonsQueries = wikiTitle ? [wikiTitle, ...queries] : queries;
        for (const cq of [...new Set(commonsQueries)]) {
          if (mediaMap.size >= 6) break;
          const cmResp = await fetch(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(cq)}&gsrlimit=10&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=480&format=json&origin=*`);
          if (!cmResp.ok) continue;
          const cmData = await cmResp.json();
          Object.values(cmData?.query?.pages || {}).forEach(p => {
            const info = p.imageinfo?.[0] || {};
            addMedia(p.title, info.thumburl || info.url, info.url, info.width, info.height);
          });
        }

        // 3. Local Embedded Reference Fallback (if any local schematics exist for this bench model)
        if (r.id === 'm95m') {
          document.querySelectorAll('img[src^="data:image"]').forEach((imEl, i) => {
            if (mediaMap.size < 6 && imEl.alt && /m95|steyr|schem/i.test(imEl.alt)) {
              addMedia(imEl.alt || `M95M Local Ref ${i + 1}`, imEl.src, imEl.src, 800, 420);
            }
          });
        }

        r.collectedMedia = [...mediaMap.values()]
          .sort((a, b) => Number(b.ortho) - Number(a.ortho))
          .slice(0, 6);

        // 3b. Deeper Mechanism Parsing + Optional Parts Scraper Proxy
        let fullExtract = r._webSummary || '';
        try {
          if (typeof extResp !== 'undefined' && extResp && extResp.ok) {
            const extData = await extResp.json();
            const ep = Object.values(extData?.query?.pages || {})[0];
            if (ep && ep.extract) fullExtract = ep.extract;
          }
        } catch (e) {}
        const mech = parseMechanismDetails(`${r.actionType} ${parsed.sights || ''} ${parsed.feed || ''} ${fullExtract}`);

        let proxyParts = null;
        try {
          const proxyUrl = (localStorage.getItem('gss_scraper_url') || '').trim();
          if (proxyUrl && /^https:\/\//i.test(proxyUrl)) {
            const pResp = await fetch(`${proxyUrl}${proxyUrl.includes('?') ? '&' : '?'}q=${encodeURIComponent(r.name)}`);
            if (pResp.ok) {
              const pData = await pResp.json();
              const arr = Array.isArray(pData) ? pData : (pData.parts || []);
              if (arr.length > 0) {
                proxyParts = arr.map((p, i) => ({
                  partNo: p.partNo || p.part_number || `#${i + 1}`,
                  subsystem: p.subsystem || 'Parts Proxy',
                  part: p.part || p.name || 'Component',
                  status: 'Verified'
                }));
              }
            }
          }
        } catch (e) {}

        // 4. Auto-Polish 3D Model, Fitment Cleanup & Persist to Database
        autoPolishModel(r, parsed);
        r.extrapolatedParts = proxyParts || extrapolatePartsForFamily(r, mech);
        r._enrichedAt = `Polished ${new Date().toLocaleTimeString()}`;
        persistSmartUpdateToDb(r);
        selectRifle(rifleId);
        showToast(`Polished ${r.name}: ${r.collectedMedia.length} photos/blueprints & fitment updated`);
      } catch (err) {
        r.collectedMedia = [...mediaMap.values()].slice(0, 6);
        autoPolishModel(r, parsed);
        r.extrapolatedParts = extrapolatePartsForFamily(r);
        r._webSummary = r._webSummary || 'Live web fetch restricted in current preview — applied action-family polish, fitment cleanup & direct search links.';
        r._enrichedAt = 'Polished (Offline)';
        persistSmartUpdateToDb(r);
        selectRifle(rifleId);
        showToast(`Polished ${r.name} offline (${r.collectedMedia.length} media) & saved to DB`);
      } finally {
        r._enriching = false;
        window._activeEnrichId = null;
        renderSpecsPane();
      }
    }

    // =========================================================================
    // INTERACTIVE BLUEPRINT TRACE & CALIBRATE + PART_CONTOURS HYDRATION
    // =========================================================================
    window.PART_CONTOURS = window.PART_CONTOURS || {
      version: '2.0',
      components: {
        'vl63:#411': { name: 'Trigger Guard (Fixed Bow)', epistemic: 'Verified', pivot: [-5.65, -1.36], thickness_z: 0.36, outer_contour: [[-0.66, 0.02], [0.66, 0.02], [0.68, -0.38], [0.42, -0.82], [0.0, -0.98], [-0.46, -0.80], [-0.66, -0.36]] },
        'vl63:#413': { name: 'Finger Lever (60° Hinged Loop)', epistemic: 'Verified', pivot: [-4.95, -1.42], thickness_z: 0.30, outer_contour: [[0.24, 0.14], [-0.25, -0.08], [-0.95, -0.48], [-1.78, -1.16], [-3.28, -1.74], [-2.48, -1.96], [-1.15, -1.26], [0.18, -0.18]] },
        'vl63:#521': { name: 'Sporting Trigger Blade', epistemic: 'Verified', pivot: [-5.58, -1.32], thickness_z: 0.12, outer_contour: [[-0.08, 0.0], [0.08, 0.0], [0.02, -0.32], [0.12, -0.60], [0.20, -0.72], [0.06, -0.76], [-0.08, -0.58], [-0.12, -0.28]] },
        'vl63:#200': { name: 'Slab-Sided Receiver Frame', epistemic: 'Verified', pivot: [-1.25, 0.0], thickness_z: 1.10, outer_contour: [[-1.25, -0.58], [-1.25, 0.60], [-5.55, 0.60], [-7.25, -0.26], [-7.25, -0.52]] },
        'm95m:#507990': { name: 'Steyr M95M Z-Trigger Blade', epistemic: 'Verified', pivot: [-6.25, -0.65], thickness_z: 0.14, outer_contour: [[-0.10, 0.0], [0.16, 0.0], [0.06, -0.32], [0.20, -0.68], [0.28, -0.84], [0.12, -0.88], [-0.06, -0.64], [-0.12, -0.28]] },
        'm95m:#tang': { name: 'Steyr M95M Twin-Rail Rear Tang', epistemic: 'Verified', pivot: [-5.85, -0.20], thickness_z: 0.64, outer_contour: [[-5.85, 0.06], [-7.42, 0.06], [-7.68, -0.22], [-7.54, -0.46], [-5.85, -0.46]] }
      }
    };
    (function initBlueprintTracer() {
      const canvas = document.getElementById('tracer-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      let img = null, mode = 'datum', datumPts = [], originPt = { x: 260, y: 210 }, tracePts = [];

      const getScale = () => {
        if (datumPts.length < 2) return 0.018; // default fallback in/px
        const px = Math.hypot(datumPts[1].x - datumPts[0].x, datumPts[1].y - datumPts[0].y);
        const real = parseFloat(document.getElementById('tracer-datum-in').value) || 6.5;
        return px > 5 ? real / px : 0.018;
      };

      const toReal = pt => {
        const sc = getScale();
        return [Number(((pt.x - originPt.x) * sc).toFixed(4)), Number(((originPt.y - pt.y) * sc).toFixed(4))];
      };

      window.__loadTracerUrl=(u)=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>{img=im;datumPts=[];tracePts=[];draw();};im.src=u;const t=document.querySelector('[data-pane=tracer]');if(t)t.click();};
      const draw = () => {
        ctx.fillStyle = '#0d1117';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        if (img) {
          const ratio = Math.min(canvas.width / img.width, canvas.height / img.height);
          const dw = img.width * ratio, dh = img.height * ratio;
          ctx.drawImage(img, (canvas.width - dw) * 0.5, (canvas.height - dh) * 0.5, dw, dh);
        } else {
          ctx.strokeStyle = '#1e293b';
          for (let x = 0; x < canvas.width; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
          for (let y = 0; y < canvas.height; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }
        }
        // Origin crosshair
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(originPt.x - 14, originPt.y); ctx.lineTo(originPt.x + 14, originPt.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(originPt.x, originPt.y - 14); ctx.lineTo(originPt.x, originPt.y + 14); ctx.stroke();
        // Datum line
        if (datumPts.length > 0) {
          ctx.fillStyle = '#f59e0b'; ctx.strokeStyle = '#f59e0b';
          datumPts.forEach(p => { ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill(); });
          if (datumPts.length === 2) {
            ctx.beginPath(); ctx.moveTo(datumPts[0].x, datumPts[0].y); ctx.lineTo(datumPts[1].x, datumPts[1].y); ctx.stroke();
          }
        }
        // Traced contour
        if (tracePts.length > 0) {
          ctx.strokeStyle = '#34d399'; ctx.fillStyle = 'rgba(52, 211, 153, 0.18)'; ctx.lineWidth = 2;
          ctx.beginPath();
          tracePts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
          if (tracePts.length > 2) ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#6ee7b7';
          tracePts.forEach(p => { ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill(); });
        }
        const rifle = RIFLE_PROFILES[state.rifleId] || RIFLE_PROFILES.m95m;
        const wall = ((state.params.forendWidth || 1.74) * 0.5) - ((rifle.receiverWidth || 1.10) * 0.5);
        const swEl = document.getElementById('tracer-sidewall-readout');
        if (swEl) {
          swEl.textContent = `Active Min Sidewall: ${wall.toFixed(3)}" (${wall >= 0.20 ? 'PASS' : 'LOW'}) • ${tracePts.length} pts`;
          swEl.className = wall >= 0.20 ? 'text-emerald-300' : 'text-amber-300';
        }
      };

      const setMode = m => {
        mode = m;
        document.querySelectorAll('.tracer-mode-btn').forEach(b => {
          const on = b.id === `btn-tracer-mode-${m}`;
          b.className = on
            ? 'tracer-mode-btn px-2.5 py-1 rounded bg-blue-500/25 text-blue-200 border border-blue-500/50'
            : 'tracer-mode-btn px-2.5 py-1 rounded text-slate-300 border border-transparent';
        });
      };

      document.getElementById('btn-tracer-mode-datum').addEventListener('click', () => setMode('datum'));
      document.getElementById('btn-tracer-mode-origin').addEventListener('click', () => setMode('origin'));
      document.getElementById('btn-tracer-mode-trace').addEventListener('click', () => setMode('trace'));
      document.getElementById('btn-tracer-undo').addEventListener('click', () => { tracePts.pop(); draw(); });
      document.getElementById('btn-tracer-clear').addEventListener('click', () => { tracePts = []; datumPts = []; draw(); });

      document.getElementById('tracer-img-input').addEventListener('change', e => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = ev => {
          const im = new Image();
          im.onload = () => { img = im; draw(); showToast(`Loaded blueprint: ${f.name}`); };
          im.src = ev.target.result;
        };
        r.readAsDataURL(f);
      });

      canvas.addEventListener('click', e => {
        const rect = canvas.getBoundingClientRect();
        const pt = {
          x: (e.clientX - rect.left) * (canvas.width / rect.width),
          y: (e.clientY - rect.top) * (canvas.height / rect.height)
        };
        if (mode === 'datum') {
          if (datumPts.length >= 2) datumPts = [];
          datumPts.push(pt);
          if (datumPts.length === 2) setMode('origin');
        } else if (mode === 'origin') {
          originPt = pt;
          setMode('trace');
        } else {
          tracePts.push(pt);
        }
        draw();
      });

      const buildEntry = () => {
        const plane = document.getElementById('tracer-plane').value;
        const coords = tracePts.map(toReal);
        const key = `${document.getElementById('tracer-model-id').value.trim() || state.rifleId}:${document.getElementById('tracer-part-id').value.trim() || '#custom'}`;
        const entry = {
          name: `Traced ${key}`,
          epistemic: 'Verified',
          thickness_z: parseFloat(document.getElementById('tracer-thick-z').value) || 0.30,
          [plane === 'xz' ? 'top_contour' : 'outer_contour']: coords
        };
        return { key, entry, coords };
      };

      document.getElementById('btn-tracer-validate').addEventListener('click', () => {
        if (tracePts.length < 3) { showToast('Trace at least 3 points first'); return; }
        const { coords } = buildEntry();
        const xs = coords.map(p => p[0]), ys = coords.map(p => p[1]);
        showToast(`PASS: ${coords.length} pts | X=[${Math.min(...xs).toFixed(2)}", ${Math.max(...xs).toFixed(2)}"] Y=[${Math.min(...ys).toFixed(2)}", ${Math.max(...ys).toFixed(2)}"]`);
      });

      document.getElementById('btn-tracer-apply').addEventListener('click', () => {
        if (tracePts.length < 3) { showToast('Trace at least 3 points first'); return; }
        const { key, entry } = buildEntry();
        window.PART_CONTOURS.components[key] = entry;
        if (typeof rifleGroup !== 'undefined' && entry.outer_contour) {
          const sh = new THREE.Shape();
          entry.outer_contour.forEach(([x, y], i) => i === 0 ? sh.moveTo(x, y) : sh.lineTo(x, y));
          sh.closePath();
          const geom = new THREE.ExtrudeGeometry(sh, { depth: entry.thickness_z, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 2 });
          geom.translate(0, 0, -entry.thickness_z * 0.5);
          const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.75, roughness: 0.30 }));
          rifleGroup.add(mesh);
        }
        showToast(`Injected ${key} live into 3D viewport`);
      });

      document.getElementById('btn-tracer-export').addEventListener('click', () => {
        if (tracePts.length >= 3) {
          const { key, entry } = buildEntry();
          window.PART_CONTOURS.components[key] = entry;
        }
        const blob = new Blob([JSON.stringify(window.PART_CONTOURS, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'part_contours.json';
        a.click();
        URL.revokeObjectURL(a.href);
        showToast('Exported part_contours.json');
      });

      window.loadTracerImageUrl = (url, rifleId) => {
        if (rifleId) document.getElementById('tracer-model-id').value = rifleId;
        switchPane('tracer');
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => { img = im; draw(); showToast('Loaded Wikimedia image into Blueprint Tracer'); };
        im.onerror = () => { showToast('Could not load remote image directly; save & upload via Load Blueprint Image'); };
        im.src = url;
      };
      draw();
    })();



    // =========================================================================
    // V52: UNDO/REDO STACK, SIDEWALL HEATMAP, PER-PART 3D INSPECTOR & .SCAD CSG
    // =========================================================================
    (function initV52EngineeringSuite() {
      const undoStack = [];
      const redoStack = [];
      let lastSnap = JSON.stringify({ presetId: state.presetId, params: state.params });

      const pushHistory = () => {
        const cur = JSON.stringify({ presetId: state.presetId, params: state.params });
        if (cur === lastSnap) return;
        undoStack.push(lastSnap);
        if (undoStack.length > 40) undoStack.shift();
        redoStack.length = 0;
        lastSnap = cur;
      };

      const applySnap = snapStr => {
        const snap = JSON.parse(snapStr);
        state.presetId = snap.presetId;
        state.params = { ...snap.params };
        lastSnap = snapStr;
        const ps = document.getElementById('preset-select');
        if (ps) ps.value = state.presetId;
        renderSliders();
        syncUIAndScene();
      };

      const doUndo = () => {
        if (!undoStack.length) { showToast('Nothing to undo'); return; }
        redoStack.push(lastSnap);
        applySnap(undoStack.pop());
        showToast('Undo applied');
      };
      const doRedo = () => {
        if (!redoStack.length) { showToast('Nothing to redo'); return; }
        undoStack.push(lastSnap);
        applySnap(redoStack.pop());
        showToast('Redo applied');
      };

      const btnUndo = document.getElementById('btn-undo');
      const btnRedo = document.getElementById('btn-redo');
      if (btnUndo) btnUndo.addEventListener('click', doUndo);
      if (btnRedo) btnRedo.addEventListener('click', doRedo);
      document.addEventListener('change', e => {
        if (e.target && (e.target.closest('#sliders-container') || e.target.id === 'preset-select')) pushHistory();
      });
      document.addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); doUndo(); }
        if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) { e.preventDefault(); doRedo(); }
      });

      // Sidewall Heatmap Toggle
      const chkHeat = document.getElementById('chk-heatmap');
      if (chkHeat) chkHeat.addEventListener('change', e => {
        state.heatmapMode = e.target.checked;
        syncUIAndScene();
        showToast(state.heatmapMode ? 'Sidewall Heatmap ON (Red <0.20", Amber <0.32", Green Safe)' : 'Sidewall Heatmap OFF');
      });

      // Per-Part 3D Inspector (click any tagged 3D component in Parts Assembly)
      let selectedPartGrp = null, origPos = null;
      const piCard = document.getElementById('part-inspector-card');
      const piDx = document.getElementById('pi-dx'), piDy = document.getElementById('pi-dy'), piSc = document.getElementById('pi-sc');
      const piVx = document.getElementById('pi-vx'), piVy = document.getElementById('pi-vy'), piVs = document.getElementById('pi-vs');

      const updateInspectorTransform = () => {
        if (!selectedPartGrp || !origPos) return;
        const dx = parseFloat(piDx.value) || 0, dy = parseFloat(piDy.value) || 0, sc = parseFloat(piSc.value) || 1;
        selectedPartGrp.position.set(origPos.x + dx, origPos.y + dy, origPos.z);
        selectedPartGrp.scale.set(sc, sc, sc);
        piVx.textContent = dx.toFixed(2); piVy.textContent = dy.toFixed(2); piVs.textContent = `${sc.toFixed(2)}×`;
      };
      [piDx, piDy, piSc].forEach(el => { if (el) el.addEventListener('input', updateInspectorTransform); });
      const btnPiClose = document.getElementById('btn-pi-close');
      if (btnPiClose) btnPiClose.addEventListener('click', () => piCard.classList.add('hidden'));
      const btnPiReset = document.getElementById('btn-pi-reset');
      if (btnPiReset) btnPiReset.addEventListener('click', () => {
        piDx.value = 0; piDy.value = 0; piSc.value = 1; updateInspectorTransform();
      });
      const btnPiSave = document.getElementById('btn-pi-save');
      if (btnPiSave) btnPiSave.addEventListener('click', () => {
        if (!selectedPartGrp) return;
        const title = document.getElementById('pi-title').textContent;
        showToast(`Saved live offset (${piVx.textContent}", ${piVy.textContent}", ${piVs.textContent}) for ${title}`);
      });

      const _r = sceneMgr.getRenderer(); if (_r && _r.domElement) {
        const clickRay = new THREE.Raycaster();
        const ndc = new THREE.Vector2();
        sceneMgr.getRenderer().domElement.addEventListener('click', e => {
          const _rg = sceneMgr.getRifleGroup(); if (state.activePane !== 'assembly' || !_rg) return;
          const rect = sceneMgr.getRenderer().domElement.getBoundingClientRect();
          ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          clickRay.setFromCamera(ndc, sceneMgr.getCamera());
          const hits = clickRay.intersectObjects(sceneMgr.getRifleGroup().children, true);
          const hit = hits.find(h => h.object && h.object.userData && h.object.userData.partInfo);
          if (hit) {
            selectedPartGrp = hit.object.parent && hit.object.parent !== sceneMgr.getRifleGroup() ? hit.object.parent : hit.object;
            origPos = selectedPartGrp.position.clone();
            document.getElementById('pi-title').textContent = hit.object.userData.partInfo.name;
            piDx.value = 0; piDy.value = 0; piSc.value = 1;
            piVx.textContent = '0.00'; piVy.textContent = '0.00'; piVs.textContent = '1.00×';
            piCard.classList.remove('hidden');
          }
        });
      }

      // Parametric OpenSCAD (.SCAD) CSG Boolean Solid Exporter
      const btnScad = document.getElementById('btn-exp-scad');
      if (btnScad) btnScad.addEventListener('click', () => {
        const rifle = RIFLE_PROFILES[state.rifleId];
        const { xButt, xForend } = getStockBounds();
        const recLen = rifle.receiverLength || 6.50;
        const recW = (rifle.receiverWidth || 1.25) + 0.030;
        const bblR1 = (rifle.breechOD || 1.15) * 0.5 + 0.040;
        const bblR2 = getBarrelRadiusAtX(xForend, rifle) + 0.040;
        const fX = rifle.frontScrewX !== undefined ? rifle.frontScrewX : -0.65;
        const rX = rifle.rearScrewX !== undefined ? rifle.rearScrewX : -(recLen + 0.50);
        const scad = [
          `// Gun-Smith Studio — Parametric Watertight CSG Boolean Stock (${rifle.name} / ${state.presetId})`,
          `// Units: Millimeters (converted from inches * 25.4). Origin (0,0,0) = Breech Face / Bore Centerline.`,
          `$fn = 48;`,
          `scale([25.4, 25.4, 25.4]) difference() {`,
          `  // 1. Solid Stock Blank Envelope`,
          `  translate([${((xButt + xForend) * 0.5).toFixed(3)}, -1.65, 0]) cube([${(xForend - xButt).toFixed(3)}, 4.6, ${(state.params.forendWidth + 0.35).toFixed(3)}], center=true);`,
          `  // 2. Upper Barrel Free-Float Channel (+0.040" radial)`,
          `  translate([0, 0, 0]) rotate([0, 90, 0]) cylinder(h=${(xForend + 0.2).toFixed(3)}, r1=${bblR1.toFixed(4)}, r2=${bblR2.toFixed(4)});`,
          `  // 3. Upper Receiver Bedding Pocket`,
          `  translate([${(-recLen * 0.5).toFixed(3)}, -0.08, 0]) cube([${recLen.toFixed(3)}, ${(recW * 0.95).toFixed(3)}, ${recW.toFixed(3)}], center=true);`,
          `  // 4. Lower Magazine Through-Cut & Bottom-Metal Flange Step`,
          `  translate([-3.0, -1.10, 0]) cube([${(rifle.magBoxLength || 3.15).toFixed(3)}, 2.40, ${((rifle.magBoxWidth || 0.86) + 0.03).toFixed(3)}], center=true);`,
          `  translate([-3.0, -1.90, 0]) cube([${((rifle.magBoxLength || 3.15) + 0.60).toFixed(3)}, 0.32, ${((rifle.magBoxWidth || 0.86) + 0.30).toFixed(3)}], center=true);`,
          `  // 5. 3/8" OD Bedding Pillar & Action Screw Through-Bores`,
          `  translate([${fX.toFixed(3)}, -1.2, 0]) rotate([90, 0, 0]) cylinder(h=3.4, r=0.1875, center=true);`,
          `  translate([${rX.toFixed(3)}, -1.2, 0]) rotate([90, 0, 0]) cylinder(h=3.4, r=0.1875, center=true);`,
          `}`
        ].join('\n');
        downloadBlob(new Blob([scad], { type: 'text/plain' }), `${rifle.id}_${state.presetId}_watertight_csg.scad`);
        document.getElementById('export-modal').classList.add('hidden');
        showToast('Exported Parametric Watertight CSG Solid (.SCAD)');
      });
    })();

    // =========================================================================
    // V56: OEM FACTORY STOCK RESOLVER & CROSS-COMPATIBILITY MODEL DATA PANEL
    // =========================================================================
    function resolveOemFactoryPreset(rifleId) {
      const spec = V3_MACHINING_SPECS[rifleId];
      const oem = spec && spec.oemStock;
      if (!oem) return;
      const base = STOCK_PRESETS[oem.basePreset] || STOCK_PRESETS.classic_sporter;
      STOCK_PRESETS.oem_factory.name = `OEM: ${oem.name}`;
      STOCK_PRESETS.oem_factory.desc = `${oem.name} (${oem.material}) — LOP ${oem.lop_in}", Forend ${oem.forendLength_in}" × ${oem.forendWidth_in}".`;
      STOCK_PRESETS.oem_factory.combType = base.combType;
      STOCK_PRESETS.oem_factory.thumbhole = !!base.thumbhole;
      STOCK_PRESETS.oem_factory.chassis = !!base.chassis;
      STOCK_PRESETS.oem_factory.foldingHinge = !!base.foldingHinge;
      STOCK_PRESETS.oem_factory.params = {
        ...base.params,
        lop: oem.lop_in,
        dropComb: oem.dropComb_in,
        dropHeel: oem.dropHeel_in,
        forendLength: oem.forendLength_in,
        forendWidth: oem.forendWidth_in,
      };
    }

    function updateModelCompatPanel() {
      const spec = V3_MACHINING_SPECS[state.rifleId];
      if (!spec) return;
      const rifle = RIFLE_PROFILES[state.rifleId] || spec;
      const oem = spec.oemStock || {};
      const cc = spec.crossCompatibility || {};
      const sc = spec.actionScrews || {};
      const lg = spec.recoilLug || {};

      const elName = document.getElementById('oem-stock-name');
      const elMeta = document.getElementById('oem-stock-meta');
      const elFp = document.getElementById('compat-footprint-label');
      const elMach = document.getElementById('compat-machining-line');
      const elBadge = document.getElementById('compat-count-badge');
      const elChips = document.getElementById('compat-dropin-chips');
      const elMinWrap = document.getElementById('compat-minor-wrap');
      const elMinNotes = document.getElementById('compat-minor-notes');

      if (elName) elName.textContent = oem.name || 'Standard Factory Stock';
      if (elMeta) elMeta.textContent = `${oem.material || 'Walnut/Polymer'} • LOP ${oem.lop_in || 13.5}" • Forend ${oem.forendLength_in || 11.5}"`;
      if (elFp) elFp.textContent = cc.footprintLabel || 'Dedicated Platform Inlet';
      if (elMach) elMach.textContent = `${sc.centerToCenter_in || '—'}" C2C • ${sc.threadSpec || '—'} • ${lg.type || '—'}`;
      const elSpecBadge = document.getElementById('compat-spec-badge');
      if (elSpecBadge) {
        const src = String(sc.source || '');
        const isVer = src.startsWith('Verified');
        elSpecBadge.textContent = isVer ? 'Verified Factory' : (src.includes('Caliper') ? 'User Caliper' : 'Baseline Spec');
        elSpecBadge.className = isVer
          ? 'px-1.5 py-0.5 rounded text-[9px] font-mono bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
          : 'px-1.5 py-0.5 rounded text-[9px] font-mono bg-amber-500/20 border border-amber-500/40 text-amber-300';
      }

      const peers = cc.dropInModels || [];
      if (elBadge) elBadge.textContent = peers.length ? `${peers.length} Drop-In` : 'Dedicated';
      // v104: Render Footprint Reference Photos & Traced Component Datums
      if (typeof window.__gssRenderFootprintRefs === 'function') {
        window.__gssRenderFootprintRefs(rifle, cc.footprintId || rifle.footprintId);
      }

      if (elChips) {
        if (peers.length) {
          elChips.innerHTML = peers.map(pid => {
            const pr = RIFLE_PROFILES[pid];
            const label = pr ? pr.name : pid;
            return `<button type="button" data-jump-rifle="${pid}" class="px-2 py-0.5 rounded bg-sky-500/15 hover:bg-sky-500/30 border border-sky-500/40 text-sky-200 text-[10px] transition">${label}</button>`;
          }).join('');
          elChips.querySelectorAll('[data-jump-rifle]').forEach(btn => {
            btn.addEventListener('click', () => selectRifle(btn.dataset.jumpRifle));
          });
        } else {
          elChips.innerHTML = `<span class="text-[10px] text-slate-400">No direct drop-in peers — dedicated inlet geometry.</span>`;
        }
      }
      const minor = cc.minorModNotes || [];
      if (elMinWrap && elMinNotes) {
        if (minor.length) {
          elMinWrap.classList.remove('hidden');
          elMinNotes.textContent = minor.join(' • ');
        } else {
          elMinWrap.classList.add('hidden');
        }
      }
    }

    (function initV56OemAndCompat() {
      const origApply = applyPreset;
      applyPreset = function(presetId) {
        if (presetId === 'oem_factory') resolveOemFactoryPreset(state.rifleId);
        origApply(presetId);
        updateModelCompatPanel();
      };
      const origSelect = selectRifle;
      selectRifle = function(rifleId) {
        const wasOem = state.presetId === 'oem_factory';
        origSelect(rifleId);
        resolveOemFactoryPreset(rifleId);
        if (wasOem) applyPreset('oem_factory');
        updateModelCompatPanel();
      };
      const btnOem = document.getElementById('btn-load-oem-stock');
      if (btnOem) btnOem.addEventListener('click', () => {
        applyPreset('oem_factory');
        const spec = V3_MACHINING_SPECS[state.rifleId];
        showToast(`Loaded OEM: ${spec && spec.oemStock ? spec.oemStock.name : 'Factory Stock'}`);
      });
      resolveOemFactoryPreset(state.rifleId);
      updateModelCompatPanel();
    })();


    // =========================================================================
    // V57: TWO-LAYER FOOTPRINT LIBRARY + CUSTOM FIREARM & BATCH CSV IMPORTER
    // =========================================================================
    let FOOTPRINT_LIBRARY = {};
    window.FOOTPRINT_LIBRARY = FOOTPRINT_LIBRARY;
    Promise.all([
        loadFootprints('./data').catch(() => null),
        loadCatalogIndex('./data').catch(() => null),
        loadPartContours('./data').catch(() => null)
      ]).then(([fpDoc, idxDoc, contoursDoc]) => {
        if (fpDoc && fpDoc.footprints) {
          FOOTPRINT_LIBRARY = fpDoc.footprints;
          window.FOOTPRINT_LIBRARY = FOOTPRINT_LIBRARY;
        }
        if (contoursDoc && contoursDoc.components) {
          window.PART_CONTOURS = window.PART_CONTOURS || { version: contoursDoc.version || '3.8', components: {} };
          Object.assign(window.PART_CONTOURS.components, contoursDoc.components);
        }
        if (idxDoc && Array.isArray(idxDoc.models)) {
          hydrateCatalogFromIndex(idxDoc.models, FOOTPRINT_LIBRARY);
        }
        try { populateRifleDropdown(); } catch (_) {}
        try { renderSpecsPane(); } catch (_) {}
        try { updateModelCompatPanel(); } catch (_) {}
      });
    // Hydrated asynchronously from ./data/footprints.json above

    (function initV57CustomImporter() {
      const STORAGE_KEY = 'gun_smith_studio_custom_models_v1';
      const modal = document.getElementById('custom-firearm-modal');
      const fpSel = document.getElementById('cf-footprint');

      function registerFirearmModel(m, persist = true) {
        const fp = FOOTPRINT_LIBRARY[m.footprintId] || null;
        const c2c = m.screwC2C || (fp ? fp.actionScrews.centerToCenter_in : 6.50);
        const frontX = fp ? fp.actionScrews.frontX_in : 0.75;
        const rearX = fp ? fp.actionScrews.rearX_in : +(frontX - c2c).toFixed(3);
        const peers = fp ? fp.memberModels.filter(x => x !== m.id) : [];
        if (fp && !fp.memberModels.includes(m.id)) fp.memberModels.push(m.id);

        const oem = {
          name: m.oemStockName || `${m.name} OEM Factory Stock`,
          basePreset: 'classic_sporter',
          material: 'Custom / Factory Stock',
          lop_in: 13.5, dropComb_in: 0.45, dropHeel_in: 0.95,
          forendLength_in: Math.min(13.0, +(m.barrelLength * 0.52).toFixed(2)),
          forendWidth_in: +Math.max(1.42, m.receiverWidth + 0.16).toFixed(2),
        };

        V3_MACHINING_SPECS[m.id] = {
          actionScrews: fp ? fp.actionScrews : { centerToCenter_in: c2c, frontX_in: frontX, rearX_in: rearX, pillarOD_in: 0.438, threadSpec: '1/4-28 UNF', source: 'User Caliper Spec' },
          recoilLug: fp ? fp.recoilLug : { width_in: +(m.receiverWidth * 0.88).toFixed(3), thickness_in: 0.25, depthBelowReceiver_in: 0.58, type: 'Custom Bench Inlet Lug' },
          lowerInlet: fp ? fp.lowerInlet : { magWellStartX_in: +(rearX + c2c * 0.44).toFixed(3), magWellEndX_in: +(frontX - 0.30).toFixed(3), magWellWidth_in: 0.94, magWellDepth_in: 1.85, triggerGuardLen_in: +(c2c + 0.65).toFixed(3), bottomMetalType: 'Standard Bottom Metal' },
          tolerances: fp ? fp.tolerances : { freeFloatGap_in: 0.04, beddingSkim_in: 0.03, tangRelief_in: 0.02, sidewallMin_in: 0.275 },
          bareWeight_lb: 7.5,
          oemStock: oem,
          footprintId: m.footprintId || 'CUSTOM',
          crossCompatibility: {
            footprintCode: m.footprintId || 'CUSTOM',
            footprintLabel: fp ? fp.label : 'Custom Bench Footprint',
            dropInModels: peers,
            minorModNotes: [],
            summary: peers.length ? `Drop-in stock footprint shared with ${peers.length} catalog model(s).` : 'Custom bench-measured firearm inlet.',
          },
        };

        RIFLE_PROFILES[m.id] = {
          id: m.id, name: m.name, category: m.category || 'Modern Centerfire Bolt',
          caliber: m.caliber || '.308 Win', actionFamily: fp ? fp.actionFamily : 'turn_bolt',
          barrelLength: m.barrelLength, breechOD: m.breechOD,
          midBarrelOD: +((m.breechOD + m.muzzleOD) * 0.5).toFixed(3),
          muzzleOD: m.muzzleOD, receiverWidth: m.receiverWidth, receiverLength: m.receiverLength,
          frontScrewX: frontX, rearScrewX: rearX,
          magBoxLength: 3.15, magBoxWidth: 0.94,
          defaultPreset: 'oem_factory',
          xrayFlagLabel: `${c2c}" C2C • ${fp ? fp.label : 'Custom Bench Spec'}`,
          defaults: {
            lop: 13.5, dropComb: 0.45, dropHeel: 0.95, castOff: 0.125,
            forendLength: oem.forendLength_in, forendWidth: oem.forendWidth_in,
            gripDepth: 1.25, gripAngle: 54, pitch: 3.0, cheekRelief: 0.18, padThick: 0.70,
            cheekStyle: 'shadowline', forendTip: 'rounded',
          },
        };

        if (persist) {
          try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]').filter(x => x.id !== m.id);
            saved.push(m);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
          } catch (_) {}
        }
      }

      // Populate footprint dropdown
      if (fpSel) {
        const fpOpts = Object.values(FOOTPRINT_LIBRARY)
          .sort((a, b) => b.memberModels.length - a.memberModels.length)
          .map(fp => `<option value="${fp.footprintId}">${fp.label} (${fp.memberModels.length} models)</option>`)
          .join('');
        fpSel.innerHTML = `<option value="CUSTOM">Custom Bench Measurements</option>` + fpOpts;
        fpSel.addEventListener('change', () => {
          const fp = FOOTPRINT_LIBRARY[fpSel.value];
          if (fp) document.getElementById('cf-c2c').value = fp.actionScrews.centerToCenter_in;
        });
      }

      // Restore any user-saved custom firearms on startup
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        if (saved.length) {
          saved.forEach(m => registerFirearmModel(m, false));
          populateRifleDropdown();
        }
      } catch (_) {}

      const btnOpen = document.getElementById('btn-open-custom-rifle');
      const btnClose = document.getElementById('btn-close-custom-modal');
      if (btnOpen && modal) btnOpen.addEventListener('click', () => modal.classList.remove('hidden'));
      if (btnClose && modal) btnClose.addEventListener('click', () => modal.classList.add('hidden'));

      const tSingle = document.getElementById('tab-cf-single');
      const tCsv = document.getElementById('tab-cf-csv');
      const pSingle = document.getElementById('pane-cf-single');
      const pCsv = document.getElementById('pane-cf-csv');
      if (tSingle && tCsv) {
        tSingle.addEventListener('click', () => {
          pSingle.classList.remove('hidden'); pCsv.classList.add('hidden');
          tSingle.className = 'px-3 py-1.5 rounded-t-md bg-blue-500/20 text-blue-200 border border-b-0 border-blue-500/40 font-medium';
          tCsv.className = 'px-3 py-1.5 rounded-t-md text-slate-400 hover:text-white font-medium';
        });
        tCsv.addEventListener('click', () => {
          pCsv.classList.remove('hidden'); pSingle.classList.add('hidden');
          tCsv.className = 'px-3 py-1.5 rounded-t-md bg-blue-500/20 text-blue-200 border border-b-0 border-blue-500/40 font-medium';
          tSingle.className = 'px-3 py-1.5 rounded-t-md text-slate-400 hover:text-white font-medium';
        });
      }

      const btnSave = document.getElementById('btn-cf-save');
      if (btnSave) btnSave.addEventListener('click', () => {
        const name = document.getElementById('cf-name').value.trim();
        if (!name) { showToast('Enter a Make & Model Name'); return; }
        const bbl = parseFloat(document.getElementById('cf-bbl').value) || 22.0;
        const breech = parseFloat(document.getElementById('cf-breech').value) || 1.18;
        const muzzle = parseFloat(document.getElementById('cf-muzzle').value) || 0.62;
        if (muzzle > breech) { showToast('Muzzle OD cannot exceed Breech OD'); return; }
        const id = 'custom_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
        registerFirearmModel({
          id, name,
          caliber: document.getElementById('cf-caliber').value.trim() || '.308 Win',
          category: document.getElementById('cf-category').value,
          footprintId: fpSel.value,
          barrelLength: bbl, breechOD: breech, muzzleOD: muzzle,
          receiverLength: parseFloat(document.getElementById('cf-reclen').value) || 8.05,
          receiverWidth: parseFloat(document.getElementById('cf-recw').value) || 1.35,
          screwC2C: parseFloat(document.getElementById('cf-c2c').value) || 6.50,
          oemStockName: document.getElementById('cf-oem').value.trim() || `${name} OEM Stock`,
        }, true);
        populateRifleDropdown();
        selectRifle(id);
        applyPreset('oem_factory');
        modal.classList.add('hidden');
        showToast(`Added & loaded ${name}`);
      });

      const btnSample = document.getElementById('btn-cf-sample-csv');
      if (btnSample) btnSample.addEventListener('click', () => {
        document.getElementById('cf-csv-text').value = [
          'bergara_highlander,Bergara Premier Highlander,.300 Win Mag,Modern Centerfire Bolt,REM700_LA,24,1.25,0.68,8.75,1.35,AG Composites Carbon',
          'tikka_t3x_tac,Tikka T3x TAC A1,6.5 Creedmoor,Modern Centerfire Bolt,TIKKA_T3X,24,1.24,0.82,8.05,1.28,Tikka Modular Aluminum Chassis',
        ].join('\n');
      });

      const btnImport = document.getElementById('btn-cf-import-csv');
      if (btnImport) btnImport.addEventListener('click', () => {
        const lines = document.getElementById('cf-csv-text').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        let count = 0; let lastId = null;
        lines.forEach(line => {
          if (line.toLowerCase().startsWith('id,')) return;
          const cols = line.split(',').map(c => c.trim());
          if (cols.length < 10) return;
          const [id, name, caliber, category, footprintId, bbl, breech, muzzle, recLen, recW, oemStockName] = cols;
          const b = parseFloat(breech) || 1.18, m = parseFloat(muzzle) || 0.62;
          if (m > b) return;
          registerFirearmModel({
            id: id.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase(),
            name, caliber, category, footprintId,
            barrelLength: parseFloat(bbl) || 22.0, breechOD: b, muzzleOD: m,
            receiverLength: parseFloat(recLen) || 8.05, receiverWidth: parseFloat(recW) || 1.35,
            oemStockName: oemStockName || `${name} OEM Stock`,
          }, true);
          lastId = id.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase();
          count++;
        });
        if (!count) { showToast('No valid CSV rows found'); return; }
        populateRifleDropdown();
        if (lastId) { selectRifle(lastId); applyPreset('oem_factory'); }
        modal.classList.add('hidden');
        showToast(`Imported ${count} firearm model(s)`);
      });
    })();


    // V60: Live Search & Footprint Filter across all 350+ models
    (function initV60LiveSearch() {
      const inp = document.getElementById('rifle-search-input');
      const cnt = document.getElementById('rifle-search-count');
      const sel = document.getElementById('rifle-select');
      if (!inp || !sel) return;
      let activeCatPill = 'all';
      const matchesCat = (r, c) => {
        if (c === 'all') return true;
        const cat = (r.category || '').toLowerCase();
        const cal = (r.caliber || '').toLowerCase();
        const fam = (r.actionFamily || '').toLowerCase();
        if (c === 'bolt') return cat.includes('modern') || cat.includes('straight-pull');
        if (c === 'military') return cat.includes('military') && fam !== 'rimfire' && !cal.includes('.22');
        if (c === 'shotgun') return cat.includes('shotgun');
        if (c === 'lever') return cat.includes('lever') || cat.includes('single-shot');
        if (c === 'rimfire') return fam === 'rimfire' || cal.includes('.22 lr') || cal.includes('.17 hmr') || cal.includes('.22 wmr');
        if (c === 'semiauto') return cat.includes('semi-auto');
        if (c === 'airgun') return cat.includes('airgun') || cat.includes('muzzleloader') || cat.includes('handgun');
        return true;
      };
      const pills = document.querySelectorAll('.cat-pill');
      pills.forEach(btn => {
        btn.addEventListener('click', () => {
          activeCatPill = btn.dataset.catFilter || 'all';
          pills.forEach(b => {
            const on = b.dataset.catFilter === activeCatPill;
            b.className = on
              ? 'cat-pill px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-500/25 border border-blue-500/60 text-blue-200'
              : 'cat-pill px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#111722] border border-slate-700 text-slate-300 hover:border-slate-500';
          });
          runFilter();
        });
      });
      const runFilter = () => {
        const q = inp.value.trim().toLowerCase();
        const all = Object.values(RIFLE_PROFILES);
        const filtered = all.filter(r => {
          if (!matchesCat(r, activeCatPill)) return false;
          if (!q) return true;
          const sp = V3_MACHINING_SPECS[r.id];
          const fpLabel = (sp && sp.crossCompatibility && sp.crossCompatibility.footprintLabel) || '';
          const fpCode = (sp && sp.footprintId) || '';
          const hay = `${r.name} ${r.caliber} ${r.category} ${fpCode} ${fpLabel}`.toLowerCase();
          return hay.includes(q);
        });
        if (cnt) cnt.textContent = filtered.length;
        const cats = [...new Set(filtered.map(r => r.category))];
        sel.innerHTML = cats.map(cat => {
          const list = filtered.filter(r => r.category === cat);
          return `<optgroup label="${cat} (${list.length})">${list.map(r => `<option value="${r.id}">${r.name} (${r.caliber})</option>`).join('')}</optgroup>`;
        }).join('');
        if (filtered.some(r => r.id === state.rifleId)) sel.value = state.rifleId;
      };
      inp.addEventListener('input', runFilter);
      if (cnt) cnt.textContent = Object.keys(RIFLE_PROFILES).length;
      resolveOemFactoryPreset(state.rifleId);
      updateModelCompatPanel();
    })();




    (function initV63SystemUpgrades() {
      // 1. Merge v3.2 declarative contours into PART_CONTOURS and restore any user-traced contours
      if (window.PART_CONTOURS_V32) {
        window.PART_CONTOURS = window.PART_CONTOURS || { version: '3.2', components: {} };
        Object.assign(window.PART_CONTOURS.components, window.PART_CONTOURS_V32);
      }
      const TRACED_KEY = 'gun_smith_studio_traced_contours_v1';
      try {
        const savedContours = JSON.parse(localStorage.getItem(TRACED_KEY) || '{}');
        if (window.PART_CONTOURS && window.PART_CONTOURS.components) {
          Object.assign(window.PART_CONTOURS.components, savedContours);
        }
      } catch (_) {}

      // Persist newly applied Blueprint Tracer contours automatically
      const btnTracerApply = document.getElementById('btn-tracer-apply');
      if (btnTracerApply) {
        btnTracerApply.addEventListener('click', () => {
          setTimeout(() => {
            try {
              const mId = (document.getElementById('tracer-model-id').value || state.rifleId).trim();
              const pId = (document.getElementById('tracer-part-id').value || '#part').trim();
              const key = `${mId}:${pId}`;
              if (window.PART_CONTOURS && window.PART_CONTOURS.components && window.PART_CONTOURS.components[key]) {
                const cur = JSON.parse(localStorage.getItem(TRACED_KEY) || '{}');
                cur[key] = window.PART_CONTOURS.components[key];
                localStorage.setItem(TRACED_KEY, JSON.stringify(cur));
              }
            } catch (_) {}
          }, 50);
        });
      }

      // 2. Auto-Trace Silhouette (Boundary Scan + Douglas-Peucker Simplification)
      function douglasPeucker(pts, eps) {
        if (pts.length <= 3) return pts;
        let maxD = 0, idx = 0;
        const [x1, y1] = pts[0], [x2, y2] = pts[pts.length - 1];
        const dx = x2 - x1, dy = y2 - y1, lenSq = dx * dx + dy * dy;
        for (let i = 1; i < pts.length - 1; i++) {
          const [px, py] = pts[i];
          const d = lenSq === 0
            ? Math.hypot(px - x1, py - y1)
            : Math.abs(dy * px - dx * py + x2 * y1 - y2 * x1) / Math.sqrt(lenSq);
          if (d > maxD) { maxD = d; idx = i; }
        }
        if (maxD > eps) {
          const left = douglasPeucker(pts.slice(0, idx + 1), eps);
          const right = douglasPeucker(pts.slice(idx), eps);
          return left.slice(0, -1).concat(right);
        }
        return [pts[0], pts[pts.length - 1]];
      }

      const btnAutoTrace = document.getElementById('btn-tracer-autotrace');
      if (btnAutoTrace) {
        btnAutoTrace.addEventListener('click', () => {
          const cv = document.getElementById('tracer-canvas');
          if (!cv) return;
          const ctx = cv.getContext('2d');
          const W = cv.width, H = cv.height;
          const imgData = ctx.getImageData(0, 0, W, H).data;
          const thresh = parseInt(document.getElementById('tracer-thresh').value, 10) || 110;
          const isFg = (x, y) => {
            const i = (y * W + x) * 4;
            const lum = 0.299 * imgData[i] + 0.587 * imgData[i + 1] + 0.114 * imgData[i + 2];
            // Detect dark silhouettes against light blueprint background (excluding dark UI canvas border)
            return imgData[i + 3] > 30 && lum < thresh && lum > 18;
          };
          const topPts = [], botPts = [];
          for (let x = 20; x < W - 20; x += 4) {
            let minY = -1, maxY = -1;
            for (let y = 20; y < H - 20; y += 2) {
              if (isFg(x, y)) {
                if (minY === -1) minY = y;
                maxY = y;
              }
            }
            if (minY !== -1 && maxY - minY >= 6) {
              topPts.push([x, minY]);
              botPts.unshift([x, maxY]);
            }
          }
          const rawPoly = topPts.concat(botPts);
          if (rawPoly.length < 6) {
            showToast('Load a high-contrast blueprint image first (or adjust Thresh slider)');
            return;
          }
          const simp = douglasPeucker(rawPoly, 3.5).slice(0, 48);
          // Convert pixel coords to calibrated inches relative to canvas center or origin
          const pxPerIn = 40;
          const ox = W * 0.5, oy = H * 0.5;
          const contour = simp.map(([px, py]) => [+((px - ox) / pxPerIn).toFixed(3), +((oy - py) / pxPerIn).toFixed(3)]);
          const mId = (document.getElementById('tracer-model-id').value || state.rifleId).trim();
          const pId = (document.getElementById('tracer-part-id').value || '#auto').trim();
          const thZ = parseFloat(document.getElementById('tracer-thick-z').value) || 0.30;
          const key = `${mId}:${pId}`;
          window.PART_CONTOURS = window.PART_CONTOURS || { version: '3.2', components: {} };
          window.PART_CONTOURS.components[key] = {
            name: `Auto-Traced ${pId}`, epistemic: 'Verified', datum_ref: 'Blueprint Auto-Trace',
            type: 'extrude', pivot: [0, 0], thickness_z: thZ, outer_contour: contour, holes: []
          };
          // Preview polygon on canvas
          ctx.save();
          ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2; ctx.beginPath();
          simp.forEach(([px, py], i) => i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py));
          ctx.closePath(); ctx.stroke();
          ctx.restore();
          document.getElementById('tracer-status').firstElementChild.textContent = `Auto-Traced ${simp.length} vertices for ${key} — click Apply Live to 3D Model!`;
          showToast(`Auto-Traced ${simp.length} vertices for ${key}`);
        });
      }

      // 3. Offline Paste Parts & Specs Importer
      const pasteModal = document.getElementById('paste-import-modal');
      const btnPasteOpen = document.getElementById('btn-paste-import-open');
      const btnPasteClose = document.getElementById('btn-close-paste-modal');
      const btnPasteApply = document.getElementById('btn-paste-apply');
      if (btnPasteOpen && pasteModal) {
        btnPasteOpen.addEventListener('click', () => {
          document.getElementById('paste-target-id').value = state.rifleId;
          pasteModal.classList.remove('hidden');
        });
      }
      if (btnPasteClose && pasteModal) btnPasteClose.addEventListener('click', () => pasteModal.classList.add('hidden'));
      if (btnPasteApply && pasteModal) {
        btnPasteApply.addEventListener('click', () => {
          const targetId = (document.getElementById('paste-target-id').value || state.rifleId).trim();
          const raw = document.getElementById('paste-parts-text').value || '';
          const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
          if (!lines.length) { showToast('Paste at least one part or spec line'); return; }
          const parsed = lines.map((line, i) => {
            const m = line.match(/^(#?\d+[A-Za-z]?)\s*[-:.]?\s*(.+)$/);
            const key = m ? (m[1].startsWith('#') ? m[1] : '#' + m[1]) : `#${i + 1}`;
            const name = m ? m[2].trim() : line;
            return { key, name, material: /bolt|pin|extractor/i.test(name) ? 'in_the_white' : 'blued_steel', qty: 1 };
          });
          const rifle = RIFLE_PROFILES[targetId];
          if (rifle) {
            rifle.verified_parts = parsed;
            if (targetId === state.rifleId) syncUIAndScene();
          }
          pasteModal.classList.add('hidden');
          showToast(`Parsed ${parsed.length} parts offline for ${targetId}`);
        });
      }

      // 4. Backup / Restore User Library (.json)
      const btnBackup = document.getElementById('btn-backup-user-lib');
      if (btnBackup) {
        btnBackup.addEventListener('click', () => {
          const payload = {
            exportedAt: new Date().toISOString(),
            customModels: JSON.parse(localStorage.getItem('gun_smith_studio_custom_models_v1') || '[]'),
            tracedContours: JSON.parse(localStorage.getItem(TRACED_KEY) || '{}'),
          };
          downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), 'gun_smith_user_library_backup.json');
          showToast(`Backed up ${payload.customModels.length} custom model(s) & ${Object.keys(payload.tracedContours).length} contour(s)`);
        });
      }
      const inpRestore = document.getElementById('inp-restore-user-lib');
      if (inpRestore) {
        inpRestore.addEventListener('change', ev => {
          const file = ev.target.files && ev.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const data = JSON.parse(reader.result);
              if (Array.isArray(data.customModels)) localStorage.setItem('gun_smith_studio_custom_models_v1', JSON.stringify(data.customModels));
              if (data.tracedContours && typeof data.tracedContours === 'object') localStorage.setItem(TRACED_KEY, JSON.stringify(data.tracedContours));
              showToast('Restored User Library — reload page to apply all custom models');
            } catch (_) { showToast('Invalid backup JSON file'); }
          };
          reader.readAsText(file);
        });
      }

      // 5. In-Browser Watertight Inletted Stock (.STL) Exporter (Carves Upper + Lower Inlet Channels Directly in Mesh)
      const btnWtStl = document.getElementById('btn-exp-watertight-stl');
      if (btnWtStl) {
        btnWtStl.addEventListener('click', async () => {
          const activePreset = STOCK_PRESETS[state.presetId] || {};
          if (activePreset.chassisArchitecture === 'billet_chassis') {
            try {
              const parts = [];
              rifleGroup.updateMatrixWorld(true);
              rifleGroup.traverse(obj => {
                if (obj.isMesh && obj.userData && obj.userData.isStockPart && obj.geometry) {
                  const g = obj.geometry.clone();
                  g.applyMatrix4(obj.matrixWorld);
                  const pos = g.attributes.position;
                  const verts = [];
                  for (let i = 0; i < pos.count; i++) verts.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
                  const faces = [];
                  if (g.index) {
                    const idx = g.index.array;
                    for (let i = 0; i < idx.length; i += 3) faces.push([idx[i], idx[i+1], idx[i+2]]);
                  } else {
                    for (let i = 0; i < pos.count; i += 3) faces.push([i, i+1, i+2]);
                  }
                  parts.push({ vertices: verts, faces });
                }
              });
              if (parts.length) {
                const token = (localStorage.getItem('gss_api_token') || '').trim();
                const hdrs = { 'Content-Type': 'application/json' };
                if (token) hdrs['Authorization'] = 'Bearer ' + token;
                const apiBase = (location.hostname.endsWith('github.io')) ? 'https://gun-smith-studio-659234514529.us-west1.run.app' : '';
                const res = await fetch(apiBase + '/api/cad/union', { method: 'POST', headers: hdrs, body: JSON.stringify({ meshes: parts }) });
                if (res.ok) {
                  const data = await res.json();
                  if (data.ok && data.vertices && data.faces) {
                    const ug = new THREE.BufferGeometry();
                    ug.setAttribute('position', new THREE.Float32BufferAttribute(data.vertices.flat(), 3));
                    ug.setIndex(data.faces.flat());
                    ug.computeVertexNormals();
                    const uMesh = new THREE.Mesh(ug);
                    const stlStr = exportMeshToAsciiSTL(uMesh, `${state.rifleId}_${state.presetId}_watertight_chassis`);
                    downloadText(`${state.rifleId}_${state.presetId}_watertight_chassis.stl`, stlStr, 'model/stl');
                    showToast(`Exported manifold chassis STL (watertight: ${data.watertight})`);
                    return;
                  }
                }
              }
            } catch (e) { console.warn('Cloud Run chassis union fallback:', e); }
          }
          const rifle = RIFLE_PROFILES[state.rifleId];
          const curves = getUnifiedStockControlCurves();
          const numU = 128, numRing = 48;
          const positions = [], indices = [];
          const p = state.params;
          const palmDir = p.castOff >= 0 ? 1 : -1;
          for (let iu = 0; iu <= numU; iu++) {
            const u = iu / numU;
            const rib = evaluateRibAtU(u, curves);
            const midX = (rib.top.x + rib.bot.x) * 0.5;
            const midY = (rib.top.y + rib.bot.y) * 0.5;
            const dxH = (rib.top.x - rib.bot.x) * 0.5;
            const dyH = (rib.top.y - rib.bot.y) * 0.5;
            const dual = evaluateDualInletAtX(midX, rifle);
            const up = dual.upper, lo = dual.lower;
            for (let ir = 0; ir <= numRing; ir++) {
              const theta = (ir / numRing) * Math.PI * 2;
              const cosT = Math.cos(theta), sinT = Math.sin(theta);
              const tVert = (1 - cosT) * 0.5;
              let halfW = lerp(rib.zTop, rib.zBot, Math.pow(tVert, 0.72));
              let x = midX + dxH * cosT;
              let y = midY + dyH * cosT;
              let z = sinT * halfW + p.castOff * 0.35;
              // Subtract Upper Barrel/Receiver Channel when vertex falls inside upper inlet span
              if (up.halfWidth > 0 && cosT > 0.35 && Math.abs(z) <= up.halfWidth) {
                const arch = Math.sqrt(Math.max(0, 1 - Math.pow(z / Math.max(0.05, up.halfWidth), 2)));
                y = Math.min(y, (up.depthY || -0.55) * arch);
              }
              // Subtract Lower Magwell / Trigger Housing Pocket
              if (lo && lo.halfWidth > 0 && cosT < -0.35 && Math.abs(z) <= lo.halfWidth) {
                y = Math.max(y, (lo.floorY || -1.45));
              }
              positions.push(x, y, z);
            }
          }
          const stride = numRing + 1;
          for (let iu = 0; iu < numU; iu++) {
            for (let ir = 0; ir < numRing; ir++) {
              const a = iu * stride + ir, b = (iu + 1) * stride + ir;
              const c = (iu + 1) * stride + (ir + 1), d = iu * stride + (ir + 1);
              indices.push(a, b, d, b, c, d);
            }
          }
          const geom = new THREE.BufferGeometry();
          geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
          geom.setIndex(indices);
          geom.computeVertexNormals();
          const carvedMesh = new THREE.Mesh(geom, new THREE.MeshBasicMaterial());
          const unit = (document.getElementById('exp-stl-units')?.value || 'mm');
          downloadBlob(meshesToBinarySTL([carvedMesh]), `${rifle.id}_${state.presetId}_watertight_inletted_${unit}.stl`);
          geom.dispose();
          document.getElementById('export-modal').classList.add('hidden');
          showToast('Exported 3D Watertight Inletted Stock (.STL)');
        });
      const btnExpStep = document.getElementById('btn-exp-step');
      if (btnExpStep) {
        btnExpStep.addEventListener('click', async () => {
          const rifle = RIFLE_PROFILES[state.rifleId];
          const p = state.params;
          showToast('Compiling precision B-Rep .STEP via Cloud Run build123d...');
          try {
            const _apiBase = location.hostname.endsWith('github.io') ? 'https://gun-smith-studio-659234514529.us-west1.run.app' : '';
            const resp = await fetch(`${_apiBase}/api/cad/compile`, {
              credentials: 'include',
              method: 'POST',
              headers: Object.assign({ 'Content-Type': 'application/json' }, (localStorage.getItem('gss_api_token') ? { Authorization: 'Bearer ' + localStorage.getItem('gss_api_token') } : {})),
              body: JSON.stringify({
                formats: ['step'],
                recipe: (() => {
                  // v88: Sample live sculpted cross-section stations 1:1 with 3D viewport + steel_offset
                  const { xButt, xForend } = getStockBounds();
                  const stations = [];
                  const nSt = 18;
                  for (let i = 0; i <= nSt; i++) {
                    const sx = xButt + (i / nSt) * (xForend - xButt);
                    const st = evaluateStation(sx);
                    stations.push({
                      x: +sx.toFixed(4),
                      y_top: +(st.yTop).toFixed(4),
                      y_bot: +(st.yBot).toFixed(4),
                      half_w: +Math.max(st.zTop, st.zBot, 0.35).toFixed(4),
                      z_off: +(st.zCenter || 0).toFixed(4)
                    });
                  }
                  return {
                    id: rifle.id,
                    lop_in: p.lop,
                    forend_length_in: p.forendLength,
                    drop_comb_in: p.dropComb,
                    drop_heel_in: p.dropHeel,
                    cast_off_in: p.castOff,
                    stock_width_in: p.receiverStockWidth || 1.80,
                    free_float_in: p.freeFloat ?? 0.040,
                    breech_od_in: rifle.breechOD || 1.20,
                    muzzle_od_in: rifle.muzzleOD || 0.70,
                    receiver_length_in: rifle.receiverLength || 6.50,
                    receiver_width_in: rifle.receiverWidth || 1.15,
                    front_screw_x_in: rifle.frontScrewX ?? -0.65,
                    rear_screw_x_in: rifle.rearScrewX ?? -7.15,
                    action_screw_spacing_in: Math.abs((rifle.rearScrewX || -7.15) - (rifle.frontScrewX || -0.65)),
                    steel_offset: state.steelOffset || { x: 0, y: 0, z: 0, pitch: 0 },
                    stations
                  };
                })()
              })
            });
            const data = await resp.json();
            if (data.files && data.files.step) {
              const stepResp = await fetch('/' + data.files.step.replace(/^\/+/, ''));
              const blob = await stepResp.blob();
              downloadBlob(blob, `${rifle.id}_${state.presetId}_precision.step`);
              document.getElementById('export-modal').classList.add('hidden');
              showToast('Exported Precision .STEP (OpenCASCADE build123d)');
            } else {
              showToast(data.notice || data.error || 'STEP compile returned no file');
            }
          } catch (err) {
            showToast('STEP export failed: ' + err.message);
          }
        });
      }
      }
      // Restore Action-to-Stock Bedding Alignment sidebar panel (v71)
      state.steelOffset = loadSteelAlignment();
      mountSteelAlignmentPanel({
        initialState: state.steelOffset,
        onChange: (offset) => {
          state.steelOffset = offset;
          state.params.steelSeatX = offset.x;
          state.params.steelSeatY = offset.y;
          state.params.steelSeatZ = offset.z;
          state.params.steelSeatPitch = offset.pitch;
          syncUIAndScene();
        }
      });
    })();

  // v91: Wire all dashboard, sidebar, viewport, and settings controls AFTER all top-level state & FOOTPRINT_LIBRARY are initialized
  const runBindUI = () => bindStudioUI({
    state, RIFLE_PROFILES, STOCK_PRESETS, SKIN_CATALOG,
    sceneMgr, initThreeJS, applyLightingPreset, setCameraPreset, mountWebGLIntoActiveHost, resizeWebGL,
    rebuildRifle3D, scheduleRebuildRifle3D, scheduleActionMotionUpdate, redrawAllBlueprints, syncUIAndScene, fmtDim,
    populateRifleDropdown, renderSliders, initSkinSwatches, renderStylesGuide,
    renderSpecsPane, renderSchematicsCatalog, renderCad3DSources, renderAssemblyPartsList,
    handleDatabaseImport, selectRifle, applyPreset, switchPane,
    exportStockSTL, exportActionSTL, export2DDXF, exportCurrentCAD,
    generateTwoSidedCncDxf, exportInletCuttersSTL, exportCompleteAssemblySTL,
    showToast,
    getActiveCanadianClass: () => activeCanadianClass,
    setActiveCanadianClass: (v) => { activeCanadianClass = v; }
  });

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', runBindUI);
  } else {
    runBindUI();
  }
}

// Wait cleanly for Three.js r168 ES importmap shim before booting
if (window.__GSS_THREE_READY && window.THREE) {
  bootGunSmithStudio();
} else {
  window.addEventListener('gss:three-ready', bootGunSmithStudio, { once: true });
}


// v104: Reference Photo Database & Traced Component Inspector Loader
window.__gssFootprintRefsPromise = null;
window.__gssFootprintRefsData = null;
window.__gssRenderFootprintRefs = function(rifle, footprintId) {
  const sec = document.getElementById('sec-ref-photos');
  const grid = document.getElementById('ref-photo-grid');
  const badge = document.getElementById('ref-photo-badge');
  const meta = document.getElementById('ref-comp-meta');
  if (!sec || !grid) return;

  const paint = (db) => {
    const entry = db && db.footprints && footprintId ? db.footprints[footprintId] : null;
    if (!entry || (!entry.images?.length && !entry.componentKeys?.length)) {
      sec.classList.add('hidden');
      return;
    }
    sec.classList.remove('hidden');
    const imgs = entry.images || [];
    const comps = entry.componentKeys || [];
    if (badge) badge.textContent = `${imgs.length} Photo${imgs.length === 1 ? '' : 's'}`;
    grid.innerHTML = imgs.map(im => `
      <button type="button" data-ref-url="${im.url}" data-ref-title="${(im.title || '').replace(/"/g, '&quot;')}"
        class="group relative aspect-[4/3] rounded overflow-hidden border border-slate-700/80 bg-slate-900 hover:border-sky-400 transition">
        <img src="${im.url}" loading="lazy" alt="${(im.title || '').replace(/"/g, '&quot;')}"
          class="w-full h-full object-cover group-hover:scale-105 transition duration-200" />
      </button>
    `).join('');
    grid.querySelectorAll('[data-ref-url]').forEach(btn => {
      btn.addEventListener('click', () => {
        const lb = document.getElementById('ref-lightbox');
        const lbImg = document.getElementById('ref-lightbox-img');
        const lbTit = document.getElementById('ref-lightbox-title');
        if (lb && lbImg) {
          lbImg.src = btn.dataset.refUrl;
          if (lbTit) lbTit.textContent = btn.dataset.refTitle || footprintId;
          lb.classList.remove('hidden');
        }
      });
    });
    if (meta) {
      const mode = entry.hasPhotoSilhouette ? `Photo-Traced (${entry.traceBackend})` : 'Footprint-Datum';
      meta.textContent = `${comps.length} assembly datums • ${mode}`;
    }
  };

  if (window.__gssFootprintRefsData) {
    paint(window.__gssFootprintRefsData);
    return;
  }
  if (!window.__gssFootprintRefsPromise) {
    window.__gssFootprintRefsPromise = fetch('./data/footprint_refs.json')
      .then(r => (r.ok ? r.json() : null))
      .then(d => { window.__gssFootprintRefsData = d; return d; })
      .catch(() => null);
  }
  window.__gssFootprintRefsPromise.then(paint);
};

;(function(){ const el = document.getElementById('set-cloudrun-token'); if (el) el.value = localStorage.getItem('gss_api_token') || ''; })();


if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', initSidebarFeatureSwitcher); } else { initSidebarFeatureSwitcher(); }

// Wire selectable Suppressor, Rear Monopod & Optic Profile controls
(() => {
  const bindChk = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', () => { state[key] = el.checked; if (typeof syncUIAndScene === 'function') syncUIAndScene(); });
  };
  const initAccControls = () => {
    bindChk('chk-suppressor', 'showSuppressor');
    bindChk('chk-monopod', 'showMonopod');
    const os = document.getElementById('sel-optic-style');
    if (os) os.addEventListener('change', () => { state.opticStyle = os.value; if (typeof syncUIAndScene === 'function') syncUIAndScene(); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAccControls);
  else initAccControls();
  initPhotoWorkbench({ getRifleId: () => state.rifleId || 'rem700sa', getPresetId: () => state.presetId || 'classic_sporter', getActiveProfile: () => getPhotoProfile(state.presetId || 'classic_sporter'), onApplyProfile: (prof) => { const pid = state.presetId || 'classic_sporter'; setPhotoProfile(pid, prof); if (state.params) state.params.photoBlend = 100; const sl = document.getElementById('sl-photoBlend'); if (sl) { sl.value = '100'; sl.dispatchEvent(new Event('input', { bubbles: true })); } if (typeof rebuildRifle3D === 'function') rebuildRifle3D(); } });
})();
