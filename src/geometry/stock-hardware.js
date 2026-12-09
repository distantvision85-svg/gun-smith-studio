export function buildStockHardwareGroup(THREE,{p,preset,presetId,bounds,evaluateStation,isTwoPiece,skipGripCap,tagPartGroup}){
  const g=new THREE.Group();g.name='stock_hardware_group';
  const sm=new THREE.MeshStandardMaterial({color:0x2a313c,metalness:0.88,roughness:0.28});
  const bm=new THREE.MeshStandardMaterial({color:0x9aa6b5,metalness:0.92,roughness:0.20});
  const cm=new THREE.MeshStandardMaterial({color:0x171412,roughness:0.32,metalness:0.08});
  const spm=new THREE.MeshStandardMaterial({color:0xebe6dc,roughness:0.42});
  const tact=Boolean(preset&&(preset.chassis||preset.chassisArchitecture==='billet_chassis'||preset.chassisArchitecture==='adjustable_composite'||/mdt|krg|cadex|xlr|aics|bullpup|prs|grs/i.test(presetId||'')));
  const {xButt,xForend}=bounds, fx=Math.min(xForend-2.1,Math.max(3.5,xForend*0.72));
  const add=(geo,mat,x,y,z,nm,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);if(rx)m.rotation.x=rx;if(ry)m.rotation.y=ry;if(rz)m.rotation.z=rz;if(sx!==1||sy!==1||sz!==1)m.scale.set(sx,sy,sz);m.name=nm;g.add(m);};
  if(tact){
    [xButt+2.6,fx].forEach((qx,qi)=>{const st=evaluateStation(qx),ym=(st.yTop+st.yBot)*0.5,zz=Math.max(st.zTop,st.zBot)+0.01;[-1,1].forEach(sd=>add(new THREE.CylinderGeometry(0.24,0.24,0.10,16),sm,qx,ym,sd*zz,`stock_hw_qd_${qi?'front':'rear'}_${sd<0?'l':'r'}`,Math.PI/2));});
  }else{
    [[xButt+2.45,'rear'],[fx,'front']].forEach(([sx,t])=>{const st=evaluateStation(sx),zc=st.zCenter||0;add(new THREE.CylinderGeometry(0.14,0.16,0.10,14),sm,sx,st.yBot-0.04,zc,'stock_hw_stud_'+t);add(new THREE.TorusGeometry(0.11,0.035,8,16),sm,sx,st.yBot-0.16,zc,'stock_hw_eye_'+t,0,Math.PI/2);});
    const sl=evaluateStation(-0.35),bw=Math.max(sl.zTop,sl.zBot)*2+0.05;
    add(new THREE.CylinderGeometry(0.15,0.15,bw,16),bm,-0.35,Math.max(sl.yBot+0.45,-1.05),sl.zCenter||0,'stock_hw_recoil_crossbolt',Math.PI/2);
    if(!skipGripCap&&!preset?.thumbhole&&!/english|military|lever/i.test(presetId||'')){
      const sg=evaluateStation(-8.55),zc=sg.zCenter||0;
      add(new THREE.CylinderGeometry(0.54,0.58,0.16,18),cm,-8.62,sg.yBot-0.05,zc,'stock_hw_grip_cap',0,0,0.32,1.25,1,0.85);
      add(new THREE.CylinderGeometry(0.55,0.56,0.05,18),spm,-8.60,sg.yBot+0.05,zc,'stock_hw_grip_spacer',0,0,0.32,1.25,1,0.85);
    }
  }
  if(isTwoPiece){const sf=evaluateStation(0.20);add(new THREE.BoxGeometry(0.42,Math.max(0.75,sf.yTop-sf.yBot+0.06),Math.max(sf.zTop,sf.zBot)*2+0.08),sm,0.18,(sf.yTop+sf.yBot)*0.5,sf.zCenter||0,'stock_hw_forend_iron');}
  if(tagPartGroup)tagPartGroup(g,'Stock Hardware','QD cups, sling swivel studs, recoil crossbolt & forend iron');
  return g;
}
