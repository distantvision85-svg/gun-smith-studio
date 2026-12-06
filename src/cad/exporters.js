// Gun-Smith Studio v52 — Binary STL & Parametric OpenSCAD CSG Boolean Solid Exporters
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 400);
}

export function generateOpenSCADCSG({ rifleId, presetId, stockLen = 30.5, upperInlet = {}, lowerInlet = {} }) {
  const mm = v => +(v * 25.4).toFixed(3);
  return `// Gun-Smith Studio v52 — Parametric CSG Boolean Solid (.SCAD)
// Firearm: ${rifleId} | Stock Preset: ${presetId}
// Units: Millimeters (1 in = 25.4 mm) — Render (F6) in OpenSCAD to export watertight STL/STEP

$fn = 48;

module stock_outer_hull() {
  translate([${mm(-13.5)}, ${mm(-0.92)}, ${mm(-2.4)}])
    cube([${mm(stockLen)}, ${mm(1.84)}, ${mm(3.2)}]);
}

module upper_inlet_cavity() {
  translate([${mm(upperInlet.startX ?? -6.2)}, ${mm(-(upperInlet.halfW ?? 0.68))}, ${mm(-0.15)}])
    cube([${mm(upperInlet.length ?? 20.5)}, ${mm((upperInlet.halfW ?? 0.68) * 2)}, ${mm(1.65)}]);
}

module lower_inlet_cavity() {
  translate([${mm(lowerInlet.startX ?? -4.8)}, ${mm(-(lowerInlet.halfW ?? 0.46))}, ${mm(-2.6)}])
    cube([${mm(lowerInlet.length ?? 6.55)}, ${mm((lowerInlet.halfW ?? 0.46) * 2)}, ${mm(2.2)}]);
}

module bedding_pillars() {
  for (px = [${mm(1.85)}, ${mm(-4.65)}]) {
    translate([px, 0, ${mm(-2.8)}]) cylinder(h=${mm(3.6)}, r=${mm(0.1875)}); // 3/8" pillar bore
  }
}

difference() {
  stock_outer_hull();
  upper_inlet_cavity();
  lower_inlet_cavity();
  bedding_pillars();
}
`;
}
