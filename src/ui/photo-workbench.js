let _refs=null,_img=null,_pins=[],_prof=null,_api=null;
async function loadRefs(){
  if(_refs)return _refs;
  try{const r=await fetch('data/ref_collections.json');_refs=r.ok?await r.json():{collections:{},byModelId:{},rawBase:''};}
  catch{_refs={collections:{},byModelId:{},rawBase:''};}
  return _refs;
}
function classifyCv(cv){
  const ctx=cv.getContext('2d'),w=cv.width,h=cv.height,d=ctx.getImageData(0,0,w,h).data;
  let alp=false,bd=[];
  for(let x=0;x<w;x+=2)for(const y of[0,h-1]){const k=(y*w+x)*4;if(d[k+3]<250)alp=true;bd.push([d[k],d[k+1],d[k+2]]);}
  const m=[0,1,2].map(c=>bd.reduce((a,b)=>a+b[c],0)/Math.max(1,bd.length));
  const std=Math.sqrt(bd.reduce((a,b)=>a+(b[0]-m[0])**2+(b[1]-m[1])**2+(b[2]-m[2])**2,0)/Math.max(1,bd.length*3));
  return{origin:(alp||std<18)?'studio_cutout':'user_photo',bg:m,std,alp};
}
function extractCv(cv,lenIn,pins,role){
  const ctx=cv.getContext('2d'),w=cv.width,h=cv.height,d=ctx.getImageData(0,0,w,h).data,inf=classifyCv(cv);
  const thr=Math.max(32,inf.std*2.5+18),mk=new Uint8Array(w*h);let x0=w,x1=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const k=(y*w+x)*4,fg=inf.alp?d[k+3]>128:Math.hypot(d[k]-inf.bg[0],d[k+1]-inf.bg[1],d[k+2]-inf.bg[2])>thr;
    if(fg){mk[y*w+x]=1;if(x<x0)x0=x;if(x>x1)x1=x;}
  }
  const L=Math.max(1,x1-x0),n=128,ppi=L/Math.max(10,lenIn);
  const sl=(pins.length===2&&Math.abs(pins[1].x-pins[0].x)>10)?(pins[1].y-pins[0].y)/(pins[1].x-pins[0].x):0;
  const by0=pins.length?pins[0].y:h*0.45,bx0=pins.length?pins[0].x:x0+L*0.55,st=[];
  for(let i=0;i<n;i++){
    const u=i/(n-1),px=Math.min(w-1,Math.max(0,Math.round(x0+u*L)));let top=h,bot=0;
    for(let y=0;y<h;y++)if(mk[y*w+px]){if(y<top)top=y;if(y>bot)bot=y;}
    const by=by0+sl*(px-bx0);
    if(top<=bot)st.push(role==='top_view'?{u:+u.toFixed(4),yTop:-0.25,yBot:-1.8,zHalf:+(((bot-top)*0.5)/ppi).toFixed(3)}:{u:+u.toFixed(4),yTop:+((by-top)/ppi).toFixed(3),yBot:+((by-bot)/ppi).toFixed(3)});
    else if(st.length)st.push({...st[st.length-1],u:+u.toFixed(4)});
  }
  return{datum:'bore_centerline_in',bareStockValid:true,stockLengthIn:lenIn,epistemic:{xy:'measured_2pin_browser',z:role==='top_view'?'measured_top_photo':'inferred_preset'},stations:st,_qa:{x0,x1,bx0,by0,sl,ppi}};
}
function drawCv(cv){
  if(!_img)return;
  const sc=Math.min(1,640/_img.naturalWidth);
  cv.width=Math.max(120,Math.round(_img.naturalWidth*sc));cv.height=Math.max(80,Math.round(_img.naturalHeight*sc));
  const c=cv.getContext('2d');c.drawImage(_img,0,0,cv.width,cv.height);
  if(_prof&&_prof._qa){
    const q=_prof._qa;
    c.strokeStyle='#00dcff';c.lineWidth=2;c.beginPath();c.moveTo(q.x0,q.by0+q.sl*(q.x0-q.bx0));c.lineTo(q.x1,q.by0+q.sl*(q.x1-q.bx0));c.stroke();
    c.strokeStyle='#28e65a';c.beginPath();_prof.stations.forEach((s,i)=>{const px=q.x0+s.u*(q.x1-q.x0),py=q.by0+q.sl*(px-q.bx0)-s.yTop*q.ppi;i?c.lineTo(px,py):c.moveTo(px,py);});c.stroke();
    c.strokeStyle='#ff911e';c.beginPath();_prof.stations.forEach((s,i)=>{const px=q.x0+s.u*(q.x1-q.x0),py=q.by0+q.sl*(px-q.bx0)-s.yBot*q.ppi;i?c.lineTo(px,py):c.moveTo(px,py);});c.stroke();
  }
  _pins.forEach((p,i)=>{c.fillStyle=i?'#fbbf24':'#00dcff';c.beginPath();c.arc(p.x,p.y,6,0,6.28);c.fill();c.fillStyle='#fff';c.font='bold 10px monospace';c.fillText(i?'BORE':'LUG',p.x+8,p.y+3);});
}
export function initPhotoWorkbench(api){
  _api=api;const anc=document.getElementById('btn-export-json');
  if(!anc||document.getElementById('btn-photo-workbench'))return;
  const btn=document.createElement('button');btn.id='btn-photo-workbench';btn.type='button';
  btn.className='px-2 py-1 text-xs font-medium rounded-md bg-sky-600/25 hover:bg-sky-600/40 border border-sky-500/40 text-sky-200';
  btn.textContent='Photos';anc.parentElement.insertBefore(btn,anc);
  const mod=document.createElement('div');mod.id='modal-photo-workbench';
  mod.className='fixed inset-0 z-50 hidden bg-black/75 flex items-center justify-center p-3';
  mod.innerHTML='<div class="bg-[#141a23] border border-slate-700 rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-4 text-slate-200 text-xs space-y-2"><div class="flex justify-between border-b border-slate-800 pb-2"><b class="text-sm text-sky-300">Reference Photos & 2-Pin Calibrator</b><button id="pw-x" class="px-2 rounded bg-slate-800">✕</button></div><div class="flex flex-wrap gap-2 items-center"><select id="pw-f" class="bg-slate-900 border border-slate-700 rounded px-2 py-1"></select><label class="px-2 py-1 rounded bg-emerald-600/30 border border-emerald-500/40 cursor-pointer">Upload<input id="pw-up" type="file" accept="image/*" class="hidden"></label><select id="pw-r" class="bg-slate-900 border border-slate-700 rounded px-2 py-1"><option value="bare_stock_side">Side (X/Y)</option><option value="top_view">Top (Z)</option></select><input id="pw-l" type="number" step="0.5" value="31.0" class="w-16 bg-slate-900 border border-slate-700 rounded px-1 py-0.5"><span id="pw-b" class="text-[11px] text-slate-400"></span></div><div id="pw-g" class="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-36 overflow-y-auto"></div><canvas id="pw-cv" class="w-full bg-slate-950 rounded border border-slate-800 cursor-crosshair"></canvas><div class="flex gap-2 justify-end"><button id="pw-clr" class="px-2 py-1 rounded bg-slate-800">Clear Pins</button><button id="pw-go" class="px-3 py-1 rounded bg-sky-600 text-white font-medium">Extract & Apply 3D</button><button id="pw-cp" class="px-2 py-1 rounded bg-emerald-600/30 border border-emerald-500/40">Copy JSON</button></div></div>';
  document.body.appendChild(mod);
  const cv=mod.querySelector('#pw-cv'),sf=mod.querySelector('#pw-f'),gd=mod.querySelector('#pw-g'),bg=mod.querySelector('#pw-b');
  const loadSrc=(src,mt)=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>{_img=im;_pins=[];_prof=null;drawCv(cv);const c=classifyCv(cv);bg.textContent=(mt||c.origin)+' • '+im.naturalWidth+'x'+im.naturalHeight;};im.src=src;};
  const showG=(fk)=>{gd.innerHTML='';(_refs.collections[fk]||[]).forEach(it=>{const u=(_refs.rawBase||'')+it.path,el=document.createElement('button');el.type='button';el.className='p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-left';el.innerHTML='<img src="'+u+'" loading="lazy" class="w-full h-14 object-contain bg-slate-950 rounded"><div class="truncate text-[10px] mt-1">'+it.file+'</div><div class="text-[9px] text-sky-400">'+it.origin+' • '+it.status+'</div>';el.onclick=()=>loadSrc(u,it.origin+' ('+it.role+')');gd.appendChild(el);});};
  btn.onclick=async()=>{mod.classList.remove('hidden');const r=await loadRefs(),rid=_api.getRifleId(),mp=r.byModelId[rid]||'stocks';const ks=[mp,'stocks','stock_style_examples','patents',...Object.keys(r.collections)].filter((v,i,a)=>v&&r.collections[v]&&a.indexOf(v)===i);sf.innerHTML=ks.map(k=>'<option value="'+k+'"'+(k===mp?' selected':'')+'>'+k+' ('+r.collections[k].length+')</option>').join('');showG(mp);};
  sf.onchange=()=>showG(sf.value);
  mod.querySelector('#pw-x').onclick=()=>mod.classList.add('hidden');
  mod.querySelector('#pw-up').onchange=(e)=>{const f=e.target.files[0];if(f)loadSrc(URL.createObjectURL(f),'user_upload');};
  mod.querySelector('#pw-clr').onclick=()=>{_pins=[];_prof=null;drawCv(cv);};
  cv.onclick=(e)=>{if(!_img)return;const rc=cv.getBoundingClientRect(),pt={x:(e.clientX-rc.left)*(cv.width/rc.width),y:(e.clientY-rc.top)*(cv.height/rc.height)};_pins=_pins.length>=2?[pt]:[..._pins,pt];drawCv(cv);};
  mod.querySelector('#pw-go').onclick=()=>{if(!_img)return;_prof=extractCv(cv,parseFloat(mod.querySelector('#pw-l').value)||31.0,_pins,mod.querySelector('#pw-r').value);drawCv(cv);_api.onApplyProfile(_prof);bg.textContent='Applied '+_prof.stations.length+' stations ('+_prof.epistemic.xy+')';};
  mod.querySelector('#pw-cp').onclick=()=>{if(!_prof)return;const cl={..._prof};delete cl._qa;navigator.clipboard?.writeText(JSON.stringify(cl,null,2));bg.textContent='Copied JSON';};
}
