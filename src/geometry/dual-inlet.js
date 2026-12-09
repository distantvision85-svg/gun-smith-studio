// Gun-Smith Studio — Footprint-Driven Dual-Surface Inletting & Sidewall Classifier
export function evaluateDualInletAtX(x, r) {
  const recLen = r?.receiverLength ?? 6.50;
  const recRad = (r?.receiverWidth ?? r?.receiverDia ?? 1.30) * 0.5;
  const bblStart = r?.barrelStartX ?? 0.0;
  const bblEnd = r?.forendTipX ?? 14.5;
  const breechRad = (r?.breechOD ?? r?.breechDia ?? 1.15) * 0.5;
  const muzzleRad = (r?.muzzleOD ?? r?.muzzleDia ?? 0.65) * 0.5;
  const ff = r?.freeFloat ?? 0.035;

  let upperHalfW = 0, upperDepth = 0;
  if (x >= bblStart && x <= bblEnd) {
    const t = Math.max(0, Math.min(1, (x - bblStart) / Math.max(0.1, bblEnd - bblStart)));
    upperHalfW = (breechRad * (1 - t) + muzzleRad * t) + ff;
    upperDepth = upperHalfW * 0.94;
  } else if (x >= -recLen && x < bblStart) {
    upperHalfW = recRad + 0.015;
    upperDepth = recRad * 1.16;
  }

  let lowerHalfW = 0, lowerHeight = 0;
  const magEnd = r?.magWellEndX ?? -1.35;
  const magStart = r?.magWellStartX ?? Math.max(-(recLen - 0.9), magEnd - (r?.magBoxLength ?? 3.10));
  const trigStart = r?.triggerStartX ?? -(recLen + 0.35);
  if (x >= magStart && x <= magEnd) {
    lowerHalfW = (r?.magBoxWidth ?? r?.magWellWidth ?? 0.86) * 0.5 + 0.02;
    lowerHeight = r?.magWellDepth ?? 1.65;
  } else if (x >= trigStart && x < magStart) {
    lowerHalfW = Math.min(0.32, recRad * 0.52);
    lowerHeight = 1.05;
  }
  return { upperHalfW, upperDepth, lowerHalfW, lowerHeight };
}

export function classifySidewallThickness(wallInches) {
  if (wallInches < 0.18) return { level: 'critical', hex: 0xef4444, label: '< 0.18" Thin Wall' };
  if (wallInches < 0.28) return { level: 'caution', hex: 0xf59e0b, label: '0.18"–0.28" Caution' };
  return { level: 'safe', hex: 0x10b981, label: '> 0.28" Structural' };
}
