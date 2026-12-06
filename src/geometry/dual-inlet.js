// Gun-Smith Studio v52 — Dual-Surface Upper + Lower Inletting & Sidewall Heatmap Math
export function evaluateDualInletAtX(x, r) {
  const recLen = r?.receiverLength ?? 8.25;
  const recRad = (r?.receiverDia ?? 1.35) * 0.5;
  const bblStart = r?.barrelStartX ?? 2.2;
  const bblEnd = r?.forendTipX ?? 14.5;
  const breechRad = (r?.breechDia ?? 1.15) * 0.5;
  const muzzleRad = (r?.muzzleDia ?? 0.65) * 0.5;

  // Upper inlet: barrel channel + receiver bedding mortise + rear tang cradle
  let upperHalfW = 0;
  let upperDepth = 0;
  if (x >= bblStart && x <= bblEnd) {
    const t = Math.max(0, Math.min(1, (x - bblStart) / Math.max(0.1, bblEnd - bblStart)));
    upperHalfW = (breechRad * (1 - t) + muzzleRad * t) + 0.03;
    upperDepth = upperHalfW * 0.92;
  } else if (x >= -recLen + bblStart && x < bblStart) {
    upperHalfW = recRad + 0.02;
    upperDepth = recRad * 1.18;
  }

  // Lower inlet: magazine well + trigger housing + bottom metal mortise
  let lowerHalfW = 0;
  let lowerHeight = 0;
  const magStart = r?.magWellStartX ?? -1.5;
  const magEnd = r?.magWellEndX ?? 1.75;
  const trigStart = r?.triggerStartX ?? -4.8;
  if (x >= magStart && x <= magEnd) {
    lowerHalfW = (r?.magWellWidth ?? 0.92) * 0.5;
    lowerHeight = r?.magWellDepth ?? 1.85;
  } else if (x >= trigStart && x < magStart) {
    lowerHalfW = 0.34;
    lowerHeight = 1.15;
  }

  return { upperHalfW, upperDepth, lowerHalfW, lowerHeight };
}

export function classifySidewallThickness(wallInches) {
  if (wallInches < 0.20) return { level: 'critical', hex: 0xef4444, label: '< 0.20" Thin Wall' };
  if (wallInches < 0.32) return { level: 'caution', hex: 0xf59e0b, label: '0.20"–0.32" Caution' };
  return { level: 'safe', hex: 0x10b981, label: '> 0.32" Structural' };
}
