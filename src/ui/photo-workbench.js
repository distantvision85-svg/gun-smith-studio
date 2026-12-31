let _refs=null,_img=null,_srcUrl='',_pins=[],_poly=[],_maskMode=false,_prof=null,_api=null;
const B3=['gss_alignment_v114','gun_smith_studio_traced_contours_v1','gss_smart_updates_v1','gss_honed_baselines_v1','gun_smith_studio_custom_models_v1'];
const getSha=()=>{const s=document.querySelector('script[src*="app.js?v="]');const m=s&&s.src.match(/\?v=([a-z0-9]+)/i);return m?m[1]:'dev';};
const activeB3=()=>B3.filter(k=>{const v=localStorage.getItem(k);return v&&v!=='{}'&&v!=='[]';});
const inPoly=(x,y,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const xi=p[i].x,yi=p[i].y,xj=p[j].x,yj=p[j].y;if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi+1e-9)+xi))c=!c;}return c;};
async function loadRefs(){if(_refs&&Object.keys(_refs.collections||{}).length)return _refs;try{const r=await fetch('./data/ref_collections.json?v='+getSha());if(r.ok){const j=await r.json();if(j&&j.collections){_refs=j;return _refs;}}}catch{}return{collections:{},byModelId:{},rawBase:''};}
function buildRawSampleCanvas(img){
  const sc=Math.min(1,640/img.naturalWidth),w=Math.max(120,Math.round(img.naturalWidth*sc)),h=Math.max(80,Math.round(img.naturalHeight*sc));
  const off=document.createElement('canvas');off.width=w;off.height=h;
  off.getContext('2d').drawImage(img,0,0,w,h);
  return off;
}
function classifyCv(cv){
  const src=_img?buildRawSampleCanvas(_img):cv;
  const ctx=src.getContext('2d'),w=src.width,h=src.height,d=ctx.getImageData(0,0,w,h).data;let alp=false,bd=[];
  for(let x=0;x<w;x+=2)for(const y of[0,h-1]){const k=(y*w+x)*4;if(d[k+3]<250)alp=true;bd.push([d[k],d[k+1],d[k+2]]);}
  const m=[0,1,2].map(c=>bd.reduce((a,b)=>a+b[c],0)/Math.max(1,bd.length));
  const std=Math.sqrt(bd.reduce((a,b)=>a+(b[0]-m[0])**2+(b[1]-m[1])**2+(b[2]-m[2])**2,0)/Math.max(1,bd.length*3));
  return{origin:(alp||std<18)?'studio_cutout':'user_photo',bg:m,std,alp};
}
function extractCv(cv,lenIn,pins,role,poly,baseProf){
  const src=_img?buildRawSampleCanvas(_img):cv;
  const ctx=src.getContext('2d'),w=src.width,h=src.height,d=ctx.getImageData(0,0,w,h).data,inf=classifyCv(src);
  const thr=Math.max(32,inf.std*2.5+18),mk=new Uint8Array(w*h),useP=poly.length>=3;let x0=w,x1=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(useP&&!inPoly(x,y,poly))continue;
    const k=(y*w+x)*4,fg=useP?true:(inf.alp?d[k+3]>128:Math.hypot(d[k]-inf.bg[0],d[k+1]-inf.bg[1],d[k+2]-inf.bg[2])>thr);
    if(fg){mk[y*w+x]=1;if(x<x0)x0=x;if(x>x1)x1=x;}
  }
  const L=Math.max(1,x1-x0),n=128,ppi=L/Math.max(10,lenIn);
  const sl=(pins.length===2&&Math.abs(pins[1].x-pins[0].x)>10)?(pins[1].y-pins[0].y)/(pins[1].x-pins[0].x):0;
  const by0=pins.length?pins[0].y:h*0.45,bx0=pins.length?pins[0].x:x0+L*0.55,st=[];
  const bSt=(role==='top_view'&&baseProf&&Array.isArray(baseProf.stations)&&baseProf.stations.length===n)?baseProf.stations:null;
  for(let i=0;i<n;i++){
    const u=i/(n-1),px=Math.min(w-1,Math.max(0,Math.round(x0+u*L)));let top=h,bot=0;
    for(let y=0;y<h;y++)if(mk[y*w+px]){if(y<top)top=y;if(y>bot)bot=y;}
    const by=by0+sl*(px-bx0);
    if(top<=bot){
      if(role==='top_view'){const zh=+(((bot-top)*0.5)/ppi).toFixed(3);st.push(bSt?{...bSt[i],zHalf:zh}:{u:+u.toFixed(4),yTop:-0.25,yBot:-1.8,zHalf:zh});}
      else st.push({u:+u.toFixed(4),yTop:+((by-top)/ppi).toFixed(3),yBot:+((by-bot)/ppi).toFixed(3)});
    }else if(st.length)st.push({...st[st.length-1],u:+u.toFixed(4)});
  }
  return{datum:'bore_centerline_in',bareStockValid:true,stockLengthIn:lenIn,epistemic:{xy:bSt?(baseProf.epistemic?.xy||'measured_2pin_browser'):(useP?'measured_poly_mask':'measured_2pin_browser'),z:role==='top_view'?'measured_top_photo':'inferred_preset'},stations:st,_qa:{x0,x1,bx0,by0,sl,ppi}};
}
function drawCv(cv){
  if(!_img)return;
  const sc=Math.min(1,640/_img.naturalWidth),lw=Math.max(120,Math.round(_img.naturalWidth*sc)),lh=Math.max(80,Math.round(_img.naturalHeight*sc));
  const dpr=Math.min(window.devicePixelRatio||1,2);
  cv.dataset.lw=String(lw);cv.dataset.lh=String(lh);
  cv.width=Math.round(lw*dpr);cv.height=Math.round(lh*dpr);
  const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.drawImage(_img,0,0,lw,lh);
  if(_poly.length){c.strokeStyle='#f43f5e';c.lineWidth=2;c.beginPath();_poly.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));if(_poly.length>2)c.closePath();c.stroke();}
  if(_prof&&_prof._qa){const q=_prof._qa;c.strokeStyle='#00dcff';c.lineWidth=2;c.beginPath();c.moveTo(q.x0,q.by0+q.sl*(q.x0-q.bx0));c.lineTo(q.x1,q.by0+q.sl*(q.x1-q.bx0));c.stroke();
    c.strokeStyle='#28e65a';c.beginPath();_prof.stations.forEach((s,i)=>{const px=q.x0+s.u*(q.x1-q.x0),py=q.by0+q.sl*(px-q.bx0)-s.yTop*q.ppi;i?c.lineTo(px,py):c.moveTo(px,py);});c.stroke();
    c.strokeStyle='#ff911e';c.beginPath();_prof.stations.forEach((s,i)=>{const px=q.x0+s.u*(q.x1-q.x0),py=q.by0+q.sl*(px-q.bx0)-s.yBot*q.ppi;i?c.lineTo(px,py):c.moveTo(px,py);});c.stroke();}
  _pins.forEach((p,i)=>{c.fillStyle=i?'#fbbf24':'#00dcff';c.beginPath();c.arc(p.x,p.y,6,0,6.28);c.fill();c.fillStyle='#fff';c.font='bold 10px monospace';c.fillText(i?'BORE':'LUG',p.x+8,p.y+3);});
}
export function initPhotoWorkbench(api){
  _api=api;const anc=document.getElementById('btn-export-json');if(!anc||document.getElementById('btn-photo-workbench'))return;
  const sha=getSha(),ov=activeB3(),S='bg-slate-900 border border-slate-700 rounded px-1.5 py-1',B='px-2 py-1 rounded border ';
  const btn=document.createElement('button');btn.id='btn-photo-workbench';btn.type='button';
  btn.className='px-2 py-1 text-xs font-medium rounded-md bg-sky-600/25 hover:bg-sky-600/40 border border-sky-500/40 text-sky-200';
  btn.textContent=ov.length?'Photos•':'Photos';anc.parentElement.insertBefore(btn,anc);
  const mod=document.createElement('div');mod.id='modal-photo-workbench';mod.className='fixed inset-0 z-50 hidden bg-black/75 flex items-center justify-center p-3';
  mod.innerHTML=`<div class="bg-[#141a23] border border-slate-700 rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-4 text-slate-200 text-xs space-y-2">
    <div class="flex justify-between border-b border-slate-800 pb-2"><b class="text-sm text-sky-300">Reference Photos & 2-Pin Calibrator</b><button id="pw-x" class="px-2 rounded bg-slate-800">✕</button></div>
    <div class="flex flex-wrap gap-1.5 items-center"><select id="pw-f" class="${S}"></select><select id="pw-rf" class="${S}"><option value="">All</option><option value="bare_stock_side">Stock</option><option value="full_rifle_side">Rifle</option><option value="part_closeup">Part</option><option value="patent_blueprint">Patent</option></select><label class="${B}bg-emerald-600/30 border-emerald-500/40 cursor-pointer">Upload<input id="pw-up" type="file" accept="image/*" class="hidden"></label><select id="pw-r" class="${S}"><option value="bare_stock_side">Side</option><option value="top_view">Top(Z)</option></select><input id="pw-l" type="number" step="0.5" value="31.0" class="w-14 ${S}"><button id="pw-pm" class="${S}">Poly:OFF</button><span id="pw-b" class="text-[11px] text-slate-400"></span></div>
    <div id="pw-g" class="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-36 overflow-y-auto"></div><canvas id="pw-cv" class="w-full bg-slate-950 rounded border border-slate-800 cursor-crosshair"></canvas>
    <div class="flex flex-wrap gap-1.5 justify-between"><div class="flex gap-1.5"><button id="pw-sn" class="${B}bg-amber-600/25 border-amber-500/40 text-amber-200">Export State</button><button id="pw-ov" class="${B}bg-rose-600/25 border-rose-500/40 text-rose-200">Clear(${ov.length})</button></div>
    <div class="flex gap-1.5"><button id="pw-tr" class="${B}bg-indigo-600/30 border-indigo-500/40">→Tracer</button><button id="pw-clr" class="px-2 py-1 rounded bg-slate-800">Clear</button><button id="pw-go" class="px-3 py-1 rounded bg-sky-600 text-white">Apply 3D</button><button id="pw-cp" class="${B}bg-emerald-600/30 border-emerald-500/40">JSON</button></div></div></div>`;
  document.body.appendChild(mod);
  const q=s=>mod.querySelector(s),cv=q('#pw-cv'),sf=q('#pw-f'),rf=q('#pw-rf'),gd=q('#pw-g'),bg=q('#pw-b'),pm=q('#pw-pm');
  let _loadSeq=0,_lastObjUrl='';
  const escH=(s)=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const loadSrc=(src,mt,isObjUrl=false)=>{if(_lastObjUrl&&_lastObjUrl!==src){URL.revokeObjectURL(_lastObjUrl);_lastObjUrl='';}if(isObjUrl)_lastObjUrl=src;_srcUrl=src;const seq=++_loadSeq;const im=new Image();im.crossOrigin='anonymous';im.onload=()=>{if(seq!==_loadSeq)return;_img=im;_pins=[];_poly=[];_prof=null;drawCv(cv);const c=classifyCv(cv);bg.textContent=(mt||c.origin)+' • '+im.naturalWidth+'x'+im.naturalHeight;};im.onerror=()=>{if(seq!==_loadSeq)return;bg.textContent='Image failed to load (CORS/offline)';};im.src=src;};
  const showG=(fk)=>{gd.innerHTML='';const fR=rf.value;(_refs.collections[fk]||[]).filter(it=>!fR||it.role===fR).forEach(it=>{const u=(_refs.rawBase||'')+it.path,el=document.createElement('button');el.type='button';el.className='p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-left';el.innerHTML='<img src="'+escH(u)+'" loading="lazy" class="w-full h-14 object-contain bg-slate-950 rounded"><div class="truncate text-[10px] mt-1">'+escH(it.file)+'</div><div class="text-[9px] text-sky-400">'+escH(it.origin)+' • '+escH(it.status)+'</div>';el.onclick=()=>loadSrc(u,it.origin+' ('+it.role+')');gd.appendChild(el);});};
  btn.onclick=async()=>{mod.classList.remove('hidden');const r=await loadRefs(),rid=_api.getRifleId(),mp=r.byModelId[rid]||'stocks';const ks=[mp,'stocks','stock_style_examples','patents',...Object.keys(r.collections)].filter((v,i,a)=>v&&r.collections[v]&&a.indexOf(v)===i);sf.replaceChildren();ks.forEach(k=>{const o=document.createElement('option');o.value=k;o.selected=(k===mp);o.textContent=k+' ('+r.collections[k].length+')';sf.appendChild(o);});showG(mp);const ap=_api.getActiveProfile?.();if(ap)bg.textContent=(ap.datum==='bore_centerline_in'?'XY ✓':'XY legacy')+' • '+(ap.epistemic?.z?'Z ✓ ('+ap.epistemic.z+')':'Z est');};
  sf.onchange=rf.onchange=()=>showG(sf.value);
  q('#pw-x').onclick=()=>mod.classList.add('hidden');
  q('#pw-up').onchange=(e)=>{const f=e.target.files[0];if(f)loadSrc(URL.createObjectURL(f),'user_upload',true);};
  q('#pw-clr').onclick=()=>{_pins=[];_poly=[];_prof=null;drawCv(cv);};
  pm.onclick=()=>{_maskMode=!_maskMode;pm.textContent='Poly:'+(_maskMode?'ON':'OFF');pm.className=B+(_maskMode?'bg-rose-600/30 border-rose-500 text-rose-200':'bg-slate-900 border-slate-700');};
  cv.style.touchAction='none';
  cv.addEventListener('pointerdown',(e)=>{if(!_img||(e.pointerType==='mouse'&&e.button!==0))return;const rc=cv.getBoundingClientRect(),lw=Number(cv.dataset.lw)||cv.width,lh=Number(cv.dataset.lh)||cv.height;if(!rc.width||!rc.height)return;const pt={x:(e.clientX-rc.left)*(lw/rc.width),y:(e.clientY-rc.top)*(lh/rc.height)};if(_maskMode)_poly.push(pt);else _pins=_pins.length>=2?[pt]:[..._pins,pt];drawCv(cv);});
  q('#pw-go').onclick=()=>{if(!_img)return;const base=_api.getActiveProfile?.()||null;_prof=extractCv(cv,parseFloat(q('#pw-l').value)||31.0,_pins,q('#pw-r').value,_poly,base);drawCv(cv);_api.onApplyProfile(_prof);bg.textContent='Applied '+_prof.stations.length+'st ('+_prof.epistemic.xy+'/'+_prof.epistemic.z+')';};
  q('#pw-cp').onclick=()=>{if(!_prof)return;const cl={..._prof};delete cl._qa;navigator.clipboard?.writeText(JSON.stringify(cl,null,2));bg.textContent='Copied JSON';};
  q('#pw-tr').onclick=()=>{if(!_srcUrl||typeof window.__loadTracerUrl!=='function')return;mod.classList.add('hidden');window.__loadTracerUrl(_srcUrl);};
  q('#pw-sn').onclick=async()=>{const snBtn=q('#pw-sn');snBtn.textContent='Saving...';const ts=new Date().toISOString(),fn='gss_local_'+ts.replace(/[:.]/g,'-').slice(0,19)+'.json',snap={exportedAt:ts,buildSha:sha,rifleId:_api.getRifleId(),presetId:_api.getPresetId?.()||'',bucket3:{}};B3.forEach(k=>{const v=localStorage.getItem(k);if(v)try{snap.bucket3[k]=JSON.parse(v);}catch{snap.bucket3[k]=v;}});if(_prof){const cl={..._prof};delete cl._qa;snap.activeWorkbenchProfile=cl;}const inp=document.getElementById('set-scraper-url');const u=(localStorage.getItem('gss_scraper_url')||(inp&&inp.value)||'').trim();if(u)try{localStorage.setItem('gss_scraper_url',u);}catch{}let errMsg='';if(u){try{bg.textContent='Uploading to Drive...';const r=await fetch(u+(u.includes('?')?'&':'?')+'action=saveSnapshot',{method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({filename:fn,snapshot:snap})});const txt=await r.text();let j=null;try{j=JSON.parse(txt);}catch{}if(r.ok&&j&&j.ok){snBtn.textContent='Saved to Drive ✓';bg.textContent='Saved to Drive: '+(j.filename||fn);setTimeout(()=>{snBtn.textContent='Export State';},3500);return;}errMsg=(j&&j.error)||('HTTP '+r.status);}catch(e){errMsg=String(e&&e.message||e);}}const b=new Blob([JSON.stringify(snap,null,2)],{type:'application/json'}),dlUrl=URL.createObjectURL(b),a=document.createElement('a');a.href=dlUrl;a.download=fn;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(dlUrl);a.remove();},400);snBtn.textContent=u?'Drive Err (Saved Local)':'Exported Local ✓';bg.textContent=u?('Drive err: '+errMsg+' — saved locally'):'Exported local snapshot';setTimeout(()=>{snBtn.textContent='Export State';},4000);};
  q('#pw-ov').onclick=()=>{B3.forEach(k=>localStorage.removeItem(k));localStorage.setItem('gss_override_build_sha',sha);btn.textContent='Photos';q('#pw-ov').textContent='Clear(0)';bg.textContent='Cleared overrides — reload';};
}
