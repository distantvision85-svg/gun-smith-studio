export function buildActionDetails(arch,ctx){
  const {THREE,rifleGroup,isAssemblyView,state,ex,recLen,recW,bblR,bblLen,metalMat,darkSteelMat,boltSteelMat,brassPillarMat,tagPartGroup}=ctx;
  if(isAssemblyView&&state.partVis&&state.partVis.upperRec===false&&state.partVis.hardware===false)return;
  const g=new THREE.Group();g.name='action_details_'+arch;
  const mk=(geo,mat,x,y,z,nm,rx=0,ry=0,rz=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);if(rx)m.rotation.x=rx;if(ry)m.rotation.y=ry;if(rz)m.rotation.z=rz;m.name=nm;g.add(m);return m;};
  const rL=Math.min(Math.max(recLen||6.8,4.8),8.6), rW=Math.min(Math.max(recW||1.3,0.95),1.55);
  const yUp=ex*0.65, yLow=-ex*1.55;

  if(arch==='turn_bolt_detailed'||arch==='straight_pull_modern'){
    mk(new THREE.BoxGeometry(0.56,0.16,0.14),boltSteelMat,-rL+0.55,0.42+yUp,rW*0.48+0.06,'action_safety_lever',0,0,-0.22);
    mk(new THREE.BoxGeometry(0.68,0.22,0.12),darkSteelMat,-rL+0.95,0.18+yUp,-(rW*0.48+0.05),'action_bolt_stop');
    mk(new THREE.CylinderGeometry(0.32,0.34,0.82,16),metalMat,-rL-0.25,0.12+yUp,0,'action_cocking_shroud',0,0,Math.PI/2);
    mk(new THREE.CylinderGeometry(0.08,0.08,0.24,12),brassPillarMat,-rL-0.68,0.12+yUp,0,'action_cocking_indicator',0,0,Math.PI/2);
    mk(new THREE.BoxGeometry(0.28,0.32,0.18),darkSteelMat,-rL*0.42,-0.98+yLow,0,'action_mag_catch');
    mk(new THREE.BoxGeometry(0.75,0.10,0.48),darkSteelMat,-0.85,0.68+yUp,0,'action_front_scope_base');
    mk(new THREE.BoxGeometry(0.75,0.10,0.48),darkSteelMat,-rL+1.15,0.68+yUp,0,'action_rear_scope_base');
  }else if(arch==='break_ou'||arch==='break_sxs'||arch==='pump_semi_shotgun'){
    mk(new THREE.BoxGeometry(0.72,0.12,0.30),darkSteelMat,-3.15,0.46+yUp,0,'action_tang_safety');
    if(arch==='pump_semi_shotgun')mk(new THREE.CylinderGeometry(0.11,0.11,0.52,12),brassPillarMat,-4.45,-1.05+yLow,0,'action_crossbolt_safety',Math.PI/2);
    mk(new THREE.BoxGeometry(0.85,0.14,0.28),boltSteelMat,4.6,-(bblR+0.52),0,'action_forend_latch');
    mk(new THREE.SphereGeometry(0.045,10,10),brassPillarMat,bblLen*0.52,bblR+0.16,0,'action_mid_bead');
  }else if(arch==='lever_tubular'||arch==='falling_block_muzzle'){
    if(arch==='lever_tubular')mk(new THREE.BoxGeometry(1.45,0.44,0.08),boltSteelMat,-1.85,0.02+yUp,rW*0.48+0.04,'action_loading_gate');
    mk(new THREE.BoxGeometry(0.65,0.22,0.36),darkSteelMat,2.8,bblR+0.12,0,'action_rear_sight');
    mk(new THREE.BoxGeometry(0.42,0.34,0.12),darkSteelMat,bblLen-0.75,bblR+0.18,0,'action_front_sight_blade');
    mk(new THREE.BoxGeometry(0.48,0.12,0.22),darkSteelMat,-rL*0.85,0.48+yUp,0,'action_tang_safety');
  }else if(arch==='msr_semi'||arch==='ag42b'||arch==='semi_auto_traditional'||arch==='rimfire_semi'){
    mk(new THREE.BoxGeometry(0.54,0.18,0.16),darkSteelMat,-rL*0.72,-0.18+yUp,-(rW*0.48+0.06),'action_safety_selector',0,0,0.35);
    mk(new THREE.BoxGeometry(0.34,0.42,0.16),boltSteelMat,-rL*0.36,-0.52+yUp,rW*0.48+0.06,'action_mag_catch');
    mk(new THREE.BoxGeometry(0.46,0.26,0.12),boltSteelMat,-rL*0.46,0.04+yUp,-(rW*0.48+0.06),'action_bolt_release');
  }else if(arch==='airgun_pcp_spring'){
    mk(new THREE.CylinderGeometry(0.14,0.14,0.34,12),brassPillarMat,-6.05,0.12+yUp,0,'action_airgun_safety',0,0,Math.PI/2);
    mk(new THREE.CylinderGeometry(0.24,0.24,0.36,14),brassPillarMat,11.2,-(bblR*1.28+0.62),0,'action_fill_port_cap',0,0,Math.PI/2);
  }
  if(g.children.length){
    if(tagPartGroup)tagPartGroup(g,'Action Controls & Sights','Safety, bolt release, cocking shroud, mag catch & sights');
    rifleGroup.add(g);
  }
}
