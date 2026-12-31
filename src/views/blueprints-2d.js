// Gun-Smith Studio v88 — 2D Orthographic CAD Blueprints (Side, Top, Cross-Section Slicer)
import { classifyActionArchitecture } from '../geometry/action-families.js?v=143';
export function createBlueprints2D({
  state, RIFLE_PROFILES, STOCK_PRESETS,
  catmullRom2D, lerp,
  getStockBounds, getBarrelRadiusAtX, getUnifiedStockControlCurves,
  evaluateStation, evaluateInletProfileAtX, evaluateDualInletAtX,
  classifySidewallThickness, computeEnvelopeKPIs, fmtDim
}) {
    function drawSideBlueprint(canvasId) {
      const c = document.getElementById(canvasId);
      if (!c) return;
      const rect = c.parentElement.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;
      c.width = rect.width * (window.devicePixelRatio || 1);
      c.height = rect.height * (window.devicePixelRatio || 1);
      const ctx = c.getContext('2d');
      ctx.scale(window.devicePixelRatio || 1, window.devicePixelRatio || 1);
      const W = rect.width, H = rect.height;

      ctx.fillStyle = '#0d1118';
      ctx.fillRect(0, 0, W, H);

      const _r0=RIFLE_PROFILES[state.rifleId];
      if(_r0&&classifyActionArchitecture(_r0)==='handgun_revolver'){
        const isRev=/saa|m29|revolver/i.test(_r0.id||''),bL=Math.min(Math.max(_r0.barrelLength||5.0,3.5),8.5);
        const sc=Math.min((W-60)/(bL+7),(H-50)/7.5),tx=x=>30+(x+5.2)*sc,ty=y=>H*0.36-y*sc;
        ctx.strokeStyle='rgba(245,158,11,0.5)';ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(0,ty(0));ctx.lineTo(W,ty(0));ctx.stroke();ctx.setLineDash([]);
        ctx.strokeStyle='#38bdf8';ctx.lineWidth=2;ctx.strokeRect(tx(0),ty(0.38),bL*sc,0.76*sc);
        if(isRev){ctx.strokeRect(tx(-2.1),ty(0.68),2.1*sc,1.45*sc);ctx.strokeRect(tx(-3.9),ty(-0.7),1.55*sc,3.3*sc);}
        else{ctx.strokeRect(tx(-3.4),ty(0.65),(bL+2.2)*sc,1.05*sc);ctx.strokeRect(tx(-3.3),ty(-0.4),(bL+1.6)*sc,0.78*sc);ctx.strokeRect(tx(-3.8),ty(-1.1),1.85*sc,3.6*sc);}
        ctx.fillStyle='#e2e8f0';ctx.font='12px monospace';ctx.fillText(_r0.name+' • '+(isRev?'Revolver':'Semi-Auto Pistol')+' | Bbl: '+bL.toFixed(1)+'" | '+(_r0.caliber||''),14,20);
        return;
      }
      const { xButt, xForend } = getStockBounds();
      const rifle = RIFLE_PROFILES[state.rifleId];
      const minX = xButt - 2.5, maxX = Math.max(xForend, rifle.barrelLength) + 2.0;
      const minY = -7.0, maxY = 2.6;
      const scale = Math.min((W - 40) / (maxX - minX), (H - 36) / (maxY - minY));
      const toX = x => 20 + (x - minX) * scale;
      const toY = y => H - 18 - (y - minY) * scale;

      // Grid
      ctx.strokeStyle = '#1b2230';
      ctx.lineWidth = 1;
      for (let gx = Math.ceil(minX); gx <= maxX; gx += 2) {
        ctx.beginPath(); ctx.moveTo(toX(gx), 0); ctx.lineTo(toX(gx), H); ctx.stroke();
      }
      for (let gy = Math.ceil(minY); gy <= maxY; gy += 1) {
        ctx.beginPath(); ctx.moveTo(0, toY(gy)); ctx.lineTo(W, toY(gy)); ctx.stroke();
      }

      // Bore Centerline (Y=0) & Receiver Face Datum (X=0)
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(0, toY(0)); ctx.lineTo(W, toY(0)); ctx.stroke();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.beginPath(); ctx.moveTo(toX(0), 0); ctx.lineTo(toX(0), H); ctx.stroke();
      ctx.setLineDash([]);

      // Upper Receiver & Barrel Silhouette
      ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(toX(-rifle.receiverLength), toY(0.62));
      ctx.lineTo(toX(0), toY(rifle.breechOD * 0.5));
      ctx.lineTo(toX(rifle.barrelLength), toY(rifle.muzzleOD * 0.5));
      ctx.lineTo(toX(rifle.barrelLength), toY(-rifle.muzzleOD * 0.5));
      ctx.lineTo(toX(0), toY(-rifle.breechOD * 0.5));
      ctx.lineTo(toX(-rifle.receiverLength), toY(-0.62));
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Lower Receiver Bottom Metal (M95M Closed Mag Box + Trigger Guard or VL63 Lever Loop)
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.3;
      if (rifle.id === 'm95m') {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.fillRect(toX(-4.65), toY(-1.60), toX(-1.45) - toX(-4.65), toY(-2.32) - toY(-1.60));
        ctx.strokeRect(toX(-4.65), toY(-1.60), toX(-1.45) - toX(-4.65), toY(-2.32) - toY(-1.60));
        // Trigger guard bow (APEX 7.875" L x 2.625" H ref)
        ctx.beginPath();
        ctx.ellipse(toX(-5.55), toY(-2.12), 0.84 * scale, 0.44 * scale, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Recoil crossbolt marker at X=-0.65"
        ctx.beginPath();
        ctx.arc(toX(-0.65), toY(-0.78), 0.16 * scale, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Numrich #1036440 Rear Sight Base + #508250 98-Mauser Tangent Leaf & #1036510 Front Sight Band
        ctx.fillStyle = 'rgba(203, 213, 225, 0.35)';
        ctx.fillRect(toX(2.15), toY(0.84), toX(4.35) - toX(2.15), toY(0.46) - toY(0.84));
        ctx.strokeRect(toX(2.15), toY(0.84), toX(4.35) - toX(2.15), toY(0.46) - toY(0.84));
        ctx.fillRect(toX(rifle.barrelLength - 1.35), toY(rifle.muzzleOD * 0.5 + 0.42), toX(rifle.barrelLength - 0.30) - toX(rifle.barrelLength - 1.35), toY(rifle.muzzleOD * 0.5) - toY(rifle.muzzleOD * 0.5 + 0.42));
        // Straight-Pull Bolt Body (#990030) & 90° Rear Handle Knob Profile
        ctx.beginPath();
        ctx.arc(toX(-5.68), toY(0.04), 0.30 * scale, 0, Math.PI * 2);
        ctx.stroke();
      } else if (rifle.actionFamily === 'lever') {
        ctx.beginPath();
        ctx.ellipse(toX(-6.85), toY(-2.45), 1.55 * scale, 0.52 * scale, -0.22, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const trigX = rifle.triggerX !== undefined ? rifle.triggerX : -(rifle.receiverLength || 6.5) + 1.1;
        ctx.beginPath();
        ctx.ellipse(toX(trigX), toY(-2.05), 0.78 * scale, 0.42 * scale, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Unified 1-Piece Carved Stock Profile Polygon (1:1 with 3D Curved-Rib Geometry)
      const curves = getUnifiedStockControlCurves();
      ctx.fillStyle = 'rgba(217, 119, 6, 0.22)';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      for (let i = 0; i <= 90; i++) {
        const pt = catmullRom2D(curves.topPts, i / 90);
        if (i === 0) ctx.moveTo(toX(pt.x), toY(pt.y)); else ctx.lineTo(toX(pt.x), toY(pt.y));
      }
      for (let i = 90; i >= 0; i--) {
        const pt = catmullRom2D(curves.botPts, i / 90);
        ctx.lineTo(toX(pt.x), toY(pt.y));
      }
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // 2D INNER INLET BLUEPRINT CUTAWAY (Barrel Float, Recoil Lug Seat, Receiver/Mag Mortise & Tang)
      const frontScrewX = rifle.frontScrewX !== undefined ? rifle.frontScrewX : -0.65;
      const rearScrewX = rifle.rearScrewX !== undefined ? rifle.rearScrewX : -7.15;
      const inletStart = rearScrewX - 0.45;
      const inletEnd = xForend - 0.08;
      ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 2]);
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const x = lerp(inletStart, inletEnd, i / 80);
        const s = evaluateStation(x);
        if (i === 0) ctx.moveTo(toX(x), toY(s.yTop));
        else ctx.lineTo(toX(x), toY(s.yTop));
      }
      for (let i = 80; i >= 0; i--) {
        const x = lerp(inletStart, inletEnd, i / 80);
        const s = evaluateStation(x);
        const cutY = s.inlet.halfWidth > 0
          ? (s.inlet.type === 'receiver_mag_mortise' ? Math.max(s.yBot, s.inlet.depthY) : Math.max(s.yBot + 0.12, s.inlet.depthY))
          : s.yTop;
        ctx.lineTo(toX(x), toY(cutY));
      }
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);

      // Recoil Lug Mortise Pocket (Dead-square rear bearing face)
      const lugX = rifle.recoilLugX !== undefined ? rifle.recoilLugX : -0.65;
      const lugD = rifle.recoilLugDepth || 1.00;
      ctx.fillStyle = 'rgba(244, 63, 94, 0.34)';
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 1.3;
      ctx.fillRect(toX(lugX - 0.18), toY(-0.32), toX(lugX + 0.18) - toX(lugX - 0.18), toY(-lugD) - toY(-0.32));
      ctx.strokeRect(toX(lugX - 0.18), toY(-0.32), toX(lugX + 0.18) - toX(lugX - 0.18), toY(-lugD) - toY(-0.32));

      // VL63 / Lever 60-degree Linkage Sweep Arc in Side Elevation
      if (rifle.actionFamily === 'lever') {
        ctx.fillStyle = 'rgba(244, 63, 94, 0.18)';
        ctx.strokeStyle = '#fb7185';
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.moveTo(toX(-4.85), toY(-1.15));
        ctx.arc(toX(-4.85), toY(-1.15), 1.45 * scale, Math.PI * 0.55, Math.PI * 0.88);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.setLineDash([]);
      }

      // Dynamic 3/8" OD Bedding Pillar Bores (Front & Rear Action Screws)
      const screwList = rifle.actionFamily === 'rimfire' ? [frontScrewX] : [frontScrewX, rearScrewX];
      screwList.forEach(sx => {
        const stP = evaluateStation(sx);
        const topP = sx === frontScrewX ? -0.58 : Math.min(-0.38, stP.yTop - 0.05);
        const botP = stP.yBot;
        ctx.fillStyle = 'rgba(234, 179, 8, 0.35)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.2;
        ctx.fillRect(toX(sx - 0.1875), toY(topP), 0.375 * scale, toY(botP) - toY(topP));
        ctx.strokeRect(toX(sx - 0.1875), toY(topP), 0.375 * scale, toY(botP) - toY(topP));
      });

      // Inspect X Cursor Line
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(toX(state.inspectX), 4); ctx.lineTo(toX(state.inspectX), H - 4); ctx.stroke();

      // Callout Labels & Legend
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px JetBrains Mono, monospace';
      ctx.fillText('Y=0 Bore CL', 8, toY(0) - 4);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('X=0 Rec Face', toX(0) + 4, 14);
      ctx.fillStyle = '#22d3ee';
      ctx.fillText('Cyan: Inner Inlet Cutaway', W - 165, 14);
      ctx.fillStyle = '#facc15';
      ctx.fillText('Gold: 3/8" Pillar Bores', W - 165, 27);
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(`LOP: ${fmtDim(state.params.lop)}`, toX(xButt + 2), H - 6);
    }

    function drawTopBlueprint(canvasId) {
      const c = document.getElementById(canvasId);
      if (!c) return;
      const rect = c.parentElement.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;
      c.width = rect.width * (window.devicePixelRatio || 1);
      c.height = rect.height * (window.devicePixelRatio || 1);
      const ctx = c.getContext('2d');
      ctx.scale(window.devicePixelRatio || 1, window.devicePixelRatio || 1);
      const W = rect.width, H = rect.height;

      ctx.fillStyle = '#0d1118';
      ctx.fillRect(0, 0, W, H);

      const { xButt, xForend } = getStockBounds();
      const rifle = RIFLE_PROFILES[state.rifleId];
      const minX = xButt - 2.5, maxX = Math.max(xForend, rifle.barrelLength) + 2.0;
      const scaleX = (W - 40) / (maxX - minX);
      const scaleZ = Math.min((H - 28) / 4.2, scaleX * 2.2);
      const toX = x => 20 + (x - minX) * scaleX;
      const toZ = z => H * 0.5 + z * scaleZ;

      // Symmetry Axis Z=0 & X=0 Datum
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.40)';
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(0, toZ(0)); ctx.lineTo(W, toZ(0)); ctx.stroke();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.beginPath(); ctx.moveTo(toX(0), 0); ctx.lineTo(toX(0), H); ctx.stroke();
      ctx.setLineDash([]);

      // Outer Stock Plan Outline (Max Width + Cast-Off + Cheekpiece)
      ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= 76; i++) {
        const x = lerp(xButt, xForend, i / 76);
        const s = evaluateStation(x);
        const rightZ = s.zCenter + Math.max(s.zTop, s.zBot);
        if (i === 0) ctx.moveTo(toX(x), toZ(rightZ));
        else ctx.lineTo(toX(x), toZ(rightZ));
      }
      for (let i = 76; i >= 0; i--) {
        const x = lerp(xButt, xForend, i / 76);
        const s = evaluateStation(x);
        const leftZ = s.zCenter - Math.max(s.zTop, s.zBot) - s.cheekBulge;
        ctx.lineTo(toX(x), toZ(leftZ));
      }
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // 2D TOP-DOWN INNER INLET PLAN (Barrel Float Channel + Receiver Pocket + Tang)
      const frontScrewX = rifle.frontScrewX !== undefined ? rifle.frontScrewX : -0.65;
      const rearScrewX = rifle.rearScrewX !== undefined ? rifle.rearScrewX : -7.15;
      const inStart = rearScrewX - 0.45;
      const inEnd = xForend - 0.08;
      ctx.fillStyle = 'rgba(34, 211, 238, 0.22)';
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const x = lerp(inStart, inEnd, i / 80);
        const hw = evaluateInletProfileAtX(x, rifle).halfWidth;
        if (i === 0) ctx.moveTo(toX(x), toZ(hw));
        else ctx.lineTo(toX(x), toZ(hw));
      }
      for (let i = 80; i >= 0; i--) {
        const x = lerp(inStart, inEnd, i / 80);
        const hw = evaluateInletProfileAtX(x, rifle).halfWidth;
        ctx.lineTo(toX(x), toZ(-hw));
      }
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Magazine Well Through-Mortise & Recoil Lug Slot in Plan View
      const magFront = rifle.id === 'm95m' ? -1.45 : -1.40;
      const magRear = rifle.id === 'm95m' ? -4.75 : -4.45;
      const magHW = ((rifle.magBoxWidth || 0.86) * 0.5) + 0.015;
      ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
      ctx.strokeStyle = '#fb7185';
      ctx.setLineDash([3, 2]);
      ctx.fillRect(toX(magRear), toZ(-magHW), toX(magFront) - toX(magRear), toZ(magHW) - toZ(-magHW));
      ctx.strokeRect(toX(magRear), toZ(-magHW), toX(magFront) - toX(magRear), toZ(magHW) - toZ(-magHW));
      ctx.setLineDash([]);

      // Recoil Lug Transverse Seat
      const lugX = rifle.recoilLugX !== undefined ? rifle.recoilLugX : -0.65;
      const lugHW = ((rifle.recoilLugWidth || 0.85) * 0.5) + 0.015;
      ctx.fillStyle = 'rgba(244, 63, 94, 0.42)';
      ctx.fillRect(toX(lugX - 0.16), toZ(-lugHW), toX(lugX + 0.16) - toX(lugX - 0.16), toZ(lugHW) - toZ(-lugHW));

      // Front & Rear 3/8" Pillar Bore Centers
      const screwList = rifle.actionFamily === 'rimfire' ? [frontScrewX] : [frontScrewX, rearScrewX];
      screwList.forEach(sx => {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(toX(sx), toZ(0), Math.max(3, 0.1875 * scaleZ), 0, Math.PI * 2);
        ctx.fill();
      });

      // Inspect X Cursor
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(toX(state.inspectX), 4); ctx.lineTo(toX(state.inspectX), H - 4); ctx.stroke();

      const kpi = computeEnvelopeKPIs();
      ctx.fillStyle = '#34d399';
      ctx.font = '10px JetBrains Mono, monospace';
      ctx.fillText(`Z=0 Symmetry • Cast: ${state.params.castOff >= 0 ? '+' : ''}${fmtDim(state.params.castOff)}`, 8, 14);
      ctx.fillStyle = kpi.minActionWall >= 0.30 ? '#22d3ee' : '#fb7185';
      ctx.fillText(`Min Action Wall: ${fmtDim(kpi.minActionWall)}`, W - 158, 14);
    }

    function drawCrossSectionBlueprint(canvasId) {
      const c = document.getElementById(canvasId);
      if (!c) return;
      const rect = c.parentElement.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;
      c.width = rect.width * (window.devicePixelRatio || 1);
      c.height = rect.height * (window.devicePixelRatio || 1);
      const ctx = c.getContext('2d');
      ctx.scale(window.devicePixelRatio || 1, window.devicePixelRatio || 1);
      const W = rect.width, H = rect.height;

      ctx.fillStyle = '#0d1118';
      ctx.fillRect(0, 0, W, H);

      const { xButt, xForend } = getStockBounds();
      const clampedX = Math.max(xButt, Math.min(xForend, state.inspectX));
      const st = evaluateStation(clampedX);
      const inl = st.inlet;
      const midY = (st.yTop + st.yBot) * 0.5;
      const halfH = Math.max(0.28, (st.yTop - st.yBot) * 0.5);

      const scale = Math.min((W - 56) / 3.2, (H - 42) / 5.8);
      const cx = W * 0.5;
      const cy = H * 0.54;
      const toZ = z => cx + z * scale;
      const toY = y => cy - (y - midY) * scale;

      // Grid & Axes
      ctx.strokeStyle = '#1b2230';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, toY(0)); ctx.lineTo(W, toY(0)); ctx.stroke();

      // Stock Cross-Section Polygon matching 3D station-by-station inner inlet carving
      ctx.fillStyle = 'rgba(192, 132, 252, 0.22)';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const theta = (i / 64) * Math.PI * 2;
        const cosT = Math.cos(theta), sinT = Math.sin(theta);
        const tVert = (1 - cosT) * 0.5;
        const halfW = lerp(st.zTop, st.zBot, Math.pow(tVert, 0.72));
        let zLocal = sinT * halfW;
        if (st.cheekBulge > 0 && sinT < -0.15 && cosT > -0.65 && cosT < 0.78) {
          zLocal -= st.cheekBulge * Math.sin(((cosT + 0.65) / 1.43) * Math.PI) * Math.abs(sinT);
        }
        let y = midY + cosT * halfH;
        if (inl.halfWidth > 0 && cosT > 0.28 && Math.abs(zLocal) < inl.halfWidth * 0.98) {
          const r = Math.min(0.99, Math.abs(zLocal) / inl.halfWidth);
          let gY;
          if (inl.type === 'barrel_float') {
            gY = -Math.sqrt(1 - r * r) * inl.halfWidth * 0.90;
          } else if (inl.type === 'recoil_lug_seat') {
            gY = inl.depthY * (1 - 0.12 * r * r);
          } else if (inl.type === 'receiver_mag_mortise') {
            gY = Math.abs(zLocal) < (inl.magHalfWidth || 0.42)
              ? Math.max(st.yBot + 0.14, inl.depthY * 0.72)
              : -Math.sqrt(1 - r * r) * inl.halfWidth * 0.92;
          } else {
            gY = Math.min(-0.28, inl.depthY * Math.sqrt(1 - r * r * 0.65));
          }
          if (y > gY) y = gY;
        }
        const px = toZ(st.zCenter + zLocal);
        const py = toY(y);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Overlay Exact Milled Inner Inlet Cutout & Steel Clearance Reference
      if (inl.halfWidth > 0) {
        if (inl.type === 'barrel_float') {
          const steelR = Math.max(0.15, inl.halfWidth - inl.clearance);
          // Outer free-float channel circle
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 2]);
          ctx.beginPath(); ctx.arc(toZ(0), toY(0), inl.halfWidth * scale, 0, Math.PI * 2); ctx.stroke();
          // Inner steel barrel OD
          ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
          ctx.strokeStyle = '#94a3b8';
          ctx.setLineDash([]);
          ctx.beginPath(); ctx.arc(toZ(0), toY(0), steelR * scale, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else {
          // Flat-walled receiver / recoil lug / magazine mortise cut
          ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 2]);
          const topCutY = Math.max(st.yTop, 0.45);
          const recBotY = inl.type === 'receiver_mag_mortise' ? -inl.halfWidth * 1.1 : inl.depthY;
          ctx.fillRect(toZ(-inl.halfWidth), toY(topCutY), inl.halfWidth * 2 * scale, toY(recBotY) - toY(topCutY));
          ctx.strokeRect(toZ(-inl.halfWidth), toY(topCutY), inl.halfWidth * 2 * scale, toY(recBotY) - toY(topCutY));

          if (inl.type === 'receiver_mag_mortise') {
            const mHW = inl.magHalfWidth || 0.44;
            const mBot = Math.max(st.yBot - 0.12, inl.depthY);
            ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
            ctx.strokeStyle = '#fb7185';
            ctx.fillRect(toZ(-mHW), toY(recBotY), mHW * 2 * scale, toY(mBot) - toY(recBotY));
            ctx.strokeRect(toZ(-mHW), toY(recBotY), mHW * 2 * scale, toY(mBot) - toY(recBotY));
          }
          ctx.setLineDash([]);
        }

        // Live Wood Sidewall Thickness Dimension Callout (+Z Right Sidewall)
        const outerZ = st.zCenter + Math.max(st.zTop, st.zBot);
        const wallY = toY(Math.min(0.05, st.yTop - 0.35));
        const wallOk = st.woodWallZ >= 0.30;
        ctx.strokeStyle = wallOk ? '#34d399' : '#fb7185';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(toZ(inl.halfWidth), wallY);
        ctx.lineTo(toZ(outerZ), wallY);
        ctx.stroke();
        ctx.fillStyle = wallOk ? '#34d399' : '#fb7185';
        ctx.font = '10px JetBrains Mono, monospace';
        ctx.fillText(`Wall: ${fmtDim(st.woodWallZ)}`, toZ(outerZ) + 5, wallY + 3);
      }

      const zoneLabels = {
        barrel_float: 'Barrel Float (+0.040")',
        recoil_lug_seat: 'Recoil Lug Mortise',
        receiver_mag_mortise: 'Receiver + Mag Mortise',
        receiver_bedding: 'Receiver Bedding',
        rear_tang_pillar: 'Rear Tang / Pillar',
        solid_wood: 'Solid Buttstock'
      };
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '10px JetBrains Mono, monospace';
      ctx.fillText(`X=${fmtDim(clampedX)} | H=${fmtDim(st.yTop - st.yBot)} | W=${fmtDim(Math.max(st.zTop, st.zBot) * 2 + st.cheekBulge)}`, 8, 14);
      ctx.fillStyle = '#22d3ee';
      ctx.fillText(zoneLabels[inl.type] || inl.type, 8, H - 7);

      const bpMetrics = document.getElementById('bp-section-metrics');
      if (bpMetrics && canvasId === 'bp-section-canvas') {
        const wallColor = inl.halfWidth === 0 ? 'text-slate-300' : (st.woodWallZ >= 0.30 ? 'text-emerald-300' : 'text-rose-300');
        bpMetrics.innerHTML = `
          <div class="bg-[#0d1118] p-2 rounded border border-slate-800"><span class="text-slate-400">Y Top / Bot:</span> <span class="text-white">${fmtDim(st.yTop)} / ${fmtDim(st.yBot)}</span></div>
          <div class="bg-[#0d1118] p-2 rounded border border-slate-800"><span class="text-slate-400">Max Width:</span> <span class="text-white">${fmtDim(Math.max(st.zTop, st.zBot) * 2 + st.cheekBulge)}</span></div>
          <div class="bg-[#0d1118] p-2 rounded border border-slate-800"><span class="text-slate-400">Cast Offset:</span> <span class="text-emerald-300">${fmtDim(st.zCenter)}</span></div>
          <div class="bg-[#0d1118] p-2 rounded border border-slate-800"><span class="text-slate-400">Inlet Width:</span> <span class="text-cyan-300">${inl.halfWidth > 0 ? fmtDim(inl.halfWidth * 2) : 'Solid Wood'}</span></div>
          <div class="bg-[#0d1118] p-2 rounded border border-slate-800"><span class="text-slate-400">Inlet Zone:</span> <span class="text-sky-300">${zoneLabels[inl.type] || inl.type}</span></div>
          <div class="bg-[#0d1118] p-2 rounded border border-slate-800"><span class="text-slate-400">Wood Wall (Z):</span> <span class="${wallColor}">${inl.halfWidth > 0 ? fmtDim(st.woodWallZ) + (st.woodWallZ >= 0.30 ? ' PASS' : ' THIN') : 'Solid'}</span></div>
        `;
      }
    }

    function redrawAllBlueprints() {
      if (state.activePane === 'quad') {
        drawSideBlueprint('quad-side-canvas');
        drawTopBlueprint('quad-top-canvas');
        drawCrossSectionBlueprint('quad-section-canvas');
      } else if (state.activePane === 'blueprints') {
        drawSideBlueprint('bp-side-canvas');
        drawTopBlueprint('bp-top-canvas');
        drawCrossSectionBlueprint('bp-section-canvas');
      }
    }

  return {
    drawSideBlueprint,
    drawTopBlueprint,
    drawCrossSectionBlueprint,
    redrawAllBlueprints,
  };
}
