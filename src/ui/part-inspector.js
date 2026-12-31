export function initPartInspector({ THREE, getCamera, getRifleGroup, requestRender, hostSelector = '#webgl-host-main' }) {
  const host = document.querySelector(hostSelector);
  if (!host || document.getElementById('gss-part-inspector')) return;
  const card = document.createElement('div');
  card.id = 'gss-part-inspector';
  card.className = 'hidden absolute bottom-3 left-3 z-30 max-w-xs rounded-lg border border-sky-500/40 bg-slate-950/90 px-3 py-2 text-xs text-slate-100 shadow-xl backdrop-blur';
  card.innerHTML = '<div class="flex items-center justify-between gap-2"><b id="pi-title" class="text-sky-300 truncate"></b><button id="pi-x" class="px-1.5 rounded bg-slate-800 hover:bg-slate-700">✕</button></div><div id="pi-sub" class="text-[11px] text-slate-300 mt-0.5"></div><div class="flex items-center justify-between gap-2 mt-2"><span id="pi-mesh" class="text-[10px] font-mono text-slate-400 truncate"></span><button id="pi-vis" class="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px]">Hide</button></div>';
  host.appendChild(card);
  let activeObj = null, downPt = null;
  const rc = new THREE.Raycaster(), pt = new THREE.Vector2();
  card.querySelector('#pi-x').onclick = () => { card.classList.add('hidden'); activeObj = null; };
  card.querySelector('#pi-vis').onclick = () => {
    if (!activeObj) return;
    activeObj.visible = !activeObj.visible;
    card.querySelector('#pi-vis').textContent = activeObj.visible ? 'Hide' : 'Show';
    if (typeof requestRender === 'function') requestRender();
  };
  host.addEventListener('pointerdown', (e) => { downPt = { x: e.clientX, y: e.clientY }; });
  host.addEventListener('pointerup', (e) => {
    if (!downPt || Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 5 || e.target.closest('#gss-part-inspector')) return;
    const cam = getCamera?.(), grp = getRifleGroup?.();
    if (!cam || !grp) return;
    const rect = host.getBoundingClientRect();
    pt.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pt.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    rc.setFromCamera(pt, cam);
    const isVisibleInTree = (o) => { let c = o; while (c) { if (c.visible === false) return false; c = c.parent; } return true; };
    const hit = rc.intersectObjects(grp.children, true).find(h => isVisibleInTree(h.object) && (h.object.userData?.partInfo || h.object.parent?.userData?.partInfo));
    if (!hit) return;
    activeObj = hit.object.userData?.partInfo ? hit.object : hit.object.parent;
    const info = activeObj.userData.partInfo;
    card.querySelector('#pi-title').textContent = info.title || activeObj.name || 'Component';
    card.querySelector('#pi-sub').textContent = info.sub || '';
    card.querySelector('#pi-mesh').textContent = hit.object.name || activeObj.name || '';
    card.querySelector('#pi-vis').textContent = activeObj.visible ? 'Hide' : 'Show';
    card.classList.remove('hidden');
  });
}
