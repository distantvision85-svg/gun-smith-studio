export const Z_AXIS_PRIORS = {
  vintage: {
    minSidewallIn: 0.27,
    buttplateWidthRange: [1.50, 1.85],
    wristWidthRange: [1.20, 1.55],
    castOffRange: [-0.25, 0.25],
    barrelClearanceRange: [0.005, 0.035],
    minWristAreaSqIn: 1.55,
  },
  traditional: {
    minSidewallIn: 0.27,
    buttplateWidthRange: [1.65, 2.05],
    wristWidthRange: [1.30, 1.75],
    castOffRange: [-0.375, 0.375],
    barrelClearanceRange: [0.040, 0.065],
    minWristAreaSqIn: 1.65,
  },
  modern: {
    minSidewallIn: 0.125,
    buttplateWidthRange: [1.75, 2.25],
    wristWidthRange: [1.20, 1.50],
    castOffRange: [-0.125, 0.125],
    barrelClearanceRange: [0.060, 0.150],
    minEndmillRadiusIn: 0.125,
  },
};

export function resolveStockDimensions(spec, actionDatums = {}) {
  const receiverW = Number(actionDatums.receiver_width_in ?? 1.35);
  const breechOd = Number(actionDatums.barrel_breech_od_in ?? 1.20);
  const triggerX = Number(actionDatums.trigger_x_in ?? -4.25);
  const offsets = spec.action_offsets || {};
  const erg = spec.ergonomics || {};

  const sidewall = Number(offsets.sidewall_margin_in ?? Z_AXIS_PRIORS[spec.category]?.minSidewallIn ?? 0.27);
  const forendWall = Number(offsets.forend_wall_in ?? sidewall);
  const bblGap = Number(offsets.barrel_clearance_in ?? 0.05);

  return {
    category: spec.category,
    engine: spec.engine,
    xButtIn: +(triggerX - Number(erg.lop_in ?? 13.5)).toFixed(3),
    receiverCheekWidthIn: +(receiverW + 2 * sidewall).toFixed(3),
    forendBreechWidthIn: +(breechOd + 2 * (bblGap + forendWall)).toFixed(3),
    sidewallMarginIn: sidewall,
    barrelClearanceIn: bblGap,
  };
}
