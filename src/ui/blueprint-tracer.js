export function initBlueprintTracer({ state, showToast, switchPane, getRifleGroup, requestRender, RIFLE_PROFILES }) {

      const canvas = document.getElementById('tracer-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      canvas.style.touchAction = 'none';
      const baseW = canvas.width || 900;
      const baseH = canvas.height || 440;
      let dpr = Math.min(window.devicePixelRatio || 1, 2);
      const syncDpr = () => {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.round(baseW * dpr);
        const targetH = Math.round(baseH * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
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
        syncDpr();
        ctx.fillStyle = '#0d1117';
        ctx.fillRect(0, 0, baseW, baseH);
        if (img) {
          const ratio = Math.min(baseW / img.width, baseH / img.height);
          const dw = img.width * ratio, dh = img.height * ratio;
          ctx.drawImage(img, (baseW - dw) * 0.5, (baseH - dh) * 0.5, dw, dh);
        } else {
          ctx.strokeStyle = '#1e293b';
          for (let x = 0; x < baseW; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, baseH); ctx.stroke(); }
          for (let y = 0; y < baseH; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(baseW, y); ctx.stroke(); }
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

      canvas.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const pt = {
          x: (e.clientX - rect.left) * (baseW / rect.width),
          y: (e.clientY - rect.top) * (baseH / rect.height)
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
        if (!window.PART_CONTOURS) window.PART_CONTOURS = { components: {} };
        if (!window.PART_CONTOURS.components) window.PART_CONTOURS.components = {};
        window.PART_CONTOURS.components[key] = entry;
        const rg = getRifleGroup();
        const contourPts = entry.outer_contour || entry.top_contour;
        if (rg && contourPts && contourPts.length >= 3) {
          const sh = new window.THREE.Shape();
          contourPts.forEach(([x, y], i) => i === 0 ? sh.moveTo(x, y) : sh.lineTo(x, y));
          sh.closePath();
          const geom = new window.THREE.ExtrudeGeometry(sh, { depth: entry.thickness_z, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 2 });
          geom.translate(0, 0, -entry.thickness_z * 0.5);
          if (entry.top_contour && !entry.outer_contour) geom.rotateX(Math.PI / 2);
          const mesh = new window.THREE.Mesh(geom, new window.THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.75, roughness: 0.30 }));
          mesh.userData.isHelperOverlay = true;
          rg.add(mesh);
          if (typeof requestRender === 'function') requestRender();
          showToast(`Injected ${key} live into 3D viewport`);
        } else {
          showToast(`Saved ${key} to PART_CONTOURS (no 3D viewport host active)`);
        }
      });

      document.getElementById('btn-tracer-export').addEventListener('click', async () => {
        let lastKey='part_contours';
        if(!window.PART_CONTOURS)window.PART_CONTOURS={components:{}};
        if(!window.PART_CONTOURS.components)window.PART_CONTOURS.components={};
        if(tracePts.length>=3){const {key,entry}=buildEntry();window.PART_CONTOURS.components[key]=entry;lastKey=key;}
        const rawUrl=(localStorage.getItem('gss_scraper_url')||document.getElementById('set-scraper-url')?.value||'').trim();
        if(rawUrl&&/^https:\/\//.test(rawUrl)){
          showToast('Saving traced contour to Drive...');
          try{const fn='gss_tracer_'+new Date().toISOString().replace(/[:.]/g,'-').slice(0,19)+'.json';const res=await fetch(rawUrl+(rawUrl.includes('?')?'&':'?')+'action=saveSnapshot',{method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({filename:fn,snapshot:{source:'blueprint_tracer',key:lastKey,exportedAt:new Date().toISOString(),contours:window.PART_CONTOURS}})});const txt=await res.text();let j=null;try{j=JSON.parse(txt);}catch{}if(res.ok&&j&&j.ok){showToast('Saved traced contour to Drive ✓');return;}showToast('Drive sync error — downloading locally');}catch(e){showToast('Drive sync failed, downloading locally');}
        }
        const b=new Blob([JSON.stringify(window.PART_CONTOURS,null,2)],{type:'application/json'}),url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download='part_contours.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(url);a.remove();},400);showToast('Exported part_contours.json');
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
   
}
