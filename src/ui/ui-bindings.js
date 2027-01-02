/**
 * @module ui/ui-bindings
 * One-time DOM event wiring for the sidebar, WebGL viewport, GLB auto-loader,
 * ergonomics overlays, station slicers, and database specs dashboard.
 *
 * Responsiveness invariants:
 * - Continuous slider `input` handlers update numeric text readouts immediately
 *   while coalescing 3D/2D geometry rebuilds via `requestAnimationFrame`
 *   (`scheduleRebuildRifle3D` / `bpSliceRafId`).
 * - Text search inputs debounce DOM re-renders by `120 ms`.
 */
import { AUTO_GLB_MAP, PROCEDURAL_PRIORITY_IDS, resolveGlbUrl } from '../config/glb-map.js?v=146';

/**
 * Idempotently binds all studio UI controls (guarded by `window.__gssBootstrapped`).
 *
 * @param {object} ctx - Shared state, scene, renderer, and exporter callbacks from `app.js`.
 */
export function bindStudioUI(ctx) {
  const {
    state, RIFLE_PROFILES, STOCK_PRESETS, SKIN_CATALOG,
    sceneMgr, initThreeJS, applyLightingPreset, setCameraPreset, mountWebGLIntoActiveHost, resizeWebGL,
    rebuildRifle3D, scheduleRebuildRifle3D, scheduleActionMotionUpdate, redrawAllBlueprints, syncUIAndScene, fmtDim,
    populateRifleDropdown, renderSliders, initSkinSwatches, renderStylesGuide,
    renderSpecsPane, renderSchematicsCatalog, renderCad3DSources, renderAssemblyPartsList,
    handleDatabaseImport, selectRifle, applyPreset, switchPane,
    exportStockSTL, exportActionSTL, export2DDXF, exportCurrentCAD,
    generateTwoSidedCncDxf, exportInletCuttersSTL, exportCompleteAssemblySTL,
    showToast, getActiveCanadianClass, setActiveCanadianClass,
    getActiveDbCategory, setActiveDbCategory, CALIPER_STORAGE_KEY
  } = ctx;

  const THREE = window.THREE;
  window.AUTO_GLB_MAP = AUTO_GLB_MAP;

      if (window.__gssBootstrapped) return;
      window.__gssBootstrapped = true;
      if (window.lucide) window.lucide.createIcons();
      try { populateRifleDropdown(); } catch (err) { console.error('populateRifleDropdown:', err); }
      try { renderSliders(); } catch (err) { console.error('renderSliders:', err); }
      try { initSkinSwatches(); } catch (err) { console.error('initSkinSwatches:', err); }
      try { renderStylesGuide(); } catch (err) { console.error('renderStylesGuide:', err); }
      try { renderSpecsPane(); } catch (err) { console.error('renderSpecsPane:', err); }
      try { renderSchematicsCatalog(); } catch (err) { console.error('renderSchematicsCatalog:', err); }
      try { renderCad3DSources(); } catch (err) { console.error('renderCad3DSources:', err); }
      document.querySelectorAll('.db-ca-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          setActiveCanadianClass(btn.dataset.ca);
          document.querySelectorAll('.db-ca-btn').forEach(b => {
            const on = b.dataset.ca === getActiveCanadianClass();
            b.className = on
              ? 'db-ca-btn px-2 py-1 text-[11px] rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'db-ca-btn px-2 py-1 text-[11px] rounded-md bg-slate-800 text-slate-300 border border-slate-700';
          });
          renderSpecsPane();
        });
      });
      document.getElementById('rifle-select').addEventListener('change', e => selectRifle(e.target.value));
      document.getElementById('dash-rifle-select')?.addEventListener('change', e => selectRifle(e.target.value));
      document.getElementById('inp-import-db').addEventListener('change', e => {
        if (e.target.files && e.target.files[0]) handleDatabaseImport(e.target.files[0]);
        e.target.value = '';
      });
      const dbSearchEl = document.getElementById('db-search-input');
      if (dbSearchEl) {
        let dbSearchTimer = 0;
        dbSearchEl.addEventListener('input', () => {
          clearTimeout(dbSearchTimer);
          dbSearchTimer = setTimeout(() => renderSpecsPane(), 120);
        });
      }
      try { initThreeJS(); } catch (err) { console.error('WebGL init warning:', err); }
      try { syncUIAndScene(); } catch (err) { console.error('syncUIAndScene init warning:', err); }
      let initPane = 'assembly'; try { initPane = localStorage.getItem('gss_startup_pane') || 'assembly'; } catch (e) {}
      try { switchPane(initPane); } catch (err) { console.error('switchPane init warning:', err); }

      // Sidebar focus toggle
      const sbToggleBtn = document.getElementById('btn-toggle-sidebar');
      if (sbToggleBtn) {
        sbToggleBtn.addEventListener('click', () => {
          const sb = document.getElementById('control-sidebar');
          const collapsed = sb.classList.toggle('hidden');
          sbToggleBtn.classList.toggle('bg-blue-500/25', collapsed);
          sbToggleBtn.classList.toggle('border-blue-500/50', collapsed);
          setTimeout(() => {
            mountWebGLIntoActiveHost();
            window.dispatchEvent(new Event('resize'));
            redrawAllBlueprints();
          }, 40);
        });
      }
      // Rifle buttons
      document.querySelectorAll('.rifle-btn').forEach(btn => {
        btn.addEventListener('click', () => selectRifle(btn.dataset.rifle));
      });
      // Preset dropdown
      document.getElementById('preset-select').addEventListener('change', e => {
        applyPreset(e.target.value);
        const pr = STOCK_PRESETS[state.presetId];
        if (pr) showToast(`Preset: ${pr.name}`);
      });
      // Finishes & Features
      document.getElementById('finish-select').addEventListener('change', e => { state.finish = e.target.value; syncUIAndScene(); });
      document.getElementById('metal-select').addEventListener('change', e => { state.metalFinish = e.target.value; syncUIAndScene(); });
      document.getElementById('cheek-select').addEventListener('change', e => {
        state.params.cheekStyle = e.target.value;
        if (e.target.value !== 'none' && state.params.cheekRelief < 0.08) state.params.cheekRelief = 0.20;
        syncUIAndScene();
      });
      document.getElementById('forend-tip-select').addEventListener('change', e => { state.params.forendTip = e.target.value; syncUIAndScene(); });
      document.getElementById('chk-checkering').addEventListener('change', e => { state.showCheckering = e.target.checked; syncUIAndScene(); });
      const _gripCapEl = document.getElementById('chk-grip-cap'); if (_gripCapEl) _gripCapEl.addEventListener('change', e => { state.showGripCap = e.target.checked; syncUIAndScene(); });
      document.getElementById('chk-action').addEventListener('change', e => { state.showAction = e.target.checked; syncUIAndScene(); });
      // Hybrid .GLB / .GLTF Barreled Action Import
      const glbInp = document.getElementById('inp-import-glb');
      const glbClearBtn = document.getElementById('btn-clear-glb');
      const glbStatus = document.getElementById('glb-status-label');
      if (glbInp) {
        glbInp.addEventListener('change', e => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          if (!window.THREE || !THREE.GLTFLoader) {
            showToast('GLTFLoader unavailable offline — connect to load .GLB');
            e.target.value = '';
            return;
          }
          const reader = new FileReader();
          reader.onload = ev => {
            try {
              const loader = new THREE.GLTFLoader();
              loader.parse(ev.target.result, '', gltf => {
                const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
                if (!root) { showToast('Empty .GLB scene'); return; }
                const box = new THREE.Box3().setFromObject(root);
                const size = new THREE.Vector3();
                const center = new THREE.Vector3();
                box.getSize(size); box.getCenter(center);
                const rifle = RIFLE_PROFILES[state.rifleId] || { barrelLength: 22, receiverLen: 8 };
                const targetLen = (rifle.barrelLength || 22) + (rifle.receiverLen || 8);
                const maxAxis = Math.max(size.x, size.y, size.z, 0.001);
                const scale = targetLen / maxAxis;
                const wrap = new THREE.Group();
                root.position.sub(center);
                if (size.z > size.x && size.z >= size.y) root.rotation.y = Math.PI / 2;
                else if (size.y > size.x && size.y >= size.z) root.rotation.z = -Math.PI / 2;
                wrap.add(root);
                wrap.scale.setScalar(scale);
                wrap.position.set(targetLen * 0.22, 0.0, 0);
                window.__gssCustomGlbAction = wrap;
                if (glbStatus) glbStatus.textContent = file.name.slice(0, 18);
                if (glbClearBtn) glbClearBtn.classList.remove('hidden');
                rebuildRifle3D();
                showToast(`Loaded .GLB action: ${file.name}`);
              }, err => {
                console.error('GLB parse error:', err);
                showToast('Could not parse .GLB/.GLTF file');
              });
            } catch (err) {
              console.error('GLB loader error:', err);
              showToast('Failed to load .GLB file');
            }
          };
          reader.readAsArrayBuffer(file);
          e.target.value = '';
        });
      }

      // Using imported 275-footprint AUTO_GLB_MAP from ../config/glb-map.js
      async function loadEmbeddedGlbFromGz(fpKey, rifleId) {
        const map = window.__GSS_EMBEDDED_GLB_GZ;
        if (!map) return false;
        const b64 = map[fpKey] || (fpKey === 'steyr_m95m' ? map['steyr_m95'] : null);
        if (!b64) return false;
        try {
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const ds = new DecompressionStream('gzip');
          const decompressed = new Response(new Blob([bytes]).stream().pipeThrough(ds));
          const buf = await decompressed.arrayBuffer();
          if (state.rifleId !== rifleId) return true;
          const loader = new THREE.GLTFLoader();
          loader.parse(buf, '', gltf => {
            const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
            if (!root || state.rifleId !== rifleId) return;
            const wrap = new THREE.Group();
            wrap.add(root);
            window.__gssCustomGlbAction = wrap;
            window.__gssAutoGlbActive = true;
            if (glbStatus) glbStatus.textContent = `${fpKey}.glb`;
            if (glbClearBtn) glbClearBtn.classList.remove('hidden');
            rebuildRifle3D();
          }, err => console.warn('Embedded GLB parse error:', err));
          return true;
        } catch (err) {
          console.warn('Embedded GLB decompress error:', err);
          return false;
        }
      }

      let _autoGlbReqSeq = 0;
      const disposeGlbAction = (grp) => {
        if (!grp) return;
        grp.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) {
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach((m) => {
              if (!m) return;
              ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap', 'emissiveMap'].forEach((k) => {
                if (m[k] && !m[k].userData?.sharedCached) m[k].dispose();
              });
              m.dispose();
            });
          }
        });
      };
      const clearAutoGlbAction = () => {
        if (window.__gssCustomGlbAction) {
          disposeGlbAction(window.__gssCustomGlbAction);
          window.__gssCustomGlbAction = null;
        }
        window.__gssAutoGlbActive = false;
      };

      window.tryAutoLoadGlb = function(rifleId) {
        const reqSeq = ++_autoGlbReqSeq;
        const chk = document.getElementById('chk-auto-glb');
        if (!chk || !chk.checked) return;
        if (!window.THREE || !THREE.GLTFLoader) return;
        const r = RIFLE_PROFILES[rifleId];
        if (PROCEDURAL_PRIORITY_IDS.has(rifleId)) {
          if (window.__gssAutoGlbActive) {
            clearAutoGlbAction();
            if (glbStatus) glbStatus.textContent = 'Procedural (Photo-Calibrated)';
            rebuildRifle3D();
          }
          return;
        }
        const fpKey = r && r.footprintId ? r.footprintId.toLowerCase() : null;
        if (fpKey && window.__GSS_EMBEDDED_GLB_GZ) {
          loadEmbeddedGlbFromGz(fpKey, rifleId);
          return;
        }
        if (window.location.protocol === 'file:') return;
        const url = resolveGlbUrl(r);
        if (!url) {
          if (window.__gssAutoGlbActive) {
            clearAutoGlbAction();
            if (glbStatus) glbStatus.textContent = 'Procedural';
            rebuildRifle3D();
          }
          return;
        }
        const loader = new THREE.GLTFLoader();
        loader.load(url, gltf => {
          const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
          if (!root) return;
          if (reqSeq !== _autoGlbReqSeq || state.rifleId !== rifleId) {
            disposeGlbAction(root);
            return;
          }
          clearAutoGlbAction();
          const wrap = new THREE.Group();
          wrap.add(root);
          window.__gssCustomGlbAction = wrap;
          window.__gssAutoGlbActive = true;
          if (glbStatus) glbStatus.textContent = url.split('/').pop();
          if (glbClearBtn) glbClearBtn.classList.remove('hidden');
          rebuildRifle3D();
        }, undefined, (err) => {
          if (reqSeq !== _autoGlbReqSeq || state.rifleId !== rifleId) return;
          console.warn('Auto GLB load failed:', url, err);
          if (glbStatus) glbStatus.textContent = 'Procedural (GLB unavailable)';
        });
      };
      document.getElementById('chk-auto-glb')?.addEventListener('change', e => {
        state.autoGlb = e.target.checked;
        if (!state.autoGlb && window.__gssAutoGlbActive) {
          clearAutoGlbAction();
          window.__gssAutoGlbActive = false;
          if (glbStatus) glbStatus.textContent = 'Procedural';
          rebuildRifle3D();
        } else if (state.autoGlb) {
          window.tryAutoLoadGlb(state.rifleId);
        }
      });

      // Ergonomics & Fit Overlay Controls
      const updateErgoReadouts = () => {
        const p = state.params || {};
        const r = RIFLE_PROFILES[state.rifleId] || {};
        const fp = (window.FOOTPRINT_LIBRARY || {})[r.footprintId] || {};
        const lopEl = document.getElementById('ergo-lop-readout');
        const dropEl = document.getElementById('ergo-drop-readout');
        const flEl = document.getElementById('ergo-float-readout');
        if (lopEl) lopEl.textContent = (p.lop || 13.5).toFixed(2) + '"';
        if (dropEl) dropEl.textContent = (p.combDrop || 0.55).toFixed(2) + '"';
        if (flEl) flEl.textContent = (fp.tolerances?.freeFloatGap_in ?? 0.040).toFixed(3) + '"';
      };
      window.updateErgoReadouts = updateErgoReadouts;
      document.getElementById('chk-ergo-overlay')?.addEventListener('change', e => {
        state.showErgoOverlay = e.target.checked;
        rebuildRifle3D();
      });
      document.getElementById('rng-scope-height')?.addEventListener('input', e => {
        state.scopeHeightIn = parseFloat(e.target.value);
        const lbl = document.getElementById('val-scope-height');
        if (lbl) lbl.textContent = state.scopeHeightIn.toFixed(2) + '"';
        if (state.showErgoOverlay) (scheduleRebuildRifle3D || rebuildRifle3D)();
      });
      document.getElementById('rng-eye-relief')?.addEventListener('input', e => {
        state.eyeReliefIn = parseFloat(e.target.value);
        const lbl = document.getElementById('val-eye-relief');
        if (lbl) lbl.textContent = state.eyeReliefIn.toFixed(2) + '"';
        if (state.showErgoOverlay) (scheduleRebuildRifle3D || rebuildRifle3D)();
      });

      // Workshop Export: 1:1 Inlet Blueprint (.SVG) & Printable Bedding Sheet
      document.getElementById('btn-exp-inlet-svg')?.addEventListener('click', () => {
        const r = RIFLE_PROFILES[state.rifleId] || { name: state.rifleId, barrelLength: 22, receiverLen: 8, breechOD: 1.25, muzzleOD: 0.65 };
        const fp = (window.FOOTPRINT_LIBRARY || {})[r.footprintId] || {};
        const sc = fp.actionScrews || {};
        const lug = fp.recoilLug || {};
        const low = fp.lowerInlet || {};
        const c2c = sc.centerToCenter_in;
        const fx = sc.frontX_in ?? 0.75;
        const rx = sc.rearX_in ?? (c2c ? fx - c2c : -5.75);
        const bOd = fp.barrelChannel?.pointA_in || r.breechOD || 1.25;
        const mOd = fp.barrelChannel?.pointB_in || r.muzzleOD || 0.75;
        const recW = fp.receiverWidth_in || 1.38;
        const recLen = r.receiverLen || 8.0;
        const ox = 10, oy = 3.5; // SVG origin offset in inches
        const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="32in" height="7in" viewBox="0 0 32 7">
  <rect width="32" height="7" fill="#ffffff"/>
  <g stroke="#0f172a" stroke-width="0.02" fill="none">
    <text x="0.5" y="0.6" font-size="0.28" font-family="monospace" fill="#0f172a">${r.name} — 1:1 CNC Inlet Blueprint (${fp.footprintId || 'CUSTOM'})</text>
    <text x="0.5" y="0.95" font-size="0.18" font-family="monospace" fill="#475569">C2C: ${c2c ? c2c.toFixed(3)+'"' : 'Single Screw'} | Pt A: ${bOd.toFixed(3)}" | Pt B (9"): ${mOd.toFixed(3)}" | Lug: ${(lug.width_in||1.25).toFixed(3)}"W x ${(lug.thickness_in||0.25).toFixed(3)}"T</text>
    <line x1="1" y1="${oy}" x2="26" y2="${oy}" stroke="#94a3b8" stroke-dasharray="0.15 0.1"/>
    <rect x="29.8" y="0.45" width="1" height="1" stroke="#dc2626" stroke-width="0.03"/><text x="29.8" y="1.72" font-size="0.16" font-family="monospace" fill="#dc2626">1.00" SCALE</text>
    <!-- Receiver & Barrel Channel Top View -->
    <polygon points="${ox},${oy - bOd/2} ${ox + 9},${oy - mOd/2} ${ox + 9},${oy + mOd/2} ${ox},${oy + bOd/2}" stroke="#2563eb"/>
    <rect x="${ox - recLen}" y="${oy - recW/2}" width="${recLen}" height="${recW}" stroke="#0f172a"/>
    <!-- Recoil Lug Pocket at X=0 -->
    <rect x="${ox - (lug.thickness_in||0.25)/2}" y="${oy - (lug.width_in||1.25)/2}" width="${lug.thickness_in||0.25}" height="${lug.width_in||1.25}" stroke="#dc2626"/>
    <!-- Action Screw Centers -->
    <circle cx="${ox + fx}" cy="${oy}" r="${(sc.pillarOD_in||0.375)/2}" stroke="#059669"/>
    ${c2c ? `<circle cx="${ox + rx}" cy="${oy}" r="${(sc.pillarOD_in||0.375)/2}" stroke="#059669"/>` : ''}
    <!-- Mag Well -->
    ${low.magWellStartX_in ? `<rect x="${ox + low.magWellStartX_in}" y="${oy - (low.magWellWidth_in||0.95)/2}" width="${(low.magWellEndX_in||0.45) - low.magWellStartX_in}" height="${low.magWellWidth_in||0.95}" stroke="#d97706" stroke-dasharray="0.08 0.05"/>` : ''}
  </g>
</svg>`;
        const blob = new Blob([svg], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${state.rifleId}_inlet_blueprint.svg`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast('Exported 1:1 Inlet Blueprint (.SVG)');
      });

      document.getElementById('btn-exp-bedding-sheet')?.addEventListener('click', () => {
        const r = RIFLE_PROFILES[state.rifleId] || { name: state.rifleId, caliber: '' };
        const fp = (window.FOOTPRINT_LIBRARY || {})[r.footprintId] || {};
        const sc = fp.actionScrews || {};
        const lug = fp.recoilLug || {};
        const tol = fp.tolerances || {};
        const docHtml = `<!doctype html><html><head><meta charset="utf-8"><title>${r.name} Bedding Sheet</title>
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:28px auto;color:#111}h1{font-size:20px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:14px}td,th{border:1px solid #cbd5e1;padding:7px 10px;text-align:left;font-size:13px}th{background:#f1f5f9}.muted{color:#475569;font-size:12px}</style></head>
<body><h1>${r.name} — Workshop Bedding &amp; Torque Sheet</h1>
<div class="muted">Footprint: ${fp.footprintId || 'N/A'} | Source: ${sc.source || 'Factory Spec'}</div>
<table>
<tr><th>Parameter</th><th>Specification</th></tr>
<tr><td>Action Screw Center-to-Center</td><td>${sc.centerToCenter_in ? sc.centerToCenter_in.toFixed(3)+'"' : 'Single Takedown Screw'}</td></tr>
<tr><td>Thread Pitch &amp; Pillar OD</td><td>${sc.threadSpec || '1/4-28 UNF'} | Pillar OD ${(sc.pillarOD_in||0.375).toFixed(3)}"</td></tr>
<tr><td>Recoil Lug Pocket</td><td>${lug.type || 'Standard'} — ${(lug.width_in||1.25).toFixed(3)}" W × ${(lug.thickness_in||0.25).toFixed(3)}" T × ${(lug.depthBelowReceiver_in||0.6).toFixed(3)}" D</td></tr>
<tr><td>Free-Float Gap / Bedding Skim</td><td>${(tol.freeFloatGap_in||0.04).toFixed(3)}" float / ${(tol.beddingSkim_in||0.03).toFixed(3)}" skim</td></tr>
<tr><td>Tang Relief / Min Sidewall</td><td>${(tol.tangRelief_in||0.02).toFixed(3)}" relief / ${(tol.sidewallMin_in||0.275).toFixed(3)}" min wall</td></tr>
<tr><td>Recommended Action Torque</td><td>55–65 in-lb (Steel Bottom Metal) / 35–45 in-lb (Polymer/Wood w/o Pillars)</td></tr>
</table><script>window.print && setTimeout(()=>window.print(), 250);<\/script></body></html>`;
        const w = window.open('', '_blank');
        if (w) { w.document.write(docHtml); w.document.close(); }
        else {
          const blob = new Blob([docHtml], { type: 'text/html' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${state.rifleId}_bedding_sheet.html`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        showToast('Generated Bedding & Torque Sheet');
      });

      if (glbClearBtn) {
        glbClearBtn.addEventListener('click', () => {
          window.__gssCustomGlbAction = null;
          if (glbStatus) glbStatus.textContent = 'Procedural';
          glbClearBtn.classList.add('hidden');
          rebuildRifle3D();
          showToast('Restored procedural barreled action');
        });
      }
      document.getElementById('chk-scope').addEventListener('change', e => { state.showScope = e.target.checked; syncUIAndScene(); });
      document.getElementById('chk-xray').addEventListener('change', e => { state.xrayMode = e.target.checked; syncUIAndScene(); });
      document.getElementById('chk-picrail').addEventListener('change', e => { state.showPicRail = e.target.checked; syncUIAndScene(); });
      document.getElementById('chk-bipod').addEventListener('change', e => { state.showBipod = e.target.checked; syncUIAndScene(); });
      document.getElementById('chk-arca').addEventListener('change', e => { state.showMlokArca = e.target.checked; syncUIAndScene(); });
      document.getElementById('chk-brake').addEventListener('change', e => { state.showMuzzleBrake = e.target.checked; syncUIAndScene(); });
      document.getElementById('btn-unit-toggle').addEventListener('click', () => {
        state.metricUnits = !state.metricUnits;
        syncUIAndScene();
        showToast(state.metricUnits ? 'Switched to Metric (mm)' : 'Switched to Imperial (in)');
      });
      // Camera & Lighting
      const updateCamBtnHighlights = activeCam => {
        document.querySelectorAll('.cam-btn').forEach(b => {
          const on = b.dataset.cam === activeCam;
          b.className = on
            ? 'cam-btn px-2 py-1 text-[11px] rounded bg-blue-500/25 text-blue-200 border border-blue-500/60 font-medium'
            : 'cam-btn px-2 py-1 text-[11px] rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700';
        });
      };
      document.querySelectorAll('.cam-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          setCameraPreset(btn.dataset.cam);
          updateCamBtnHighlights(btn.dataset.cam);
        });
      });
      document.getElementById('lighting-select').addEventListener('change', e => { state.lighting = e.target.value; applyLightingPreset(); });
      document.getElementById('btn-zoom-in').addEventListener('click', () => {
        sceneMgr.getTargetSpherical().radius = Math.max(9, sceneMgr.getTargetSpherical().radius - 4.5); sceneMgr.requestRender();
      });
      document.getElementById('btn-zoom-out').addEventListener('click', () => {
        sceneMgr.getTargetSpherical().radius = Math.min(62, sceneMgr.getTargetSpherical().radius + 4.5); sceneMgr.requestRender();
      });
      document.getElementById('btn-cam-reset').addEventListener('click', () => {
        setCameraPreset('iso');
        updateCamBtnHighlights('iso');
      });
      document.getElementById('btn-autorotate').addEventListener('click', e => {
        state.autoRotate = !state.autoRotate;
        if (state.autoRotate) sceneMgr.requestRender();
        e.currentTarget.className = state.autoRotate
          ? 'px-2 py-1 text-[11px] rounded bg-blue-500/25 border border-blue-500/60 text-blue-200 flex items-center gap-1 font-medium'
          : 'px-2 py-1 text-[11px] rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 flex items-center gap-1';
      });
      // Station Slicer Sliders
      let bpSliceRafId = 0;
      ['quad-station-slider', 'bp-station-slider'].forEach(id => {
        document.getElementById(id).addEventListener('input', e => {
          state.inspectX = parseFloat(e.target.value);
          document.getElementById('quad-station-readout').textContent = `X = ${fmtDim(state.inspectX)}`;
          document.getElementById('bp-station-readout').textContent = fmtDim(state.inspectX);
          if (!bpSliceRafId) {
            bpSliceRafId = requestAnimationFrame(() => {
              bpSliceRafId = 0;
              redrawAllBlueprints();
            });
          }
        });
      });
      // Assembly Mode Button Highlights & Sliders
      const updateAsmModeHighlight = mode => {
        document.querySelectorAll('.asm-mode-btn').forEach(b => {
          const on = b.dataset.asmMode === mode;
          b.className = on
            ? 'asm-mode-btn px-2 py-1 text-[11px] rounded bg-blue-500/25 border border-blue-500/60 text-blue-200 font-medium'
            : 'asm-mode-btn px-2 py-1 text-[11px] rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300';
        });
      };
      document.getElementById('sl-explode').addEventListener('input', e => {
        state.explodePct = parseInt(e.target.value, 10);
        document.getElementById('val-explode').textContent = `${state.explodePct}%`;
        updateAsmModeHighlight(state.explodePct === 0 ? 'assembled' : (state.explodePct === 60 ? 'exploded' : null));
        (scheduleActionMotionUpdate || scheduleRebuildRifle3D)();
      });
      document.getElementById('sl-cycle').addEventListener('input', e => {
        state.cyclePct = parseInt(e.target.value, 10);
        document.getElementById('val-cycle').textContent = `${state.cyclePct}%`;
        (scheduleActionMotionUpdate || scheduleRebuildRifle3D)();
      });
      document.getElementById('btn-asm-assembled').addEventListener('click', () => {
        state.explodePct = 0; state.cyclePct = 0;
        document.getElementById('sl-explode').value = 0; document.getElementById('val-explode').textContent = '0%';
        document.getElementById('sl-cycle').value = 0; document.getElementById('val-cycle').textContent = '0%';
        updateAsmModeHighlight('assembled');
        (scheduleActionMotionUpdate || scheduleRebuildRifle3D)();
      });
      document.getElementById('btn-asm-exploded').addEventListener('click', () => {
        state.explodePct = 60;
        document.getElementById('sl-explode').value = 60; document.getElementById('val-explode').textContent = '60%';
        updateAsmModeHighlight('exploded');
        (scheduleActionMotionUpdate || scheduleRebuildRifle3D)();
      });
      document.getElementById('btn-asm-trigger-zoom').addEventListener('click', () => {
        sceneMgr.getTargetFocus().set(-5.6, -1.2, 0);
        Object.assign(sceneMgr.getTargetSpherical(), { theta: 0.28, phi: 1.44, radius: 10.5 }); sceneMgr.requestRender();
        updateAsmModeHighlight('trigger');
      });

      // Slide-Out Settings Drawer & UI Customization Wiring
      const drawerBackdrop = document.getElementById('settings-drawer-backdrop');
      const drawerPanel = document.getElementById('settings-drawer');
      const openSettingsDrawer = () => {
        syncSettingsDrawer();
        drawerBackdrop.classList.remove('hidden');
        requestAnimationFrame(() => drawerPanel.classList.remove('translate-x-full'));
      };
      const closeSettingsDrawer = () => {
        drawerPanel.classList.add('translate-x-full');
        setTimeout(() => drawerBackdrop.classList.add('hidden'), 180);
      };
      const applyAccentTheme = theme => {
        const themes = {
          blue: { label: 'Steel Blue', accent: '#3b82f6', soft: 'rgba(59, 130, 246, 0.22)' },
          cyan: { label: 'Tactical Cyan', accent: '#06b6d4', soft: 'rgba(6, 182, 212, 0.22)' },
          emerald: { label: 'Gunmetal Emerald', accent: '#10b981', soft: 'rgba(16, 185, 129, 0.22)' },
          amber: { label: 'Walnut Amber', accent: '#f59e0b', soft: 'rgba(245, 158, 11, 0.22)' }
        };
        const t = themes[theme] || themes.blue;
        document.documentElement.style.setProperty('--accent', t.accent);
        document.documentElement.style.setProperty('--accent-soft', t.soft);
        document.getElementById('set-theme-badge').textContent = t.label;
        try { localStorage.setItem('gss_accent_theme', theme); } catch (e) {}
      };
      const applyFontScale = pct => {
        document.documentElement.style.fontSize = `${pct}%`;
        try { localStorage.setItem('gss_font_scale', String(pct)); } catch (e) {}
      };
      const applySidebarPos = pos => {
        const shell = document.getElementById('workspace-shell');
        const sb = document.getElementById('control-sidebar');
        if (pos === 'right') {
          shell.classList.add('lg:flex-row-reverse');
          sb.classList.remove('lg:border-r');
          sb.classList.add('lg:border-l');
        } else {
          shell.classList.remove('lg:flex-row-reverse');
          sb.classList.remove('lg:border-l');
          sb.classList.add('lg:border-r');
        }
        try { localStorage.setItem('gss_sidebar_pos', pos); } catch (e) {}
      };
      const applyCompactSidebar = enabled => {
        const sb = document.getElementById('control-sidebar');
        sb.classList.toggle('p-2', !!enabled);
        sb.classList.toggle('space-y-1', !!enabled);
        try { localStorage.setItem('gss_compact_ui', enabled ? '1' : '0'); } catch (e) {}
      };
      const applyHighContrast = enabled => {
        document.body.classList.toggle('ui-high-contrast', !!enabled);
        try { localStorage.setItem('gss_high_contrast', enabled ? '1' : '0'); } catch (e) {}
      };
      const applyViewportBg = hex => {
        const _sc = sceneMgr.getScene(); if (_sc) { _sc.background = new THREE.Color(hex); sceneMgr.requestRender(); }
        try { localStorage.setItem('gss_viewport_bg', hex); } catch (e) {}
      };
      const applyCameraFov = fov => {
        const val = Math.max(22, Math.min(60, Number(fov) || 32));
        if (sceneMgr.getCamera()) { sceneMgr.getCamera().fov = val; sceneMgr.getCamera().updateProjectionMatrix(); sceneMgr.requestRender(); }
        document.getElementById('set-fov-val').textContent = `${val}°`;
        try { localStorage.setItem('gss_camera_fov', String(val)); } catch (e) {}
      };
      const applyBpTheme = theme => {
        const bp = document.getElementById('pane-blueprints');
        bp.classList.remove('bp-theme-blueprint', 'bp-theme-light');
        if (theme === 'blueprint') bp.classList.add('bp-theme-blueprint');
        if (theme === 'light') bp.classList.add('bp-theme-light');
        try { localStorage.setItem('gss_bp_theme', theme); } catch (e) {}
      };
      const syncSettingsDrawer = () => {
        document.getElementById('set-unit-in').className = !state.metricUnits
          ? 'set-unit-btn px-2.5 py-0.5 rounded text-[11px] font-mono bg-blue-500/25 text-blue-200 border border-blue-500/60'
          : 'set-unit-btn px-2.5 py-0.5 rounded text-[11px] font-mono text-slate-300 border border-transparent';
        document.getElementById('set-unit-mm').className = state.metricUnits
          ? 'set-unit-btn px-2.5 py-0.5 rounded text-[11px] font-mono bg-blue-500/25 text-blue-200 border border-blue-500/60'
          : 'set-unit-btn px-2.5 py-0.5 rounded text-[11px] font-mono text-slate-300 border border-transparent';
        document.getElementById('set-show-grid').checked = sceneMgr.getStudioGrid() ? sceneMgr.getStudioGrid().visible : true;
        document.getElementById('set-show-axes').checked = state.showAxes;
        document.getElementById('set-show-toasts').checked = state.showToasts;
        document.getElementById('set-part-tooltips').checked = state.showPartTooltips;
        document.getElementById('set-explode-pct').value = state.explodePct;
        document.getElementById('set-explode-val').textContent = `${state.explodePct}%`;
        try {
          const mapSel = [
            ['gss_startup_pane', 'set-startup-pane'],
            ['gss_accent_theme', 'set-accent-theme'],
            ['gss_font_scale', 'set-font-scale'],
            ['gss_sidebar_pos', 'set-sidebar-pos'],
            ['gss_viewport_bg', 'set-viewport-bg'],
            ['gss_bp_theme', 'set-bp-theme'],
            ['gss_cad_units', 'set-cad-units'],
            ['gss_db_cat', 'set-db-cat']
          ];
          mapSel.forEach(([k, id]) => { const v = localStorage.getItem(k); const _el = document.getElementById(id); if (v && _el) _el.value = v; });
          const fov = localStorage.getItem('gss_camera_fov');
          if (fov) { document.getElementById('set-camera-fov').value = fov; document.getElementById('set-fov-val').textContent = `${fov}°`; }
          document.getElementById('set-compact-ui').checked = localStorage.getItem('gss_compact_ui') === '1';
          document.getElementById('set-high-contrast').checked = localStorage.getItem('gss_high_contrast') === '1';
        } catch (e) {}
      };
      document.getElementById('btn-settings').addEventListener('click', openSettingsDrawer);

      // =========================================================================
      // DASHBOARD LAUNCHER, 4-QUADRANT MODES, LEFT APP MENU & HONED BASELINE LOCK
      // =========================================================================
      if (!window.__gssDashboardWired) {
        window.__gssDashboardWired = true;
        const dashView = document.getElementById('dashboard-view');
        const studioHeader = document.querySelector('header.studio-header');
        const workspaceShell = document.getElementById('workspace-shell');
        const appMenuBackdrop = document.getElementById('app-menu-backdrop');
        const appMenuDrawer = document.getElementById('app-menu-drawer');

        const openAppMenu = () => {
          if (!appMenuBackdrop || !appMenuDrawer) return;
          appMenuBackdrop.classList.remove('hidden');
          requestAnimationFrame(() => appMenuDrawer.classList.remove('-translate-x-full'));
        };
        const closeAppMenu = () => {
          if (!appMenuBackdrop || !appMenuDrawer) return;
          appMenuDrawer.classList.add('-translate-x-full');
          setTimeout(() => appMenuBackdrop.classList.add('hidden'), 180);
        };

        const showDashboard = () => {
          if (dashView) dashView.classList.remove('hidden');
          if (studioHeader) studioHeader.classList.add('hidden');
          if (workspaceShell) workspaceShell.classList.add('hidden');
          closeAppMenu();
        };

        const enterWorkspace = (paneId, { showSidebar = true } = {}) => {
          if (dashView) dashView.classList.add('hidden');
          if (studioHeader) studioHeader.classList.remove('hidden');
          if (workspaceShell) workspaceShell.classList.remove('hidden');
          const sb = document.getElementById('control-sidebar');
          if (sb) sb.classList.toggle('hidden', !showSidebar);
          switchPane(paneId);
          closeAppMenu();
          setTimeout(() => {
            try { mountWebGLIntoActiveHost(); } catch (_) {}
            window.dispatchEvent(new Event('resize'));
            try { redrawAllBlueprints(); } catch (_) {}
          }, 50);
        };

        const PRESET_MODES = {
          stock_studio: () => enterWorkspace('studio3d', { showSidebar: true }),
          mechanical_asm: () => enterWorkspace('assembly', { showSidebar: true }),
          cad_blueprint: () => enterWorkspace('quad', { showSidebar: false }),
          firearm_library: () => enterWorkspace('specs', { showSidebar: false })
        };

        document.querySelectorAll('[data-preset-mode]').forEach(btn => {
          btn.addEventListener('click', () => {
            const fn = PRESET_MODES[btn.dataset.presetMode];
            if (fn) fn();
          });
        });

        document.querySelectorAll('[data-solo-pane]').forEach(btn => {
          btn.addEventListener('click', () => {
            enterWorkspace(btn.dataset.soloPane, { showSidebar: false });
          });
        });

        ['btn-dash-menu', 'btn-header-menu'].forEach(id => {
          document.getElementById(id)?.addEventListener('click', openAppMenu);
        });
        document.getElementById('btn-app-menu-close')?.addEventListener('click', closeAppMenu);
        appMenuBackdrop?.addEventListener('click', e => {
          if (e.target === appMenuBackdrop) closeAppMenu();
        });
        document.addEventListener('keydown', e => {
          if (e.key === 'Escape' && appMenuBackdrop && !appMenuBackdrop.classList.contains('hidden')) closeAppMenu();
        });
        document.getElementById('btn-menu-dashboard')?.addEventListener('click', showDashboard);
        document.getElementById('btn-dash-settings')?.addEventListener('click', openSettingsDrawer);
        document.getElementById('btn-menu-settings')?.addEventListener('click', () => { closeAppMenu(); openSettingsDrawer(); });
        document.getElementById('btn-menu-export')?.addEventListener('click', () => { closeAppMenu(); document.getElementById('btn-export-json')?.click(); });
        document.getElementById('btn-menu-custom-rifle')?.addEventListener('click', () => { closeAppMenu(); document.getElementById('btn-open-custom-rifle')?.click(); });

        // Global "Set" button: reset & lock all models to the progressively honed default state
        const HONED_KEY = 'gss_honed_baselines_v1';
        const honedBadge = document.getElementById('dash-honed-badge');
        const refreshHonedBadge = () => {
          if (!honedBadge) return;
          let locked = !!window.__gssHonedLocked;
          try {
            const store = JSON.parse(localStorage.getItem(HONED_KEY) || '{}');
            if (store._locked) locked = true;
          } catch (_) {}
          honedBadge.classList.toggle('hidden', !locked);
        };
        document.getElementById('btn-dash-set-honed')?.addEventListener('click', () => {
          const activeId = document.getElementById('dash-rifle-select')?.value || state.rifleId;
          selectRifle(activeId);
          state.explodePct = 0;
          state.cyclePct = 0;
          const slExp = document.getElementById('sl-explode'); if (slExp) slExp.value = 0;
          const valExp = document.getElementById('val-explode'); if (valExp) valExp.textContent = '0%';
          const slCyc = document.getElementById('sl-cycle'); if (slCyc) slCyc.value = 0;
          const valCyc = document.getElementById('val-cycle'); if (valCyc) valCyc.textContent = '0%';
          const honedSnapshot = { _locked: true, _updated: new Date().toISOString(), activeRifleId: activeId, models: {} };
          Object.values(RIFLE_PROFILES).forEach(r => {
            if (r && r.id && r.defaults) {
              honedSnapshot.models[r.id] = { presetId: r.defaultPreset || 'classic_sporter', defaults: { ...r.defaults } };
            }
          });
          // Preserve current honed parameters for the active rifle as its updated default
          if (RIFLE_PROFILES[activeId]) {
            RIFLE_PROFILES[activeId].defaults = { ...state.params };
            honedSnapshot.models[activeId] = { presetId: state.presetId, defaults: { ...state.params } };
          }
          window.__gssHonedLocked = true;
          window.__gssHonedSnapshot = honedSnapshot;
          try { localStorage.setItem(HONED_KEY, JSON.stringify(honedSnapshot)); } catch (_) {}
          syncUIAndScene();
          refreshHonedBadge();
          showToast(`Default model locked (${RIFLE_PROFILES[activeId]?.name || activeId})`);
        });
        refreshHonedBadge();

        // Populate Dashboard rifle selector immediately
        const mainSel = document.getElementById('rifle-select');
        const dashSel = document.getElementById('dash-rifle-select');
        if (mainSel && dashSel) {
          dashSel.innerHTML = mainSel.innerHTML;
          dashSel.value = state.rifleId;
        }

        // Respect user-saved Default Startup View when set; otherwise show 4-Quadrant Dashboard
        let savedStartup = '';
        try { savedStartup = localStorage.getItem('gss_startup_pane') || ''; } catch (_) {}
        const validWorkspacePanes = ['studio3d', 'assembly', 'quad', 'blueprints', 'tracer', 'specs'];
        if (validWorkspacePanes.includes(savedStartup)) {
          enterWorkspace(savedStartup, { showSidebar: savedStartup === 'studio3d' || savedStartup === 'assembly' });
        } else {
          showDashboard();
        }
      }



      ['btn-settings-close', 'btn-settings-done'].forEach(id => {
        document.getElementById(id).addEventListener('click', closeSettingsDrawer);
      });
      drawerBackdrop.addEventListener('click', e => {
        if (e.target === drawerBackdrop) closeSettingsDrawer();
      });
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !drawerBackdrop.classList.contains('hidden')) closeSettingsDrawer();
      });
      document.getElementById('set-accent-theme').addEventListener('change', e => applyAccentTheme(e.target.value));
      document.getElementById('set-font-scale').addEventListener('change', e => applyFontScale(e.target.value));
      document.getElementById('set-sidebar-pos').addEventListener('change', e => applySidebarPos(e.target.value));
      document.getElementById('set-compact-ui').addEventListener('change', e => applyCompactSidebar(e.target.checked));
      document.getElementById('set-high-contrast').addEventListener('change', e => applyHighContrast(e.target.checked));
      document.getElementById('set-unit-in').addEventListener('click', () => {
        state.metricUnits = false;
        try { localStorage.setItem('gss_metric_units', '0'); } catch (e) {}
        syncSettingsDrawer(); syncUIAndScene();
      });
      document.getElementById('set-unit-mm').addEventListener('click', () => {
        state.metricUnits = true;
        try { localStorage.setItem('gss_metric_units', '1'); } catch (e) {}
        syncSettingsDrawer(); syncUIAndScene();
      });
      document.getElementById('set-startup-pane').addEventListener('change', e => {
        try { localStorage.setItem('gss_startup_pane', e.target.value); } catch (err) {}
        showToast('Saved default startup view');
      });
      document.getElementById('set-show-toasts').addEventListener('change', e => {
        state.showToasts = e.target.checked;
        try { localStorage.setItem('gss_show_toasts', e.target.checked ? '1' : '0'); } catch (err) {}
      });
      document.getElementById('set-viewport-bg').addEventListener('change', e => applyViewportBg(e.target.value));
      document.getElementById('set-camera-fov').addEventListener('input', e => applyCameraFov(e.target.value));
      document.getElementById('set-show-grid').addEventListener('change', e => {
        const _sg = sceneMgr.getStudioGrid(); if (_sg) _sg.visible = e.target.checked; sceneMgr.requestRender();
        try { localStorage.setItem('gss_show_grid', e.target.checked ? '1' : '0'); } catch (err) {}
      });
      document.getElementById('set-show-axes').addEventListener('change', e => {
        state.showAxes = e.target.checked;
        if (window.studioAxes) window.studioAxes.visible = e.target.checked;
        sceneMgr.requestRender();
        try { localStorage.setItem('gss_show_axes', e.target.checked ? '1' : '0'); } catch (err) {}
      });
      document.getElementById('set-bp-theme').addEventListener('change', e => applyBpTheme(e.target.value));
      const syncExportUnitDropdown = () => {
        const expSel = document.getElementById('exp-stl-units');
        if (!expSel) return;
        const resolved = (state.cadUnits === 'mm' || state.cadUnits === 'in')
          ? state.cadUnits
          : (state.metricUnits ? 'mm' : 'in');
        expSel.value = resolved;
      };
      document.getElementById('set-cad-units').addEventListener('change', e => {
        state.cadUnits = e.target.value;
        syncExportUnitDropdown();
        try { localStorage.setItem('gss_cad_units', e.target.value); } catch (err) {}
        showToast(`CAD export units set to ${e.target.value.toUpperCase()}`);
      });
      document.getElementById('set-part-tooltips').addEventListener('change', e => {
        state.showPartTooltips = e.target.checked;
        if (!e.target.checked) document.getElementById('asm-hover-tooltip').classList.add('hidden');
        try { localStorage.setItem('gss_part_tooltips', e.target.checked ? '1' : '0'); } catch (err) {}
      });
      document.getElementById('set-explode-pct').addEventListener('input', e => {
        state.explodePct = Number(e.target.value) || 0;
        document.getElementById('set-explode-val').textContent = `${state.explodePct}%`;
        const mainSlider = document.getElementById('sl-explode');
        if (mainSlider) { mainSlider.value = state.explodePct; }
        const valExp = document.getElementById('val-explode'); if (valExp) valExp.textContent = `${state.explodePct}%`;
        (scheduleActionMotionUpdate || scheduleRebuildRifle3D)();
      });
      document.getElementById('set-db-cat').addEventListener('change', e => {
        if (typeof setActiveDbCategory === 'function') setActiveDbCategory(e.target.value);
        try { localStorage.setItem('gss_db_cat', e.target.value); } catch (err) {}
        if (typeof renderSpecsPane === 'function') renderSpecsPane();
      });
      document.getElementById('btn-sec-collapse-all').addEventListener('click', () => {
        document.querySelectorAll('#control-sidebar details.sidebar-sec').forEach(d => { d.open = false; });
      });
      document.getElementById('btn-sec-expand-all').addEventListener('click', () => {
        document.querySelectorAll('#control-sidebar details.sidebar-sec').forEach(d => { d.open = true; });
      });
      const scraperInp = document.getElementById('set-scraper-url');
      if (scraperInp) scraperInp.addEventListener('change', e => {
        try { localStorage.setItem('gss_scraper_url', e.target.value.trim()); } catch (err) {}
        showToast('Saved Parts Scraper Proxy URL');
      });
      document.getElementById('btn-export-ui-prefs').addEventListener('click', () => {
        const profile = {
          accentTheme: document.getElementById('set-accent-theme').value,
          fontScale: document.getElementById('set-font-scale').value,
          sidebarPos: document.getElementById('set-sidebar-pos').value,
          compactUi: document.getElementById('set-compact-ui').checked,
          highContrast: document.getElementById('set-high-contrast').checked,
          metricUnits: state.metricUnits,
          startupPane: document.getElementById('set-startup-pane').value,
          viewportBg: document.getElementById('set-viewport-bg').value,
          cameraFov: document.getElementById('set-camera-fov').value,
          bpTheme: document.getElementById('set-bp-theme').value,
          cadUnits: state.cadUnits,
          dbCat: typeof getActiveDbCategory === 'function' ? getActiveDbCategory() : 'All'
        };
        const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'gun_smith_studio_ui_profile.json';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 400);
        showToast('Exported UI settings profile');
      });
      document.getElementById('btn-clear-calipers').addEventListener('click', () => {
        try { localStorage.removeItem(CALIPER_STORAGE_KEY); } catch (e) {}
        renderSpecsPane();
        showToast('Cleared saved bench caliper deltas');
      });
      document.getElementById('btn-reset-ui-prefs').addEventListener('click', () => {
        try {
          ['gss_startup_pane','gss_accent_theme','gss_font_scale','gss_sidebar_pos','gss_compact_ui',
           'gss_high_contrast','gss_metric_units','gss_show_toasts','gss_viewport_bg','gss_camera_fov',
           'gss_show_grid','gss_show_axes','gss_bp_theme','gss_cad_units','gss_part_tooltips','gss_db_cat']
            .forEach(k => localStorage.removeItem(k));
        } catch (e) {}
        applyAccentTheme('blue');
        applyFontScale(100);
        applySidebarPos('left');
        applyCompactSidebar(false);
        applyHighContrast(false);
        applyViewportBg('#11151d');
        applyCameraFov(32);
        applyBpTheme('dark');
        state.metricUnits = false;
        state.showToasts = true;
        state.showPartTooltips = true;
        state.showAxes = false;
        state.cadUnits = 'auto';
        state.explodePct = 0;
        const _sg2 = sceneMgr.getStudioGrid(); if (_sg2) _sg2.visible = true; sceneMgr.requestRender();
        if (window.studioAxes) window.studioAxes.visible = false;
        if (typeof setActiveDbCategory === 'function') setActiveDbCategory('All');
        syncSettingsDrawer();
        syncUIAndScene();
        if (typeof renderSpecsPane === 'function') renderSpecsPane();
        showToast('Reset all UI preferences to defaults');
      });

      // Restore persisted UI preferences on startup
      try {
        const savedTheme = localStorage.getItem('gss_accent_theme'); if (savedTheme) applyAccentTheme(savedTheme);
        const savedScale = localStorage.getItem('gss_font_scale'); if (savedScale) applyFontScale(savedScale);
        const savedPos = localStorage.getItem('gss_sidebar_pos'); if (savedPos) applySidebarPos(savedPos);
        if (localStorage.getItem('gss_compact_ui') === '1') applyCompactSidebar(true);
        if (localStorage.getItem('gss_high_contrast') === '1') applyHighContrast(true);
        if (localStorage.getItem('gss_metric_units') === '1') { state.metricUnits = true; syncUIAndScene(); }
        if (localStorage.getItem('gss_show_toasts') === '0') state.showToasts = false;
        const savedBg = localStorage.getItem('gss_viewport_bg'); if (savedBg) applyViewportBg(savedBg);
        const savedFov = localStorage.getItem('gss_camera_fov'); if (savedFov) applyCameraFov(savedFov);
        if (localStorage.getItem('gss_show_grid') === '0' && sceneMgr.getStudioGrid()) sceneMgr.getStudioGrid().visible = false;
        if (localStorage.getItem('gss_show_axes') === '1') { state.showAxes = true; if (window.studioAxes) window.studioAxes.visible = true; }
        const savedBp = localStorage.getItem('gss_bp_theme'); if (savedBp) applyBpTheme(savedBp);
        const savedCadU = localStorage.getItem('gss_cad_units'); if (savedCadU) state.cadUnits = savedCadU;
        syncExportUnitDropdown();
        if (localStorage.getItem('gss_part_tooltips') === '0') state.showPartTooltips = false;
        const savedDbCat = localStorage.getItem('gss_db_cat'); if (savedDbCat && typeof setActiveDbCategory === 'function') setActiveDbCategory(savedDbCat);
        const savedScraper = localStorage.getItem('gss_scraper_url');
        if (savedScraper && document.getElementById('set-scraper-url')) document.getElementById('set-scraper-url').value = savedScraper;
      } catch (e) {}
      renderAssemblyPartsList();
      const exportModal = document.getElementById('export-modal');
      document.getElementById('btn-export-json').addEventListener('click', () => { syncExportUnitDropdown(); exportModal.classList.remove('hidden'); });
      document.getElementById('btn-export-close').addEventListener('click', () => exportModal.classList.add('hidden'));
      exportModal.addEventListener('click', e => { if (e.target === exportModal) exportModal.classList.add('hidden'); });
      document.getElementById('btn-exp-stock-stl').addEventListener('click', () => { exportStockSTL(); exportModal.classList.add('hidden'); });
      document.getElementById('btn-exp-action-stl').addEventListener('click', () => { exportActionSTL(); exportModal.classList.add('hidden'); });
      document.getElementById('btn-exp-inlet-stl').addEventListener('click', () => { exportInletCuttersSTL(); exportModal.classList.add('hidden'); });
      document.getElementById('btn-exp-full-stl').addEventListener('click', () => { exportCompleteAssemblySTL(); exportModal.classList.add('hidden'); });
      document.getElementById('btn-exp-dxf').addEventListener('click', () => { export2DDXF(); exportModal.classList.add('hidden'); });
      document.getElementById('btn-exp-json').addEventListener('click', () => { exportCurrentCAD(); exportModal.classList.add('hidden'); });
      document.getElementById('btn-reset-rifle')?.addEventListener('click', () => {
        document.getElementById('btn-app-menu-close')?.click();
        const r = RIFLE_PROFILES[state.rifleId];
        state.presetId = r.defaultPreset;
        state.params = { ...r.defaults };
        syncUIAndScene();
        showToast(`Reset ${r.name} to baseline CAD specs`);
      });

      window.addEventListener('resize', () => {
        resizeWebGL();
        redrawAllBlueprints();
      });

}
