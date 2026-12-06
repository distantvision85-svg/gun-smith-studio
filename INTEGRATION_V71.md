# Gun-Smith Studio v71 — Stock Architectures, Live Inletting & Alignment Integration

## Included Files
- `src/geometry/stock-architectures.js` — Bulge-free superellipse loft (`buildSuperellipseStockGeometry`), true through-cut thumbhole builder (`buildThumbholeStockGroup`), GRS Bifrost articulated composite builder (`buildAdjustableCompositeGroup`), and multi-part billet/bullpup chassis builder (`buildBilletChassisGroup`).
- `src/geometry/live-inlet-cutter.js` — Auto-updating 3D boolean inlet cutter assembly (`buildInletCutterGeometries` + `applyLiveBooleanInletting`) driven by rifle specs, free-float clearance, and live `steelOffset`.
- `src/config/presets-v71-patch.js` — 8 reference-calibrated stock presets (`classic_sporter`, `barracuda_thumbhole`, `walnut_precision_vertical`, `grs_bifrost_composite`, `walnut_rollover_thumbhole`, `mdt_crbn_carbon`, `aics_ax_billet`, `desert_tech_bullpup`).
- `src/ui/steel-alignment-panel.js` — Self-injecting **Action-to-Stock Alignment** sidebar card (`X`, `Y`, `Z`, `Pitch`, `Auto-Cut Inlet`, `Cutter X-Ray`, `Reset to Datum`).

## 4-Step Drop-In Wiring (`src/app.js`)
1. **Import the v71 modules at the top of `src/app.js`:**
   ```js
   import { STOCK_PRESETS_V71 } from './config/presets-v71-patch.js';
   import {
     buildSuperellipseStockGeometry,
     buildThumbholeStockGroup,
     buildAdjustableCompositeGroup,
     buildBilletChassisGroup
   } from './geometry/stock-architectures.js';
   import { applyLiveBooleanInletting } from './geometry/live-inlet-cutter.js';
   import { mountSteelAlignmentPanel, loadSteelAlignment } from './ui/steel-alignment-panel.js';

   Object.assign(STOCK_PRESETS, STOCK_PRESETS_V71);
   state.steelOffset = loadSteelAlignment();
   ```
2. **Mount the restored alignment panel during app startup:**
   ```js
   mountSteelAlignmentPanel({
     initialState: state.steelOffset,
     onChange: (offset) => {
       state.steelOffset = offset;
       if (actionGroup) {
         actionGroup.position.set(offset.x, offset.y, offset.z);
         actionGroup.rotation.z = THREE.MathUtils.degToRad(offset.pitch);
       }
       rebuildScene();
     }
   });
   ```
3. **Dispatch by `preset.chassisArchitecture` inside `rebuildStock()`:**
   ```js
   const arch = preset.chassisArchitecture || 'superellipse_precision';
   let builtGroup;
   if (arch === 'thumbhole_extruded') {
     builtGroup = buildThumbholeStockGroup(THREE, rifle, state.params, preset, bounds, stockMat, rubberMat);
   } else if (arch === 'billet_chassis') {
     builtGroup = buildBilletChassisGroup(THREE, rifle, state.params, preset, bounds, chassisMat, gripMat);
   } else {
     const coreGeom = buildSuperellipseStockGeometry(THREE, curves, rifle, state.params, preset, bounds, catmullRom2D);
     builtGroup = arch === 'adjustable_composite'
       ? buildAdjustableCompositeGroup(THREE, coreGeom, state.params, bounds, stockMat, hardwareMat)
       : (() => { const g = new THREE.Group(); const m = new THREE.Mesh(coreGeom, stockMat); m.name = 'stock_core_solid'; g.add(m); return g; })();
   }
   ```
4. **Run live boolean inletting right after building `builtGroup`:**
   ```js
   const coreMesh = builtGroup.getObjectByName('stock_core_solid');
   const { xrayGroup } = await applyLiveBooleanInletting(THREE, coreMesh, rifle, state.params, state.steelOffset, {
     enableBoolean: state.steelOffset.liveBoolean
   });
   xrayGroup.visible = Boolean(state.steelOffset.showCutterXray);
   builtGroup.add(xrayGroup);
   ```
