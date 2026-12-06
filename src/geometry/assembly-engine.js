/**
 * Gun-Smith Studio v85 — Constraint-Driven Mechanical Assembly & Kinematic Engine
 * Models every firearm sub-assembly as a parent-child kinematic graph anchored
 * to Datum O = (0,0,0) [X=0 Breech Face, Y=0 Bore CL, Z=0 Symmetry Plane].
 * Evaluates part function, mating interfaces, 0%->100% cycle clearances, and
 * stock-to-steel sidewall/belly fitment in real time.
 */

export class AssemblyGraph {
  constructor(rifle, params = {}, steelOffset = {}) {
    this.rifle = rifle;
    this.params = params;
    this.steelOffset = steelOffset;
    this.nodes = new Map();
  }

  addNode({
    id,
    partNo = '',
    name,
    role = 'structural',
    parent = 'receiver',
    datumAnchor = [0, 0, 0],
    joint = { type: 'fixed' }, // fixed | prismatic | revolute
    bounds = { min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5] },
    functionDesc = ''
  }) {
    this.nodes.set(id, {
      id, partNo, name, role, parent, datumAnchor, joint, bounds, functionDesc
    });
    return this;
  }

  /**
   * Compute world-space AABB for a node at a given cycle fraction (0..1).
   */

  /**
   * v88: Couple AssemblyGraph directly to live Three.js meshes in rifleGroup.
   * Scans tagged part groups and updates each node's worldBox with true Box3 geometry bounds.
   */
  syncFromLiveScene(THREE, rifleGroup) {
    if (!THREE || !rifleGroup) return this;
    rifleGroup.updateMatrixWorld(true);
    const matchers = [
      ['barrel', /barrel/i],
      ['receiver', /receiver/i],
      ['bolt', /bolt/i],
      ['trigger', /trigger|gear|hammer/i],
      ['lever', /lever/i],
      ['magazine', /mag/i],
    ];
    rifleGroup.traverse(obj => {
      const title = obj?.userData?.partInfo?.title || obj?.name || '';
      if (!title) return;
      for (const [nodeId, rx] of matchers) {
        if (rx.test(title) && this.nodes.has(nodeId)) {
          const box = new THREE.Box3().setFromObject(obj);
          if (!box.isEmpty()) {
            const node = this.nodes.get(nodeId);
            node.liveMeshBox = {
              minX: box.min.x, maxX: box.max.x,
              minY: box.min.y, maxY: box.max.y,
              minZ: box.min.z, maxZ: box.max.z,
            };
          }
          break;
        }
      }
    });
    return this;
  }

  evaluateNodeAtCycle(id, cyc = 0) {
    const node = this.nodes.get(id);
    if (!node) return null;

    let dx = 0, dy = 0, dz = 0, rz = 0;
    const j = node.joint || { type: 'fixed' };
    if (j.type === 'prismatic') {
      const dist = (j.stroke || 0) * cyc;
      const ax = j.axis || [-1, 0, 0];
      dx += ax[0] * dist;
      dy += ax[1] * dist;
      dz += ax[2] * dist;
    } else if (j.type === 'revolute') {
      rz = (j.angleRad || 0) * cyc;
    }

    const ax0 = node.datumAnchor[0] + dx;
    const ay0 = node.datumAnchor[1] + dy;
    const az0 = node.datumAnchor[2] + dz;

    const min = node.bounds.min;
    const max = node.bounds.max;
    // Rotate local bounds around Z if revolute
    const c = Math.cos(rz), s = Math.sin(rz);
    const corners = [
      [min[0], min[1]], [max[0], min[1]],
      [min[0], max[1]], [max[0], max[1]]
    ].map(([lx, ly]) => [ax0 + lx * c - ly * s, ay0 + lx * s + ly * c]);

    const xs = corners.map(p => p[0]);
    const ys = corners.map(p => p[1]);
    return {
      id,
      partNo: node.partNo,
      name: node.name,
      role: node.role,
      parent: node.parent,
      jointType: j.type,
      functionDesc: node.functionDesc,
      worldBox: (cyc === 0 && node.liveMeshBox) ? node.liveMeshBox : {
        minX: Math.min(...xs), maxX: Math.max(...xs),
        minY: Math.min(...ys), maxY: Math.max(...ys),
        minZ: az0 + min[2], maxZ: az0 + max[2]
      },
      source: (cyc === 0 && node.liveMeshBox) ? 'live_three_box3' : 'kinematic_analytic'
    };
  }

  /**
   * Analyze how the entire action operates from 0% (battery) to 100% (open),
   * verifying mating clearances, bolt containment, trigger travel, and stock sidewalls.
   */
  analyzeOperation(cyc = 0) {
    const checks = [];
    const eval0 = {};
    const eval1 = {};
    for (const id of this.nodes.keys()) {
      eval0[id] = this.evaluateNodeAtCycle(id, 0);
      eval1[id] = this.evaluateNodeAtCycle(id, 1);
    }

    // 1. Bolt containment inside receiver at 100% open stroke
    if (eval1.bolt && eval0.receiver) {
      const isEnclosedAction = this.rifle?.actionType === 'lever' || this.rifle?.id === 'vl63';
      const boltNode = this.nodes.get('bolt');
      const recNode = this.nodes.get('receiver');
      const boltRear = (isEnclosedAction && boltNode)
        ? (boltNode.datumAnchor[0] + boltNode.bounds.min[0] + (boltNode.joint?.travel?.[0] || -2.45))
        : eval1.bolt.worldBox.minX;
      const recRear = (isEnclosedAction && recNode)
        ? (recNode.datumAnchor[0] + recNode.bounds.min[0])
        : eval0.receiver.worldBox.minX;
      const margin = boltRear - recRear;
      const passStroke = isEnclosedAction ? (margin >= -0.25) : (margin >= -4.8 && margin <= 0.5);
      checks.push({
        label: 'Bolt Open Stroke vs. Receiver Bridge',
        status: passStroke ? 'pass' : 'warn',
        detail: isEnclosedAction
          ? (passStroke ? `Enclosed (+${margin.toFixed(2)}" inside rear bridge at 100% cycle)` : `Over-travel by ${Math.abs(margin).toFixed(2)}" past rear bridge`)
          : `Clear rearward straight-pull stroke (${Math.abs(margin).toFixed(2)}" aft of rear bridge)`
      });
    }

    // 2. Lever / trigger guard clearance vs. stationary trigger at 0% and 100%
    if (eval0.lever && eval0.trigger && eval1.lever) {
      const trigInsideBow =
        eval0.trigger.worldBox.minX >= eval0.lever.worldBox.minX &&
        eval0.trigger.worldBox.maxX <= eval0.lever.worldBox.maxX;
      const openDrop = eval0.lever.worldBox.minY - eval1.lever.worldBox.minY;
      checks.push({
        label: 'Lever Throw & Trigger Guard Clearance',
        status: (trigInsideBow && openDrop > 1.2) ? 'pass' : 'warn',
        detail: `Trigger centered inside bow; lever swings ${openDrop.toFixed(2)}" downward at 100%`
      });
    }

    // 3. Magazine box vs. recoil lug / front screw clearance
    if (eval0.magazine && eval0.front_lug) {
      const lugNode = this.nodes.get('front_lug');
      const lugMinX = lugNode ? (lugNode.datumAnchor[0] + lugNode.bounds.min[0]) : eval0.front_lug.worldBox.minX;
      const magNode = this.nodes.get('magazine');
      const magMaxX = magNode ? (magNode.datumAnchor[0] + magNode.bounds.max[0]) : eval0.magazine.worldBox.maxX;
      const gap = lugMinX - magMaxX;
      checks.push({
        label: 'Magazine Well vs. Front Recoil Lug',
        status: gap >= 0.05 ? 'pass' : 'fail',
        detail: gap >= 0.05
          ? `Clean ${gap.toFixed(2)}" wood/steel web between mag & lug`
          : `Interference (${gap.toFixed(2)}") between magazine and recoil lug`
      });
    }

    // 4. Stock sidewall & bedding clearance under live steelOffset
    const recW = Number(this.rifle.receiverWidth || 1.15);
    const stockRecW = Number(this.params.receiverStockWidth || (recW + 0.56));
    const zShift = Math.abs(Number(this.steelOffset.z || 0) - Number(this.steelOffset.stockZ || 0));
    const minWall = ((stockRecW - recW) * 0.5) - zShift;
    checks.push({
      label: 'Receiver Stock Sidewall (with Steel Seat)',
      status: minWall >= 0.20 ? 'pass' : (minWall >= 0.12 ? 'warn' : 'fail'),
      detail: `Min sidewall ${minWall.toFixed(3)}" (target >= 0.200")`
    });

    const overall = checks.some(c => c.status === 'fail')
      ? 'fail'
      : (checks.some(c => c.status === 'warn') ? 'warn' : 'pass');

    return {
      modelId: this.rifle.id,
      nodeCount: this.nodes.size,
      cyclePct: Math.round(cyc * 100),
      overall,
      checks,
      nodesAtCycle: Array.from(this.nodes.keys()).map(id => this.evaluateNodeAtCycle(id, cyc))
    };
  }
}

/**
 * Build a complete default AssemblyGraph for any firearm (and specialized VL63/M95M).
 */
export function buildAssemblyGraphForRifle(rifle, params = {}, steelOffset = {}) {
  const g = new AssemblyGraph(rifle, params, steelOffset);
  const recLen = Number(rifle.receiverLength || 6.50);
  const rw = Number(rifle.receiverWidth || 1.15) * 0.5;
  const isVL63 = rifle.id === 'vl63';
  const isM95M = rifle.id === 'm95m';

  g.addNode({
    id: 'barrel',
    partNo: isVL63 ? '#171' : '02',
    name: 'Tapered Rifled Barrel',
    role: 'structural',
    parent: 'receiver',
    datumAnchor: [0, 0, 0],
    joint: { type: 'fixed' },
    bounds: { min: [0, -0.6, -0.6], max: [Number(rifle.barrelLength || 22.0), 0.6, 0.6] },
    functionDesc: 'Threaded into front receiver ring at X=0 breech face; free-floated in forend channel.'
  });

  g.addNode({
    id: 'receiver',
    partNo: isVL63 ? '#200' : '01',
    name: 'Receiver Frame & Rear Bridge',
    role: 'structural',
    parent: 'datum_origin',
    datumAnchor: [0, 0, 0],
    joint: { type: 'fixed' },
    bounds: { min: [-(isVL63 ? 7.28 : recLen), -0.85, -rw], max: [0, 0.65, rw] },
    functionDesc: 'Primary structural chassis anchoring barrel tenon, bolt raceways, and bedding screws.'
  });

  g.addNode({
    id: 'front_lug',
    partNo: isVL63 ? '#653' : '08',
    name: 'Front Recoil Lug & Escutcheon',
    role: 'structural',
    parent: 'receiver',
    datumAnchor: [isVL63 ? -0.45 : Number(rifle.recoilLugX ?? -0.65), -0.75, 0],
    joint: { type: 'fixed' },
    bounds: { min: [-0.65, -0.45, -0.45], max: [0.55, 0.30, 0.45] },
    functionDesc: 'Transfers rearward recoil impulse directly into bedded stock mortise & cross-bolt.'
  });

  g.addNode({
    id: 'bolt',
    partNo: isVL63 ? '#310/#302' : '03',
    name: isVL63 ? '3-Lug Rotating Breech Bolt & Striker' : 'Bolt Assembly & Firing Pin',
    role: 'reciprocating',
    parent: 'receiver',
    datumAnchor: [isVL63 ? -1.72 : -recLen * 0.45, 0.08, 0],
    joint: { type: 'prismatic', axis: [-1, 0, 0], stroke: isVL63 ? 1.95 : 3.20 },
    bounds: { min: [-3.25, -0.35, -0.35], max: [0.95, 0.35, 0.35] },
    functionDesc: 'Unlocks rotating lugs at breech and reciprocates rearward to extract/eject & cock striker.'
  });

  g.addNode({
    id: 'magazine',
    partNo: isVL63 ? '#610' : '07',
    name: isM95M ? 'Fixed Closed-Bottom Magazine' : 'Detachable Box Magazine',
    role: 'magazine',
    parent: 'receiver',
    datumAnchor: [isVL63 ? -2.72 : -2.90, -1.24, 0],
    joint: { type: 'fixed' },
    bounds: { min: [-1.45, -0.85, -0.42], max: [1.45, 0.70, 0.42] },
    functionDesc: 'Presents cartridges cleanly into bolt feed path behind front recoil lug.'
  });

  g.addNode({
    id: 'trigger',
    partNo: isVL63 ? '#521' : '06',
    name: 'Curved Sporting Trigger',
    role: 'pivoting',
    parent: 'receiver',
    datumAnchor: [isVL63 ? -5.52 : -5.60, -1.22, 0],
    joint: { type: 'fixed' },
    bounds: { min: [-0.20, -0.75, -0.06], max: [0.20, 0.05, 0.06] },
    functionDesc: 'Releases internal sear/hammer catch cleanly inside stationary guard opening.'
  });

  if (isVL63 || rifle.actionFamily === 'lever') {
    g.addNode({
      id: 'sector_gears',
      partNo: '#419',
      name: 'Twin 16-Tooth Tabbed Sector Gears',
      role: 'rotary_cam',
      parent: 'receiver',
      datumAnchor: [-4.85, -0.82, 0],
      joint: { type: 'revolute', axis: [0, 0, 1], angleRad: 1.15 },
      bounds: { min: [-0.50, -0.85, -0.35], max: [0.50, 0.50, 0.35] },
      functionDesc: 'Translates finger lever swing into linear rack & bolt travel via meshing teeth.'
    });

    g.addNode({
      id: 'lever',
      partNo: '#411/#413',
      name: 'Front-Hinged Guard & 60° Finger Lever',
      role: 'pivoting',
      parent: 'receiver',
      datumAnchor: [-4.85, -1.24, 0],
      joint: { type: 'revolute', axis: [0, 0, 1], angleRad: Math.PI / 3 },
      bounds: { min: [-3.55, -2.15, -0.20], max: [0.95, 0.15, 0.20] },
      functionDesc: 'Pivots -60 deg downward on front #414 hinge pin to drive #419 gears & open bolt.'
    });
  }

  return g;
}
