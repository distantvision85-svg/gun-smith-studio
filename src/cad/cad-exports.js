import { downloadBlob } from './exporters.js?v=146';
/**
 * @module cad/cad-exports
 * Binary STL, 2D/CNC DXF, and parametric JSON CAD exporters.
 *
 * Geometry invariants:
 * - `meshesToBinarySTL()` checks `mesh.matrixWorld.determinant() < 0` and
 *   flips triangle winding on mirrored transforms so exported normals remain
 *   outward-facing for slicers and CAM toolpaths.
 * - `exportCompleteAssemblySTL()` filters through `isHelperOrOverlayObject()`
 *   so ergonomics overlays, grids, and caliper markers are never written into
 *   manufacturing STL files.
 */

/**
 * Creates the studio CAD export suite bound to the active scene and evaluators.
 *
 * @param {object} deps - Scene, state, curve evaluator, and toast dependencies.
 * @returns {object} Export handlers for STL, DXF, CNC, and JSON formats.
 */
export function createCadExporters({
  THREE, state, RIFLE_PROFILES, STOCK_PRESETS, SKIN_CATALOG,
  catmullRom2D,
  getRifleGroup, getStockBounds, getBarrelRadiusAtX,
  evaluateStation, evaluateInletProfileAtX, evaluateDualInletAtX,
  getUnifiedStockControlCurves, lerp, loadCaliperMeasurements,
  computeEnvelopeKPIs, showToast
}) {

    function getStlExportUnitInfo() {
      const sel = document.getElementById('exp-stl-units');
      let unit = sel ? sel.value : null;
      if (!unit) {
        if (state.cadUnits === 'mm' || state.cadUnits === 'in') unit = state.cadUnits;
        else unit = state.metricUnits ? 'mm' : 'in';
      }
      return { unit, scale: unit === 'mm' ? 25.4 : 1.0 };
    }

    function meshesToBinarySTL(meshes) {
      const { unit, scale } = getStlExportUnitInfo();
      let triCount = 0;
      const tris = [];
      const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
      const cb = new THREE.Vector3(), ab = new THREE.Vector3();
      meshes.forEach(mesh => {
        mesh.updateMatrixWorld(true);
        const geom = mesh.geometry;
        if (!geom || !geom.attributes || !geom.attributes.position) return;
        const pos = geom.attributes.position;
        const idx = geom.index;
        const mirrored = mesh.matrixWorld.determinant() < 0;
        const count = idx ? idx.count : pos.count;
        for (let i = 0; i < count; i += 3) {
          const i0 = idx ? idx.getX(i) : i;
          const i1 = idx ? idx.getX(i + 1) : i + 1;
          const i2 = idx ? idx.getX(i + 2) : i + 2;
          vA.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld).multiplyScalar(scale);
          vB.fromBufferAttribute(pos, mirrored ? i2 : i1).applyMatrix4(mesh.matrixWorld).multiplyScalar(scale);
          vC.fromBufferAttribute(pos, mirrored ? i1 : i2).applyMatrix4(mesh.matrixWorld).multiplyScalar(scale);
          cb.subVectors(vC, vB); ab.subVectors(vA, vB); cb.cross(ab).normalize();
          tris.push([cb.x, cb.y, cb.z, vA.x, vA.y, vA.z, vB.x, vB.y, vB.z, vC.x, vC.y, vC.z]);
          triCount++;
        }
      });
      const buf = new ArrayBuffer(84 + triCount * 50);
      const dv = new DataView(buf);
      const hdr = `Gun-Smith Studio Binary STL (${unit === 'mm' ? 'Millimeters' : 'Inches'})`;
      for (let i = 0; i < hdr.length && i < 80; i++) dv.setUint8(i, hdr.charCodeAt(i));
      dv.setUint32(80, triCount, true);
      let off = 84;
      for (let t = 0; t < triCount; t++) {
        const d = tris[t];
        for (let k = 0; k < 12; k++) { dv.setFloat32(off, d[k], true); off += 4; }
        dv.setUint16(off, 0, true); off += 2;
      }
      return new Blob([buf], { type: 'application/octet-stream' });
    }

    function isObjectVisibleInTree(obj) {
      let cur = obj;
      while (cur) {
        if (cur.visible === false) return false;
        cur = cur.parent;
      }
      return true;
    }

    function isHelperOrOverlayObject(obj) {
      let cur = obj;
      while (cur) {
        if (cur.name === 'inlet_cutter_xray' || cur.userData?.isHelperOverlay || cur.userData?.isXrayOverlay) return true;
        cur = cur.parent;
      }
      return false;
    }

    function exportStockSTL() {
      if (!getRifleGroup()) return;
      const stockMeshes = [];
      getRifleGroup().traverse(obj => {
        if (obj.isMesh && isObjectVisibleInTree(obj) && !isHelperOrOverlayObject(obj) && (obj.name === 'export_stock_hull' || (!obj.userData.partInfo && obj.geometry))) {
          stockMeshes.push(obj);
        }
      });
      if (!stockMeshes.length) { showToast('No stock mesh available in current view'); return; }
      downloadBlob(meshesToBinarySTL(stockMeshes), `${state.rifleId}_${state.presetId}_stock.stl`);
      showToast('Exported 3D Stock Hull (.STL)');
    }

    function exportActionSTL() {
      if (!getRifleGroup()) return;
      const actionMeshes = [];
      getRifleGroup().traverse(obj => {
        if (obj.isMesh && isObjectVisibleInTree(obj) && obj.userData && obj.userData.partInfo) actionMeshes.push(obj);
      });
      if (!actionMeshes.length) { showToast('Enable Barreled Action or Parts Assembly to export'); return; }
      downloadBlob(meshesToBinarySTL(actionMeshes), `${state.rifleId}_action_components.stl`);
      showToast('Exported Action Components (.STL)');
    }

    function export2DDXF() {
      const { xButt, xForend } = getStockBounds();
      const curves = getUnifiedStockControlCurves();
      const rifle = RIFLE_PROFILES[state.rifleId];
      const { unit, scale } = getStlExportUnitInfo();
      const lines = ['0', 'SECTION', '2', 'ENTITIES'];
      const addLine = (layer, x1, y1, x2, y2) => {
        lines.push('0', 'LINE', '8', layer, '10', (x1 * scale).toFixed(4), '20', (y1 * scale).toFixed(4), '11', (x2 * scale).toFixed(4), '21', (y2 * scale).toFixed(4));
      };
      // 1. Side Elevation Outer Stock & Inner Inlet Cutaway
      let prevTop = null, prevBot = null;
      for (let i = 0; i <= 90; i++) {
        const ptT = catmullRom2D(curves.topPts, i / 90);
        const ptB = catmullRom2D(curves.botPts, i / 90);
        if (prevTop) addLine('OUTER_SIDE', prevTop.x, prevTop.y, ptT.x, ptT.y);
        if (prevBot) addLine('OUTER_SIDE', prevBot.x, prevBot.y, ptB.x, ptB.y);
        prevTop = ptT; prevBot = ptB;
      }
      addLine('OUTER_SIDE', curves.topPts[0][0], curves.topPts[0][1], curves.botPts[0][0], curves.botPts[0][1]);
      addLine('OUTER_SIDE', curves.topPts[curves.topPts.length - 1][0], curves.topPts[curves.topPts.length - 1][1], curves.botPts[curves.botPts.length - 1][0], curves.botPts[curves.botPts.length - 1][1]);

      // 2. Top Plan Outer & Inner Inlet (shifted Y = -10" below Side view)
      const topOffY = -10.0;
      let prevR = null, prevL = null, prevInR = null, prevInL = null;
      for (let i = 0; i <= 80; i++) {
        const x = lerp(xButt, xForend, i / 80);
        const s = evaluateStation(x);
        const rZ = s.zCenter + Math.max(s.zTop, s.zBot);
        const lZ = s.zCenter - Math.max(s.zTop, s.zBot) - s.cheekBulge;
        if (prevR) addLine('OUTER_TOP', prevR.x, topOffY + prevR.z, x, topOffY + rZ);
        if (prevL) addLine('OUTER_TOP', prevL.x, topOffY + prevL.z, x, topOffY + lZ);
        prevR = { x, z: rZ }; prevL = { x, z: lZ };
        if (s.inlet.halfWidth > 0) {
          if (prevInR) addLine('INNER_INLET_TOP', prevInR.x, topOffY + prevInR.z, x, topOffY + s.inlet.halfWidth);
          if (prevInL) addLine('INNER_INLET_TOP', prevInL.x, topOffY - prevInL.z, x, topOffY - s.inlet.halfWidth);
          prevInR = { x, z: s.inlet.halfWidth }; prevInL = { x, z: s.inlet.halfWidth };
        } else {
          prevInR = null; prevInL = null;
        }
      }
      lines.push('0', 'ENDSEC', '0', 'EOF');
      downloadBlob(new Blob([lines.join('\n')], { type: 'application/dxf' }), `${state.rifleId}_${state.presetId}_blueprints_${unit}.dxf`);
      showToast(`Exported 2D CAD Blueprints (.DXF in ${unit.toUpperCase()})`);
    }

    function exportCurrentCAD() {
      const { xButt, xForend } = getStockBounds();
      const stations = [];
      for (let i = 0; i <= 20; i++) {
        const x = Number(lerp(xButt, xForend, i / 20).toFixed(3));
        const s = evaluateStation(x);
        stations.push({
          station_x_in: x,
          y_top_in: Number(s.yTop.toFixed(3)),
          y_bottom_in: Number(s.yBot.toFixed(3)),
          section_height_in: Number(s.height.toFixed(3)),
          z_half_top_in: Number(s.zTop.toFixed(3)),
          z_half_bot_in: Number(s.zBot.toFixed(3)),
          cast_offset_in: Number(s.zCenter.toFixed(3)),
          cheek_relief_in: Number(s.cheekBulge.toFixed(3)),
          inlet_zone: s.inlet.type,
          inlet_half_width_in: Number(s.inlet.halfWidth.toFixed(3)),
          inlet_depth_y_in: Number(s.inlet.depthY.toFixed(3)),
          wood_wall_thickness_z_in: Number(s.woodWallZ.toFixed(3))
        });
      }
      const activeRifle = RIFLE_PROFILES[state.rifleId];
      const caliperStore = loadCaliperMeasurements();
      const epistemic_audit = activeRifle.specsTable.map((row, idx) => {
        const [param, cadVal, status, source, tolerance, cadNum] = row;
        const measured = caliperStore[`${activeRifle.id}::${idx}`];
        return {
          parameter: param,
          cad_value: cadVal,
          tolerance: tolerance || null,
          epistemic_status: (measured !== undefined && typeof cadNum === 'number') ? 'Verified' : status,
          bench_caliper_measured_in: measured !== undefined ? measured : null,
          delta_vs_cad_in: (measured !== undefined && typeof cadNum === 'number') ? Number((measured - cadNum).toFixed(4)) : null,
          source: source || null
        };
      });
      const payload = {
        schema_version: 'gun_smith_studio_v30',
        exported_at: new Date().toISOString(),
        rifle: activeRifle.name,
        cad_database_url: activeRifle.cadDbUrl || 'https://docs.google.com/spreadsheets/d/1GYR0VWyxxDG9HqF-6_7sBu08ZPwZ8qAmXUzaC1Haef4/edit',
        preset: STOCK_PRESETS[state.presetId].name,
        skin: SKIN_CATALOG[state.skinId].name,
        parameters: state.params,
        cnc_envelope: computeEnvelopeKPIs(),
        epistemic_audit,
        stations
      };
      downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), `${state.rifleId}_${state.presetId}_stock_cad.json`);
      showToast('Exported Parametric CAD JSON');
    }

    function generateTwoSidedCncDxf(side) {
      const rifle = RIFLE_PROFILES[state.rifleId];
      const { xButt, xForend } = getStockBounds();
      const { unit, scale } = getStlExportUnitInfo();
      const lines = ['0', 'SECTION', '2', 'ENTITIES'];
      const addLine = (layer, x1, y1, x2, y2) => {
        lines.push('0', 'LINE', '8', layer, '10', (x1 * scale).toFixed(4), '20', (y1 * scale).toFixed(4), '11', (x2 * scale).toFixed(4), '21', (y2 * scale).toFixed(4));
      };
      const addCircle = (layer, cx, cy, r) => {
        lines.push('0', 'CIRCLE', '8', layer, '10', (cx * scale).toFixed(4), '20', (cy * scale).toFixed(4), '40', (r * scale).toFixed(4));
      };
      const addRect = (layer, x1, y1, x2, y2) => {
        addLine(layer, x1, y1, x2, y1); addLine(layer, x2, y1, x2, y2);
        addLine(layer, x2, y2, x1, y2); addLine(layer, x1, y2, x1, y1);
      };

      // Flip-registration 0.250" CNC dowel holes (identical X/Z coordinates on Top-Op & Bottom-Op)
      addCircle('INDEX_DOWELS', xForend + 0.75, 0.0, 0.125);
      addCircle('INDEX_DOWELS', xButt - 0.75, 0.0, 0.125);

      // Outer planform contour & dual-surface inlet slices along X
      const steps = 60;
      let prevX = null, prevZ = null;
      for (let i = 0; i <= steps; i++) {
        const x = xButt + (i / steps) * (xForend - xButt);
        const st = evaluateStation(x);
        const dual = evaluateDualInletAtX(x, rifle);
        const zOut = Math.max(st.zTop, st.zBot);
        if (prevX !== null) {
          addLine('OUTER_PROFILE', prevX, prevZ, x, zOut);
          addLine('OUTER_PROFILE', prevX, -prevZ, x, -zOut);
        }
        if (side === 'top' && dual.upper.halfWidth > 0) {
          const lyr = dual.isThroughCut ? 'THROUGH_MAG_WELL' : (dual.upper.type === 'barrel_float' ? 'UPPER_BARREL_FLOAT' : 'UPPER_REC_BED');
          addLine(lyr, x, -dual.upper.halfWidth, x, dual.upper.halfWidth);
        }
        if (side === 'bottom' && dual.lower.halfWidth > 0) {
          const lyr = dual.isThroughCut ? 'THROUGH_MAG_WELL' : (dual.lower.type === 'lower_bottom_metal_flange' ? 'LOWER_BOTTOM_METAL_FLANGE' : 'LOWER_TANG_INLET');
          addLine(lyr, x, -dual.lower.halfWidth, x, dual.lower.halfWidth);
        }
        prevX = x; prevZ = zOut;
      }

      // Action screw & 3/8" OD pillar counterbores on Bottom-Op
      if (side === 'bottom') {
        const fX = rifle.frontScrewX !== undefined ? rifle.frontScrewX : -0.65;
        const rX = rifle.rearScrewX !== undefined ? rifle.rearScrewX : -( (rifle.receiverLength || 6.5) + 0.5 );
        addCircle('PILLAR_BORES', fX, 0, 0.1875);
        addCircle('PILLAR_BORES', rX, 0, 0.1875);
      }

      lines.push('0', 'ENDSEC', '0', 'EOF');
      downloadBlob(new Blob([lines.join('\n')], { type: 'application/dxf' }), `${rifle.id}_${state.presetId}_CNC_${side.toUpperCase()}_OP_${unit}.dxf`);
      showToast(`Exported 2-Sided CNC ${side.toUpperCase()}-OP (.DXF in ${unit.toUpperCase()}) with flip dowels`);
    }

    const btnTopDxf = document.getElementById('btn-exp-dxf-top');
    const btnBotDxf = document.getElementById('btn-exp-dxf-bot');
    if (btnTopDxf) btnTopDxf.addEventListener('click', () => generateTwoSidedCncDxf('top'));
    if (btnBotDxf) btnBotDxf.addEventListener('click', () => generateTwoSidedCncDxf('bottom'));

    function exportInletCuttersSTL() {
      const rifle = RIFLE_PROFILES[state.rifleId];
      const { xForend } = getStockBounds();
      const { unit } = getStlExportUnitInfo();
      const cutterGrp = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial();

      // 1. Upper Barrel Free-Float Channel Cutter (+0.040" radial)
      const bblR1 = (rifle.breechOD || 1.15) * 0.5 + 0.040;
      const bblR2 = getBarrelRadiusAtX(xForend, rifle) + 0.040;
      const bblCutter = new THREE.Mesh(new THREE.CylinderGeometry(bblR2, bblR1, xForend + 0.1, 28), mat);
      bblCutter.rotation.z = -Math.PI / 2;
      bblCutter.position.set(xForend * 0.5, 0, 0);
      cutterGrp.add(bblCutter);

      // 2. Upper Receiver Bedding & Recoil Lug Mortise
      const recLen = rifle.receiverLength || 6.50;
      const recW = (rifle.receiverWidth || 1.25) + 0.030;
      const recCutter = new THREE.Mesh(new THREE.BoxGeometry(recLen, recW * 0.95, recW), mat);
      recCutter.position.set(-recLen * 0.5, -0.08, 0);
      cutterGrp.add(recCutter);
      const lugCutter = new THREE.Mesh(new THREE.BoxGeometry(0.40, rifle.recoilLugDepth || 1.0, (rifle.recoilLugWidth || 0.88) + 0.03), mat);
      lugCutter.position.set(rifle.recoilLugX !== undefined ? rifle.recoilLugX : -0.65, -((rifle.recoilLugDepth || 1.0) * 0.5), 0);
      cutterGrp.add(lugCutter);

      // 3. Through Magazine Well & Lower Bottom-Metal Flange Step + Lower Tang Recess
      const magFrontX = rifle.id === 'm95m' ? -1.45 : -1.40;
      const magLen = rifle.magBoxLength || 3.15;
      const magRearX = Math.max(-(recLen - 1.10), magFrontX - magLen);
      const magW = (rifle.magBoxWidth || 0.86) + 0.030;
      const magD = (rifle.magBoxDepth || 1.95) + 0.25;
      const magThrough = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(magFrontX - magRearX), magD, magW), mat);
      magThrough.position.set((magFrontX + magRearX) * 0.5, -magD * 0.5, 0);
      cutterGrp.add(magThrough);
      const lowerFlange = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(magFrontX - magRearX) + 0.60, 0.32, magW + 0.28), mat);
      lowerFlange.position.set((magFrontX + magRearX) * 0.5, -1.90, 0);
      cutterGrp.add(lowerFlange);
      const lowerTang = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.22, 0.58), mat);
      lowerTang.position.set(magRearX - 1.25, -1.78, 0);
      cutterGrp.add(lowerTang);

      // 4. 3/8" OD Bedding Pillar & Action Screw Through-Bores
      const fX = rifle.frontScrewX !== undefined ? rifle.frontScrewX : -0.65;
      const rX = rifle.rearScrewX !== undefined ? rifle.rearScrewX : -(recLen + 0.50);
      [fX, rX].forEach(sx => {
        const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.1875, 0.1875, 3.2, 20), mat);
        bore.position.set(sx, -1.2, 0);
        cutterGrp.add(bore);
      });

      cutterGrp.updateMatrixWorld(true);
      const meshes = [];
      cutterGrp.traverse(o => { if (o.isMesh) meshes.push(o); });
      downloadBlob(meshesToBinarySTL(meshes), `${rifle.id}_${state.presetId}_upper_lower_inlet_cutters_${unit}.stl`);
      meshes.forEach(m => { if (m.geometry) m.geometry.dispose(); });
      mat.dispose();
      showToast(`Exported 3D Upper + Lower Inlet Cutters (.STL in ${unit.toUpperCase()})`);
    }

    /**
     * Exports all currently visible non-helper assembly meshes to a single binary STL.
     * Excludes ergonomics overlays and studio helpers via `isHelperOrOverlayObject`.
     */
    function exportCompleteAssemblySTL() {
      if (!getRifleGroup()) return;
      const { unit } = getStlExportUnitInfo();
      const allMeshes = [];
      getRifleGroup().traverse(obj => { if (obj.isMesh && obj.geometry && isObjectVisibleInTree(obj) && !isHelperOrOverlayObject(obj)) allMeshes.push(obj); });
      if (!allMeshes.length) { showToast('No 3D meshes available to export'); return; }
      downloadBlob(meshesToBinarySTL(allMeshes), `${state.rifleId}_${state.presetId}_complete_assembly_${unit}.stl`);
      showToast(`Exported Complete 3D Assembly (.STL in ${unit.toUpperCase()})`);
    }


  return {
    downloadBlob,
    getStlExportUnitInfo,
    meshesToBinarySTL,
    exportStockSTL,
    exportActionSTL,
    export2DDXF,
    exportCurrentCAD,
    generateTwoSidedCncDxf,
    exportInletCuttersSTL,
    exportCompleteAssemblySTL,
  };
}
