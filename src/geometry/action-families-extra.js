export function buildExtraActionFamily(arch,ctx){
  const {THREE,rifle,rifleGroup,isAssemblyView,state,ex,cyc=0,recLen,recW,bblR,bblLen,metalMat,darkSteelMat,boltSteelMat,brassPillarMat,makeGuardBowGeom,makeSculptedTriggerGeom,addHollowBoxMag,addActionHardware,tagPartGroup}=ctx;
  const g=new THREE.Group();g.name='action_'+arch;
  const mk=(geo,mat,x,y,z,nm,rx=0,ry=0,rz=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);if(rx)m.rotation.x=rx;if(ry)m.rotation.y=ry;if(rz)m.rotation.z=rz;m.name=nm;g.add(m);return m;};
  const id=(rifle.id||'').toLowerCase();

  if(arch==='airgun_pcp_spring'){
    const isSpr=/tx200|prosport|hw50|hw77|hw97|diana_54/.test(id);
    if(!isAssemblyView||state.partVis.upperRec){
      mk(new THREE.BoxGeometry(Math.min(recLen,6.2),1.05,Math.min(recW,1.02)),metalMat,-2.9,0.08+ex*0.6,0,'airgun_breech_block');
      mk(new THREE.BoxGeometry(5.2,0.12,0.44),darkSteelMat,-2.9,0.66+ex*0.6,0,'airgun_dovetail_rail');
      mk(new THREE.CylinderGeometry(0.42,0.42,0.48,18),darkSteelMat,-1.8,0.52+ex*0.8,0,'airgun_rotary_mag',Math.PI/2+cyc*0.6);
      mk(new THREE.BoxGeometry(1.45,0.14,0.16),boltSteelMat,-3.8-cyc*0.35,0.12+ex*0.6,0.56+cyc*0.42,'airgun_sidelever',0,-cyc*0.95,0);
    }
    if(!isAssemblyView||state.partVis.barrel){
      const cylLen=Math.min(bblLen*0.78,15.5), cylR=isSpr?0.52:0.62;
      mk(new THREE.CylinderGeometry(bblR*1.28,bblR*1.28,bblLen,22),metalMat,bblLen*0.5,0,0,'airgun_shroud',0,0,Math.PI/2);
      mk(new THREE.CylinderGeometry(cylR,cylR,cylLen,22),darkSteelMat,cylLen*0.5-0.4,-(bblR*1.28+cylR+0.08),0,'airgun_air_cylinder',0,0,Math.PI/2);
      mk(new THREE.CylinderGeometry(cylR*0.62,cylR*0.62,0.18,16),brassPillarMat,cylLen-0.35,-(bblR*1.28+cylR+0.08),0,'airgun_pressure_gauge',0,0,Math.PI/2);
      mk(new THREE.BoxGeometry(0.48,bblR*2.5+cylR*2.1,cylR*2.1),metalMat,cylLen*0.72,-(cylR*0.65),0,'airgun_barrel_band');
    }
    if(!isAssemblyView||state.partVis.triggerGroup){
      const tg=new THREE.Mesh(makeGuardBowGeom(-3.0,-4.7,-0.55,-1.42,0.44,0.08),darkSteelMat);tg.position.y=-ex*1.4;g.add(tg);
      mk(makeSculptedTriggerGeom({length:0.72,width:0.12,depth:0.08,bow:0.10}),boltSteelMat,-3.85,-0.58-ex*1.4,0,'airgun_trigger');
    }
    if(isAssemblyView||state.xrayMode){mk(new THREE.CylinderGeometry(0.28,0.28,1.15,14),boltSteelMat,-4.2,0.02+ex*0.4,0,'airgun_hammer',0,0,Math.PI/2);mk(new THREE.CylinderGeometry(0.22,0.22,2.4,12),brassPillarMat,-2.3,-0.15+ex*0.4,0,'airgun_valve_spring',0,0,Math.PI/2);}
    if(tagPartGroup)tagPartGroup(g,isSpr?'Spring-Piston Airgun Action':'PCP Airgun Action','Breech block, dovetail rail, shroud, air cylinder & match trigger');
    rifleGroup.add(g);addActionHardware();return true;
  }

  if(arch==='semi_auto_traditional'){
    const rL=Math.min(Math.max(recLen,6.8),8.2), rW=Math.min(Math.max(recW,1.24),1.48);
    if(!isAssemblyView||state.partVis.upperRec){
      mk(new THREE.BoxGeometry(rL,1.38,rW),metalMat,-rL*0.5+0.2,-0.06+ex*0.6,0,'semi_receiver');
      mk(new THREE.BoxGeometry(2.6,0.46,0.16),boltSteelMat,-2.4-cyc*2.2,0.22+ex*0.6,rW*0.5+0.04,'semi_bolt_carrier');
      mk(new THREE.CylinderGeometry(0.11,0.14,0.78,14),boltSteelMat,-2.0-cyc*2.2,0.22+ex*0.6,rW*0.5+0.42,'semi_charging_handle',Math.PI/2);
      mk(new THREE.BoxGeometry(0.85,0.34,0.52),darkSteelMat,-rL+0.7,0.78+ex*0.6,0,'semi_rear_sight');
    }
    if(!isAssemblyView||state.partVis.barrel){
      const gasLen=Math.min(bblLen*0.58,13.5);
      mk(new THREE.CylinderGeometry(0.24,0.24,gasLen,16),darkSteelMat,gasLen*0.5,-(bblR+0.34),0,'semi_gas_tube',0,0,Math.PI/2);
      mk(new THREE.BoxGeometry(0.75,bblR*2+0.68,0.62),metalMat,gasLen,-0.16,0,'semi_gas_block');
      mk(new THREE.BoxGeometry(0.45,0.42,0.16),darkSteelMat,bblLen-0.8,bblR+0.20,0,'semi_front_sight');
    }
    if(!isAssemblyView||state.partVis.triggerGroup){
      const mH=/m14|fn49|gewehr_43/.test(id)?2.4:1.35;
      addHollowBoxMag(g,-2.2,-0.75-mH*0.42-ex*1.5,2.65,mH,0.92,-0.08);
      const tg=new THREE.Mesh(makeGuardBowGeom(-3.7,-5.3,-0.75,-1.58,0.46,0.09),darkSteelMat);tg.position.y=-ex*1.5;g.add(tg);
      mk(makeSculptedTriggerGeom({length:0.72,width:0.14,depth:0.09,bow:0.14}),boltSteelMat,-4.45,-0.78-ex*1.5,0,'semi_trigger');
    }
    if(isAssemblyView||state.xrayMode){mk(new THREE.CylinderGeometry(0.11,0.11,6.5,12),boltSteelMat,1.2-cyc*2.2,-0.18+ex*0.4,0.34,'semi_op_rod',0,0,Math.PI/2);mk(new THREE.CylinderGeometry(0.16,0.16,4.2,12),brassPillarMat,-3.1,-0.12+ex*0.4,0,'semi_recoil_spring',0,0,Math.PI/2);}
    if(tagPartGroup)tagPartGroup(g,'Traditional Semi-Auto Action','Steel receiver, charging handle, gas system, sights & box magazine');
    rifleGroup.add(g);addActionHardware();return true;
  }

  if(arch==='handgun_revolver'){
    const isRev=/saa|m29|revolver/.test(id);
    if(isRev){
      mk(new THREE.BoxGeometry(3.4,1.25,0.88),metalMat,-1.7,-0.25,0,'rev_frame');
      mk(new THREE.BoxGeometry(2.4,0.24,0.78),metalMat,-1.2,0.68,0,'rev_topstrap');
      mk(new THREE.CylinderGeometry(0.72,0.72,1.65,24),boltSteelMat,-1.2,-0.12,0,'rev_cylinder',cyc*(Math.PI/3),0,Math.PI/2);
      mk(new THREE.CylinderGeometry(0.18,0.18,Math.min(bblLen*0.75,4.2),14),darkSteelMat,Math.min(bblLen*0.38,2.1),-(bblR+0.22),0,'rev_ejector_housing',0,0,Math.PI/2);
      mk(new THREE.BoxGeometry(0.55,0.45,0.24),boltSteelMat,-3.1,0.48,0,'rev_hammer',0,0,-0.45+cyc*0.65);
      g.add(new THREE.Mesh(makeGuardBowGeom(-1.5,-3.1,-0.88,-1.78,0.42,0.09),metalMat));
      mk(makeSculptedTriggerGeom({length:0.68,width:0.13,depth:0.08,bow:0.16}),boltSteelMat,-2.25,-0.92,0,'rev_trigger');
      mk(new THREE.BoxGeometry(1.55,3.4,1.02),darkSteelMat,-3.8,-2.2,0,'rev_grip_frame',0,0,0.34);
    }else{
      const sL=Math.min(Math.max(bblLen+2.2,6.8),8.5);
      mk(new THREE.BoxGeometry(sL,1.05,1.04),metalMat,sL*0.5-3.4-cyc*1.45,0.12,0,'pistol_slide');
      mk(new THREE.BoxGeometry(sL-0.5,0.78,0.96),darkSteelMat,(sL-0.5)*0.5-3.3,-0.68,0,'pistol_frame');
      mk(new THREE.BoxGeometry(0.32,0.22,0.52),boltSteelMat,-3.1-cyc*1.45,0.72,0,'pistol_rear_sight');
      mk(new THREE.BoxGeometry(0.28,0.22,0.18),boltSteelMat,sL-3.7-cyc*1.45,0.72,0,'pistol_front_sight');
      g.add(new THREE.Mesh(makeGuardBowGeom(-0.6,-2.5,-1.05,-1.95,0.46,0.09),darkSteelMat));
      mk(makeSculptedTriggerGeom({length:0.68,width:0.14,depth:0.08,bow:0.12}),boltSteelMat,-1.65,-1.08,0,'pistol_trigger');
      mk(new THREE.BoxGeometry(1.85,3.75,1.12),darkSteelMat,-2.95,-2.75,0,'pistol_grip',0,0,0.28);
      mk(new THREE.BoxGeometry(1.92,0.24,1.16),metalMat,-3.48,-4.60,0,'pistol_mag_base',0,0,0.28);
    }
    if(isAssemblyView||state.xrayMode){mk(new THREE.CylinderGeometry(0.12,0.12,2.1,10),brassPillarMat,-3.4,-1.95,0,'handgun_mainspring',0,0,0.30);mk(new THREE.CylinderGeometry(0.05,0.05,1.8,10),boltSteelMat,-1.8,0.14,0,'handgun_firing_pin',0,0,Math.PI/2);}
    if(tagPartGroup)tagPartGroup(g,isRev?'Revolver Frame & Cylinder':'Semi-Auto Pistol Slide & Frame',isRev?'Topstrap, fluted cylinder, ejector rod, hammer & grip frame':'Reciprocating slide, sights, dust-cover frame & grip');
    rifleGroup.add(g);return true;
  }
  return false;
}

export function classifyExtraActionArchitecture(rifle){
  const id=String(rifle.id||'').toLowerCase(),name=`${rifle.name||''} ${rifle.make||''} ${rifle.model||''}`.toLowerCase();
  const cat=String(rifle.category||'').toLowerCase(),hay=id+' '+name;
  if(cat.includes('handgun')||cat.includes('revolver')||/colt_1911|colt_saa|glock17|luger_p08|sig_p226|sw_m29/.test(hay))return 'handgun_revolver';
  if(/aa_prosport|aa_s510|aa_tx200|benjamin_marauder|daystate_huntsman|diana_54|fwb_800x|fx_crown|fx_impact|hw100|hw50s|hw77|hw97k|steyr_challenge|walther_lg500/.test(hay))return 'airgun_pcp_spring';
  if(/tc_encore|krieghoff_trumpf|merkel_96k/.test(hay))return 'break_sxs';
  if(cat.includes('muzzleloader')||/sharps|rolling_block|ruger_no1|ruger_no3|lyman_gpr|trad_penn|brown_bess|knight_disc|hawken|1885|martini|pedersoli|trapdoor/.test(hay))return 'falling_block_muzzle';
  if(/bar_shorttrac|bar_zenith|benelli_r1|browning_bar|fn49|fn_49|gewehr_43|m14_m1a|m1_garand|m1_carbine|mas_4956|marlin_camp9|rem_740|rem_742|rem_model8|ruger_mini|sks|svt|win_100|win_1907|chiappa_m19/.test(hay))return 'semi_auto_traditional';
  if(/ruger_pcc|ruger_sfa_r|steyr_aug/.test(hay))return 'msr_semi';
  return null;
}
